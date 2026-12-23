// Encode les contours des oblasts (source : src/data/ukraine-oblasts.json, non versionné)
// en polylignes compactes (précision 3 décimales, ~110 m) — voir src/lib/polyline.ts.
// Usage : node scripts/encode-oblasts.mjs   (ou npm run shapes)
import { readFileSync, writeFileSync } from 'node:fs';

const SRC = 'src/data/ukraine-oblasts.json';
const OUT = 'src/data/oblasts-shapes.ts';
const PRECISION = 3;
const TOLERANCE = 0.008; // degrés (~800 m) : simplification Douglas-Peucker

const geo = JSON.parse(readFileSync(SRC, 'utf8'));

function encodeRing(ring, precision) {
  const f = 10 ** precision;
  let out = '';
  let px = 0;
  let py = 0;
  for (const [lon, lat] of ring) {
    const ix = Math.round(lon * f);
    const iy = Math.round(lat * f);
    for (const d of [ix - px, iy - py]) {
      let v = d < 0 ? (~d << 1) | 0 : d << 1;
      while (v >= 32) {
        out += String.fromCharCode((32 | (v & 31)) + 63);
        v >>>= 5;
      }
      out += String.fromCharCode(v + 63);
    }
    px = ix;
    py = iy;
  }
  return out;
}

/** Ramène une suite de points à DP(tol) ; conserve au moins 4 points par anneau. */
function simplify(ring, tol) {
  if (ring.length < 8) return ring;
  const keep = new Uint8Array(ring.length);
  keep[0] = keep[ring.length - 1] = 1;
  const stack = [[0, ring.length - 1]];
  const tol2 = tol * tol;
  while (stack.length > 0) {
    const [a, b] = stack.pop();
    const ax = ring[a][0];
    const ay = ring[a][1];
    const dx = ring[b][0] - ax;
    const dy = ring[b][1] - ay;
    const l2 = dx * dx + dy * dy;
    let maxD = 0;
    let maxI = -1;
    for (let i = a + 1; i < b; i++) {
      const px = ring[i][0] - ax;
      const py = ring[i][1] - ay;
      let t = l2 === 0 ? 0 : (px * dx + py * dy) / l2;
      t = Math.max(0, Math.min(1, t));
      const d = (px - t * dx) ** 2 + (py - t * dy) ** 2;
      if (d > maxD) {
        maxD = d;
        maxI = i;
      }
    }
    if (maxD > tol2 && maxI > 0) {
      keep[maxI] = 1;
      stack.push([a, maxI], [maxI, b]);
    }
  }
  return ring.filter((_, i) => keep[i]);
}

const shapes = {};
let points = 0;
for (const f of geo.features) {
  const iso = f.properties.iso;
  const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
  shapes[iso] = polys.map((poly) =>
    poly.map((ring) => {
      const simplified = simplify(ring, TOLERANCE);
      points += simplified.length;
      return encodeRing(simplified, PRECISION);
    }),
  );
}

const sorted = Object.fromEntries(Object.entries(shapes).sort(([a], [b]) => a.localeCompare(b)));
// Un anneau encodé par ligne : diffs lisibles et fichiers faciles à relire.
const lines = Object.entries(sorted).map(([iso, polys]) => {
  const polyLines = polys.map((rings) => `      [${rings.map((r) => `'${r}'`).join(', ')}],`);
  return `  '${iso}': [\n${polyLines.join('\n')}\n  ],`;
});
const ts = `// Fichier généré par scripts/encode-oblasts.mjs — ne pas modifier à la main.
// Contours des 27 unités administratives (geoBoundaries ADM1, simplifiés) :
// code ISO 3166-2 → polygones → anneaux encodés en polylignes (précision ${PRECISION}).
import type { EncodedShapes } from '../lib/polyline';

export const OBLAST_SHAPES: EncodedShapes = {
${lines.join('\n')}
};
`;
writeFileSync(OUT, ts);
console.log(`ok ${OUT} : ${Object.keys(sorted).length} unités, ${points} points, ${ts.length} octets`);
