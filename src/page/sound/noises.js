/** A sound for everything that happens. What has a pitch takes it from the chord that sounds, so it is in tune with the music. */
import { frequencyOf } from '../../music/notes.js';

/** Landings softer than this are not heard, harder ones not louder: m/s. */
const SOFTEST = 1;
const HARDEST = 11;
/** The same sound is not begun again sooner than this: seconds. */
const APART = 0.07;
/** When the stars of the card drop into their places, as in style.css, and the tone of each. */
const STAR_DROPS = [0.75, 1.25, 1.75];
const STAR_TONES = [6, 7, 9];

/** How loud something that comes at a speed is, from 0 to 1. */
export const loudnessOf = (speed) => Math.min(1, Math.max(0, (speed - SOFTEST) / (HARDEST - SOFTEST))) ** 0.7;

/** How loud rolling is, and how high: nothing at rest, more the faster. */
export const rollingAt = (speed) => {
  const share = Math.min(1, speed / 11);
  return { loudness: 0.32 * share ** 1.3, frequency: 140 + 520 * share };
};

export class Noises {
  /** `toneAt(time, tone)` is the pitch of a tone of the chord. */
  constructor(instruments, bus, toneAt) {
    Object.assign(this, { instruments, bus, toneAt, last: new Map() });
    this.#startRolling(instruments.ctx);
  }

  /** The noise of rolling is always there; only its loudness follows the blobs. */
  #startRolling(ctx) {
    const source = ctx.createBufferSource();
    this.rollFilter = ctx.createBiquadFilter();
    this.rollGain = ctx.createGain();
    Object.assign(source, { buffer: this.instruments.noise, loop: true });
    this.rollFilter.type = 'lowpass';
    this.rollGain.gain.value = 0;
    source.connect(this.rollFilter).connect(this.rollGain).connect(this.bus);
    source.start();
  }

  roll(speed, now) {
    const { loudness, frequency } = rollingAt(speed);
    this.rollGain.gain.setTargetAtTime(loudness, now, 0.06);
    this.rollFilter.frequency.setTargetAtTime(frequency, now, 0.06);
  }

  #note(at, tone, seconds, loudness, instrument = 'harp') {
    this.instruments.note(this.bus, { instrument, at, seconds, pitch: this.toneAt(at, tone), loudness });
  }

  /** A tone of the chord that slides to another. */
  #slide(at, from, to, seconds, loudness) {
    const [low, high] = [from, to].map((tone) => frequencyOf(this.toneAt(at, tone)));
    this.instruments.glide(this.bus, { at, from: low, to: high, seconds, loudness, wave: 'triangle' });
  }

  #thud(at, from, loudness, seconds = 0.18) {
    this.instruments.glide(this.bus, { at, from, to: from * 0.38, seconds, loudness });
  }

  #hiss(at, frequency, to, seconds, loudness) {
    this.instruments.hiss(this.bus, { at, frequency, to, seconds, loudness });
  }

  #sounds = {
    land: (at, { speed, blob }) => {
      const loudness = loudnessOf(speed);
      if (loudness === 0) return;
      // The bigger the body, the deeper.
      this.#thud(at, 210 / blob.body.size ** 0.35, 0.75 * loudness);
      this.#hiss(at, 700, 260, 0.09, 0.3 * loudness);
    },
    bump: (at, { speed }) => {
      const loudness = 0.35 + 0.5 * Math.min(1, speed / 7);
      this.#thud(at, 120, loudness, 0.3);
      this.#hiss(at, 260, 120, 0.22, loudness * 0.6);
    },
    eat: (at) => {
      this.#hiss(at, 1500, 700, 0.04, 0.35);
      this.#note(at, 6, 0.1, 0.9);
      this.#note(at + 0.07, 8, 0.15, 0.9);
    },
    split: (at) => [9, 7, 8, 6].forEach((tone, i) => {
      this.#slide(at + i * 0.045, tone - 1, tone, 0.06, 0.16);
      this.#hiss(at + i * 0.045, 1100, 500, 0.03, 0.2);
    }),
    join: (at) => {
      this.#slide(at, 3, 5, 0.16, 0.2);
      this.#note(at + 0.13, 6, 0.2, 0.7);
    },
    lost: (at) => this.#slide(at, 6, 0, 0.7, 0.26),
    prick: (at) => {
      this.#hiss(at, 3200, 1800, 0.05, 0.45);
      this.#slide(at, 7, 4, 0.2, 0.2);
    },
    bounce: (at, { speed }) => this.#slide(at, 2, 5, 0.22, 0.12 + 0.3 * loudnessOf(speed)),
    splash: (at, { speed }) => this.#hiss(at, 1700, 380, 0.34, 0.15 + 0.5 * loudnessOf(speed)),
    open: (at) => {
      this.#hiss(at, 180, 320, 0.7, 0.6);
      this.#thud(at + 0.66, 100, 0.5);
    },
    home: (at) => this.#note(at, 6, 0.3, 0.8, 'bell'),
    finish: (at) => {
      this.#hiss(at, 900, 2400, 0.25, 0.25);
      [3, 5, 7].forEach((tone, i) => this.#note(at + i * 0.06, tone, 0.6, 0.6, 'bell'));
    },
  };

  /** Plays what belongs to the events of one picture. */
  hear(events, now) {
    for (const event of events) {
      const sound = this.#sounds[event.type];
      if (!sound || now - (this.last.get(event.type) ?? -1) < APART) continue;
      this.last.set(event.type, now);
      sound(now, event);
    }
  }

  /** Each star that was won has its own note, sounding as it drops into its place. */
  stars(won, now) {
    won.forEach((isWon, i) => { if (isWon) this.#note(now + STAR_DROPS[i], STAR_TONES[i], 0.5, 1, 'bell'); });
  }
}
