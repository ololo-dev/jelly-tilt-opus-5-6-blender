/** Turns a written tune into notes: for each voice a list of {beat, length, pitch} or {beat, drum}, in order. */
import { pitchOf, toneOf } from './notes.js';

/** The voices in the order they join, and the octaves the accompaniment is moved by. */
export const VOICES = ['melody', 'pluck', 'bass', 'beat', 'second', 'scatter', 'shimmer'];
const BASS_BELOW = -12;
const PLUCK_ABOVE = 12;
const ABOVE = 12;
/** The second voice keeps at least this far below the melody, in half tones. */
const THIRD = 3;
/** Shorter melody notes have no second voice, and no echo: beats. */
const LONG_ENOUGH = 1;

/** Reads 'D5:1 B4:.5 | ...'; every bar has to be full. */
function readMelody({ name, melody, beats }) {
  const notes = [];
  melody.trim().split('|').forEach((bar, i) => {
    let beat = i * beats;
    for (const word of bar.trim().split(/\s+/)) {
      const [note, length] = word.split(':');
      if (note !== '-') notes.push({ beat, length: Number(length), pitch: pitchOf(note) });
      beat += Number(length);
    }
    if (beat !== (i + 1) * beats) throw new Error(`Bar ${i + 1} of ${name} has ${beat - i * beats} beats`);
  });
  return notes;
}

/** What is played alike in every bar, on the chord of the bar. */
const repeated = (chords, beats, figure, shift) => chords.flatMap((chord, bar) => (
  figure.map(([beat, tone, length]) => ({ beat: bar * beats + beat, length, pitch: toneOf(chord, tone) + shift }))
));

/** The highest tone of the chord that lies a third or more under a note. */
function under(chord, pitch) {
  let tone = 12;
  while (toneOf(chord, tone) > pitch - THIRD) tone -= 1;
  return toneOf(chord, tone);
}

/** A tune ready to be played: {name, for, key, tempo, beats, bars, length in beats, chords, sounds, voices}. */
export function scoreOf(tune) {
  const { beats } = tune;
  const chords = tune.chords.split(' ');
  const melody = readMelody(tune);
  const long = melody.filter(({ length }) => length >= LONG_ENOUGH);
  const chordAt = (beat) => chords[Math.floor(beat / beats)];
  const voices = {
    melody,
    pluck: repeated(chords, beats, tune.pluck, PLUCK_ABOVE),
    bass: repeated(chords, beats, tune.bass, BASS_BELOW),
    beat: chords.flatMap((_, bar) => tune.beat.map(([beat, drum]) => ({ beat: bar * beats + beat, drum }))),
    second: long.map(({ beat, length, pitch }) => ({ beat, length, pitch: under(chordAt(beat), pitch) })),
    // The melody in small pieces: each long note answered half a beat later, high and short, as singles answer a blob.
    scatter: long.map(({ beat, pitch }) => ({ beat: beat + 0.5, length: 0.25, pitch: pitch + ABOVE })),
    shimmer: repeated(chords, beats, tune.shimmer, ABOVE),
  };
  return { ...tune, chords, bars: chords.length, length: chords.length * beats, voices };
}

/** The chord that sounds at a beat, which may lie beyond the end: the tune goes round. */
export const chordAt = ({ chords, beats, length }, beat) => chords[Math.floor((((beat % length) + length) % length) / beats)];

/** What the `music:` command says of a tune. */
export function describe(tune) {
  const score = scoreOf(tune);
  const voices = Object.values(score.voices);
  return {
    tune: score.name, for: score.for, tempo: score.tempo, key: score.key, bars: score.bars, voices: voices.length, notes: voices.flat().length,
  };
}
