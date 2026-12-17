#!/usr/bin/env node
/**
 * Generates every `todo` entry in art/manifest.json with Gemini image generation, saving raw output to
 * art/raw/<id>.png (gitignored). Resume-safe: finished entries are skipped, quota/auth errors stop the run
 * cleanly, and art/CHECKLIST.md is rewritten after every image.
 *
 *   GEMINI_API_KEY=... node scripts/art/generate.mjs [--group "2 Cast"] [--limit 20] [--only portrait-rowan]
 *
 * The key is read from the environment only. Never commit it.
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';

const args = process.argv.slice(2);
const opt = (n) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined; };
const key = process.env.GEMINI_API_KEY;
if (!key) { console.error('Set GEMINI_API_KEY in the environment.'); process.exit(2); }
const MODEL = process.env.ART_MODEL ?? 'gemini-2.5-flash-image';
const URL = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;

const manifest = JSON.parse(readFileSync('art/manifest.json', 'utf8'));
const byId = new Map(manifest.map((e) => [e.id, e]));
const save = () => { writeFileSync('art/manifest.json', JSON.stringify(manifest, null, 1) + '\n'); };
const rawPath = (id) => `art/raw/${id}.png`;
mkdirSync('art/raw', { recursive: true });

function checklist() {
  const done = manifest.filter((e) => e.status === 'done').length;
  let md = readFileSync('art/CHECKLIST.md', 'utf8').replace(/\*\*\d+ \/ \d+ done\.\*\*/, `**${done} / ${manifest.length} done.**`);
  for (const e of manifest) md = md.replace(new RegExp(`- \\[[ x]\\] ${e.id}(?: \\(failed\\))?$`, 'm'), `- [${e.status === 'done' ? 'x' : ' '}] ${e.id}${e.status === 'failed' ? ' (failed)' : ''}`);
  writeFileSync('art/CHECKLIST.md', md);
}

async function generate(e) {
  const parts = [];
  for (const r of e.refs) {
    if (!existsSync(rawPath(r))) throw Object.assign(new Error(`missing reference ${r}`), { skip: true });
    parts.push({ inlineData: { mimeType: 'image/png', data: readFileSync(rawPath(r)).toString('base64') } });
  }
  parts.push({ text: e.prompt });
  const res = await fetch(URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({ contents: [{ parts }], generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: e.aspect } } }),
  });
  if (!res.ok) throw Object.assign(new Error(`${res.status} ${(await res.text()).slice(0, 300)}`), { fatal: [401, 403, 429].includes(res.status) });
  const json = await res.json();
  const img = json.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
  if (!img) throw new Error(`no image returned: ${JSON.stringify(json).slice(0, 200)}`);
  writeFileSync(rawPath(e.id), Buffer.from(img.inlineData.data, 'base64'));
}

const only = opt('only'), group = opt('group'), limit = Number(opt('limit') ?? Infinity);
const todo = manifest.filter((e) => e.status !== 'done' && (!only || e.id === only) && (!group || e.group === group)).sort((a, b) => a.priority - b.priority);
let n = 0;
for (const e of todo) {
  if (n >= limit) break;
  // A reference may not be generated yet when entries are filtered; skip until it is.
  if (e.refs.some((r) => byId.get(r)?.status !== 'done')) continue;
  process.stdout.write(`${e.id} ... `);
  try { await generate(e); e.status = 'done'; console.log('ok'); n++; }
  catch (err) {
    e.attempts++; if (e.attempts >= 3) e.status = 'failed';
    console.log(`error: ${err.message}`);
    if (err.fatal) { save(); checklist(); console.error('Stopping: auth or quota problem. Rerun later to resume.'); process.exit(1); }
  }
  save(); checklist();
}
console.log(`generated ${n}; remaining ${manifest.filter((e) => e.status !== 'done').length}`);
