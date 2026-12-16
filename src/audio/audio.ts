/**
 * All sound is synthesized at runtime with the Web Audio API: no audio files.
 * Sound effects layer short tones and filtered noise; music is a small step
 * sequencer playing the tracks in music.ts. Everything no-ops where Web Audio
 * is unavailable (tests, old browsers) or before the first user gesture.
 */
import { settings, onSettings } from '../game/settings';
import { TRACKS, chordTones, freq, parseMelody, type NoteEvent, type Track } from './music';

type Ctx = AudioContext;
let ctx: Ctx | null = null;
let master: GainNode, musicBus: GainNode, sfxBus: GainNode;
let noiseBuf: AudioBuffer;

function applyVolumes() {
  if (!ctx) return;
  const t = ctx.currentTime;
  master.gain.setTargetAtTime(settings.muted ? 0 : settings.master, t, 0.05);
  musicBus.gain.setTargetAtTime(settings.music * 0.6, t, 0.05);
  sfxBus.gain.setTargetAtTime(settings.sfx, t, 0.05);
}
onSettings(applyVolumes);

/** Create the audio graph; call from a user gesture (browsers block audio until then). */
export function unlockAudio() {
  if (ctx) { if (ctx.state === 'suspended') void ctx.resume(); return; }
  const AC = (globalThis as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext
    ?? (globalThis as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain(); master.connect(ctx.destination);
  const comp = ctx.createDynamicsCompressor(); comp.connect(master);
  musicBus = ctx.createGain(); musicBus.connect(comp);
  sfxBus = ctx.createGain(); sfxBus.connect(comp);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  applyVolumes();
  if (pending) { const p = pending; pending = null; playMusic(p); }
}
export const audioReady = () => !!ctx;

// ------------------------------------------------------------ voices
interface ToneOpts { type?: OscillatorType; gain?: number; attack?: number; slideTo?: number; vibrato?: number; delay?: number; bus?: AudioNode; filter?: number }

function tone(f: number, dur: number, o: ToneOpts = {}) {
  if (!ctx) return;
  const t0 = ctx.currentTime + (o.delay ?? 0);
  const osc = ctx.createOscillator();
  osc.type = o.type ?? 'sine';
  osc.frequency.setValueAtTime(f, t0);
  if (o.slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.slideTo), t0 + dur);
  const g = ctx.createGain();
  const peak = o.gain ?? 0.3, a = o.attack ?? 0.005;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(peak, t0 + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  let node: AudioNode = osc;
  if (o.filter) { const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = o.filter; osc.connect(lp); node = lp; }
  if (o.vibrato) {
    const lfo = ctx.createOscillator(); const lg = ctx.createGain();
    lfo.frequency.value = 5.5; lg.gain.value = o.vibrato; lfo.connect(lg).connect(osc.frequency);
    lfo.start(t0); lfo.stop(t0 + dur + 0.05);
  }
  node.connect(g).connect(o.bus ?? sfxBus);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}

interface NoiseOpts { gain?: number; type?: BiquadFilterType; from?: number; to?: number; q?: number; delay?: number; attack?: number; bus?: AudioNode; crackle?: boolean }

function noise(dur: number, o: NoiseOpts = {}) {
  if (!ctx) return;
  const t0 = ctx.currentTime + (o.delay ?? 0);
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf; src.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = o.type ?? 'bandpass'; f.Q.value = o.q ?? 1;
  f.frequency.setValueAtTime(o.from ?? 1000, t0);
  if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t0 + dur);
  const g = ctx.createGain();
  const peak = o.gain ?? 0.3;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(peak, t0 + (o.attack ?? 0.005));
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  if (o.crackle) {
    // Random amplitude steps make a fire-like crackle.
    for (let t = 0.02; t < dur; t += 0.03) g.gain.setValueAtTime(peak * (0.2 + Math.random() * 0.9) * (1 - t / dur) + 0.0001, t0 + t);
  }
  src.connect(f).connect(g).connect(o.bus ?? sfxBus);
  src.start(t0, Math.random()); src.stop(t0 + dur + 0.05);
}

// ------------------------------------------------------------ sound effects
export type Sfx =
  | 'slash' | 'hit' | 'crit' | 'miss' | 'arrow' | 'gun' | 'throw' | 'punch'
  | 'fire' | 'ice' | 'lightning' | 'holy' | 'dark' | 'earth' | 'water' | 'wind' | 'poison' | 'arcane'
  | 'heal' | 'revive' | 'buff' | 'curse' | 'steal' | 'song' | 'leap'
  | 'ko' | 'crystal' | 'levelUp' | 'charge' | 'cursor' | 'confirm' | 'cancel' | 'step' | 'turn';

const SFX: Record<Sfx, () => void> = {
  slash: () => { noise(0.16, { from: 3500, to: 700, q: 2, gain: 0.35 }); tone(140, 0.12, { slideTo: 60, gain: 0.25 }); },
  hit: () => { tone(130, 0.14, { slideTo: 45, gain: 0.45 }); noise(0.06, { type: 'lowpass', from: 1800, gain: 0.25 }); },
  crit: () => { SFX.hit(); tone(1250, 0.35, { type: 'square', gain: 0.08, slideTo: 900, delay: 0.02 }); tone(1870, 0.25, { gain: 0.08, delay: 0.03 }); },
  punch: () => { tone(95, 0.12, { slideTo: 40, gain: 0.5 }); noise(0.05, { type: 'lowpass', from: 900, gain: 0.3 }); },
  miss: () => noise(0.22, { from: 600, to: 2400, q: 0.7, gain: 0.15, attack: 0.05 }),
  arrow: () => { noise(0.18, { from: 1500, to: 4000, q: 3, gain: 0.18 }); tone(900, 0.04, { type: 'square', gain: 0.05, delay: 0.17 }); },
  gun: () => { noise(0.12, { type: 'lowpass', from: 6000, to: 300, gain: 0.5 }); tone(70, 0.25, { slideTo: 35, gain: 0.4 }); },
  throw: () => noise(0.2, { from: 800, to: 2500, q: 1.5, gain: 0.16 }),
  fire: () => { noise(0.6, { type: 'lowpass', from: 2500, to: 400, gain: 0.35, crackle: true, attack: 0.04 }); tone(70, 0.5, { gain: 0.2, slideTo: 40 }); },
  ice: () => { [2093, 2637, 3136, 2349].forEach((f, i) => tone(f, 0.4, { gain: 0.07, delay: i * 0.05 })); noise(0.35, { type: 'highpass', from: 5000, gain: 0.08 }); },
  lightning: () => { noise(0.3, { type: 'highpass', from: 1200, gain: 0.45 }); tone(220, 0.25, { type: 'square', slideTo: 55, gain: 0.15 }); tone(60, 0.5, { gain: 0.3, delay: 0.05 }); },
  holy: () => { [880, 1108.7, 1318.5, 1760].forEach((f, i) => tone(f, 0.9, { gain: 0.06, attack: 0.15, delay: i * 0.04 })); },
  dark: () => { tone(110, 0.7, { type: 'sawtooth', slideTo: 55, gain: 0.12, filter: 600 }); tone(116, 0.7, { type: 'sawtooth', slideTo: 52, gain: 0.12, filter: 600 }); },
  earth: () => { noise(0.6, { type: 'lowpass', from: 300, gain: 0.5, attack: 0.03 }); tone(55, 0.6, { gain: 0.4 }); },
  water: () => { for (let i = 0; i < 6; i++) tone(400 + Math.random() * 500, 0.08, { slideTo: 900 + Math.random() * 400, gain: 0.08, delay: i * 0.05 }); },
  wind: () => noise(0.7, { from: 400, to: 1800, q: 4, gain: 0.25, attack: 0.2 }),
  poison: () => { tone(180, 0.5, { type: 'square', vibrato: 30, gain: 0.07, filter: 900 }); tone(170, 0.5, { type: 'triangle', gain: 0.1, delay: 0.1 }); },
  arcane: () => { tone(330, 0.4, { slideTo: 1320, gain: 0.12 }); tone(495, 0.4, { slideTo: 1980, gain: 0.06, delay: 0.05 }); },
  heal: () => { [1046.5, 1318.5, 1568, 2093].forEach((f, i) => tone(f, 0.35, { gain: 0.08, delay: i * 0.07 })); },
  revive: () => { SFX.holy(); [523.3, 659.3, 784].forEach((f, i) => tone(f, 0.6, { gain: 0.07, delay: 0.3 + i * 0.1 })); },
  buff: () => { tone(660, 0.12, { type: 'triangle', gain: 0.15 }); tone(990, 0.2, { type: 'triangle', gain: 0.15, delay: 0.1 }); },
  curse: () => { tone(330, 0.3, { type: 'triangle', slideTo: 311, gain: 0.15, vibrato: 10 }); tone(233, 0.35, { type: 'triangle', gain: 0.1, delay: 0.12 }); },
  steal: () => { tone(1400, 0.06, { type: 'square', gain: 0.06 }); tone(1900, 0.08, { type: 'square', gain: 0.06, delay: 0.06 }); },
  song: () => { [784, 988, 1175].forEach((f, i) => tone(f, 0.3, { type: 'triangle', gain: 0.08, delay: i * 0.12, vibrato: 6 })); },
  leap: () => noise(0.4, { from: 300, to: 3000, q: 2, gain: 0.2, attack: 0.1 }),
  ko: () => { tone(200, 0.5, { type: 'triangle', slideTo: 70, gain: 0.25 }); tone(80, 0.3, { gain: 0.3, delay: 0.25 }); },
  crystal: () => { [1568, 2489, 3729].forEach((f, i) => tone(f, 1.4, { gain: 0.05, delay: i * 0.08 })); },
  levelUp: () => { [523.3, 659.3, 784, 1046.5].forEach((f, i) => tone(f, 0.18, { type: 'square', gain: 0.07, delay: i * 0.08, filter: 3000 })); },
  charge: () => tone(220, 0.5, { type: 'sawtooth', slideTo: 440, gain: 0.06, filter: 1200, attack: 0.2 }),
  cursor: () => tone(1500, 0.03, { gain: 0.04 }),
  confirm: () => { tone(880, 0.05, { type: 'triangle', gain: 0.1 }); tone(1320, 0.07, { type: 'triangle', gain: 0.1, delay: 0.05 }); },
  cancel: () => { tone(660, 0.05, { type: 'triangle', gain: 0.1 }); tone(440, 0.07, { type: 'triangle', gain: 0.1, delay: 0.05 }); },
  step: () => noise(0.04, { type: 'lowpass', from: 500, gain: 0.08 }),
  turn: () => tone(1046.5, 0.08, { type: 'triangle', gain: 0.06 }),
};

let lastPlayed: Partial<Record<Sfx, number>> = {};
export function sfx(name: Sfx) {
  if (!ctx || settings.muted) return;
  // Skip exact repeats within 30 ms (area hits on many units at once).
  const now = ctx.currentTime;
  if ((lastPlayed[name] ?? -1) > now - 0.03) return;
  lastPlayed[name] = now;
  SFX[name]();
}
export const SFX_NAMES = Object.keys(SFX) as Sfx[];

// ------------------------------------------------------------ music sequencer
let current: { name: string; track: Track; notes: NoteEvent[]; bus: GainNode; step: number; next: number; timer: number } | null = null;
let pending: string | null = null;

/** Play a track by name (crossfades). Pass null to stop. One-shot tracks stop at their end. */
export function playMusic(name: string | null) {
  if (!ctx) { pending = name; return; }
  if (current?.name === name) return;
  if (current) {
    const old = current; current = null;
    old.bus.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.3);
    clearInterval(old.timer);
    setTimeout(() => old.bus.disconnect(), 1500);
  }
  if (!name) return;
  const track = TRACKS[name];
  const bus = ctx.createGain(); bus.gain.value = 0.0001; bus.connect(musicBus);
  bus.gain.setTargetAtTime(1, ctx.currentTime, 0.2);
  const cur = { name, track, notes: parseMelody(track.melody), bus, step: 0, next: ctx.currentTime + 0.1, timer: 0 };
  cur.timer = window.setInterval(() => schedule(cur), 25);
  current = cur;
}
export const musicPlaying = () => current?.name ?? null;

function schedule(cur: NonNullable<typeof current>) {
  if (!ctx || current !== cur) return;
  const stepDur = 60 / cur.track.bpm / 2;
  const total = cur.track.chords.length * 8;
  while (cur.next < ctx.currentTime + 0.12) {
    if (cur.step >= total) {
      if (!cur.track.loop) { clearInterval(cur.timer); if (current === cur) current = null; return; }
      cur.step = 0;
    }
    playStep(cur, cur.step, cur.next - ctx.currentTime, stepDur);
    cur.step++;
    cur.next += stepDur;
  }
}

function playStep(cur: NonNullable<typeof current>, step: number, delay: number, sd: number) {
  const { track, bus } = cur;
  const bar = Math.floor(step / 8), beat = step % 8;
  const chord = chordTones(track.chords[bar]);
  const note = cur.notes.find((n) => n.step === step);
  if (note?.midi != null) {
    tone(freq(note.midi), note.len * sd * 0.95, { type: track.lead, gain: track.lead === 'triangle' ? 0.16 : 0.07, attack: 0.01, vibrato: note.len > 2 ? 4 : 0, filter: track.lead === 'sawtooth' ? 2400 : undefined, delay, bus });
  }
  const s = track.style;
  // Pads: the chord held for the bar.
  if (beat === 0 && (s === 'pad' || s === 'lament' || s === 'fanfare' || s === 'heavy')) {
    for (const m of chord) tone(freq(m + 12), sd * 8, { type: 'sawtooth', gain: s === 'heavy' ? 0.025 : 0.03, attack: s === 'fanfare' ? 0.02 : 0.4, filter: 900, delay, bus });
  }
  // Arpeggio for the calm pieces.
  if (s === 'pad' || s === 'folk') {
    const arp = [0, 1, 2, 1][beat % 4];
    tone(freq(chord[arp] + 12 + (beat >= 4 && s === 'pad' ? 12 : 0)), sd * 1.5, { type: 'triangle', gain: 0.06, delay, bus });
  }
  // Bass.
  if (s === 'folk' && beat % 4 === 0) tone(freq(chord[beat === 0 ? 0 : 2] - 12), sd * 3, { type: 'triangle', gain: 0.2, delay, bus });
  if (s === 'drive' || s === 'heavy') {
    const oct = beat === 2 || beat === 6 ? 0 : -12;
    tone(freq(chord[0] + oct), sd * 0.9, { type: 'sawtooth', gain: 0.07, filter: s === 'heavy' ? 500 : 700, delay, bus });
    // Drums: kick, snare, hats.
    if (beat === 0 || beat === 4 || (s === 'heavy' && beat === 3)) tone(150, 0.15, { slideTo: 40, gain: 0.35, delay, bus });
    if (beat === 2 || beat === 6) noise(0.12, { type: 'bandpass', from: 1800, gain: 0.16, delay, bus });
    noise(0.03, { type: 'highpass', from: 7000, gain: beat % 2 ? 0.03 : 0.05, delay, bus });
  }
  if (s === 'fanfare' && beat % 2 === 0) noise(0.08, { type: 'bandpass', from: 2000, gain: 0.05, delay, bus });
}
