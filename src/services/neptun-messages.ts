import type { RawMessage } from '../lib/events';
import type { SourceState } from '../types';
import { fetchJson } from '../lib/http';

export const NEPTUN_MESSAGES_URL = 'https://neptun.in.ua/api/v1/messages';

/** Une seule requête toutes les 30 s (l'API autorise un cache de quelques secondes). */
export const MESSAGES_POLL_INTERVAL_MS = 30_000;

interface MessagesPayload {
  messages?: unknown[];
  updatedAt?: string;
}

export interface MessagesHandlers {
  onMessages(messages: RawMessage[]): void;
  onStatus(state: SourceState): void;
}

/** Normalise la réponse de l'API : garde seulement les messages exploitables. */
export function parseMessages(payload: MessagesPayload | null | undefined): RawMessage[] {
  const out: RawMessage[] = [];
  if (!payload || !Array.isArray(payload.messages)) return out;
  for (const m of payload.messages) {
    const raw = m as { channel?: unknown; text?: unknown; date?: unknown } | null;
    if (!raw || typeof raw.text !== 'string' || typeof raw.date !== 'string' || !raw.text.trim()) continue;
    out.push({
      channel: typeof raw.channel === 'string' ? raw.channel : '',
      text: raw.text,
      date: raw.date,
    });
  }
  return out;
}

/**
 * Messages des chaînes de veille (Neptun, REST) : une requête toutes les 30 s,
 * sans chevauchement ni appel en boucle. En cas d'échec, on garde les derniers
 * événements affichés et on réessaie au tic suivant.
 */
export class NeptunMessagesClient {
  private h: MessagesHandlers;
  private stopped = true;
  private timer: ReturnType<typeof setInterval> | null = null;
  private abort: AbortController | null = null;
  private busy = false;
  private failures = 0;
  private lastOkAt: number | null = null;

  constructor(handlers: MessagesHandlers) {
    this.h = handlers;
  }

  start(): void {
    if (!this.stopped) return;
    this.stopped = false;
    this.failures = 0;
    this.emit('connecting', 'Messages · connexion…');
    void this.tick();
    this.timer = setInterval(() => void this.tick(), MESSAGES_POLL_INTERVAL_MS);
  }

  stop(): void {
    this.stopped = true;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.abort?.abort();
    this.abort = null;
    this.busy = false;
  }

  /** Force un rafraîchissement (retour au premier plan, retour du réseau). */
  refreshNow(): void {
    if (!this.stopped && !this.busy) void this.tick();
  }

  private emit(mode: SourceState['mode'], label: string, error?: string): void {
    this.h.onStatus({ mode, label, lastOkAt: this.lastOkAt, lastError: error });
  }

  private async tick(): Promise<void> {
    if (this.stopped || this.busy) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      this.emit('down', 'Messages · hors ligne', 'pas de réseau');
      return;
    }
    this.busy = true;
    const ctrl = new AbortController();
    this.abort = ctrl;
    try {
      const payload = await fetchJson<MessagesPayload>(NEPTUN_MESSAGES_URL, 9000, ctrl.signal);
      if (this.stopped) return;
      this.failures = 0;
      this.lastOkAt = Date.now();
      this.emit('live', 'Neptun · chaînes de veille');
      this.h.onMessages(parseMessages(payload));
    } catch (e) {
      if (this.stopped || (e as Error)?.name === 'AbortError') return;
      this.failures++;
      const msg = (e as Error)?.message || 'source injoignable';
      this.emit(this.failures >= 2 || !this.lastOkAt ? 'down' : 'reconnecting', 'Messages · indisponible', msg);
    } finally {
      this.busy = false;
      if (this.abort === ctrl) this.abort = null;
    }
  }
}
