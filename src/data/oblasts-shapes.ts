// Fichier généré par scripts/encode-oblasts.mjs — ne pas modifier à la main.
// Contours des 27 unités administratives (geoBoundaries ADM1, simplifiés) :
// code ISO 3166-2 → polygones → anneaux encodés en polylignes (précision 3).
import type { EncodedShapes } from '../lib/polyline';
import { PART1 } from './oblasts/part1';
import { PART2 } from './oblasts/part2';
import { PART3 } from './oblasts/part3';
import { PART4 } from './oblasts/part4';

export const OBLAST_SHAPES: EncodedShapes = {
  ...PART1,
  ...PART2,
  ...PART3,
  ...PART4,
};
