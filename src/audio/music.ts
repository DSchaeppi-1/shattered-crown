/**
 * Original music, written as data: a tempo, a chord per bar, a melody in
 * eighth-note steps ("E5/2" = E5 held two steps, "-/2" = rest), and an
 * accompaniment style. Played by the sequencer in audio.ts.
 */
export type Style = 'pad' | 'folk' | 'drive' | 'heavy' | 'fanfare' | 'lament';
export interface Track { bpm: number; chords: string[]; melody: string; style: Style; loop: boolean; lead: OscillatorType }

export const TRACKS: Record<string, Track> = {
  // Title: slow D dorian over pads and a harp arpeggio.
  title: { bpm: 76, style: 'pad', loop: true, lead: 'triangle', chords: ['Dm', 'F', 'C', 'Dm', 'Bb', 'F', 'C', 'A'],
    melody: 'D5/4 E5/2 F5/2 A5/6 G5/2 F5/4 E5/2 C5/2 D5/8 F5/4 G5/2 A5/2 C6/4 A5/4 G5/4 F5/2 E5/2 E5/8' },
  // World map: a walking folk tune in G.
  world: { bpm: 96, style: 'folk', loop: true, lead: 'triangle', chords: ['G', 'C', 'G', 'D', 'Em', 'C', 'D', 'G'],
    melody: 'G4/2 B4/2 D5/3 B4/1 C5/2 E5/2 D5/2 C5/2 B4/2 G4/2 A4/2 B4/2 A4/6 -/2 B4/2 D5/2 E5/3 D5/1 C5/2 B4/2 A4/2 G4/2 A4/2 C5/2 B4/2 A4/2 G4/6 -/2' },
  // Battle: driving A minor.
  battle: { bpm: 138, style: 'drive', loop: true, lead: 'square', chords: ['Am', 'Am', 'F', 'G', 'Am', 'Am', 'F', 'E'],
    melody: 'A4/1 -/1 A4/1 C5/1 E5/2 D5/2 C5/2 B4/2 A4/2 E4/2 F4/1 -/1 A4/1 C5/1 F5/2 E5/2 D5/2 C5/2 B4/2 G4/2 A4/1 -/1 A4/1 C5/1 E5/2 A5/2 G5/2 E5/2 C5/2 E5/2 F5/2 E5/2 D5/2 C5/2 B4/4 G#4/4' },
  // Leader battles: darker, faster D minor with a flat second.
  boss: { bpm: 150, style: 'heavy', loop: true, lead: 'sawtooth', chords: ['Dm', 'Eb', 'Dm', 'Eb', 'Bb', 'C', 'Dm', 'A'],
    melody: 'D5/2 -/1 D5/1 Eb5/2 D5/2 G5/3 F5/1 Eb5/2 D5/2 D5/1 F5/1 A5/2 G5/2 F5/2 Eb5/2 D5/2 C5/2 Bb4/2 Bb4/2 D5/2 F5/2 Bb5/2 A5/2 G5/2 E5/2 C5/2 D5/2 F5/2 A5/2 D6/2 C#6/4 A5/4' },
  // One-shot jingles.
  victory: { bpm: 120, style: 'fanfare', loop: false, lead: 'square', chords: ['C', 'F', 'G', 'C'],
    melody: 'G4/1 C5/1 E5/1 G5/3 E5/2 F5/2 A5/2 G5/4 D5/1 E5/1 F5/1 B5/5 C6/8' },
  defeat: { bpm: 70, style: 'lament', loop: false, lead: 'triangle', chords: ['Am', 'F', 'Dm', 'Am'],
    melody: 'E5/4 D5/4 C5/4 B4/4 A4/4 F4/4 E4/8' },
};

const NOTE: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** MIDI number for a note name like "C#5" or "Bb4". */
export function midi(name: string): number {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  if (!m) throw new Error(`bad note ${name}`);
  return 12 * (Number(m[3]) + 1) + NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}
export const freq = (n: number) => 440 * 2 ** ((n - 69) / 12);

export interface NoteEvent { step: number; len: number; midi: number | null }

/** Parse a melody string into timed notes (steps of an eighth note). */
export function parseMelody(s: string): NoteEvent[] {
  const out: NoteEvent[] = [];
  let step = 0;
  for (const tok of s.trim().split(/\s+/)) {
    const [n, l] = tok.split('/');
    const len = Number(l ?? 1);
    out.push({ step, len, midi: n === '-' ? null : midi(n) });
    step += len;
  }
  return out;
}

/** Chord tones (MIDI, root in octave 3) for a symbol like "Am", "Bb" or "C#m". */
export function chordTones(sym: string): number[] {
  const m = /^([A-G][#b]?)(m?)$/.exec(sym);
  if (!m) throw new Error(`bad chord ${sym}`);
  const root = midi(`${m[1]}3`);
  return [root, root + (m[2] ? 3 : 4), root + 7];
}
