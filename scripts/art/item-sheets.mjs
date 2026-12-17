#!/usr/bin/env node
/**
 * One review sheet per item kind, weakest to strongest: node scripts/art/item-sheets.mjs [outDir]
 * Each cell shows the processed art with its tier and the automatic QA verdict (art/qa/items.json), so the
 * "one object, right object, looks as strong as it is" rules can be checked by eye. Default outDir: art/qa/sheets.
 */
import sharp from 'sharp';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';

const outDir = process.argv[2] ?? 'art/qa/sheets';
mkdirSync(outDir, { recursive: true });
const manifest = JSON.parse(readFileSync('art/manifest.json', 'utf8')).filter((e) => e.kind === 'itemArt');
const qa = existsSync('art/qa/items.json') ? JSON.parse(readFileSync('art/qa/items.json', 'utf8')) : {};
const groups = new Map();
for (const e of manifest) {
  const k = e.cat ?? 'misc';
  if (!groups.has(k)) groups.set(k, []);
  groups.get(k).push(e);
}
// small groups (one supply or trophy each) are pooled so every sheet has something to compare
const pooled = new Map();
for (const [k, list] of groups) {
  const key = list.length >= 3 ? k : list[0].noun?.includes('potion') || list[0].noun?.includes('vial') || list[0].noun?.includes('flask') ? 'remedies' : 'supplies-and-trophies';
  pooled.set(key, [...(pooled.get(key) ?? []), ...list]);
}
const S = 220, pad = 10, esc = (t) => String(t).replace(/[<&>]/g, '');
for (const [k, list] of pooled) {
  list.sort((a, b) => (a.tier ?? 0) - (b.tier ?? 0) || a.id.localeCompare(b.id));
  const comp = [];
  let x = pad;
  for (const e of list) {
    const f = `public/art/items/${e.id.slice(5)}.webp`;
    if (existsSync(f)) comp.push({ input: await sharp(f).resize(S, S, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer(), left: x, top: 46 });
    const r = qa[e.id];
    const verdict = r ? (r.pass ? 'pass' : 'REVIEW') : 'not judged';
    const colour = r ? (r.pass ? '#7dffb0' : '#ffb347') : '#aaaaaa';
    comp.push({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="44"><text x="2" y="16" font-family="sans-serif" font-size="14" fill="#f3dc9a">${esc(e.id.slice(5))}</text><text x="2" y="36" font-family="sans-serif" font-size="14" fill="${colour}">tier ${e.tier ?? 0} · ${verdict}</text></svg>`), left: x, top: 2 });
    x += S + pad;
  }
  const out = `${outDir}/${k.replace(/[^a-z0-9]+/gi, '-')}.png`;
  await sharp({ create: { width: x, height: S + 56, channels: 4, background: { r: 15, g: 59, b: 63, alpha: 1 } } }).composite(comp).png().toFile(out);
  console.log('wrote', out, list.length);
}
