// Génère les icônes PNG de la PWA à partir d'un SVG (sharp).
// Usage : npm run icons  (aussi lancé automatiquement avant chaque build)
import sharp from 'sharp';
import { mkdirSync, writeFileSync } from 'node:fs';

const out = 'public/icons';
mkdirSync(out, { recursive: true });

// Delta-wing / drone stylisé dans un réticule radar, sur fond nuit.
const mark = (pad = 0) => `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <radialGradient id="bg" cx="50%" cy="38%" r="75%">
      <stop offset="0%" stop-color="#16233b"/>
      <stop offset="55%" stop-color="#0d1627"/>
      <stop offset="100%" stop-color="#070b13"/>
    </radialGradient>
    <linearGradient id="amber" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#ffd166"/>
      <stop offset="100%" stop-color="#ff9f1c"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" rx="${pad ? 0 : 112}" fill="url(#bg)"/>
  <g transform="translate(256 256) scale(${pad ? 0.82 : 1}) translate(-256 -256)">
    <circle cx="256" cy="256" r="176" fill="none" stroke="#ffffff" stroke-opacity="0.07" stroke-width="3"/>
    <circle cx="256" cy="256" r="120" fill="none" stroke="#ffffff" stroke-opacity="0.09" stroke-width="3"/>
    <circle cx="256" cy="256" r="64" fill="none" stroke="#ffffff" stroke-opacity="0.11" stroke-width="3"/>
    <path d="M256 80 V112 M256 400 V432 M80 256 H112 M400 256 H432" stroke="#ffffff" stroke-opacity="0.22" stroke-width="6" stroke-linecap="round"/>
    <!-- aile delta -->
    <path d="M256 118 L352 348 L256 306 L160 348 Z" fill="url(#amber)"/>
    <path d="M256 118 L256 306" stroke="#0a0f1a" stroke-opacity="0.35" stroke-width="6" stroke-linejoin="round"/>
    <circle cx="256" cy="256" r="14" fill="#0a0f1a"/>
    <circle cx="256" cy="256" r="6" fill="#ffe3a3"/>
  </g>
</svg>`;

writeFileSync(`${out}/favicon.svg`, mark(0));

const targets = [
  { file: 'icon-192.png', size: 192, maskable: false },
  { file: 'icon-512.png', size: 512, maskable: false },
  { file: 'icon-maskable-512.png', size: 512, maskable: true },
  { file: 'apple-touch-icon.png', size: 180, maskable: true },
];

for (const t of targets) {
  // maskable / apple : fond plein bord à bord, symbole réduit dans la zone sûre
  const svg = t.maskable
    ? mark(1).replace('<rect width="512" height="512" rx="0"', '<rect width="512" height="512" rx="0"')
    : mark(0);
  await sharp(Buffer.from(svg)).resize(t.size, t.size).png().toFile(`${out}/${t.file}`);
  console.log('ok', t.file);
}
