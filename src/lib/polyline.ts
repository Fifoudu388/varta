/** Encodage polyligne (format Google) pour des contours compacts.
 *  Chaque anneau est une suite de couples (lon, lat) en degrés. */

export type EncodedPolygon = string[];
/** Code ISO → polygones → anneaux (extérieur puis trous éventuels). */
export type EncodedShapes = Record<string, EncodedPolygon[]>;

/** Décode une polyligne en couples [lon, lat]. */
export function decodePolyline(encoded: string, precision = 5): Array<[number, number]> {
  const factor = 10 ** precision;
  const out: Array<[number, number]> = [];
  let i = 0;
  let x = 0;
  let y = 0;
  while (i < encoded.length) {
    let shift = 0;
    let result = 0;
    let byte: number;
    do {
      byte = encoded.charCodeAt(i++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20 && i < encoded.length);
    x += result & 1 ? ~(result >> 1) : result >> 1;

    shift = 0;
    result = 0;
    do {
      byte = encoded.charCodeAt(i++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20 && i < encoded.length);
    y += result & 1 ? ~(result >> 1) : result >> 1;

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
