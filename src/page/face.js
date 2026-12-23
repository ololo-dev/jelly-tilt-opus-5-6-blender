import { between, chanceAt } from './chance.js';
import { Spring, approach, clamp, wrapAngle } from './ease.js';

const BLINK_TIME = 0.16;
/** Above this spin, rad/s, the face simply rolls along. */
const FREE_SPIN = 3;
/** Slower than this Lummock is waiting, m/s. */
const WAITING = 0.25;
/** Seconds of waiting until it yawns, and until it falls asleep. */
const YAWNS = [4.5, 7];
const YAWN_TIME = 1.3;
const SLEEPS = [9, 13];
/** Metres: how far it sees what interests it. */
const SEES = 6;

/** What an event does to the face: the mood, for how long, and how much the body quivers. */
export const FEELINGS = {
  hurt: { seconds: 0.7, quiver: 1.5 },
  yum: { seconds: 0.75, quiver: 1.6 },
  startled: { seconds: 0.6, quiver: 1.8 },
  cosy: { seconds: 1, quiver: 2 },
  flat: { seconds: 0.28, quiver: 1.2 },
};

/**
 * How Lummock feels and where it looks. The face floats in the jelly: it turns
 * with the body while that spins, and rights itself when the body is slow. Every
 * blob has a temper of its own that follows from its number, so singles differ.
 */
export class Face {
  constructor(seed = 0) {
    this.seed = seed;
    this.angle = 0;
    this.time = 0;
    this.gaze = { x: 0.4, y: 0 };
    this.untilBlink = 0.5 + 2 * chanceAt(seed, 1);
    this.mood = 'calm';
    this.waited = 0;
    /** Seconds by which it is slower than the quickest to notice something. */
    this.slowness = 0.32 * chanceAt(seed, 2);
    this.yawnsAt = between(YAWNS, seed, 3);
    this.sleepsAt = between(SLEEPS, seed, 4);
    this.feelings = [];
    this.pip = { x: new Spring(130, 7), y: new Spring(130, 7) };
    /** How much wider than high the skin quivers after something has happened. */
    this.quiver = new Spring(420, 8);
    this.last = null;
    this.count = 0;
  }

  /** Stills the skin at once, for those who asked for less motion. */
  settle() {
    Object.assign(this.quiver, { value: 0, speed: 0 });
  }

  /** Something happened: it shows after a moment, sooner or later as its temper is. */
  feel(name) {
    this.feelings.push({ name, from: this.time + this.slowness, to: this.time + this.slowness + FEELINGS[name].seconds });
    this.quiver.push(FEELINGS[name].quiver * (0.8 + 0.4 * chanceAt(this.seed, 5)));
    this.waited = 0;
  }

  #moodOf({ finished, charge, inAir, squeezed, speed }) {
    this.feelings = this.feelings.filter(({ to }) => to > this.time);
    const feeling = this.feelings.findLast(({ from }) => from <= this.time);
    if (feeling) return feeling.name;
    if (finished) return 'glad';
    if (charge > 0) return 'braced';
    if (inAir) return 'amazed';
    if (squeezed) return 'squeezed';
    if (speed > 3 + 1.2 * this.slowness * 3) return 'thrilled';
    if (this.waited > this.sleepsAt) return 'asleep';
    return this.waited > this.yawnsAt && this.waited < this.yawnsAt + YAWN_TIME ? 'yawning' : 'calm';
  }

  /** `spin` is anticlockwise in the level; angles on the screen run clockwise. `sights` are places it might look at. */
  advance(state, dt) {
    this.time += dt;
    this.waited = state.speed < WAITING && !state.inAir && state.charge === 0 ? this.waited + dt : 0;
    this.mood = this.#moodOf(state);
    const righting = 4 * (1 - Math.min(1, Math.abs(state.spin) / FREE_SPIN));
    this.angle = approach(wrapAngle(this.angle - state.spin * dt), 0, righting, dt);
    const look = this.#lookFor(state);
    this.gaze.x = approach(this.gaze.x, clamp(look.x, -1, 1), 6, dt);
    this.gaze.y = approach(this.gaze.y, clamp(look.y, -1, 1), 6, dt);
    this.untilBlink -= dt;
    if (this.untilBlink < -BLINK_TIME) {
      this.count += 1;
      this.untilBlink = 1.2 + 3 * chanceAt(this.seed, 6, this.count);
    }
    this.quiver.advance(dt);
    this.#sloshPip(state, dt);
  }

  /** On the move it looks where it goes; at rest at what is near, or about. */
  #lookFor({ x, y, vx, vy, speed, squeezed, sights = [] }) {
    if (squeezed) return { x: vx / 3, y: -0.8 };
    if (speed > 1.2) return { x: vx / 3, y: -vy / 5 };
    // It tires of each sight, and one single is taken by another than the next.
    const turn = Math.floor(this.time / 1.7 + this.seed);
    const near = sights.filter((sight) => Math.hypot(sight.x - x, sight.y - y) < SEES);
    if (near.length > 0 && chanceAt(this.seed, 7, turn) < 0.75) {
      const sight = near[Math.floor(near.length * chanceAt(this.seed, 8, turn))];
      const far = Math.hypot(sight.x - x, sight.y - y) || 1;
      return { x: (sight.x - x) / far, y: -(sight.y - y) / far };
    }
    return { x: 2 * chanceAt(this.seed, 9, turn) - 1, y: 0.9 * chanceAt(this.seed, 10, turn) - 0.6 };
  }

  /** How open the eyes are, from 0 to 1. */
  get open() {
    if (this.mood === 'yawning') return 0.4;
    if (this.untilBlink > 0) return 1;
    return Math.abs(1 + (2 * this.untilBlink) / BLINK_TIME);
  }

  /** The pip is heavy: each change of speed leaves it behind for a moment. */
  #sloshPip({ vx, vy }, dt) {
    if (this.last) {
      this.pip.x.push((this.last.vx - vx) * 0.5);
      this.pip.y.push((vy - this.last.vy) * 0.5);
    }
    this.last = { vx, vy };
    this.pip.x.advance(dt);
    this.pip.y.advance(dt);
  }

  pipOffset() {
    return { x: clamp(this.pip.x.value, -0.2, 0.2), y: clamp(this.pip.y.value, -0.2, 0.2) };
  }
}
