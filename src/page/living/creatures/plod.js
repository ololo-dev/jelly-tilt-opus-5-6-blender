import { approach } from '../../ease.js';
import { paintBody, paintEye, paintLimb } from './parts.js';
import { Walker } from './walker.js';

const PACE = { speed: 0.24, range: 1.3, rest: [1.5, 3.5] };
const STRIDE = 0.17;
/** Where the legs are, and how far each is ahead in the step. */
const LEGS = [[-0.34, 0, 0], [0.2, 0.5, 0], [-0.24, 0.5, 1], [0.3, 0, 1]];
const STEEP = 0.12;

/** Plod minds its own business: it carries its garden to and fro, stops to chew, and lets the world roll by. */
export class Plod extends Walker {
  braced = 0;

  live({ tilt }, dt) {
    this.braced = approach(this.braced, Number(Math.abs(tilt) > STEEP), 7, dt);
    this.rests -= dt;
    if (this.rests < 0 && this.braced < 0.4 && this.lift === 0) this.walk(PACE, dt);
  }

  paint(ctx, art) {
    ctx.save();
    this.enter(ctx);
    const paintLegs = (row, color) => {
      for (const [x, ahead, which] of LEGS) {
        if (which !== row) continue;
        const [dx, up] = this.footOf(ahead, STRIDE, 0.06);
        const spread = this.braced * Math.sign(x) * 0.12;
        paintLimb(ctx, [[x, -0.18], [x + dx * (1 - this.braced) + spread, -0.045 - up]], 0.1, color);
      }
    };
    paintLegs(0, '#a99c80');
    ctx.save();
    ctx.translate(0, 0.07 * this.braced - 0.05 + (this.rests > 0 ? 0.008 * Math.sin(this.time * 9) : 0.012 * Math.sin(this.walked * 18)));
    paintBody(ctx, art, 'plod');
    paintEye(ctx, 0.6, -0.31, 0.034, { gaze: { x: 0.7, y: 0.1 }, isBlinking: this.isBlinking });
    ctx.restore();
    paintLegs(1, '#cfc2a4');
    ctx.restore();
  }
}
