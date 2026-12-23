/** Reads the scores in time: says which note is due when, and lets every change begin on a beat. It makes no sound itself. */
import { PHRASES, voicesFor } from './answers.js';
import { toneOf } from './notes.js';
import { chordAt, scoreOf } from './score.js';
import { TUNES } from './tunes.js';

const SCORES = new Map(TUNES.map((tune) => [tune.for, scoreOf(tune)]));
/** Notes are handed out this long before they sound, so that a slow picture makes no gap: seconds. */
const AHEAD = 0.25;
/** A note that is later than this is left out rather than played out of time. */
const TOO_LATE = 0.05;
const PHRASE_LOUDNESS = 0.55;

/** Which instrument plays a voice of a tune. */
const instrumentOf = ({ sounds }, voice) => sounds[voice] ?? { bass: 'bass', scatter: 'harp', shimmer: 'bell' }[voice];

/** All notes of a score in the order they sound, each with its voice. */
const inOrder = ({ voices }) => Object.entries(voices)
  .flatMap(([voice, notes]) => notes.map((note) => ({ ...note, voice })))
  .sort((one, other) => one.beat - other.beat);

export class Conductor {
  /** `play` is given each note: {instrument, at, seconds, pitch or drum, loudness}. */
  constructor(play) {
    this.play = play;
    this.score = null;
    /** The place whose tune is asked for. */
    this.goal = null;
    this.levels = voicesFor(null);
    this.phrase = [];
    /** For each tune that was left the bar it goes on from. */
    this.left = new Map();
  }

  #timeOf(beat) {
    return this.zero + (beat * 60) / this.score.tempo;
  }

  /** The first beat of which nothing has been handed out yet. */
  get #nextBeat() {
    return Math.ceil(this.reached);
  }

  /** The tune of this place takes over at the next beat; the one that plays already goes on. */
  changeTo(place) {
    this.goal = place;
  }

  /** From the next beat on the voices are as loud as this. */
  follow(levels) {
    if (Object.entries(levels).every(([voice, level]) => this.levels[voice] === level)) return;
    if (this.score && this.reached >= this.changesAt) this.before = this.levels;
    if (this.score) this.changesAt = this.#nextBeat;
    this.levels = levels;
  }

  /** Plays a phrase from the next beat on, in the harmony that sounds then. */
  answer(name) {
    if (!this.score) return;
    const start = this.#nextBeat;
    this.phrase = PHRASES[name].map(([after, tone, length]) => ({
      beat: start + after, length, pitch: toneOf(chordAt(this.score, start + after), tone),
    }));
  }

  /** The pitch of a tone of the chord that sounds at a time, so that a sound is in tune with the music. */
  toneAt(time, tone) {
    if (!this.score) return toneOf('C', tone);
    return toneOf(chordAt(this.score, ((time - this.zero) * this.score.tempo) / 60), tone);
  }

  /** Begins, or goes on with, the tune of the place asked for; its beat falls on `time`. */
  #begin(time) {
    this.score = SCORES.get(this.goal);
    this.notes = inOrder(this.score);
    this.reached = this.left.get(this.goal) ?? 0;
    this.zero = time - (this.reached * 60) / this.score.tempo;
    this.next = this.notes.findIndex(({ beat }) => beat >= this.reached);
    this.round = 0;
    this.before = this.levels;
    this.changesAt = this.reached;
    this.phrase = [];
  }

  /** Remembers the bar that was being played, for the next visit. */
  #leave() {
    const { beats, length } = this.score;
    this.left.set(this.score.for, (Math.floor(this.reached / beats) * beats) % length);
  }

  #hand({ beat, length = 0, pitch, drum }, instrument, loudness, now) {
    const at = this.#timeOf(beat);
    if (loudness === 0 || at < now - TOO_LATE) return;
    this.play({ instrument, at: Math.max(at, now), seconds: (length * 60) / this.score.tempo, pitch, drum, loudness });
  }

  /** Hands out all that sounds before beat `end`. */
  #playUntil(end, now) {
    for (;;) {
      const note = this.notes[this.next];
      const beat = note.beat + this.round * this.score.length;
      if (beat >= end) break;
      const levels = beat < this.changesAt ? this.before : this.levels;
      this.#hand({ ...note, beat }, instrumentOf(this.score, note.voice), levels[note.voice], now);
      this.next += 1;
      if (this.next === this.notes.length) {
        this.next = 0;
        this.round += 1;
      }
    }
    for (const note of this.phrase) if (note.beat < end) this.#hand(note, 'bell', PHRASE_LOUDNESS, now);
    this.phrase = this.phrase.filter(({ beat }) => beat >= end);
    this.reached = Math.max(this.reached, end);
  }

  /** To be called for every picture; `now` is the time of the sound card in seconds. */
  advance(now) {
    if (!this.goal) return;
    if (!this.score) this.#begin(now + AHEAD / 2);
    const end = ((now + AHEAD - this.zero) * this.score.tempo) / 60;
    if (this.goal !== this.score.for && end > this.#nextBeat) {
      const last = this.#nextBeat;
      this.#playUntil(last, now);
      const time = this.#timeOf(last);
      this.#leave();
      this.#begin(time);
      this.advance(now);
      return;
    }
    this.#playUntil(end, now);
  }
}
