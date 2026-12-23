/**
 * Traduction automatique ukrainien/russe → français, 100 % côté navigateur.
 *
 * - Service principal : endpoint public de traduction Google (sans clé).
 * - Repli : MyMemory (gratuit, sans clé).
 * - Cache local (localStorage) : chaque texte n'est traduit qu'une fois.
 * - File d'attente séquentielle avec un délai entre deux requêtes : pas de rafale.
 * - En cas d'échec, renvoie null : l'appelant garde le texte d'origine.
 *
 * Seuls des textes publics (messages et champs Neptun) sont envoyés.
 */

const CACHE_KEY = 'varta.tr.v3';
const MAX_ENTRIES = 700;
/** Limite de caractères envoyés par requête (large marge sous les limites des services). */
const MAX_CHARS = 480;
const REQUEST_GAP_MS = 320;
const FAIL_TTL_MS = 5 * 60_000;
const REQUEST_TIMEOUT_MS = 8000;

const GOOGLE_URL = 'https://translate.googleapis.com/translate_a/single';
const MYMEMORY_URL = 'https://api.mymemory.translated.net/get';

type Cache = Record<string, string>;

const listeners = new Set<() => void>();
const pending = new Map<string, Promise<string | null>>();
const failedAt = new Map<string, number>();
const queue: Array<{ text: string; resolve: (value: string | null) => void }> = [];
let working = false;
let lastRequestAt = 0;
let cache: Cache | null = null;

function loadCache(): Cache {
  if (cache) return cache;
  cache = {};
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (parsed && typeof parsed === 'object') {
        for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
          if (typeof k === 'string' && typeof v === 'string' && k.trim() && v.trim()) cache[k] = v;
        }
      }
    }
  } catch {
    /* stockage indisponible ou corrompu : on repart d'un cache vide */
  }
  return cache;
}

function saveCache(): void {
  const c = loadCache();
  const keys = Object.keys(c);
  if (keys.length > MAX_ENTRIES) {
    for (const k of keys.slice(0, keys.length - MAX_ENTRIES)) delete c[k];
  }
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(c));
  } catch {
    /* quota dépassé ou stockage désactivé : le cache mémoire suffit */
  }
}

function notify(): void {
  for (const fn of listeners) {
    try {
      fn();
    } catch {
      /* un abonné en erreur ne bloque pas les autres */
    }
  }
}

function cleanText(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/** Termes militaires courts : traduction fixe (le service automatique donne parfois un mot imprécis). */
const EXACT_GLOSSARY: Record<string, string> = {
  'бпла': 'Drone',
  'група бпла (2+)': 'Groupe de drones (2+)',
  'ракета': 'Missile',
  'крилата ракета': 'Missile de croisière',
  'керована авіабомба': 'Bombe aérienne guidée',
  'fpv-дрон': 'Drone FPV',
  'збиття 🔪': 'Interception 🔪',
};

export function glossaryTranslation(text: string): string | undefined {
  const key = cleanText(text).toLowerCase();
  if (EXACT_GLOSSARY[key]) return EXACT_GLOSSARY[key];
  // Formes courtes « збили / збито / збиття » (le service automatique donne parfois « Renversé »).
  const m = /^(зби(?:ли|то)|збиття)([.!…]*)(.*)$/u.exec(key);
  if (m) {
    const word = m[1] === 'збиття' ? 'Interception' : 'Abattu';
    const trailing = m[2] || '';
    const rest = (m[3] || '').trim();
    return rest ? `${word}${trailing} ${rest}` : `${word}${trailing}`;
  }
  return undefined;
}

/** Petites corrections après traduction (sigles mal rendus par le service). */
function polishTranslation(fr: string): string {
  return fr.replace(/\bBpLA\b/g, 'Drone').replace(/\bBPLA\b/g, 'Drone');
}

/** Vrai si le texte contient des lettres cyrilliques (donc mérite une traduction). */
export function needsTranslation(text: string | null | undefined): boolean {
  if (!text) return false;
  return /[а-яёіїєґ]/i.test(text);
}

/** Traduction déjà en cache pour ce texte, sinon undefined. */
export function getCachedTranslation(text: string | null | undefined): string | undefined {
  if (!text) return undefined;
  const key = cleanText(text);
  if (!key) return undefined;
  return loadCache()[key];
}

/** S'abonner aux nouvelles traductions (retourne la fonction de désabonnement). */
export function subscribeTranslations(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/** Texte envoyé au service : coupé proprement sous la limite de caractères. */
function clampSource(text: string): string {
  if (text.length <= MAX_CHARS) return text;
  const cut = text.slice(0, MAX_CHARS);
  const space = cut.lastIndexOf(' ');
  return `${(space > MAX_CHARS * 0.6 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

async function googleTranslate(text: string): Promise<string> {
  const url = `${GOOGLE_URL}?client=gtx&sl=auto&tl=fr&dt=t&q=${encodeURIComponent(text)}`;
  const data = await fetchJsonLoose(url);
  const segments = Array.isArray(data) ? (data[0] as unknown[]) : null;
  if (!Array.isArray(segments)) throw new Error('réponse inattendue');
  let out = '';
  for (const seg of segments) {
    if (Array.isArray(seg) && typeof seg[0] === 'string') out += seg[0];
  }
  out = cleanText(out);
  if (!out) throw new Error('traduction vide');
  return out;
}

async function myMemoryTranslate(text: string): Promise<string> {
  const sourceLang = /[іїєґ]/i.test(text) ? 'uk' : 'ru';
  const url = `${MYMEMORY_URL}?q=${encodeURIComponent(text)}&langpair=${sourceLang}|fr`;
  const data = (await fetchJsonLoose(url)) as {
    responseData?: { translatedText?: unknown };
    responseStatus?: unknown;
    quotaFinished?: unknown;
  } | null;
  const raw = data?.responseData?.translatedText;
  const out = typeof raw === 'string' ? cleanText(raw) : '';
  if (!out) throw new Error('traduction vide');
  if (data?.quotaFinished === true || /MYMEMORY WARNING|QUERY LENGTH LIMIT|INVALID/i.test(out)) {
    throw new Error('quota ou réponse invalide');
  }
  return out;
}

/** Requête JSON avec délai maximal (indépendant du module http pour rester léger). */
async function fetchJsonLoose(url: string): Promise<unknown> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      cache: 'no-store',
      mode: 'cors',
      credentials: 'omit',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as unknown;
  } finally {
    clearTimeout(timer);
  }
}

async function requestTranslation(text: string): Promise<string | null> {
  const known = glossaryTranslation(text);
  if (known) return known;
  const src = clampSource(text);
  try {
    const fr = await googleTranslate(src);
    if (fr && fr !== text) return polishTranslation(fr);
  } catch {
    /* on tente le service de secours */
  }
  try {
    const fr = await myMemoryTranslate(src);
    if (fr && fr !== text) return polishTranslation(fr);
  } catch {
    /* échec des deux services */
  }
  return null;
}

async function pump(): Promise<void> {
  if (working) return;
  working = true;
  try {
    while (queue.length > 0) {
      const item = queue.shift() as { text: string; resolve: (value: string | null) => void };
      const wait = REQUEST_GAP_MS - (Date.now() - lastRequestAt);
      if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
      lastRequestAt = Date.now();
      let fr: string | null = null;
      try {
        fr = await requestTranslation(item.text);
      } catch {
        fr = null;
      }
      if (fr) {
        const c = loadCache();
        c[item.text] = fr;
        failedAt.delete(item.text);
        saveCache();
        notify();
      } else {
        failedAt.set(item.text, Date.now());
      }
      pending.delete(item.text);
      item.resolve(fr);
    }
  } finally {
    working = false;
  }
}

/**
 * Demande la traduction d'un texte (mise en file, jamais bloquante).
 * Résout avec null si le texte n'a pas besoin d'être traduit ou si les services échouent.
 */
export function translateText(text: string | null | undefined): Promise<string | null> {
  if (!text) return Promise.resolve(null);
  const src = cleanText(text);
  if (!needsTranslation(src)) return Promise.resolve(null);
  const cached = getCachedTranslation(src);
  if (cached) return Promise.resolve(cached);
  const known = glossaryTranslation(src);
  if (known) {
    const c = loadCache();
    c[src] = known;
    saveCache();
    return Promise.resolve(known);
  }
  const failAt = failedAt.get(src);
  if (failAt && Date.now() - failAt < FAIL_TTL_MS) return Promise.resolve(null);
  const inFlight = pending.get(src);
  if (inFlight) return inFlight;
  const promise = new Promise<string | null>((resolve) => {
    queue.push({ text: src, resolve });
    void pump();
  });
  pending.set(src, promise);
  return promise;
}
