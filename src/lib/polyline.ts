/** Encodage polyligne compact pour les contours des oblasts.
 *  Alphabet URL-safe (A-Z a-z 0-9 - _) : aucun caractère à échapper.
 *  Chaque anneau est une suite de couples (lon, lat) en degrés. */

export type EncodedPolygon = string[];
/** Code ISO → polygones → anneaux (extérieur puis trous éventuels). */
export type EncodedShapes = Record<string, EncodedPolygon[]>;

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const LOOKUP: Record<string, number> = {};
for (let i = 0; i < ALPHABET.length; i++) LOOKUP[ALPHABET[i]] = i;

/** Décode un anneau en couples [lon, lat]. */
export function decodePolyline(encoded: string, precision = 5): Array<[number, number]> {
  const factor = 10 ** precision;
  const out: Array<[number, number]> = [];
  let i = 0;
  let x = 0;
  let y = 0;
  const nextDelta = (): number => {
    let result = 0;
    let shift = 0;
    let b: number;
    do {
      b = LOOKUP[encoded[i++]] ?? 0;
      result |= (b & 31) << shift;
      shift += 5;
    } while (b >= 32 && i < encoded.length);
    return result & 1 ? ~(result >> 1) : result >> 1;
  };
  while (i < encoded.length) {
    x += nextDelta();
    y += nextDelta();
    out.push([x / factor, y / factor]);
  }
  return out;
}

/** Reconstruit une FeatureCollection GeoJSON (MultiPolygon) à partir des contours compacts. */
export function shapesToGeoJson(shapes: EncodedShapes, precision = 3): GeoJSON.FeatureCollection {
  const features: GeoJSON.Feature[] = [];
  for (const [iso, polygons] of Object.entries(shapes)) {
    const coordinates = polygons.map((rings) => rings.map((ring) => decodePolyline(ring, precision)));
    features.push({
      type: 'Feature',
      properties: { iso },
      geometry: { type: 'MultiPolygon', coordinates },
    });
  }
  return { type: 'FeatureCollection', features };
}
