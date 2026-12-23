import { CITY_PLACES, REGION_PLACES, type GeoPlace } from './events-geo';

/** Message brut renvoyé par l'API Neptun des chaînes de veille. */
export interface RawMessage {
  channel: string;
  text: string;
  date: string;
}

export type EventKind = 'explosion' | 'interception';

/** Événement consolidé (regroupé) affiché dans le panneau et sur la carte. */
export interface LiveEvent {
  id: string;
  kind: EventKind;
  /** Position approximative (ville citée, sinon centre de l'oblast). */
  lat: number;
  lon: number;
  /** Libellé français du lieu. */
  place: string;
  /** Vrai si la position est le centre de l'oblast (nom d'oblast seul cité). */
  approx: boolean;
  /** Faux si aucun lieu n'a pu être identifié (pas de marqueur sur la carte). */
  placed: boolean;
  /** Heure du dernier message regroupé (ms). */
  at: number;
  /** Heure du premier message du groupe (ms). */
  firstAt: number;
  /** Texte court d'origine (ukrainien/russe), espaces normalisés. */
  text: string;
  /** Nombre de messages regroupés (même type, même lieu, à quelques minutes). */
  sources: number;
  channels: string[];
  /** Clé de regroupement (type + lieu). */
  placeKey: string;
  /** Vrai si l'animation doit être jouée (message récent à la création du groupe). */
  fresh: boolean;
}

export const EVENT_KEEP_MS = 30 * 60_000;
export const EVENT_MARKER_MS = 25 * 60_000;
/** À la première charge, on n'anime que les messages de moins de 100 s. */
const FX_FRESH_MS = 100_000;
/** Fenêtre de regroupement des messages similaires. */
const GROUP_WINDOW_MS = 5 * 60_000;

export interface EventState {
  seen: Map<string, number>;
  clusters: LiveEvent[];
  initialized: boolean;
}

export function createEventState(): EventState {
  return { seen: new Map(), clusters: [], initialized: false };
}

/** Minuscules, homoglyphes latins → cyrilliques, apostrophes et espaces retirés. */
export function normalizeForMatch(input: string): string {
  return input
    .toLowerCase()
    .replace(/[’'`ʼ]/g, '')
    .replace(/ё/g, 'е')
    .replace(/a/g, 'а')
    .replace(/c/g, 'с')
    .replace(/e/g, 'е')
    .replace(/i/g, 'і')
    .replace(/o/g, 'о')
    .replace(/p/g, 'р')
    .replace(/x/g, 'х')
    .replace(/y/g, 'у')
    .replace(/\s+/g, ' ')
    .trim();
}

const EXPLOSION_RX = /(вибух|приліт|прильот|детонац|💥)/u;
const INTERCEPTION_RX =
  /((?:^|[^а-яіїєґ])зби[тлв]|перехопл|(?:працює|працюють|працювала|працював|працювало|відпрацював\w*|відпрацювала|робота|роботу|роботі|роботи)\s+(?:сил\s+)?ппо|ппо\s*(?::|—|-)?\s*(?:працює|працюють|працювала|працював|відпрацювала|відпрацював|збила|збив|збито|збиття|перехопл|по\s+ціл)|сил[аи]\s+ппо|засоби\s+ппо)/u;

/** Classe un message en « explosion » ou « interception » (ou null). */
export function classifyMessage(text: string): EventKind | null {
  const n = normalizeForMatch(text);
  if (!n) return null;
  if (EXPLOSION_RX.test(n)) return 'explosion';
  if (INTERCEPTION_RX.test(n)) return 'interception';
  return null;
}

/** Texte court d'origine : espaces normalisés, 150 caractères au plus. */
export function shortMessageText(text: string): string {
  const clean = text.replace(/[\u200B-\u200D\uFEFF]/g, '').replace(/\s+/g, ' ').trim();
  return clean.length > 150 ? `${clean.slice(0, 149).trimEnd()}…` : clean;
}

function findPlace(list: GeoPlace[], n: string): { place: GeoPlace; index: number } | undefined {
  let best: { place: GeoPlace; index: number } | undefined;
  for (const p of list) {
    const m = p.pattern.exec(n);
    if (m && (!best || m.index < best.index)) best = { place: p, index: m.index };
  }
  return best;
}

export interface ResolvedPlace {
  key: string;
  place: string;
  lat: number;
  lon: number;
  approx: boolean;
  placed: boolean;
}

/**
 * Localise un message : le lieu cité en premier gagne. Une ville donne une
 * position précise ; un oblast (ou « Київщина »…) donne le centre de l'oblast,
 * marqué approximatif. Si les deux sont cités, la ville prioritaire seulement
 * si elle apparaît avant l'oblast.
 */
export function locateMessage(text: string): ResolvedPlace | null {
  const n = normalizeForMatch(text);
  if (!n) return null;
  const region = findPlace(REGION_PLACES, n);
  const city = findPlace(CITY_PLACES, n);
  const useCity = !!city && (!region || city.index < region.index);
  const picked = useCity ? city : region;
  if (!picked) return null;
  if (useCity && city) {
    return { key: `city:${city.place.key}`, place: city.place.place, lat: city.place.lat, lon: city.place.lon, approx: false, placed: true };
  }
  if (!region) return null;
  return {
    key: `region:${region.place.key}`,
    place: region.place.place,
    lat: region.place.lat,
    lon: region.place.lon,
    approx: true,
    placed: true,
  };
}

export interface IngestResult {
  state: EventState;
  /** Événements actifs, du plus récent au plus ancien. */
  active: LiveEvent[];
  /** Nouveaux groupes créés par cet appel (pour lancer les animations). */
  created: LiveEvent[];
}

/**
 * Intègre une réponse de l'API (liste des derniers messages).
 * - ignore les messages déjà vus et ceux de plus de 30 min ;
 * - regroupe même type + même lieu dans une fenêtre de 5 min ;
 * - ne crée une animation que pour un nouveau groupe récent.
 */
export function ingestMessages(prev: EventState, raw: RawMessage[], now: number): IngestResult {
  const seen = new Map(prev.seen);
  const clusters = prev.clusters.map((c) => ({ ...c, channels: c.channels.slice() }));

  const msgs = raw
    .map((m) => ({ ...m, t: typeof m.date === 'string' ? Date.parse(m.date) : NaN }))
    .filter((m) => typeof m.text === 'string' && m.text.trim().length > 0 && Number.isFinite(m.t))
    .sort((a, b) => a.t - b.t);

  const created: LiveEvent[] = [];

  for (const m of msgs) {
    const key = `${m.channel}|${m.date}|${m.text}`;
    if (seen.has(key)) continue;
    seen.set(key, m.t);
    const t = Math.min(m.t, now);
    if (now - t > EVENT_KEEP_MS) continue;
    const kind = classifyMessage(m.text);
    if (!kind) continue;
    const loc = locateMessage(m.text);
    const placeKey = `${kind}|${loc ? loc.key : 'unknown'}`;
    const text = shortMessageText(m.text);

    let cluster = clusters.find((c) => c.placeKey === placeKey && Math.abs(t - c.at) <= GROUP_WINDOW_MS);
    if (cluster) {
      cluster.at = Math.max(cluster.at, t);
      cluster.sources += 1;
      if (!cluster.channels.includes(m.channel) && cluster.channels.length < 8) cluster.channels.push(m.channel);
      // Un premier texte trop court (« Вибух ») est remplacé par un texte plus informatif.
      if (cluster.text.length < 18 && text.length > cluster.text.length && loc) cluster.text = text;
      continue;
    }

    const fresh = !!loc && now - t <= FX_FRESH_MS;
    const ev: LiveEvent = {
      id: `${placeKey}@${t}`,
      kind,
      lat: loc?.lat ?? 0,
      lon: loc?.lon ?? 0,
      place: loc?.place ?? 'Lieu non précisé',
      approx: loc?.approx ?? false,
      placed: !!loc,
      at: t,
      firstAt: t,
      text,
      sources: 1,
      channels: [m.channel],
      placeKey,
      fresh,
    };
    clusters.push(ev);
    created.push(ev);
  }

  const active = clusters
    .filter((c) => now - c.at <= EVENT_KEEP_MS)
    .sort((a, b) => b.at - a.at)
    .slice(0, 40);
  const activeIds = new Set(active.map((c) => c.id));

  // Ménage dans les clés déjà vues (au-delà de la fenêtre de conservation).
  for (const [k, ts] of seen) {
    if (ts < now - EVENT_KEEP_MS - 60_000) seen.delete(k);
  }

  return {
    state: { seen, clusters: active, initialized: true },
    active,
    created: created.filter((c) => activeIds.has(c.id)),
  };
}
