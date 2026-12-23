import type { SourceState, Threat, ThreatType, TrailPoint } from '../types';
import { fetchJson } from '../lib/http';

export const NEPTUN_WS_URL = 'wss://neptun.in.ua/api/v1/stream';
export const NEPTUN_REST_URL = 'https://neptun.in.ua/api/v1/threats';

/** Le REST Neptun ne doit pas être interrogé plus d'une fois toutes les 5 s. */
const REST_INTERVAL_MS = 8000;
/** Sans aucune trame (heartbeat compris) pendant ce délai, on relance le WebSocket. */
const STALE_AFTER_MS = 75_000;
const BACKOFF_MS = [1500, 3000, 6000, 12000, 20000, 30000];
const KNOWN_TYPES: ThreatType[] = ['uav', 'recon', 'missile', 'ballistic', 'kab', 'mig31k', 'unknown'];

/* eslint-disable @typescript-eslint/no-explicit-any */
function num(v: any): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

/** Normalise une piste brute (Neptun ou autre) ; renvoie null si inutilisable. */
export function normalizeThreat(raw: any): Threat | null {
  if (!raw || typeof raw !== 'object') return null;
  const lat = num(raw.lat);
  const lon = num(raw.lon);
  if (lat === null || lon === null) return null;
  if (lat < 35 || lat > 60 || lon < 15 || lon > 55) return null;
  const type: ThreatType = KNOWN_TYPES.includes(raw.type) ? raw.type : 'unknown';
  const count = num(raw.count);
  let trail: TrailPoint[] | undefined;
  if (Array.isArray(raw.trail)) {
    const pts: TrailPoint[] = [];
    for (const p of raw.trail) {
      const tlat = num(p?.lat);
      const tlon = num(p?.lon);
      if (tlat !== null && tlon !== null) pts.push({ lat: tlat, lon: tlon, t: typeof p.t === 'string' ? p.t : undefined });
    }
    if (pts.length >= 2) trail = pts;
  }
  return {
    id: String(raw.id ?? `anon-${lat.toFixed(3)}-${lon.toFixed(3)}`),
    type,
    title: typeof raw.title === 'string' && raw.title ? raw.title : undefined,
    explanationShort: typeof raw.explanationShort === 'string' && raw.explanationShort ? raw.explanationShort : undefined,
    region: typeof raw.region === 'string' ? raw.region : undefined,
    district: typeof raw.district === 'string' && raw.district ? raw.district : undefined,
    locality: typeof raw.locality === 'string' && raw.locality ? raw.locality : undefined,
    lat,
    lon,
    heading: num(raw.heading),
    count: count !== null && count >= 1 ? Math.round(count) : 1,
    confidenceLevel: typeof raw.confidenceLevel === 'string' ? raw.confidenceLevel : undefined,
    sourceCount: num(raw.sourceCount) ?? undefined,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
    status: typeof raw.status === 'string' ? raw.status : undefined,
    trail,
    uncertaintyKm: num(raw.uncertaintyKm) ?? undefined,
    positionQuality: typeof raw.positionQuality === 'string' ? raw.positionQuality : undefined,
    lifecycle: typeof raw.lifecycle === 'string' ? raw.lifecycle : undefined,
    sea: raw.sea === true ? true : undefined,
  };
}

export interface ThreatHandlers {
  onSnapshot(threats: Threat[]): void;
  onUpsert(threat: Threat): void;
  onRemove(id: string): void;
  onStatus(state: SourceState): void;
}

interface RestPayload {
  threats?: unknown[];
}

/**
 * Flux Neptun : WebSocket (snapshot → upsert/remove/heartbeat) avec reconnexion
 * automatique et repli sur le REST (toutes les 8 s) tant que le WebSocket est coupé.
 */
export class NeptunClient {
  private h: ThreatHandlers;
  private ws: WebSocket | null = null;
  private stopped = true;
  private wsOpen = false;
  private attempt = 0;
  private lastFrameAt = 0;
  private lastOkAt: number | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private watchdogTimer: ReturnType<typeof setInterval> | null = null;
  private restBusy = false;
  private restOk = false;
  private abort: AbortController | null = null;

  constructor(handlers: ThreatHandlers) {
    this.h = handlers;
  }

  start(): void {
    if (!this.stopped) return;
    this.stopped = false;
    this.attempt = 0;
    this.emitStatus('connecting', 'Neptun · connexion…');
    this.openWs();
    this.watchdogTimer = setInterval(() => this.watchdog(), 5000);
  }

  stop(): void {
    this.stopped = true;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    if (this.pollTimer) clearInterval(this.pollTimer);
    if (this.watchdogTimer) clearInterval(this.watchdogTimer);
    this.reconnectTimer = this.pollTimer = this.watchdogTimer = null;
    this.abort?.abort();
    this.abort = null;
    this.detachWs();
    this.wsOpen = false;
    this.restBusy = false;
  }

  private emitStatus(mode: SourceState['mode'], label: string, error?: string): void {
    this.h.onStatus({ mode, label, lastOkAt: this.lastOkAt, lastError: error });
  }

  private detachWs(): void {
    const ws = this.ws;
    this.ws = null;
    if (!ws) return;
    ws.onopen = ws.onmessage = ws.onclose = ws.onerror = null;
    try {
      ws.close();
    } catch {
      /* déjà fermé */
    }
  }

  private openWs(): void {
    if (this.stopped) return;
    this.detachWs();
    let ws: WebSocket;
    try {
      ws = new WebSocket(NEPTUN_WS_URL);
    } catch {
      this.onWsDown('WebSocket indisponible');
      return;
    }
    this.ws = ws;
    ws.onopen = () => {
      if (this.ws !== ws) return;
      this.wsOpen = true;
      this.attempt = 0;
      this.lastFrameAt = Date.now();
      this.stopRestPolling();
      this.emitStatus('live', 'Neptun · temps réel (WebSocket)');
    };
    ws.onmessage = (ev) => {
      if (this.ws !== ws) return;
      this.lastFrameAt = Date.now();
      let env: any;
      try {
        env = JSON.parse(typeof ev.data === 'string' ? ev.data : '');
      } catch {
        return;
      }
      switch (env?.type) {
        case 'snapshot': {
          const list: Threat[] = [];
          const raw = env.data?.threats;
          if (Array.isArray(raw)) {
            for (const item of raw) {
              const t = normalizeThreat(item);
              if (t) list.push(t);
            }
          }
          this.markOk();
          this.h.onSnapshot(list);
          break;
        }
        case 'upsert': {
          const t = normalizeThreat(env.data);
          if (t) {
            this.markOk();
            this.h.onUpsert(t);
          }
          break;
        }
        case 'remove': {
          const id = env.data?.id;
          if (typeof id === 'string') {
            this.markOk();
            this.h.onRemove(id);
          }
          break;
        }
        case 'heartbeat':
        default:
          this.markOk();
          break;
      }
    };
    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.onWsDown('flux interrompu');
    };
    ws.onerror = () => {
      /* onclose suit toujours */
    };
  }

  private markOk(): void {
    this.lastOkAt = Date.now();
  }

  private onWsDown(reason: string): void {
    const wasOpen = this.wsOpen;
    this.wsOpen = false;
    this.detachWs();
    if (this.stopped) return;
    // Repli immédiat sur le REST tant que le WebSocket est coupé.
    this.startRestPolling();
    if (!this.restOk) {
      this.emitStatus(wasOpen ? 'reconnecting' : this.attempt >= 2 ? 'down' : 'reconnecting', 'Neptun · reconnexion…', reason);
    } else {
      this.emitStatus('fallback', 'Neptun · sondage REST (secours)', reason);
    }
    const delay = BACKOFF_MS[Math.min(this.attempt, BACKOFF_MS.length - 1)];
    this.attempt++;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.openWs();
    }, delay);
  }

  private watchdog(): void {
    if (this.stopped || !this.wsOpen) return;
    if (Date.now() - this.lastFrameAt > STALE_AFTER_MS) {
      this.onWsDown('flux muet');
    }
  }

  private startRestPolling(): void {
    if (this.pollTimer) return;
    void this.pollRest();
    this.pollTimer = setInterval(() => void this.pollRest(), REST_INTERVAL_MS);
  }

  private stopRestPolling(): void {
    if (this.pollTimer) clearInterval(this.pollTimer);
    this.pollTimer = null;
    this.abort?.abort();
    this.abort = null;
    this.restBusy = false;
    this.restOk = false;
  }

  private async pollRest(): Promise<void> {
    if (this.stopped || this.restBusy || this.wsOpen) return;
    this.restBusy = true;
    this.abort = new AbortController();
    try {
      const payload = await fetchJson<RestPayload>(NEPTUN_REST_URL, 8000, this.abort.signal);
      if (this.stopped || this.wsOpen) return;
      const list: Threat[] = [];
      if (Array.isArray(payload?.threats)) {
        for (const item of payload.threats) {
          const t = normalizeThreat(item);
          if (t) list.push(t);
        }
      }
      this.restOk = true;
      this.markOk();
      this.emitStatus('fallback', 'Neptun · sondage REST (secours)');
      this.h.onSnapshot(list);
    } catch (e) {
      if (this.stopped || this.wsOpen) return;
      const msg = (e as Error)?.message || 'source injoignable';
      this.restOk = false;
      this.emitStatus(this.lastOkAt ? 'reconnecting' : 'down', 'Neptun · indisponible', msg);
    } finally {
      this.restBusy = false;
    }
  }
}
