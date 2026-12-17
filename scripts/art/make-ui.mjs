#!/usr/bin/env node
/**
 * Draws the menu kit as SVG (ornate dark teal and gold frames, gem cursor, logo, title backdrop) and rasterizes it to
 * public/art/ui/*.png. Deterministic and free: image models are poor at clean 9-slice frames.
 *   node scripts/art/make-ui.mjs
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import sharp from 'sharp';

const GOLD = '#d8b765', GOLD_L = '#f3dc9a', GOLD_D = '#8a6a2c', TEAL = '#0f3b3f', TEAL_D = '#0a2428', TEAL_L = '#1b5a5f';
const defs = `<defs>
  <linearGradient id="fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b5a5f"/><stop offset="1" stop-color="#0a2a2e"/></linearGradient>
  <linearGradient id="fillh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2c8a8a"/><stop offset="1" stop-color="#145357"/></linearGradient>
  <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${GOLD_L}"/><stop offset=".5" stop-color="${GOLD}"/><stop offset="1" stop-color="${GOLD_D}"/></linearGradient>
  <radialGradient id="gem" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#e6d6ff"/><stop offset=".45" stop-color="#7a63e0"/><stop offset="1" stop-color="#2a1d78"/></radialGradient>
  <radialGradient id="glow"><stop offset="0" stop-color="${GOLD_L}" stop-opacity=".55"/><stop offset="1" stop-color="${GOLD_L}" stop-opacity="0"/></radialGradient>
</defs>`;

/** A corner flourish at (x, y), mirrored by sx, sy. */
const corner = (x, y, sx, sy) => `<g transform="translate(${x} ${y}) scale(${sx} ${sy})">
  <path d="M0 22 Q0 0 22 0" fill="none" stroke="url(#gold)" stroke-width="3"/>
  <path d="M6 30 Q6 6 30 6" fill="none" stroke="url(#gold)" stroke-width="1.5"/>
  <path d="M10 10 L18 10 L10 18 Z" fill="url(#gold)"/>
  <circle cx="4" cy="4" r="3.2" fill="url(#gem)" stroke="${GOLD}" stroke-width="1"/></g>`;

function frame(w, h, { r = 12, hi = false, flourish = true, inset = 7 } = {}) {
  const f = hi ? 'url(#fillh)' : 'url(#fill)';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${defs}
  <rect x="1.5" y="1.5" width="${w - 3}" height="${h - 3}" rx="${r}" fill="${f}" stroke="url(#gold)" stroke-width="3"/>
  <rect x="${inset}" y="${inset}" width="${w - 2 * inset}" height="${h - 2 * inset}" rx="${Math.max(2, r - 5)}" fill="none" stroke="${GOLD}" stroke-opacity=".6" stroke-width="1.2"/>
  ${flourish ? corner(3, 3, 1, 1) + corner(w - 3, 3, -1, 1) + corner(3, h - 3, 1, -1) + corner(w - 3, h - 3, -1, -1) : ''}
  </svg>`;
}

const gemCursor = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96">${defs}
  <circle cx="48" cy="48" r="46" fill="url(#glow)"/>
  <path d="M48 6 L88 48 L48 90 L8 48 Z" fill="url(#gold)" stroke="${GOLD_D}" stroke-width="2"/>
  <path d="M48 20 L76 48 L48 76 L20 48 Z" fill="url(#gem)" stroke="${GOLD_L}" stroke-width="2"/>
  <path d="M48 20 L62 48 L48 76 L34 48 Z" fill="#fff" fill-opacity=".18"/><path d="M48 20 L76 48 L48 48 Z" fill="#fff" fill-opacity=".22"/></svg>`;

const divider = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="40" viewBox="0 0 640 40">${defs}
  <path d="M10 20 H290 M350 20 H630" stroke="url(#gold)" stroke-width="2"/><path d="M40 14 H270 M370 14 H600" stroke="${GOLD}" stroke-opacity=".4" stroke-width="1"/>
  <path d="M320 4 L338 20 L320 36 L302 20 Z" fill="url(#gem)" stroke="url(#gold)" stroke-width="2"/>
  <circle cx="292" cy="20" r="4" fill="url(#gold)"/><circle cx="348" cy="20" r="4" fill="url(#gold)"/></svg>`;

const logo = `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="400" viewBox="0 0 1280 400">${defs}
  <g transform="translate(640 92)"><path d="M-110 70 L-130 -30 L-60 20 L0 -60 L60 20 L130 -30 L110 70 Z" fill="url(#gold)" stroke="${GOLD_D}" stroke-width="4"/>
   <path d="M-6 -56 L8 -10 L-4 14 L10 40 L0 70" fill="none" stroke="#0a2428" stroke-width="5"/>
   <circle cx="0" cy="-66" r="9" fill="url(#gem)" stroke="${GOLD_L}" stroke-width="2"/><circle cx="-130" cy="-34" r="8" fill="url(#gem)"/><circle cx="130" cy="-34" r="8" fill="url(#gem)"/></g>
  <text x="640" y="272" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="112" font-weight="bold" letter-spacing="10" fill="#0a2428" stroke="#0a2428" stroke-width="14" stroke-linejoin="round">SHATTERED CROWN</text>
  <text x="640" y="272" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="112" font-weight="bold" letter-spacing="10" fill="url(#gold)" stroke="${GOLD_D}" stroke-width="2">SHATTERED CROWN</text>
  <path d="M240 320 H540 M740 320 H1040" stroke="url(#gold)" stroke-width="3"/><path d="M640 300 L656 320 L640 340 L624 320 Z" fill="url(#gem)" stroke="url(#gold)" stroke-width="2"/></svg>`;

// Title backdrop: dusk sky, far hills, river, castle silhouette and a broken crown monument on a rise.
const stars = [...Array(90)].map((_, i) => `<circle cx="${(i * 193) % 1600}" cy="${(i * 71) % 380}" r="${0.6 + (i % 3) * 0.5}" fill="#fff" opacity="${0.3 + (i % 5) * 0.12}"/>`).join('');
const bg = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900" viewBox="0 0 1600 900">
  <defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#071c22"/><stop offset=".5" stop-color="#0f4a50"/><stop offset=".78" stop-color="#d79a54"/><stop offset="1" stop-color="#f2c77a"/></linearGradient>
  <radialGradient id="sun" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffe9b0"/><stop offset="1" stop-color="#ffe9b0" stop-opacity="0"/></radialGradient>
  <linearGradient id="riv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8b86a"/><stop offset="1" stop-color="#1b5a5f"/></linearGradient></defs>
  <rect width="1600" height="900" fill="url(#sky)"/>${stars}<circle cx="1180" cy="560" r="260" fill="url(#sun)"/>
  <path d="M0 560 Q200 470 420 540 T820 520 T1240 530 T1600 500 V900 H0Z" fill="#2c4a52"/>
  <path d="M0 620 Q260 540 520 610 T1040 600 T1600 580 V900 H0Z" fill="#1d3a40"/>
  <g fill="#102a30"><path d="M1240 560 V470 H1262 V440 L1276 420 L1290 440 V470 H1330 V430 H1344 V410 L1358 392 L1372 410 V430 H1390 V560Z"/><rect x="1300" y="500" width="14" height="60" fill="#0a1d22"/></g>
  <path d="M700 900 Q760 740 640 640 Q560 590 700 560 Q860 540 900 620 Q960 740 980 900Z" fill="url(#riv)" opacity=".55"/>
  <path d="M0 760 Q300 700 560 770 T1100 790 T1600 740 V900 H0Z" fill="#0b2127"/>
  <g transform="translate(470 560)"><path d="M-70 120 Q-60 20 0 0 Q60 20 70 120Z" fill="#0a1d22"/>
   <path d="M-60 0 L-80 -90 L-30 -40 L0 -120 L30 -40 L80 -90 L60 0 Z" fill="#d8b765" stroke="#8a6a2c" stroke-width="4"/><path d="M-4 -118 L10 -70 L-6 -40 L8 -10 L0 0" stroke="#0a2428" stroke-width="6" fill="none"/>
   <circle cx="0" cy="-128" r="9" fill="#7a63e0"/></g>
  <rect width="1600" height="900" fill="#000" opacity=".12"/></svg>`;

const kit = {
  'panel': frame(192, 192), 'panel-wide': frame(768, 240, { r: 22, inset: 11 }), 'button': frame(384, 96, { r: 46, flourish: false, inset: 5 }),
  'button-hover': frame(384, 96, { r: 46, hi: true, flourish: false, inset: 5 }), 'portrait-card': frame(512, 256, { r: 14 }),
  'cursor': gemCursor, 'tab': frame(320, 100, { r: 18, flourish: false, inset: 5 }), 'divider': divider,
  'dialogue-box': frame(1024, 256, { r: 18, inset: 9 }), 'gauge': frame(512, 48, { r: 24, flourish: false, inset: 4 }),
  'title-logo': logo, 'bg-title': bg,
};
mkdirSync('public/art/ui', { recursive: true });
for (const [id, svg] of Object.entries(kit)) await sharp(Buffer.from(svg)).png().toFile(`public/art/ui/${id}.png`);

const manifest = JSON.parse(readFileSync('art/manifest.json', 'utf8'));
for (const e of manifest) if (e.mode === 'svg' && kit[e.id.replace(/^ui-/, '')]) e.status = 'done';
writeFileSync('art/manifest.json', JSON.stringify(manifest, null, 1) + '\n');
console.log('menu kit:', Object.keys(kit).length, 'files');
