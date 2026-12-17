#!/usr/bin/env node
/**
 * Turns raw generations (art/raw/<id>.png) into game-ready files under public/art/ and writes
 * public/art/index.json, the list of files the game may load.
 *   node scripts/art/process.mjs
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname } from 'node:path';
import sharp from 'sharp';

const manifest = JSON.parse(readFileSync('art/manifest.json', 'utf8'));
const OUT = 'public/art';
const have = { items: {}, icons: {}, classes: {}, portraits: {}, busts: {}, monsters: {}, sprites: {}, ui: {}, maps: {}, backdrops: {} };

/** Flood-fill the flat background from the borders to transparent, then feather the edge by a pixel. */
async function keyOut(buf, bg) {
  const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const c = bg === 'magenta' ? [255, 0, 255] : [data[0], data[1], data[2]];
  const tol = bg === 'magenta' ? 90 : 26;
  const near = (i) => Math.abs(data[i] - c[0]) + Math.abs(data[i + 1] - c[1]) + Math.abs(data[i + 2] - c[2]) < tol * 3 / 1.5;
  const seen = new Uint8Array(w * h);
  const stack = [];
  const push = (x, y) => { const p = y * w + x; if (!seen[p] && near(p * 4)) { seen[p] = 1; stack.push(p); } };
  for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
  for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
  while (stack.length) {
    const p = stack.pop(); const x = p % w, y = (p - x) / w;
    if (x > 0) push(x - 1, y); if (x < w - 1) push(x + 1, y); if (y > 0) push(x, y - 1); if (y < h - 1) push(x, y + 1);
  }
  for (let p = 0; p < w * h; p++) if (seen[p]) data[p * 4 + 3] = 0;
  return sharp(data, { raw: { width: w, height: h, channels: 4 } }).blur(0.6).png().toBuffer();
}

const save = async (img, rel, fmt = 'webp') => { const f = `${OUT}/${rel}`; mkdirSync(dirname(f), { recursive: true }); await (fmt === 'png' ? img.png() : img.webp({ quality: 86, alphaQuality: 92 })).toFile(f); };

for (const e of manifest) {
  const raw = `art/raw/${e.id}.png`;
  if (e.status !== 'done' || !existsSync(raw)) continue;
  let buf = readFileSync(raw);
  if (e.kind === 'iconSheet') {
    const { width, height } = await sharp(buf).metadata();
    const cw = Math.floor(width / 5), ch = Math.floor(height / 5);
    for (let k = 0; k < e.cells.length; k++) {
      const left = (k % 5) * cw, top = Math.floor(k / 5) * ch;
      const m = Math.round(cw * 0.06);
      await save(sharp(buf).extract({ left: left + m, top: top + m, width: cw - 2 * m, height: ch - 2 * m }).resize(64, 64), `icons/${e.cells[k]}.webp`);
      have.icons[e.cells[k]] = 1;
    }
    continue;
  }
  if (e.bg !== 'none') buf = await keyOut(buf, e.bg);
  const name = e.out.replace(/^[a-z]+\//, '').replace(/\.\w+$/, '');
  const dir = e.out.split('/')[0];
  switch (e.kind) {
    case 'sprite': await save(sharp(buf).resize({ width: 768, withoutEnlargement: true }), e.out); break;   // sheet stays whole; cells are w/3 x h/4
    case 'portrait': case 'class': await save(sharp(buf).trim().resize({ height: 1200, withoutEnlargement: true }), e.out); break;
    case 'bust': case 'monster': await save(sharp(buf).trim().resize({ width: 900, height: 900, fit: 'inside', withoutEnlargement: true }), e.out); break;
    case 'itemArt': await save(sharp(buf).resize(512, 512), e.out); break;
    case 'ui': await save(sharp(buf), e.out, 'png'); break;
    case 'map': await save(sharp(buf).resize({ width: 2000, withoutEnlargement: true }), e.out); break;
    case 'tiles': await save(sharp(buf).resize(512, 512), e.out); break;
    case 'backdrop': await save(sharp(buf).resize({ width: 1600, withoutEnlargement: true }), e.out); break;
  }
  (have[dir] ??= {})[name] = 1;
}
writeFileSync(`${OUT}/index.json`, JSON.stringify(Object.fromEntries(Object.entries(have).map(([k, v]) => [k, Object.keys(v).sort()]))) + '\n');
console.log('processed', Object.entries(have).map(([k, v]) => `${k}:${Object.keys(v).length}`).join(' '));
