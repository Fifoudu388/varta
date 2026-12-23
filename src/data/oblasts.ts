/**
 * Les 27 unités administratives de niveau 1 de l'Ukraine (24 oblasts, Kyiv,
 * Sébastopol, Crimée), indexées par code ISO 3166-2 (UA-xx).
 * Les noms français sont ceux utilisés dans l'interface.
 */
export interface Oblast {
  iso: string;
  nameFr: string;
  shortFr: string;
  /** Noms ukrainiens tels que renvoyés par Neptun / Tryvoha (normalisés en minuscules). */
  uk: string[];
  /** Slugs Tryvoha / MegaNet. */
  slugs: string[];
  /** Nom anglais geoBoundaries. */
  shapeName: string;
}

export const OBLASTS: Oblast[] = [
  { iso: 'UA-05', nameFr: 'Oblast de Vinnytsia', shortFr: 'Vinnytsia', uk: ['вінницька область'], slugs: ['vinnicka-oblast'], shapeName: 'Vinnytsia Oblast' },
  { iso: 'UA-07', nameFr: 'Oblast de Volhynie', shortFr: 'Volhynie', uk: ['волинська область'], slugs: ['volinska-oblast'], shapeName: 'Volyn Oblast' },
  { iso: 'UA-12', nameFr: 'Oblast de Dnipropetrovsk', shortFr: 'Dnipropetrovsk', uk: ['дніпропетровська область'], slugs: ['dnipropetrovska', 'dnipropetrovska-oblast'], shapeName: 'Dnipropetrovsk Oblast' },
  { iso: 'UA-14', nameFr: 'Oblast de Donetsk', shortFr: 'Donetsk', uk: ['донецька область'], slugs: ['donecka-oblast'], shapeName: 'Donetsk Oblast' },
  { iso: 'UA-18', nameFr: 'Oblast de Jytomyr', shortFr: 'Jytomyr', uk: ['житомирська область'], slugs: ['zitomirska-oblast'], shapeName: 'Zhytomyr Oblast' },
  { iso: 'UA-21', nameFr: 'Oblast de Transcarpatie', shortFr: 'Transcarpatie', uk: ['закарпатська область'], slugs: ['zakarpatska-oblast'], shapeName: 'Zakarpattia Oblast' },
  { iso: 'UA-23', nameFr: 'Oblast de Zaporijjia', shortFr: 'Zaporijjia', uk: ['запорізька область'], slugs: ['zaporizka-oblast', 'm-zaporizzia-ta-zaporizka-teritorialna-gromada'], shapeName: 'Zaporizhia Oblast' },
  { iso: 'UA-26', nameFr: "Oblast d'Ivano-Frankivsk", shortFr: 'Ivano-Frankivsk', uk: ['івано-франківська область'], slugs: ['ivano-frankivska-oblast'], shapeName: 'Ivano-Frankivsk Oblast' },
  { iso: 'UA-30', nameFr: 'Kyiv (ville)', shortFr: 'Kyiv', uk: ['м. київ', 'київ'], slugs: ['kyiv', 'm-kyiv'], shapeName: 'Kyiv' },
  { iso: 'UA-32', nameFr: 'Oblast de Kyiv', shortFr: 'Oblast de Kyiv', uk: ['київська область'], slugs: ['kyivska', 'kyivska-oblast'], shapeName: 'Kyiv Oblast' },
  { iso: 'UA-35', nameFr: 'Oblast de Kirovohrad', shortFr: 'Kirovohrad', uk: ['кіровоградська область'], slugs: ['kirovogradska-oblast'], shapeName: 'Kirovohrad Oblast' },
  { iso: 'UA-40', nameFr: 'Sébastopol', shortFr: 'Sébastopol', uk: ['м. севастополь', 'севастополь'], slugs: ['sevastopol', 'm-sevastopol'], shapeName: 'Sevastopol' },
  { iso: 'UA-43', nameFr: 'République autonome de Crimée', shortFr: 'Crimée', uk: ['автономна республіка крим', 'республіка крим', 'крим'], slugs: ['krym', 'avtonomna-respublika-krym', 'respublika-krym', 'crimea'], shapeName: 'Autonomous Republic of Crimea' },
  { iso: 'UA-46', nameFr: 'Oblast de Lviv', shortFr: 'Lviv', uk: ['львівська область'], slugs: ['lvivska', 'lvivska-oblast'], shapeName: 'Lviv Oblast' },
  { iso: 'UA-48', nameFr: 'Oblast de Mykolaïv', shortFr: 'Mykolaïv', uk: ['миколаївська область'], slugs: ['mikolayivska-oblast', 'm-mikolayiv-ta-mikolayivska-teritorialna-gromada'], shapeName: 'Mykolaiv Oblast' },
  { iso: 'UA-51', nameFr: "Oblast d'Odessa", shortFr: 'Odessa', uk: ['одеська область'], slugs: ['odeska', 'odeska-oblast'], shapeName: 'Odessa Oblast' },
  { iso: 'UA-53', nameFr: 'Oblast de Poltava', shortFr: 'Poltava', uk: ['полтавська область'], slugs: ['poltavska-oblast'], shapeName: 'Poltava Oblast' },
  { iso: 'UA-56', nameFr: 'Oblast de Rivne', shortFr: 'Rivne', uk: ['рівненська область'], slugs: ['rivnenska-oblast'], shapeName: 'Rivne Oblast' },
  { iso: 'UA-59', nameFr: 'Oblast de Soumy', shortFr: 'Soumy', uk: ['сумська область'], slugs: ['sumska-oblast'], shapeName: 'Sumy Oblast' },
  { iso: 'UA-61', nameFr: 'Oblast de Ternopil', shortFr: 'Ternopil', uk: ['тернопільська область'], slugs: ['ternopilska-oblast'], shapeName: 'Ternopil Oblast' },
  { iso: 'UA-63', nameFr: 'Oblast de Kharkiv', shortFr: 'Kharkiv', uk: ['харківська область'], slugs: ['xarkivska-oblast', 'm-xarkiv-ta-xarkivska-teritorialna-gromada'], shapeName: 'Kharkiv Oblast' },
  { iso: 'UA-65', nameFr: 'Oblast de Kherson', shortFr: 'Kherson', uk: ['херсонська область'], slugs: ['xersonska-oblast'], shapeName: 'Kherson Oblast' },
  { iso: 'UA-68', nameFr: 'Oblast de Khmelnytskyï', shortFr: 'Khmelnytskyï', uk: ['хмельницька область'], slugs: ['xmelnycka-oblast'], shapeName: 'Khmelnytskyi Oblast' },
  { iso: 'UA-71', nameFr: 'Oblast de Tcherkassy', shortFr: 'Tcherkassy', uk: ['черкаська область'], slugs: ['cerkaska-oblast'], shapeName: 'Cherkasy Oblast' },
  { iso: 'UA-74', nameFr: 'Oblast de Tchernihiv', shortFr: 'Tchernihiv', uk: ['чернігівська область'], slugs: ['cernigivska-oblast'], shapeName: 'Chernihiv Oblast' },
  { iso: 'UA-77', nameFr: 'Oblast de Tchernivtsi', shortFr: 'Tchernivtsi', uk: ['чернівецька область'], slugs: ['cernivecka-oblast'], shapeName: 'Chernivtsi Oblast' },
];

const byIso = new Map<string, Oblast>();
const bySlug = new Map<string, Oblast>();
const byUk = new Map<string, Oblast>();

export function normText(s: string): string {
  return s
    .toLowerCase()
    .replace(/[’'`ʼ]/g, '')
    .replace(/\./g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

for (const o of OBLASTS) {
  byIso.set(o.iso, o);
  for (const s of o.slugs) bySlug.set(s, o);
  for (const u of o.uk) byUk.set(normText(u), o);
}

export function getOblast(iso: string | null | undefined): Oblast | undefined {
  return iso ? byIso.get(iso) : undefined;
}

/** Retrouve un oblast à partir d'un slug Tryvoha / MegaNet. */
export function oblastBySlug(slug: string | null | undefined): Oblast | undefined {
  if (!slug) return undefined;
  return bySlug.get(slug.toLowerCase());
}

/** Retrouve un oblast à partir d'un nom ukrainien (Neptun `region`, alertes…). */
export function oblastByUkName(name: string | null | undefined): Oblast | undefined {
  if (!name) return undefined;
  const n = normText(name);
  const exact = byUk.get(n);
  if (exact) return exact;
  // Repli : « Одеська обл.» ou variante avec « область » collée.
  if (n.endsWith(' область')) return byUk.get(n);
  for (const o of OBLASTS) {
    for (const u of o.uk) {
      if (n.startsWith(normText(u).replace(' область', '')) && normText(u).length > 5) return o;
    }
  }
  return undefined;
}

/** Nom français d'une chaîne de région ukrainienne (repli : translittération). */
export function regionNameFr(region: string | null | undefined, translit: (s: string) => string): string | undefined {
  if (!region) return undefined;
  const o = oblastByUkName(region);
  if (o) return o.nameFr;
  const t = translit(region).replace(/\s*область$/i, '').trim();
  return t ? `${t}` : undefined;
}
