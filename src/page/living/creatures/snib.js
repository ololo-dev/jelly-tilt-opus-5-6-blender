import { approach } from '../../ease.js';
import { Creature } from './creature.js';
import { paintBody, paintEye } from './parts.js';

const SHY = 2.7;
const DEEP = 0.82;
/** Seconds that it stays below after the last fright. */
const WAITS = 0.9;

/** Snib hides: it stands in its hole, ducks when a blob comes near, and looks out again when it has gone. */
export class Snib extends Creature {
  /** It has its hole to hold on to. */
  slides = 0;

  out = 1;

  fright = 0;

  live({ nearest, tilt, shake }, dt) {
    this.fright = nearest && nearest.distance < SHY + nearest.place.radius ? WAITS : this.fright - dt;
    // The bump throws it out of its hole for a moment; when it is back, it has had enough.
    if (shake > 0) this.fright = WAITS;
    const wanted = Math.abs(tilt) > 0.12 ? 0.62 : 1;
    if (this.fright > 0 && this.lift === 0) this.out = approach(this.out, 0, 13, dt);
    else this.out = approach(this.out, wanted, this.lift > 0 ? 9 : 2.4, dt);
    this.lean = approach(this.lean ?? 0, tilt * 0.6, 5, dt);
    if (nearest) this.turnTo(nearest.dx, dt);
  }

  paint(ctx, art) {
    ctx.save();
    this.enter(ctx, { y: this.y, facing: 1 });
    ctx.fillStyle = '#2b2622';
    ctx.beginPath();
    ctx.ellipse(0, -0.02, 0.34, 0.09, 0, 0, 7);
    ctx.fill();
    ctx.beginPath();
    ctx.rect(-0.6, -3, 1.2, 3);
    ctx.clip();
    ctx.translate(0, DEEP * (1 - this.out) - this.lift);
    ctx.rotate(this.lean ?? 0);
    ctx.scale(this.facing, 1);
    paintBody(ctx, art, 'snib');
    for (const x of [-0.02, 0.135]) paintEye(ctx, x, -0.43, 0.042, this);
    ctx.restore();
  }
}
