import { Spring, approach, clamp } from '../../ease.js';
import { Creature } from './creature.js';
import { paintBody, paintEye } from './parts.js';

const FLOATS_AT = 2.5;
/** How far from home it follows, and how far behind the blob it keeps: metres. */
const RANGE = 8;
const BEHIND = 1.5;
const THREADS = 5;

/** Dawdle follows: a seed under a bell of felt that floats after the blob as far as it dares, and never catches up. */
export class Dawdle extends Creature {
  slides = 0;

  puff = new Spring(40, 5);

  trail = new Spring(14, 4);

  height = FLOATS_AT;

  live({ nearest, tilt, shake }, dt) {
    if (nearest) this.turnTo(nearest.dx, dt);
    if (shake > 0) this.puff.push(5 * shake);
    const before = this.x;
    const goal = nearest ? nearest.place.x - Math.sign(nearest.dx) * BEHIND : this.home;
    this.x = approach(this.x, clamp(goal, this.home - RANGE, this.home + RANGE), 0.8, dt);
    const ground = this.heightAt(this.x) ?? this.y;
    this.height = approach(this.height, ground - this.y + FLOATS_AT, 3, dt);
    this.puff.advance(dt);
    // The threads stay behind the bell, and fall the way gravity pulls.
    this.trail.advance(dt, tilt * 0.9 - clamp((this.x - before) / Math.max(dt, 0.001) / 3, -0.6, 0.6));
  }

  paint(ctx, art) {
    ctx.save();
    this.enter(ctx, { y: this.y + this.height + this.puff.value * 1.6 + 0.14 * Math.sin(this.time * 1.5), facing: 1 });
    const beat = 0.045 * Math.sin(this.time * 3) + clamp(this.puff.value, -0.2, 0.2);
    ctx.rotate(this.trail.value * 0.3);
    ctx.lineCap = 'round';
    ctx.lineWidth = 0.018;
    ctx.strokeStyle = 'rgba(152, 168, 186, 0.9)';
    ctx.beginPath();
    for (let i = 0; i < THREADS; i += 1) {
      const x = (i / (THREADS - 1) - 0.5) * 0.4;
      const long = 0.5 + 0.16 * Math.sin(i * 2.4);
      const wave = 0.05 * Math.sin(this.time * 2.2 + i);
      ctx.moveTo(x, 0);
      ctx.quadraticCurveTo(x + wave, long * 0.5, x + Math.sin(this.trail.value) * long + wave, Math.cos(this.trail.value) * long);
    }
    ctx.stroke();
    ctx.scale((1 + beat) * (this.facing < 0 ? -1 : 1), 1 - beat);
    paintBody(ctx, art, 'dawdle');
    for (const x of [0.04, 0.17]) paintEye(ctx, x, -0.13, 0.034, this);
    ctx.restore();
  }
}
