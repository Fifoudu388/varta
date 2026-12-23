import { getOblast, oblastBySlug } from '../data/oblasts';
import type { AlertItem, AlertLevel, EndedAlert, OblastAlert, RawAlert } from '../types';

export interface ActiveState {
  level: AlertLevel;
  startedAt: number;
  detectedAt: number;
}

export type ActiveStateMap = Record<string, ActiveState>;

export function oblastByIdIso(iso: string | null | undefined) {
  return getOblast(iso ? iso.toUpperCase() : undefined);
}

/** Code ISO de l'unité (oblast / ville-région) visée par une alerte brute. */
export function resolveIso(a: RawAlert): string | null {
  const fromToken = (token: string | null | undefined): string | null => {
    if (!token) return null;
    if (/^UA-\d{2}$/i.test(token)) return getOblast(token.toUpperCase())?.iso ?? null;
    return oblastBySlug(token)?.iso ?? null;
  };
  return fromToken(a.oblastSlug) ?? fromToken(a.slug);
}

function itemName(a: RawAlert): string {
  const en = (a.nameEn || '').trim();
  if (en) return en;
  return (a.nameUk || '').trim() || 'Zone locale';
}

export interface AggregateResult {
  active: OblastAlert[];
  ended: EndedAlert[];
  nextState: ActiveStateMap;
}

/**
 * Agrège les alertes locales (districts, communautés, villes) par oblast.
 * - Niveau d'un oblast : rouge si au moins une alerte rouge, sinon jaune.
 * - Début : conservé tant que le niveau ne change pas ; sinon début le plus
 *   ancien parmi les alertes du nouveau niveau (fourni par la source).
 * - Fin : un oblast qui disparaît passe dans `ended` ; une baisse rouge → jaune
 *   clôt l'alerte rouge.
 * `preserveIsos` : unités que la source de secours ne couvre pas et qu'on garde
 * telles quelles (Crimée, Sébastopol pour MegaNet).
 */
export function aggregateAlerts(
  raw: RawAlert[],
  prev: ActiveStateMap,
  now: number,
  preserveIsos: string[] = [],
): AggregateResult {
  const groups = new Map<string, RawAlert[]>();
  for (const a of raw) {
    const iso = resolveIso(a);
    if (!iso) continue;
    const list = groups.get(iso);
    if (list) list.push(a);
    else groups.set(iso, [a]);
  }
  for (const iso of preserveIsos) {
    if (!groups.has(iso) && prev[iso]) groups.set(iso, []);
  }

  const active: OblastAlert[] = [];
  const ended: EndedAlert[] = [];
  const nextState: ActiveStateMap = {};

  for (const [iso, list] of groups) {
    const reds = list.filter((a) => a.level === 'red');
    const yellows = list.filter((a) => a.level === 'yellow');
    const level: AlertLevel = reds.length > 0 ? 'red' : 'yellow';
    const prevEntry = prev[iso];

    if (prevEntry && prevEntry.level === 'red' && level === 'yellow') {
      ended.push({ iso, level: 'red', startedAt: prevEntry.startedAt, endedAt: now, detectedAt: prevEntry.detectedAt });
    }

    const sameLevel = level === 'red' ? reds : yellows;
    let startedAt: number;
    let detectedAt: number;
    if (prevEntry && prevEntry.level === level) {
      startedAt = prevEntry.startedAt;
      detectedAt = prevEntry.detectedAt;
      if (sameLevel.length > 0) startedAt = Math.min(startedAt, ...sameLevel.map((a) => a.startedAt));
    } else {
      startedAt = sameLevel.length > 0 ? Math.min(...sameLevel.map((a) => a.startedAt)) : now;
      detectedAt = now;
    }

    const items: AlertItem[] = [...reds, ...yellows]
      .sort((a, b) => a.startedAt - b.startedAt)
      .map((a) => ({
        key: a.id,
        name: itemName(a),
        level: a.level,
        startedAt: a.startedAt,
        type: a.type,
      }));

    active.push({
      iso,
      level,
      startedAt,
      detectedAt,
      items,
      redCount: reds.length,
      yellowCount: yellows.length,
    });
    nextState[iso] = { level, startedAt, detectedAt };
  }

  for (const [iso, prevEntry] of Object.entries(prev)) {
    if (!groups.has(iso)) {
      ended.push({ iso, level: prevEntry.level, startedAt: prevEntry.startedAt, endedAt: now, detectedAt: prevEntry.detectedAt });
    }
  }

  active.sort((a, b) => {
    if (a.level !== b.level) return a.level === 'red' ? -1 : 1;
    return a.startedAt - b.startedAt;
  });
  ended.sort((a, b) => b.endedAt - a.endedAt);

  return { active, ended, nextState };
}

/* ---------- Persistance légère des alertes récemment levées ---------- */

const ENDED_KEY = 'varta.endedAlerts.v1';
const ENDED_MAX_AGE_MS = 45 * 60 * 1000;
const ENDED_MAX = 10;

export function loadEnded(now = Date.now()): EndedAlert[] {
  try {
    const raw = localStorage.getItem(ENDED_KEY);
    if (!raw) return [];
    const list = JSON.parse(raw) as EndedAlert[];
    if (!Array.isArray(list)) return [];
    return list
      .filter((e) => e && typeof e.iso === 'string' && typeof e.endedAt === 'number' && now - e.endedAt < ENDED_MAX_AGE_MS && now - e.endedAt > -60_000)
      .sort((a, b) => b.endedAt - a.endedAt)
      .slice(0, ENDED_MAX);
  } catch {
    return [];
  }
}

export function saveEnded(list: EndedAlert[]): void {
  try {
    localStorage.setItem(ENDED_KEY, JSON.stringify(list.slice(0, ENDED_MAX)));
  } catch {
    /* stockage indisponible : on continue sans persistance */
  }
}

export function mergeEnded(prev: EndedAlert[], added: EndedAlert[], now: number): EndedAlert[] {
  if (added.length === 0) return prev.filter((e) => now - e.endedAt < ENDED_MAX_AGE_MS);
  const seen = new Set(added.map((e) => `${e.iso}|${e.level}|${e.startedAt}`));
  const kept = prev.filter((e) => !seen.has(`${e.iso}|${e.level}|${e.startedAt}`) && now - e.endedAt < ENDED_MAX_AGE_MS);
  return [...added, ...kept].sort((a, b) => b.endedAt - a.endedAt).slice(0, ENDED_MAX);
}
