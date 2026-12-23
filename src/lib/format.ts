/** Formatage (français) : durées, heures, temps relatif, caps, translittération. */

const pad = (n: number) => String(n).padStart(2, '0');

/** « 14:05 » ou « 14:05:22 » dans le fuseau local de l'appareil. */
export function fmtClock(ts: number, withSeconds = false): string {
  const d = new Date(ts);
  return withSeconds
    ? `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
    : `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** « 2 h 07 » / « 18 min » / « 42 s » — durée compacte et lisible. */
export function fmtDuration(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const rm = m % 60;
  if (h < 24) return `${h} h ${pad(rm)}`;
  const d = Math.floor(h / 24);
  return `${d} j ${h % 24} h`;
}

/** « à l'instant », « il y a 12 s », « il y a 4 min », « il y a 1 h 05 ». */
export function fmtAgo(ts: number, now: number): string {
  const diff = now - ts;
  if (diff < 5000) return "à l'instant";
  if (diff < 60000) return `il y a ${Math.floor(diff / 1000)} s`;
  if (diff < 3600000) return `il y a ${Math.floor(diff / 60000)} min`;
  const h = Math.floor(diff / 3600000);
  if (h < 24) return `il y a ${h} h ${pad(Math.floor((diff % 3600000) / 60000))}`;
  return `il y a ${Math.floor(h / 24)} j`;
}

const CARDINALS = ['nord', 'nord-est', 'est', 'sud-est', 'sud', 'sud-ouest', 'ouest', 'nord-ouest'];

/** Cap en degrés (0 = nord, sens horaire) → « ouest » + degrés arrondis. */
export function headingLabel(heading: number): { cardinal: string; degrees: number } {
  const degrees = Math.round(((heading % 360) + 360) % 360);
  const idx = Math.round(degrees / 45) % 8;
  return { cardinal: CARDINALS[idx], degrees };
}

const TRANSLIT: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'h', ґ: 'g', д: 'd', е: 'e', є: 'ie', ж: 'zh', з: 'z', и: 'y', і: 'i',
  ї: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u',
  ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ь: '', ю: 'iu', я: 'ia', "'": '', '’': '', 'ʼ': '', '`': '',
};

/** Translittération ukrainienne → latin (officielle, simplifiée). Les autres caractères sont conservés. */
export function translitUk(input: string): string {
  const src = input.trim();
  if (!src) return '';
  const lower = src.toLowerCase();
  let out = '';
  let wordStart = true;
  for (let i = 0; i < lower.length; i++) {
    const ch = lower[i];
    const next = lower[i + 1];
    let latin: string | undefined;
    if (ch === 'з' && next === 'г') {
      latin = 'zgh';
      i++;
    } else if (wordStart && ch === 'є') latin = 'ye';
    else if (wordStart && ch === 'ї') latin = 'yi';
    else if (wordStart && ch === 'й') latin = 'y';
    else if (wordStart && ch === 'ю') latin = 'yu';
    else if (wordStart && ch === 'я') latin = 'ya';
    else latin = TRANSLIT[ch];

    if (latin === undefined) {
      out += src[i];
      wordStart = /[\s(«»"\-–—/]/.test(ch);
    } else {
      out += latin;
      wordStart = /\s/.test(ch) || ch === '-';
    }
  }
  return out.charAt(0).toUpperCase() + out.slice(1);
}

/** Pluralisation simple : n = 1 → singulier, sinon « s » (0 et 1 en français : 0 objet). */
export function plural(n: number, singular: string, pluralForm = `${singular}s`): string {
  return n <= 1 ? singular : pluralForm;
}
