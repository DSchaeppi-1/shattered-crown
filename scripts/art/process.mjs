#!/usr/bin/env node
/**
 * Turns raw generations (art/raw/<id>.png) into game-ready files under public/art/ and writes public/art/index.json.
 *  - gen/bust entries: key out the flat background, trim, resize, webp.
 *  - derive entries: sprite sheets (3 columns x 4 rows of 256px cells) are built from the keyed parent art:
 *    row 0/1 = toward the camera, right/left; row 2/3 = away, right/left (shaded); columns = idle, walk A, walk B (a hop and tilt).
 *    Item icons are the keyed item art shrunk to 64px.
 *  - paid Gemini icon sheets, if present, are sliced into icons.
 *   node scripts/art/process.mjs
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname } from 'node:path';
import sharp from 'sharp';

const manifest = JSON.parse(readFileSync('art/manifest.json', 'utf8'));
const byId = new Map(manifest.map((e) => [e.id, e]));
const OUT = 'public/art';
const have = { items: {}, icons: {}, classes: {}, portraits: {}, busts: {}, monsters: {}, sprites: {}, ui: {}, maps: {}, backdrops: {} };
const raw = (id) => `art/raw/${id}.png`;

/**
 * Remove the plain background: region-grow inward from the borders, following soft gradients and floor shadows
 * (small step from the neighbouring pixel) but stopping at line art (large step), then clean the fringe.
 */
async function keyOut(buf, bg) {
  const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  // Compare on a lightly blurred copy so grain and dithering in the background don't stop the fill.
  const sm = await sharp(data, { raw: { width: w, height: h, channels: 4 } }).removeAlpha().blur(1.5).raw().toBuffer();
  const d = (i, j) => { const a = (i / 4) * 3, b = (j / 4) * 3; return Math.abs(sm[a] - sm[b]) + Math.abs(sm[a + 1] - sm[b + 1]) + Math.abs(sm[a + 2] - sm[b + 2]); };
  const seen = new Uint8Array(w * h);
  const stack = [];
  if (bg === 'magenta') {
    const near = (i) => Math.abs(data[i] - 255) + Math.abs(data[i + 1]) + Math.abs(data[i + 2] - 255) < 180;
    for (let p = 0; p < w * h; p++) { const x = p % w, y = (p - x) / w; if ((x === 0 || y === 0 || x === w - 1 || y === h - 1) && near(p * 4)) { seen[p] = 1; stack.push(p); } }
    while (stack.length) {
      const p = stack.pop(); const x = p % w, y = (p - x) / w;
      for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) { if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue; const q = ny * w + nx; if (!seen[q] && near(q * 4)) { seen[q] = 1; stack.push(q); } }
    }
  } else {
    // mean colour of the border = what "background" looks like in this picture
    let r = 0, g = 0, b = 0, n = 0;
    const edge = (x, y) => { const i = (y * w + x) * 4; r += data[i]; g += data[i + 1]; b += data[i + 2]; n++; };
    for (let x = 0; x < w; x++) { edge(x, 0); edge(x, h - 1); } for (let y = 0; y < h; y++) { edge(0, y); edge(w - 1, y); }
    const mean = [r / n, g / n, b / n];
    const far = (i) => { const a = (i / 4) * 3; return Math.abs(sm[a] - mean[0]) + Math.abs(sm[a + 1] - mean[1]) + Math.abs(sm[a + 2] - mean[2]); };
    const STEP = 16, FAR = 250;
    for (let p = 0; p < w * h; p++) { const x = p % w, y = (p - x) / w; if ((x === 0 || y === 0 || x === w - 1 || y === h - 1) && far(p * 4) < FAR) { seen[p] = 1; stack.push(p); } }
    while (stack.length) {
      const p = stack.pop(); const x = p % w, y = (p - x) / w;
      for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const q = ny * w + nx;
        if (!seen[q] && d(p * 4, q * 4) < STEP && far(q * 4) < FAR) { seen[q] = 1; stack.push(q); }
      }
    }
  }
  const alpha = Buffer.alloc(w * h);
  for (let p = 0; p < w * h; p++) alpha[p] = seen[p] ? 0 : 255;
  const soft = await sharp(alpha, { raw: { width: w, height: h, channels: 1 } }).blur(1.1).linear(2.2, -150).toColourspace('b-w').raw().toBuffer();
  if (soft.length !== w * h) throw new Error(`mask size ${soft.length} != ${w * h}`);
  for (let p = 0; p < w * h; p++) data[p * 4 + 3] = soft[p];
  return sharp(data, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer();
}

const keyedCache = new Map();
async function keyed(id) {
  if (!keyedCache.has(id)) {
    const e = byId.get(id);
    const cut = `art/raw/${id}.cut.png`;
    // rembg cut-outs (made by diffusers_generate.py) are far cleaner than the flood-fill fallback
    keyedCache.set(id, existsSync(cut) ? readFileSync(cut) : existsSync(raw(id)) ? (e.bg === 'none' ? readFileSync(raw(id)) : await keyOut(readFileSync(raw(id)), e.bg === 'magenta' ? 'grey' : e.bg)) : null);
  }
  return keyedCache.get(id);
}

const save = async (img, rel, fmt = 'webp') => { const f = `${OUT}/${rel}`; mkdirSync(dirname(f), { recursive: true }); await (fmt === 'png' ? img.png() : img.webp({ quality: 88, alphaQuality: 95 })).toFile(f); };

/** One 256px sprite cell: the figure fitted to 236px, feet on the bottom edge. */
async function figure(buf, flip, shade, hop, tilt) {
  let img = sharp(buf).trim();
  const fit = await img.resize(236, 236, { fit: 'inside' }).png().toBuffer();
  let f = sharp(fit);
  if (flip) f = f.flop();
  if (shade) f = f.modulate({ brightness: 0.72, saturation: 0.85 });
  if (tilt) f = sharp(await f.png().toBuffer()).rotate(tilt, { background: { r: 0, g: 0, b: 0, alpha: 0 } });
  const out = await f.png().toBuffer();
  const m = await sharp(out).metadata();
  const left = Math.max(0, Math.round((256 - m.width) / 2)), top = Math.max(0, 252 - m.height - hop);
  return sharp({ create: { width: 256, height: 256, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: out, left, top: Math.min(top, 256 - Math.min(m.height, 256)) }]).png().toBuffer();
}

async function spriteSheet(parentBuf) {
  const cells = [];
  const frames = [[0, 0], [7, 2.5], [7, -2.5]]; // hop px, tilt degrees
  for (let row = 0; row < 4; row++) for (let col = 0; col < 3; col++) {
    const [hop, tilt] = frames[col];
    cells.push({ input: await figure(parentBuf, row % 2 === 1, row >= 2, hop, tilt), left: col * 256, top: row * 256 });
  }
  return sharp({ create: { width: 768, height: 1024, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(cells);
}


const AURA = { fire: '#ff7a3a', ice: '#7fd4ff', lightning: '#ffe44d', water: '#4da6ff', wind: '#9dffb0', earth: '#c9a06a', holy: '#fff2a8', dark: '#a56bff' };
/** Rare gear glows: tier 4 and up gets a halo (element-coloured when it has an element) that grows with power. */
async function withAura(buf, tier, elem) {
  if (!(tier >= 4)) return sharp(buf).trim().png().toBuffer();
  const t = await sharp(buf).trim().png().toBuffer({ resolveWithObject: true });
  const pad = Math.round(Math.max(t.info.width, t.info.height) * 0.24);
  const padded = await sharp(t.data).extend({ top: pad, bottom: pad, left: pad, right: pad, background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer({ resolveWithObject: true });
  const hex = (AURA[elem] ?? '#ffd66b').slice(1);
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const strength = [0.5, 0.65, 0.8, 0.95, 1.1, 1.1][Math.min(5, tier - 4)];
  const alpha = await sharp(padded.data).extractChannel(3).blur(Math.max(1, pad * (tier >= 8 ? 0.55 : 0.4))).linear(2.6 * strength, 0).png().toBuffer();
  const glow = await sharp({ create: { width: padded.info.width, height: padded.info.height, channels: 3, background: { r, g, b } } }).joinChannel(alpha).png().toBuffer();
  return sharp(glow).composite([{ input: padded.data }]).png().toBuffer();
}
const entryById = new Map(manifest.map((x) => [x.id, x]));

let derived = 0;
for (const e of manifest) {
  const name = e.out.replace(/^[a-z]+\//, '').replace(/\.\w+$/, '');
  const dir = e.out.split('/')[0];
  try {
    if (e.mode === 'derive') {
      const parent = await keyed(e.refs[0]);
      if (!parent) continue;
      if (e.kind === 'sprite') await save(await spriteSheet(parent), e.out);
      else if (e.kind === 'icon') {
        const pe = entryById.get(e.refs[0]);
        const t = await sharp(await withAura(parent, pe?.tier ?? 0, pe?.elem)).resize(56, 56, { fit: 'inside' }).png().toBuffer();
        await save(sharp({ create: { width: 64, height: 64, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite([{ input: t, gravity: 'centre' }]), e.out);
      } else continue;
      e.status = 'done'; derived++;
    } else if (e.status === 'done' && existsSync(raw(e.id))) {
      if (e.kind === 'iconSheet') {
        const buf = readFileSync(raw(e.id));
        const { width, height } = await sharp(buf).metadata();
        const cw = Math.floor(width / 5), ch = Math.floor(height / 5), m = Math.round(cw * 0.06);
        for (let k = 0; k < e.cells.length; k++) {
          await save(sharp(buf).extract({ left: (k % 5) * cw + m, top: Math.floor(k / 5) * ch + m, width: cw - 2 * m, height: ch - 2 * m }).resize(64, 64), `icons/${e.cells[k]}.webp`);
          have.icons[e.cells[k]] = 1;
        }
        continue;
      }
      const buf = e.bg === 'none' ? readFileSync(raw(e.id)) : await keyed(e.id);
      switch (e.kind) {
        case 'sprite': await save(sharp(buf).resize({ width: 768, withoutEnlargement: true }), e.out); break;
        case 'portrait': case 'class': await save(sharp(buf).trim().resize({ height: 1200, withoutEnlargement: true }), e.out); break;
        case 'bust': case 'monster': await save(sharp(buf).trim().resize({ width: 900, height: 900, fit: 'inside', withoutEnlargement: true }), e.out); break;
        case 'itemArt': await save(sharp(await withAura(buf, e.tier ?? 0, e.elem)).resize({ width: 480, height: 480, fit: 'inside', withoutEnlargement: true }), e.out); break;
        case 'ui': await save(sharp(buf), e.out, 'png'); break;
        case 'map': await save(sharp(buf).resize({ width: 2000, kernel: 'lanczos3' }).sharpen(), e.out); break;
        case 'tiles': await save(sharp(buf).resize(512, 512), e.out); break;
        case 'backdrop': await save(sharp(buf).resize({ width: 1600, kernel: 'lanczos3' }).sharpen(), e.out); break;
        default: continue;
      }
    } else if (!(e.mode === 'svg' && e.status === 'done' && existsSync(`${OUT}/${e.out}`))) continue;
    (have[dir] ??= {})[name] = 1;
  } catch (err) { console.error(e.id, err.message); }
}
writeFileSync('art/manifest.json', JSON.stringify(manifest, null, 1) + '\n');
let md = readFileSync('art/CHECKLIST.md', 'utf8').replace(/\*\*\d+ \/ \d+ done\.\*\*/, `**${manifest.filter((x) => x.status === 'done').length} / ${manifest.length} done.**`);
for (const e of manifest) md = md.replace(new RegExp(`- \\[[ x]\\] ${e.id}(?: \\(failed\\))?$`, 'm'), `- [${e.status === 'done' ? 'x' : ' '}] ${e.id}`);
writeFileSync('art/CHECKLIST.md', md);
// files from an earlier pass stay playable while their entry is being regenerated
for (const dir of Object.keys(have)) {
  const d = `${OUT}/${dir}`;
  if (existsSync(d)) for (const f of readdirSync(d)) if (/\.(webp|png|svg)$/.test(f)) have[dir][f.replace(/\.\w+$/, '')] = 1;
}
// content stamp (names and sizes of every file) so browsers fetch regenerated images; QA verdicts for the item gallery
const sig = createHash('sha1');
for (const dir of Object.keys(have).sort()) for (const n of Object.keys(have[dir]).sort()) {
  const f = readdirSync(`${OUT}/${dir}`).find((x) => x.replace(/\.\w+$/, '') === n);
  if (f) sig.update(`${dir}/${f}:${statSync(`${OUT}/${dir}/${f}`).size};`);
}
const qa = Object.fromEntries(manifest.filter((e) => e.kind === 'itemArt' && e.qa).map((e) => [e.id.slice(5), e.qa]));
writeFileSync(`${OUT}/index.json`, JSON.stringify({ ...Object.fromEntries(Object.entries(have).map(([k, v]) => [k, Object.keys(v).sort()])), v: sig.digest('hex').slice(0, 10), qa }) + '\n');
console.log('processed', derived, 'derived;', Object.entries(have).map(([k, v]) => `${k}:${Object.keys(v).length}`).join(' '));
