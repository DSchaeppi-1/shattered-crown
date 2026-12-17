#!/usr/bin/env node
/**
 * Generates every `todo` entry in art/manifest.json with Gemini image generation, saving raw output to
 * art/raw/<id>.png (gitignored). Resume-safe: finished entries are skipped, quota/auth errors stop the run
 * cleanly, and art/CHECKLIST.md is rewritten after every image.
 *
 *   GEMINI_API_KEY=... node scripts/art/generate.mjs [--group "2 Cast"] [--limit 20] [--only portrait-rowan]
 *
 * Two routes (`--api native|openai`):
 *  - native: Gemini generateContent with `GEMINI_API_KEY` in the x-goog-api-key header (reference images supported).
 *  - openai: Gemini's OpenAI-compatible chat endpoint with a placeholder Bearer token. Used in the cloud sandbox,
 *    where the egress proxy swaps in the saved network secret (host generativelanguage.googleapis.com, header
 *    Authorization); the script never sees the key. Default when GEMINI_API_KEY is unset.
 *
 * The key is read from the environment only. Never commit it. Image models need a Google project with billing
 * enabled; on the free tier they fail with "limit: 0" and the run stops with a clear message.
 */
import { spawnSync } from 'node:child_process';
// Node's built-in fetch ignores HTTPS_PROXY unless asked; without it the proxy cannot inject the secret.
if (process.env.HTTPS_PROXY && !process.env.NODE_USE_ENV_PROXY && !process.env.GEN_REEXEC) {
  const r = spawnSync(process.execPath, [...process.execArgv, ...process.argv.slice(1)], { stdio: 'inherit', env: { ...process.env, NODE_USE_ENV_PROXY: '1', GEN_REEXEC: '1', NODE_NO_WARNINGS: '1' } });
  process.exit(r.status ?? 1);
}
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';

const args = process.argv.slice(2);
const opt = (n) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined; };
const key = process.env.GEMINI_API_KEY;
const API = opt('api') ?? (key ? 'native' : 'openai');
if (API === 'native' && !key) { console.error('Set GEMINI_API_KEY in the environment, or use --api openai in the cloud sandbox.'); process.exit(2); }
const MODEL = process.env.ART_MODEL ?? (API === 'native' ? 'gemini-2.5-flash-image' : 'gemini-3.1-flash-image');
const HOST = 'https://generativelanguage.googleapis.com/v1beta';
const URL = `${HOST}/models/${MODEL}:generateContent`;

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

/** Find the first image in an OpenAI-style chat completion (several shapes are in use). */
function imageFromChat(json) {
  const msg = json.choices?.[0]?.message ?? {};
  const urls = [];
  for (const im of msg.images ?? []) urls.push(im.image_url?.url ?? im.url ?? im.b64_json);
  if (Array.isArray(msg.content)) for (const p of msg.content) urls.push(p.image_url?.url ?? p.inline_data?.data ?? p.inlineData?.data ?? p.b64_json);
  if (typeof msg.content === 'string') urls.push(msg.content);
  for (const g of Object.values(msg.extra_content ?? {})) for (const p of g.parts ?? []) urls.push(p.inline_data?.data ?? p.inlineData?.data);
  for (const u of urls) {
    const m = typeof u === 'string' && u.match(/(?:data:image\/\w+;base64,)?([A-Za-z0-9+/=]{2000,})/);
    if (m) return Buffer.from(m[1], 'base64');
  }
  return null;
}

async function generateOpenAI(e) {
  const content = [];
  for (const r of e.refs) {
    if (!existsSync(rawPath(r))) throw Object.assign(new Error(`missing reference ${r}`), { skip: true });
    content.push({ type: 'image_url', image_url: { url: `data:image/png;base64,${readFileSync(rawPath(r)).toString('base64')}` } });
  }
  content.push({ type: 'text', text: `${e.prompt} Output aspect ratio ${e.aspect}.` });
  const res = await fetch(`${HOST}/openai/chat/completions`, {
    method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer placeholder' },
    body: JSON.stringify({ model: MODEL, messages: [{ role: 'user', content: e.refs.length ? content : content[0].text }] }),
  });
  const text = await res.text();
  if (!res.ok) {
    const free = /limit: 0/.test(text) ? ' Image models need billing enabled on the Google AI project that owns the key (free tier limit is 0).' : '';
    throw Object.assign(new Error(`${res.status} ${text.replace(/\s+/g, ' ').slice(0, 240)}${free}`), { fatal: [400, 401, 403, 429].includes(res.status) && !e.refs.length ? true : [401, 403, 429].includes(res.status) });
  }
  const png = imageFromChat(JSON.parse(text));
  if (!png) throw new Error(`no image in response: ${text.replace(/[A-Za-z0-9+/=]{200,}/g, '<b64>').slice(0, 200)}`);
  writeFileSync(rawPath(e.id), png);
}

async function generate(e) {
  if (API === 'openai') return generateOpenAI(e);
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
    if (!err.fatal) { e.attempts++; if (e.attempts >= 3) e.status = 'failed'; }   // quota/auth stops don't count against an entry
    console.log(`error: ${err.message}`);
    if (err.fatal) { save(); checklist(); console.error('Stopping: auth or quota problem. Rerun later to resume.'); process.exit(1); }
  }
  save(); checklist();
}
console.log(`generated ${n}; remaining ${manifest.filter((e) => e.status !== 'done').length}`);
