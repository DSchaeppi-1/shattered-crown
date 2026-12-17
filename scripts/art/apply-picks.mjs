#!/usr/bin/env node
/**
 * Apply the item art picked in Dev mode → Pick item art:
 *   node scripts/art/apply-picks.mjs PICKS1:3121-0...
 * Each picked candidate (public/art/candidates/<item>/<k>.webp) becomes the item's cut-out (art/raw/item-<id>.cut.png),
 * its manifest entry is marked done with qa "picked", and items marked "None fit" are listed for another round
 * (python scripts/art/candidates.py --force --only <ids>). Then run node scripts/art/process.mjs.
 */
import sharp from 'sharp';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';

const code = (process.argv[2] ?? '').trim();
if (!code.startsWith('PICKS1:')) { console.error('usage: node scripts/art/apply-picks.mjs PICKS1:...'); process.exit(1); }
const index = JSON.parse(readFileSync('public/art/candidates/index.json', 'utf8'));
const ids = Object.keys(index).sort();
const digits = code.slice(7);
if (digits.length !== ids.length) { console.error(`code has ${digits.length} picks but there are ${ids.length} items: was it made from this candidate set?`); process.exit(1); }
const manifest = JSON.parse(readFileSync('art/manifest.json', 'utf8'));
const byId = new Map(manifest.map((e) => [e.id, e]));
mkdirSync('art/raw', { recursive: true });
const applied = [], none = [], open = [];
for (let i = 0; i < ids.length; i++) {
  const id = ids[i], ch = digits[i];
  if (ch === '-') { open.push(id); continue; }
  if (ch === '0') { none.push(id); continue; }
  const f = `public/art/candidates/${index[id].name}/${+ch - 1}.webp`;
  if (!existsSync(f)) { console.error('missing', f); open.push(id); continue; }
  await sharp(f).png().toFile(`art/raw/${id}.cut.png`);
  // process.mjs looks for the plain raw too
  await sharp(f).flatten({ background: '#ffffff' }).png().toFile(`art/raw/${id}.png`);
  const e = byId.get(id);
  if (e) { e.status = 'done'; e.qa = 'picked'; e.pick = +ch - 1; }
  applied.push(id);
}
writeFileSync('art/manifest.json', JSON.stringify(manifest, null, 1) + '\n');
console.log(`applied ${applied.length}; none fit ${none.length}; not picked ${open.length}`);
if (none.length) console.log('redraw:', none.join(','));
if (open.length) console.log('still to pick:', open.join(','));
