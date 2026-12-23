import type { AlertLevel, RawAlert, SourceState } from '../types';
import { fetchJson } from '../lib/http';
import { oblastByIdIso } from '../lib/alerts';
import { translitUk } from '../lib/format';

export const TRYVOHA_ALERTS_URL = 'https://tryvoha.online/api/v1/alerts';
export const MEGAINET_ALERTS_URL = 'https://map.megainet.art/api/alerts.php';

/** Tryvoha demande un cache de 30 à 60 s et 120 req/min max : on sonde toutes les 30 s. */
const POLL_INTERVAL_MS = 30_000;

interface TryvohaAlert {
  id?: number | string;
  slug?: string;
  type?: string;
  name_uk?: string;
  name_en?: string;
  oblast_slug?: string | null;
  level?: string;
  started_at?: string;
}
interface TryvohaPayload {
  updated_at?: string;
  active?: number;
  alerts?: TryvohaAlert[];
}

interface MegainetPartial {
  name?: string;
  region_id?: string | number;
  alert_level?: string;
  level_started_ts?: number;
  ts?: number;
}
interface MegainetRegion {
  alert?: boolean;
  alert_level?: string;
  changed_ts?: number | null;
  alert_started_ts?: number;
  level_started_ts?: number;
  partial?: MegainetPartial[] | null;
}
interface MegainetPayload {
  regions?: Record<string, MegainetRegion>;
}

function normLevel(v: unknown): AlertLevel | null {
  return v === 'red' || v === 'yellow' ? v : null;
}

/** Convertit la réponse Tryvoha en alertes normalisées. */
export function parseTryvoha(payload: TryvohaPayload, now = Date.now()): RawAlert[] {
  const out: RawAlert[] = [];
  if (!Array.isArray(payload?.alerts)) return out;
  for (const a of payload.alerts) {
    const level = normLevel(a?.level);
    if (!level) continue;
    const t = a.started_at ? Date.parse(a.started_at) : NaN;
    out.push({
      id: `tryvoha-${a.type || 'x'}-${a.id ?? a.slug ?? out.length}`,
      type: a.type || 'district',
      slug: a.slug || '',
      nameUk: a.name_uk || '',
      nameEn: a.name_en || a.name_uk || '',
      oblastSlug: a.oblast_slug ?? null,
      level,
      // Une heure de début dans le futur (dérive d'horloge) est ramenée à maintenant.
      startedAt: Number.isFinite(t) ? Math.min(t, now) : now,
    });
  }
  return out;
}

/** Repli : alertes MegaNet (districts, codes ISO UA-xx) → même format normalisé. */
export function parseMegainet(payload: MegainetPayload, now = Date.now()): RawAlert[] {
  const out: RawAlert[] = [];
  const regions = payload?.regions;
  if (!regions || typeof regions !== 'object') return out;
  for (const [key, r] of Object.entries(regions)) {
    const iso = key.toUpperCase();
    const o = oblastByIdIso(iso);
    if (!o || !r) continue;
    if (r.alert === true) {
      const level: AlertLevel = normLevel(r.alert_level) ?? 'red';
      const sec = r.level_started_ts || r.alert_started_ts || r.changed_ts || 0;
      out.push({
        id: `megainet-${iso}-state`,
        type: 'state',
        slug: iso,
        nameUk: '',
        nameEn: o.nameFr,
        oblastSlug: iso,
        level,
        startedAt: sec > 0 ? Math.min(sec * 1000, now) : now,
      });
    }
    if (Array.isArray(r.partial)) {
      r.partial.forEach((p, idx) => {
        const level = normLevel(p?.alert_level);
        if (!level) return;
        const name = p.name || '';
        const sec = p.level_started_ts || p.ts || 0;
        out.push({
          id: `megainet-${iso}-${p.region_id ?? idx}`,
          type: 'district',
          slug: '',
          nameUk: name,
          nameEn: translitUk(name) || 'District',
          oblastSlug: iso,
          level,
          startedAt: sec > 0 ? Math.min(sec * 1000, now) : now,
        });
      });
    }
  }
  return out;
}

export interface AlertHandlers {
  onAlerts(alerts: RawAlert[]): void;
  onStatus(state: SourceState): void;
}

/**
 * Alertes aériennes : Tryvoha en source principale, MegaNet en secours si Tryvoha
 * échoue. Une seule requête toutes les 30 s, sans chevauchement.
 */
export class AlertsClient {
  private h: AlertHandlers;
  private stopped = true;
  private timer: ReturnType<typeof setInterval> | null = null;
  private abort: AbortController | null = null;
  private busy = false;
  private lastOkAt: number | null = null;
  /** Vrai quand la dernière réponse vient de MegaNet (secours). */
  usingFallback = false;
  private failures = 0;

  constructor(handlers: AlertHandlers) {
    this.h = handlers;
  }

  start(): void {
    if (!this.stopped) return;
    this.stopped = false;
    this.failures = 0;
    this.emit('connecting', 'Tryvoha · connexion…');
    void this.tick();
    this.timer = setInterval(() => void this.tick(), POLL_INTERVAL_MS);
  }

  stop(): void {
    this.stopped = true;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.abort?.abort();
    this.abort = null;
    this.busy = false;
  }

  /** Force un rafraîchissement (retour au premier plan, retour du réseau…). */
  refreshNow(): void {
    if (!this.stopped && !this.busy) void this.tick();
  }

  private emit(mode: SourceState['mode'], label: string, error?: string): void {
    this.h.onStatus({ mode, label, lastOkAt: this.lastOkAt, lastError: error });
  }

  private async tick(): Promise<void> {
    if (this.stopped || this.busy) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      this.emit('down', 'Alertes · hors ligne', 'pas de réseau');
      return;
    }
    this.busy = true;
    const ctrl = new AbortController();
    this.abort = ctrl;
    try {
      let raw: RawAlert[];
      try {
        const payload = await fetchJson<TryvohaPayload>(TRYVOHA_ALERTS_URL, 9000, ctrl.signal);
        if (this.stopped) return;
        raw = parseTryvoha(payload);
      } catch (primaryErr) {
        if (this.stopped || (primaryErr as Error)?.name === 'AbortError') return;
        // Repli MegaNet.
        const payload = await fetchJson<MegainetPayload>(MEGAINET_ALERTS_URL, 9000, ctrl.signal);
        if (this.stopped) return;
        raw = parseMegainet(payload);
        this.usingFallback = true;
      }
      this.failures = 0;
      this.lastOkAt = Date.now();
      if (this.usingFallback) this.emit('fallback', 'MegaNet · alertes (secours)');
      else this.emit('live', 'Tryvoha · alertes');
      this.h.onAlerts(raw);
    } catch (e) {
      if (this.stopped || (e as Error)?.name === 'AbortError') return;
      this.failures++;
      this.usingFallback = false;
      const msg = (e as Error)?.message || 'source injoignable';
      this.emit(this.failures >= 2 || !this.lastOkAt ? 'down' : 'reconnecting', 'Alertes · indisponible', msg);
    } finally {
      this.busy = false;
      if (this.abort === ctrl) this.abort = null;
    }
  }
}
