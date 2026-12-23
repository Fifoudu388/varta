import { CITIES } from './cities';

/**
 * Localisation approximative des messages « explosions / interceptions ».
 *
 * Les chaînes Telegram citent souvent une ville (Київ, Харків, Одеса…) ou un
 * oblast (Вінниччина, Одеська область…). Si seul l'oblast est cité, on place
 * l'événement au centre de l'oblast (sa capitale administrative) et on le
 * signale comme approximatif. Aucune position n'est inventée.
 *
 * Les motifs sont comparés à un texte normalisé (minuscules, homoglyphes latins
 * remplacés, apostrophes retirées) : voir `normalizeForMatch`.
 */

export interface GeoPlace {
  /** Clé stable (code ISO pour un oblast, identifiant pour une ville). */
  key: string;
  /** Libellé français affiché. */
  place: string;
  lat: number;
  lon: number;
  pattern: RegExp;
}

const rx = (sources: string[]): RegExp => new RegExp(sources.join('|'), 'u');

/** Oblasts (et Crimée) : centre administratif + variantes de noms citées. */
const REGION_DEFS: Array<{ key: string; place: string; lat: number; lon: number; sources: string[] }> = [
  { key: 'UA-05', place: 'Oblast de Vinnytsia', lat: 49.2331, lon: 28.4682, sources: ['вінницька', 'вінниччин', 'вінничин', 'винницкая', 'винниччин'] },
  { key: 'UA-07', place: 'Oblast de Volhynie', lat: 50.7472, lon: 25.3424, sources: ['волинська', 'волинь', 'волині', 'волынская', 'волынь'] },
  { key: 'UA-12', place: 'Oblast de Dnipropetrovsk', lat: 48.4647, lon: 35.0462, sources: ['дніпропетровська', 'дніпропетровщин', 'дніпропетровськ', 'днепропетровская', 'днепропетровщин'] },
  { key: 'UA-14', place: 'Oblast de Donetsk', lat: 48.0159, lon: 37.8028, sources: ['донецька', 'донеччин', 'донеччині', 'донецкая', 'донетчин'] },
  { key: 'UA-18', place: 'Oblast de Jytomyr', lat: 50.2547, lon: 28.6587, sources: ['житомирська', 'житомирщин', 'житомирская', 'житомирщин'] },
  { key: 'UA-21', place: 'Oblast de Transcarpatie', lat: 48.6208, lon: 22.2947, sources: ['закарпатська', 'закарпаття', 'закарпатті', 'закарпат', 'закарпатская'] },
  { key: 'UA-23', place: 'Oblast de Zaporijjia', lat: 47.8388, lon: 35.1396, sources: ['запорізька', 'запорожская'] },
  { key: 'UA-26', place: "Oblast d'Ivano-Frankivsk", lat: 48.9226, lon: 24.7097, sources: ['івано-франківська', 'франківщин', 'прикарпат', 'ивано-франковская'] },
  { key: 'UA-32', place: 'Oblast de Kyiv', lat: 50.4501, lon: 30.5234, sources: ['київська', 'київщин', 'киевская', 'киевщин'] },
  { key: 'UA-35', place: 'Oblast de Kirovohrad', lat: 48.5079, lon: 32.2597, sources: ['кіровоградська', 'кіровоградщин', 'кропивниччин', 'кировоградская', 'кировоградщин'] },
  { key: 'UA-43', place: 'Crimée', lat: 44.9521, lon: 34.1024, sources: ['кримська', 'республіка крим', 'автономна республіка крим', 'крим', 'крым'] },
  { key: 'UA-46', place: 'Oblast de Lviv', lat: 49.8397, lon: 24.0297, sources: ['львівська', 'львівщин', 'львовская', 'львовщин'] },
  { key: 'UA-48', place: 'Oblast de Mykolaïv', lat: 46.975, lon: 31.9946, sources: ['миколаївська', 'миколаївщин', 'николаевская', 'николаевщин'] },
  { key: 'UA-51', place: "Oblast d'Odessa", lat: 46.4825, lon: 30.7233, sources: ['одеська', 'одещин', 'одесская', 'одесщин'] },
  { key: 'UA-53', place: 'Oblast de Poltava', lat: 49.5883, lon: 34.5514, sources: ['полтавська', 'полтавщин', 'полтавская', 'полтавщин'] },
  { key: 'UA-56', place: 'Oblast de Rivne', lat: 50.6199, lon: 26.2516, sources: ['рівненська', 'рівненщин', 'ровенская', 'ровенщин'] },
  { key: 'UA-59', place: 'Oblast de Soumy', lat: 50.9077, lon: 34.7981, sources: ['сумська', 'сумщин', 'сумская', 'сумщин'] },
  { key: 'UA-61', place: 'Oblast de Ternopil', lat: 49.5535, lon: 25.5948, sources: ['тернопільська', 'тернопільщин', 'тернопілля', 'тернопольская'] },
  { key: 'UA-63', place: 'Oblast de Kharkiv', lat: 49.9935, lon: 36.2304, sources: ['харківська', 'харківщин', 'харьковская', 'харьковщин'] },
  { key: 'UA-65', place: 'Oblast de Kherson', lat: 46.6354, lon: 32.6169, sources: ['херсонська', 'херсонщин', 'херсонская', 'херсонщин'] },
  { key: 'UA-68', place: 'Oblast de Khmelnytskyï', lat: 49.4223, lon: 26.9871, sources: ['хмельницька', 'хмельниччин', 'хмельницкая'] },
  { key: 'UA-71', place: 'Oblast de Tcherkassy', lat: 49.4444, lon: 32.0598, sources: ['черкаська', 'черкащин', 'черкасская', 'черкащин'] },
  { key: 'UA-74', place: 'Oblast de Tchernihiv', lat: 51.4982, lon: 31.2893, sources: ['чернігівська', 'чернігівщин', 'черниговская', 'черниговщин'] },
  { key: 'UA-77', place: 'Oblast de Tchernivtsi', lat: 48.2921, lon: 25.9358, sources: ['чернівецька', 'буковин', 'черновицкая'] },
];

/** Villes : coordonnées du centre-ville (degrés décimaux). */
const CITY_DEFS: Array<{ key: string; place: string; lat: number; lon: number; sources: string[] }> = [
  // Grandes villes déjà présentes dans src/lib/cities.ts.
  { key: 'kyiv', place: 'Kyiv', lat: 50.4501, lon: 30.5234, sources: ['ки[їє]в', 'киев'] },
  { key: 'kharkiv', place: 'Kharkiv', lat: 49.9935, lon: 36.2304, sources: ['харк[іо]в', 'харьков'] },
  { key: 'odesa', place: 'Odesa', lat: 46.4825, lon: 30.7233, sources: ['одес'] },
  { key: 'dnipro', place: 'Dnipro', lat: 48.4647, lon: 35.0462, sources: ['дніпр', 'днепр'] },
  { key: 'lviv', place: 'Lviv', lat: 49.8397, lon: 24.0297, sources: ['льв[іо]в'] },
  { key: 'zaporizhzhia', place: 'Zaporijjia', lat: 47.8388, lon: 35.1396, sources: ['запоріж', 'запорожь'] },
  { key: 'kryvyi-rih', place: 'Kryvyi Rih', lat: 47.9105, lon: 33.3919, sources: ['крив[а-яіїєґ]*\\s+р[іо]г', 'кривому\\s+розі', 'кривбас'] },
  { key: 'mykolaiv', place: 'Mykolaïv', lat: 46.975, lon: 31.9946, sources: ['микола[їє]в', 'николаев'] },
  { key: 'poltava', place: 'Poltava', lat: 49.5883, lon: 34.5514, sources: ['полтав'] },
  { key: 'tcherkassy', place: 'Tcherkassy', lat: 49.4444, lon: 32.0598, sources: ['черкас'] },
  { key: 'tchernihiv', place: 'Tchernihiv', lat: 51.4982, lon: 31.2893, sources: ['черніг[іо]в', 'чернигов'] },
  { key: 'soumy', place: 'Soumy', lat: 50.9077, lon: 34.7981, sources: ['суми', 'сумах', 'сумі', 'сумськ', 'сумы'] },
  { key: 'jytomyr', place: 'Jytomyr', lat: 50.2547, lon: 28.6587, sources: ['житомир'] },
  { key: 'vinnytsia', place: 'Vinnytsia', lat: 49.2331, lon: 28.4682, sources: ['вінниц', 'винниц'] },
  { key: 'khmelnytskyi', place: 'Khmelnytskyï', lat: 49.4223, lon: 26.9871, sources: ['хмельниц'] },
  { key: 'rivne', place: 'Rivne', lat: 50.6199, lon: 26.2516, sources: ['рівне', 'рівному', 'рівного', 'рівненськ'] },
  { key: 'ternopil', place: 'Ternopil', lat: 49.5535, lon: 25.5948, sources: ['тернопол'] },
  { key: 'ivano-frankivsk', place: 'Ivano-Frankivsk', lat: 48.9226, lon: 24.7097, sources: ['франківськ', 'франковск'] },
  { key: 'loutsk', place: 'Loutsk', lat: 50.7472, lon: 25.3424, sources: ['луцьк', 'луцк'] },
  { key: 'oujhorod', place: 'Oujhorod', lat: 48.6208, lon: 22.2947, sources: ['ужгород'] },
  { key: 'kropyvnytskyi', place: 'Kropyvnytskyï', lat: 48.5079, lon: 32.2597, sources: ['кропивницьк', 'кіровоград'] },
  { key: 'kherson', place: 'Kherson', lat: 46.6354, lon: 32.6169, sources: ['херсон'] },
  { key: 'donetsk', place: 'Donetsk', lat: 48.0159, lon: 37.8028, sources: ['донецьк'] },
  { key: 'luhansk', place: 'Luhansk', lat: 48.574, lon: 39.3078, sources: ['луганськ', 'луганск'] },
  { key: 'marioupol', place: 'Marioupol', lat: 47.0971, lon: 37.5433, sources: ['маріупол'] },
  { key: 'simferopol', place: 'Simferopol', lat: 44.9521, lon: 34.1024, sources: ['сіфіропол', 'симферопол'] },
  { key: 'sebastopol', place: 'Sébastopol', lat: 44.6166, lon: 33.5254, sources: ['севастопол'] },

  // autres localités fréquemment citées dans les messages.
  { key: 'bila-tserkva', place: 'Bila Tserkva', lat: 49.795, lon: 30.131, sources: ['біла\\s+церква', 'білій\\s+церкві', 'білої\\s+церкви', 'белая\\s+церковь'] },
  { key: 'brovary', place: 'Brovary', lat: 50.511, lon: 30.79, sources: ['бровар'] },
  { key: 'irpin', place: 'Irpin', lat: 50.522, lon: 30.251, sources: ['ірпін', 'ирпен'] },
  { key: 'bucha', place: 'Bucha', lat: 50.543, lon: 30.212, sources: ['буча', 'бучі', 'буче'] },
  { key: 'kramatorsk', place: 'Kramatorsk', lat: 48.723, lon: 37.556, sources: ['краматорськ'] },
  { key: 'sloviansk', place: 'Sloviansk', lat: 48.853, lon: 37.605, sources: ['слов.?янськ'] },
  { key: 'kostiantynivka', place: 'Kostiantynivka', lat: 48.529, lon: 37.716, sources: ['костянтинівк'] },
  { key: 'bakhmut', place: 'Bakhmut', lat: 48.595, lon: 37.999, sources: ['бахмут'] },
  { key: 'melitopol', place: 'Melitopol', lat: 46.849, lon: 35.365, sources: ['мелітопол'] },
  { key: 'berdiansk', place: 'Berdiansk', lat: 46.755, lon: 36.788, sources: ['бердянськ'] },
  { key: 'pavlohrad', place: 'Pavlohrad', lat: 48.529, lon: 35.87, sources: ['павлоград'] },
  { key: 'kamianske', place: 'Kamianske', lat: 48.511, lon: 34.617, sources: ['кам.?янськ'] },
  { key: 'nikopol', place: 'Nikopol', lat: 47.566, lon: 34.406, sources: ['нікопол'] },
  { key: 'kremenchuk', place: 'Kremenchuk', lat: 49.068, lon: 33.42, sources: ['кременчук'] },
  { key: 'uman', place: 'Uman', lat: 48.749, lon: 30.221, sources: ['умань', 'умані'] },
  { key: 'nizhyn', place: 'Nizhyn', lat: 51.048, lon: 31.886, sources: ['ніжин'] },
  { key: 'konotop', place: 'Konotop', lat: 51.237, lon: 33.203, sources: ['конотоп'] },
  { key: 'shostka', place: 'Shostka', lat: 51.866, lon: 33.47, sources: ['шостк'] },
  { key: 'izmail', place: 'Izmail', lat: 45.351, lon: 28.837, sources: ['ізмаїл'] },
  { key: 'chornomorsk', place: 'Chornomorsk', lat: 46.302, lon: 30.654, sources: ['чорноморськ'] },
  { key: 'ochakiv', place: 'Otchakiv', lat: 46.614, lon: 31.545, sources: ['очаків'] },
  { key: 'yuzhnoukrainsk', place: 'Youjnoukraïnsk', lat: 47.817, lon: 31.183, sources: ['южноукраїнськ'] },
  { key: 'voznesensk', place: 'Voznesensk', lat: 47.562, lon: 31.331, sources: ['вознесенськ'] },
  { key: 'nova-kakhovka', place: 'Nova Kakhovka', lat: 46.754, lon: 33.349, sources: ['нова\\s+каховк', 'новій\\s+каховці', 'нової\\s+каховки'] },
  { key: 'kakhovka', place: 'Kakhovka', lat: 46.812, lon: 33.486, sources: ['каховк'] },
  { key: 'enerhodar', place: 'Enerhodar', lat: 47.499, lon: 34.657, sources: ['енергодар'] },
  { key: 'tokmak', place: 'Tokmak', lat: 47.251, lon: 35.709, sources: ['токмак'] },
  { key: 'yalta', place: 'Yalta', lat: 44.495, lon: 34.166, sources: ['ялт'] },
  { key: 'dzhankoi', place: 'Dzhankoï', lat: 45.709, lon: 34.394, sources: ['джанкой'] },
  { key: 'kerch', place: 'Kerch', lat: 45.354, lon: 36.467, sources: ['керч'] },
  { key: 'feodosia', place: 'Théodosie', lat: 45.032, lon: 35.382, sources: ['феодос'] },
  { key: 'yevpatoria', place: 'Yevpatoria', lat: 45.19, lon: 33.367, sources: ['євпатор'] },
  { key: 'horlivka', place: 'Horlivka', lat: 48.303, lon: 38.007, sources: ['горлівк'] },
  { key: 'makiivka', place: 'Makiivka', lat: 48.048, lon: 37.961, sources: ['макіївк'] },
  { key: 'sievierodonetsk', place: 'Sievierodonetsk', lat: 48.948, lon: 38.492, sources: ['сєвєродонецьк', 'северодонецк'] },
  { key: 'lysychansk', place: 'Lysytchansk', lat: 48.905, lon: 38.442, sources: ['лисичанськ'] },
  { key: 'alchevsk', place: 'Altchevsk', lat: 48.475, lon: 38.797, sources: ['алчевськ'] },
  { key: 'myrhorod', place: 'Myrhorod', lat: 49.969, lon: 33.608, sources: ['миргород'] },
  { key: 'lubny', place: 'Lubny', lat: 50.018, lon: 33.0, sources: ['лубни', 'лубнах'] },
  { key: 'smila', place: 'Smila', lat: 49.222, lon: 31.887, sources: ['сміл'] },
  { key: 'pervomaisk', place: 'Pervomaïsk', lat: 48.045, lon: 30.851, sources: ['первомайськ'] },
  { key: 'pokrovsk', place: 'Pokrovsk', lat: 48.281, lon: 37.176, sources: ['покровськ'] },
  { key: 'kupiansk', place: 'Koupiansk', lat: 49.71, lon: 37.615, sources: ['куп.?янськ'] },
  { key: 'vovchansk', place: 'Vovtchansk', lat: 50.29, lon: 36.946, sources: ['вовчанськ'] },
  { key: 'chuhuiv', place: 'Tchouhouïv', lat: 49.837, lon: 36.686, sources: ['чугуїв'] },
  { key: 'balakliia', place: 'Balakliia', lat: 49.463, lon: 36.86, sources: ['балаклі'] },
  { key: 'izium', place: 'Izium', lat: 49.208, lon: 37.256, sources: ['ізюм', 'изюм'] },
  { key: 'lozova', place: 'Lozova', lat: 48.889, lon: 36.317, sources: ['лозов'] },
  { key: 'fastiv', place: 'Fastiv', lat: 50.077, lon: 29.918, sources: ['фастів'] },
  { key: 'vasylkiv', place: 'Vasylkiv', lat: 50.186, lon: 30.316, sources: ['васильків'] },
  { key: 'boryspil', place: 'Boryspil', lat: 50.353, lon: 30.955, sources: ['бориспіл'] },
  { key: 'romny', place: 'Romny', lat: 50.751, lon: 33.474, sources: ['ромни', 'ромнах'] },
  { key: 'okhtyrka', place: 'Okhtyrka', lat: 50.31, lon: 34.899, sources: ['охтирк'] },
  { key: 'hlukhiv', place: 'Hloukhiv', lat: 51.678, lon: 33.911, sources: ['глухів'] },
  { key: 'koriukivka', place: 'Korioukivka', lat: 51.768, lon: 32.258, sources: ['корюківк'] },
  { key: 'novhorod-siverskyi', place: 'Novhorod-Siverskyï', lat: 52.006, lon: 33.261, sources: ['новгород-сіверськ'] },
  { key: 'berdychiv', place: 'Berdytchiv', lat: 49.899, lon: 28.596, sources: ['бердичів'] },
  { key: 'korosten', place: 'Korosten', lat: 50.951, lon: 28.638, sources: ['коростень', 'коростені'] },
  { key: 'kovel', place: 'Kovel', lat: 51.215, lon: 24.709, sources: ['ковель', 'ковелі'] },
  { key: 'drohobych', place: 'Drohobytch', lat: 49.35, lon: 23.506, sources: ['дрогобич'] },
  { key: 'mukachevo', place: 'Moukatchevo', lat: 48.441, lon: 22.716, sources: ['мукачев'] },
  { key: 'kalush', place: 'Kalouch', lat: 49.024, lon: 24.366, sources: ['калуш'] },
  { key: 'kamianets-podilskyi', place: "Kamianets-Podilskyï", lat: 48.684, lon: 26.585, sources: ['кам.?янець-подільськ'] },
  { key: 'chortkiv', place: 'Tchortkiv', lat: 49.017, lon: 25.798, sources: ['чортків'] },
  { key: 'zolotonosha', place: 'Zolotonocha', lat: 49.668, lon: 32.04, sources: ['золотонош'] },
  { key: 'bilhorod-dnistrovskyi', place: 'Bilhorod-Dnistrovskyï', lat: 46.187, lon: 30.345, sources: ['білгород-дністровськ'] },
  { key: 'podilsk', place: 'Podilsk', lat: 47.752, lon: 29.535, sources: ['подільськ'] },
  { key: 'orikhiv', place: 'Orikhiv', lat: 47.568, lon: 35.786, sources: ['оріхів', 'орехов'] },
  { key: 'huliaipole', place: 'Houlyaïpole', lat: 47.663, lon: 36.263, sources: ['гуляйпол'] },
  { key: 'vasylivka', place: 'Vasylivka', lat: 47.436, lon: 35.281, sources: ['василівк'] },
  { key: 'beryslav', place: 'Beryslav', lat: 46.838, lon: 33.425, sources: ['берислав'] },
  { key: 'oleshky', place: 'Olechky', lat: 46.625, lon: 32.727, sources: ['олешк'] },
  { key: 'hola-prystan', place: 'Hola Prystan', lat: 46.527, lon: 32.526, sources: ['гола\\s+пристан'] },
  { key: 'chasiv-yar', place: 'Tchasiv Yar', lat: 48.59, lon: 37.836, sources: ['часів\\s+яр'] },
  { key: 'toretsk', place: 'Toretsk', lat: 48.399, lon: 37.848, sources: ['торецьк'] },
  { key: 'avdiivka', place: 'Avdiïvka', lat: 48.139, lon: 37.745, sources: ['авдіївк'] },
  { key: 'myrnohrad', place: 'Myrnohrad', lat: 48.298, lon: 37.265, sources: ['мирноград'] },
  { key: 'selydove', place: 'Selydove', lat: 48.148, lon: 37.303, sources: ['селидов'] },
  { key: 'kurakhove', place: 'Kourakhove', lat: 47.985, lon: 37.278, sources: ['курахов'] },
  { key: 'vuhledar', place: 'Vouhledar', lat: 47.782, lon: 37.253, sources: ['вугледар'] },
  { key: 'synelnykove', place: 'Synelnykove', lat: 48.318, lon: 35.512, sources: ['синельников'] },
];

export const REGION_PLACES: GeoPlace[] = REGION_DEFS.map((r) => ({
  key: r.key,
  place: r.place,
  lat: r.lat,
  lon: r.lon,
  pattern: rx(r.sources),
}));

/** Villes déjà affichées sur la carte (src/lib/cities.ts) : on réutilise leurs coordonnées. */
const FROM_CITIES: Record<string, string> = {
  kyiv: 'Kyiv',
  kharkiv: 'Kharkiv',
  odesa: 'Odesa',
  dnipro: 'Dnipro',
  lviv: 'Lviv',
  zaporizhzhia: 'Zaporizhzhia',
  'kryvyi-rih': 'Kryvyi Rih',
  mykolaiv: 'Mykolaiv',
  poltava: 'Poltava',
  tcherkassy: 'Tcherkassy',
  tchernihiv: 'Tchernihiv',
  soumy: 'Soumy',
  jytomyr: 'Jytomyr',
  vinnytsia: 'Vinnytsia',
  khmelnytskyi: 'Khmelnytskyï',
  rivne: 'Rivne',
  ternopil: 'Ternopil',
  'ivano-frankivsk': 'Ivano-Frankivsk',
  loutsk: 'Loutsk',
  oujhorod: 'Oujhorod',
  kropyvnytskyi: 'Kropyvnytskyï',
  kherson: 'Kherson',
  donetsk: 'Donetsk',
  luhansk: 'Luhansk',
  marioupol: 'Marioupol',
  simferopol: 'Simferopol',
  sebastopol: 'Sébastopol',
};
const CITY_COORDS = new Map(CITIES.map((c) => [c.name, c]));

export const CITY_PLACES: GeoPlace[] = CITY_DEFS.map((c) => {
  const known = CITY_COORDS.get(FROM_CITIES[c.key] ?? '');
  return {
    key: c.key,
    place: c.place,
    lat: known?.lat ?? c.lat,
    lon: known?.lon ?? c.lon,
    pattern: rx(c.sources),
  };
});
