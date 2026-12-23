import { chanceAt } from '../../chance.js';
import { approach } from '../../ease.js';
import { Creature } from './creature.js';
import { paintBody, paintEye, paintLimb } from './parts.js';

const FLOCK = 4;
const SHY = 2.4;
/** Seconds in the air after the last fright. */
const AWAY = 3.2;

/** Flits flee: a few of them sit in the grass, whirl up when a blob comes or the world jolts, and settle again. */
export class Flit extends Creature {
  slides = 0;

  fright = 0;

  alarmed = 0;

  flock = Array.from({ length: FLOCK }, (_, i) => ({
    perch: { x: (i - (FLOCK - 1) / 2) * 0.42 + 0.2 * (chanceAt(this.seed, 5, i) - 0.5), y: 0.34 + 0.34 * chanceAt(this.seed, 6, i) },
    phase: 6 * chanceAt(this.seed, 7, i),
    size: 0.62 + 0.3 * chanceAt(this.seed, 8, i),
    up: 0,
  }));

  live({ nearest, shake, tilt }, dt) {
    if (shake > 0 || (nearest && nearest.distance < SHY + nearest.place.radius)) this.fright = AWAY;
    this.fright -= dt;
    this.alarmed = this.fright > 0 ? this.alarmed + dt : 0;
    this.side = approach(this.side ?? 0, nearest ? -Math.sign(nearest.dx) : 0, 1.5, dt);
    this.lean = tilt;
    this.flock.forEach((one, i) => {
      // Not all at once: one after the other they notice, and one after the other they trust the peace.
      const isUp = this.alarmed > 0.07 * i && this.fright > 0.35 * i;
      one.up = approach(one.up, Number(isUp), isUp ? 2.6 : 1.3, dt);
    });
  }

  paint(ctx, art) {
    ctx.save();
    this.enter(ctx, { y: this.y, facing: 1 });
    for (const one of this.flock) this.#paintOne(ctx, art, one);
    ctx.restore();
  }

  #paintOne(ctx, art, { perch, phase, size, up }) {
    const turn = this.time * 2.6 + phase;
    ctx.save();
    ctx.translate(
      perch.x + up * (1.1 * (this.side ?? 0) + 0.55 * Math.sin(turn)),
      -perch.y - up * (1.7 + 0.5 * Math.sin(turn * 1.7) + 0.4 * Math.cos(phase)),
    );
    ctx.rotate(up * 0.35 * Math.cos(turn) - (1 - up) * (this.lean ?? 0));
    ctx.scale(size, size);
    const open = up > 0.08 ? 0.28 + 0.72 * Math.abs(Math.sin(this.time * 15 + phase)) : 0.5 + 0.22 * Math.sin(this.time * 1.3 + phase);
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side * open, 1);
      paintBody(ctx, art, 'flit-wing');
      ctx.restore();
    }
    paintLimb(ctx, [[0, -0.09], [0, 0.1]], 0.045, '#7d8a86');
    for (const side of [-1, 1]) {
      paintLimb(ctx, [[side * 0.012, -0.12], [side * 0.06, -0.2]], 0.012, '#7d8a86');
      paintEye(ctx, side * 0.026, -0.12, 0.022, this);
    }
    ctx.restore();
  }
}
