#!/usr/bin/env node
/**
 * Contact sheet for reviewing generations: node scripts/art/contact.mjs <out.png> <id> [<id> ...]
 * Shows each processed image (public/art) on the game's teal, labelled, so flaws are easy to spot.
 */
import sharp from 'sharp';
import { existsSync } from 'node:fs';
const [out, ...ids] = process.argv.slice(2);
const dirs = { portrait: 'portraits', bust: 'busts', monster: 'monsters', class: 'classes', item: 'items', backdrop: 'backdrops', map: 'maps' };
const H = 560, pad = 14, cells = [];
for (const id of ids) {
  const [kind, ...rest] = id.split('-'); const name = rest.join('-');
  const f = `public/art/${dirs[kind]}/${kind === 'map' ? 'world' : name}.webp`;
  if (!existsSync(f)) { console.error('missing', f); continue; }
  const b = await sharp(f).resize({ height: H, width: 760, fit: 'inside' }).png().toBuffer();
  const m = await sharp(b).metadata();
  cells.push({ b, w: m.width, id });
}
const W = cells.reduce((a, c) => a + c.w + pad, pad);
let x = pad; const comp = [];
for (const c of cells) {
  comp.push({ input: c.b, left: x, top: 30 });
  comp.push({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${c.w}" height="26"><text x="4" y="18" font-family="sans-serif" font-size="16" fill="#f3dc9a">${c.id}</text></svg>`), left: x, top: 2 });
  x += c.w + pad;
}
await sharp({ create: { width: W, height: H + 40, channels: 4, background: { r: 15, g: 59, b: 63, alpha: 1 } } }).composite(comp).png().toFile(out);
console.log('wrote', out, cells.length);
