import { chanceAt } from '../../chance.js';
import { Spring, approach, clamp } from '../../ease.js';
import { GRAVITY } from '../../../rules/numbers.js';

const BLINK = 0.14;
/** Speed at which a full bump throws a creature up, m/s, and how much less for the calmest of them. */
const THROWN = 4.2;
/** How far one sees a blob, metres. */
const SEES = 9;
/** Their pictures are drawn this much bigger than they were modelled. */
const GROWN = 1.25;

/**
 * What all creatures have in common: a home, a height over the ground, eyes that
 * blink and look somewhere, and a body that a bump throws up and a tilt lets slide.
 * A kind says in `live` what it does with that, and in `paint` how it looks.
 */
export class Creature {
  /** Metres that it slides downhill in a fully tilted world. */
  slides = 0.5;

  constructor({ x, y, seed, heightAt }) {
    Object.assign(this, { home: x, x, y, seed, heightAt, time: 10 * chanceAt(seed, 1) });
    this.lift = 0;
    this.liftSpeed = 0;
    this.slide = new Spring(30, 9);
    this.gaze = { x: 0.6, y: 0 };
    this.untilBlink = 3 * chanceAt(seed, 2);
    this.facing = 1;
  }

  /** The next number of its own; the same life on every visit. */
  chance() {
    this.count = (this.count ?? 0) + 1;
    return chanceAt(this.seed, 3, this.count);
  }

  /** `around` is {tilt, places, shake}: the lean of the world, the blobs, and a bump from 0 to 1 at the moment it comes. */
  advance(around, dt) {
    this.time += dt;
    this.untilBlink -= dt;
    if (this.untilBlink < -BLINK) this.untilBlink = 1 + 3.5 * this.chance();
    this.slide.advance(dt, around.tilt * 2 * this.slides);
    if (around.shake > 0 && this.lift === 0) this.liftSpeed = THROWN * around.shake * (0.7 + 0.3 * this.chance());
    if (this.liftSpeed !== 0 || this.lift > 0) {
      this.liftSpeed -= GRAVITY * dt;
      this.lift = Math.max(0, this.lift + this.liftSpeed * dt);
      if (this.lift === 0) this.liftSpeed = 0;
    }
    const nearest = this.#nearest(around.places);
    const [lookX, lookY] = nearest ? [nearest.dx / nearest.distance, -nearest.dy / nearest.distance] : [0.6 * this.facing, 0];
    this.gaze.x = approach(this.gaze.x, lookX, 7, dt);
    this.gaze.y = approach(this.gaze.y, lookY, 7, dt);
    this.live({ ...around, nearest }, dt);
  }

  /** The blob next to it as {place, dx, dy, distance}, or null if none is in sight. */
  #nearest(places) {
    let nearest = null;
    for (const place of places) {
      const [dx, dy] = [place.x - this.x, place.y - this.y - 0.4];
      const distance = Math.hypot(dx, dy) || 1;
      if (distance < SEES && distance < (nearest?.distance ?? Infinity)) nearest = { place, dx, dy, distance };
    }
    return nearest;
  }

  get isBlinking() {
    return this.untilBlink < 0;
  }

  /** Turns `ctx` to the creature's own measures: a place over its home, or its foot, at the origin, y down. */
  enter(ctx, { x = this.x + this.slide.value, y = this.heightHere() + this.lift, facing = this.facing } = {}) {
    ctx.translate(x, -y);
    ctx.scale(GROWN * facing, GROWN);
  }

  heightHere() {
    return this.heightAt(this.x + this.slide.value) ?? this.y;
  }

  /** Turns to the side of `way`, through a narrow moment and not at once. */
  turnTo(way, dt) {
    const goal = way < 0 ? -1 : 1;
    this.facing = clamp(this.facing + goal * 7 * dt, -1, 1);
  }
}
