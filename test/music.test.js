/** The tunes as they are written, and the conductor who plays them in time. */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { PHRASES, phraseFor, voicesFor } from '../src/music/answers.js';
import { Conductor } from '../src/music/conductor.js';
import { nameOf, pitchOf, scaleOf, toneOf } from '../src/music/notes.js';
import { VOICES, chordAt, describe, scoreOf } from '../src/music/score.js';
import { TUNES } from '../src/music/tunes.js';
import { REGIONS } from '../src/page/regions.js';
import { near } from './helpers.js';

const scores = TUNES.map(scoreOf);
const PLAY = { size: 1, blobs: 1, inAir: false, isComplete: false, isAlarmed: false, finished: false };
const heardIn = (play) => Object.entries(voicesFor(play && { ...PLAY, ...play })).filter(([, level]) => level > 0).map(([voice]) => voice);

/** A conductor and all the notes it has handed out; `go` lets time pass in pictures. */
function orchestra(place = 'meadow') {
  const notes = [];
  const conductor = new Conductor((note) => notes.push({ ...note, handedAt: now }));
  let now = 0;
  const go = (seconds, picture = 1 / 60) => {
    for (const end = now + seconds; now < end; now += picture) conductor.advance(now);
  };
  conductor.changeTo(place);
  return { conductor, notes, go };
}
const beatLength = (place) => 60 / TUNES.find((tune) => tune.for === place).tempo;
/** How far a time lies from the nearest beat of a grid that begins at `zero`, in beats. */
const offBeat = (time, zero, beat) => Math.abs((time - zero) / beat - Math.round((time - zero) / beat));

test('a note has a name and a pitch', () => {
  assert.deepEqual(['A4', 'C4', 'F#5', 'Bb4'].map(pitchOf), [69, 60, 78, 70]);
  assert.equal(nameOf(pitchOf('F#5')), 'F#5');
  assert.deepEqual([0, 1, 2, 3, -1].map((tone) => nameOf(toneOf('Em', tone))), ['E3', 'G3', 'B3', 'E4', 'B2']);
});

test('the map and every region have a tune of their own: melody, tempo and key', () => {
  assert.deepEqual(TUNES.map((tune) => tune.for), ['map', ...Object.keys(REGIONS)]);
  for (const what of ['name', 'tempo', 'key', 'melody']) assert.equal(new Set(TUNES.map((tune) => tune[what])).size, TUNES.length, what);
  // Not told apart by speed alone: the steps of the melodies differ as well.
  const steps = scores.map(({ voices: { melody } }) => melody.slice(1, 9).map(({ pitch }, i) => pitch - melody[i].pitch).join());
  assert.equal(new Set(steps).size, TUNES.length);
});

test('every note is in the key of its tune, and strong ones are in the chord', () => {
  for (const score of scores) {
    const scale = scaleOf(score.key);
    for (const [voice, notes] of Object.entries(score.voices)) {
      for (const { beat, pitch, drum } of notes) {
        assert.ok(drum || scale.includes(pitch % 12), `${score.name}, ${voice}, beat ${beat}`);
        assert.ok(beat >= 0 && beat < score.length, 'inside the loop');
      }
    }
    for (const { beat, length, pitch } of score.voices.melody) {
      if (beat % score.beats !== 0 || length < 1) continue;
      assert.ok([0, 1, 2].some((tone) => toneOf(chordAt(score, beat), tone) % 12 === pitch % 12), `${score.name}, beat ${beat}`);
    }
  }
});

test('a bar that is not full is refused', () => {
  assert.throws(() => scoreOf({ ...TUNES[0], melody: 'C5:2 | D5:3' }), /Bar 1 of The Folded Country has 2 beats/);
});

test('each tune is described in one line, the notes counted as they are played', () => {
  for (const [i, tune] of TUNES.entries()) {
    const line = describe(tune);
    assert.deepEqual(Object.keys(line), ['tune', 'for', 'tempo', 'key', 'bars', 'voices', 'notes']);
    assert.equal(line.notes, VOICES.reduce((sum, voice) => sum + scores[i].voices[voice].length, 0));
    assert.equal(line.voices, VOICES.length);
  }
});

test('voices join as the blob grows, and the tune thins out in the air and after a loss', () => {
  assert.deepEqual(heardIn({}), ['melody', 'pluck']);
  assert.deepEqual(heardIn({ size: 2 }), ['melody', 'pluck', 'bass']);
  assert.deepEqual(heardIn({ size: 5 }), ['melody', 'pluck', 'bass', 'beat', 'second']);
  assert.deepEqual(heardIn({ size: 5, inAir: true }), ['melody', 'pluck']);
  assert.ok(voicesFor({ ...PLAY, inAir: true }).pluck < voicesFor(PLAY).pluck);
  assert.deepEqual(heardIn({ size: 5, isAlarmed: true }), ['melody', 'pluck']);
  assert.deepEqual(heardIn({ blobs: 5 }), ['melody', 'pluck', 'beat', 'scatter'], 'singles: the melody in pieces, no ground under it');
  assert.ok(heardIn({ isComplete: true }).includes('shimmer'));
  assert.deepEqual(heardIn({ finished: true }), ['melody', 'pluck', 'second', 'shimmer']);
  assert.ok(heardIn(null).includes('bass'), 'the map has the tune whole');
});

test('of several things at once the weightiest is answered', () => {
  const events = (...types) => types.map((type) => ({ type }));
  assert.equal(phraseFor(events('eat'), 3), 'grow');
  assert.equal(phraseFor(events('eat'), 0), 'lastBerry');
  assert.equal(phraseFor(events('land', 'join', 'lost'), 1), 'lost');
  assert.equal(phraseFor(events('home', 'finish'), 0), 'flag');
  assert.equal(phraseFor(events('land', 'bump'), 0), null);
});

test('notes are handed out before they are due, each once, and the loop has no seam', () => {
  for (const { for: place, length, tempo, voices } of scores) {
    const { conductor, notes, go } = orchestra(place);
    conductor.follow(Object.fromEntries(VOICES.map((voice) => [voice, 1])));
    const round = (length * 60) / tempo;
    go(2 * round + 0.5);
    assert.ok(notes.every(({ at, handedAt }) => at >= handedAt));
    const [zero] = notes.map(({ at }) => at);
    const inRound = (n) => notes.filter(({ at }) => at >= zero + n * round - 1e-6 && at < zero + (n + 1) * round - 1e-6);
    const written = Object.values(voices).flat().length;
    assert.deepEqual([inRound(0).length, inRound(1).length], [written, written], place);
    inRound(0).forEach(({ at }, i) => near(assert, inRound(1)[i].at - at, round, 1e-6, 'the same note one round later'));
  }
});

test('a voice joins on a beat, and the others go on as if nothing had happened', () => {
  const [plain, changed] = [orchestra(), orchestra()];
  for (const { conductor } of [plain, changed]) conductor.follow(voicesFor(PLAY));
  plain.go(8);
  changed.go(3.21);
  changed.conductor.follow(voicesFor({ ...PLAY, size: 2 }));
  changed.go(4.79);
  const bass = changed.notes.filter(({ instrument }) => instrument === 'bass');
  const beat = beatLength('meadow');
  assert.ok(bass.length > 5 && bass[0].at > 3.21 && bass[0].at < 3.21 + 0.25 + 2 * beat);
  const rest = changed.notes.filter(({ instrument }) => instrument !== 'bass').map(({ at, pitch }) => [at, pitch]);
  assert.deepEqual(rest, plain.notes.map(({ at, pitch }) => [at, pitch]));
});

test('a phrase begins on the next beat, in the harmony that sounds there', () => {
  for (const name of Object.keys(PHRASES)) {
    const { conductor, notes, go } = orchestra('ridge');
    conductor.follow(voicesFor({ ...PLAY }));
    go(5.03);
    conductor.answer(name);
    go(4);
    const zero = notes[0].at;
    const beat = beatLength('ridge');
    const phrase = notes.filter(({ instrument }) => instrument === 'bell');
    assert.equal(phrase.length, PHRASES[name].length, name);
    assert.ok(offBeat(phrase[0].at, zero, beat) < 1e-6 && phrase[0].at - 5.03 < 0.25 + 2 * beat, name);
    assert.ok(phrase.every(({ pitch }) => scaleOf('E minor').includes(pitch % 12)));
  }
});

test('another tune takes over on a beat, without a gap, and the first goes on later where it was left', () => {
  const { conductor, notes, go } = orchestra('map');
  go(6.1);
  const zero = notes[0].at;
  conductor.changeTo('heath');
  go(4);
  const change = conductor.zero;
  assert.ok(change > 6.1 && change < 6.35 + 2 * beatLength('map'));
  assert.ok(offBeat(change, zero, beatLength('map')) < 1e-6, 'on a beat of the tune that ends');
  const times = notes.map(({ at }) => at).filter((at) => at > 5 && at < change + 2);
  assert.ok(times.every((at, i) => i === 0 || at - times[i - 1] < 1.1), 'no gap');
  conductor.changeTo('map');
  go(3);
  assert.equal(conductor.score.for, 'map');
  assert.ok(conductor.reached > 6, 'it does not start over');
  const { score } = conductor;
  conductor.changeTo('map');
  go(1);
  assert.equal(conductor.score, score, 'the tune that plays already just goes on');
});

test('after a long gap in the pictures no heap of late notes is played', () => {
  const { conductor, notes, go } = orchestra();
  go(2);
  const before = notes.length;
  conductor.advance(12);
  const late = notes.slice(before);
  assert.ok(late.length < 8 && late.every(({ at }) => at >= 12));
});

test('the conductor has a chord before the first tune, and finds the tone for any time after', () => {
  const { conductor, go } = orchestra();
  assert.equal(conductor.toneAt(0, 0), toneOf('C', 0));
  conductor.answer('grow');
  go(1);
  assert.equal(conductor.toneAt(1, 0) % 12, 7, 'the first bar is in G');
});

test('the notes on the music say what the tunes are', () => {
  const notes = readFileSync(new URL('../docs/music/notes.md', import.meta.url), 'utf8').replace(/ \([\d/]+\)/g, '');
  for (const { name, key, tempo, melody } of TUNES) {
    for (const what of [name, key, `${tempo} beats`]) assert.ok(notes.includes(what), `${name}: ${what}`);
    const firstBar = melody.trim().split('|')[0].match(/[A-G][#b]?\d/g).join(' ');
    assert.ok(notes.includes(firstBar), `${name}: ${firstBar}`);
  }
});

test('nothing in the rules knows of music or sound', () => {
  const folder = new URL('../src/rules/', import.meta.url);
  for (const file of readdirSync(folder, { recursive: true }).filter((name) => name.endsWith('.js'))) {
    assert.doesNotMatch(readFileSync(new URL(file, folder), 'utf8'), /music|sound\.js|from '.*page/, file);
  }
});
