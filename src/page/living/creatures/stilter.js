import { approach } from '../../ease.js';
import { kneeOf, paintBody, paintEye, paintLimb } from './parts.js';
import { Walker } from './walker.js';

const HIP = 0.92;
const PART = 0.52;
const PACE = { speed: 0.42, range: 1.1, rest: [2, 3.6] };
const STRIDE = 0.46;

/** Stilter has things to do: it wades about, dips its spoon, and takes to its wings when the world jolts. */
export class Stilter extends Walker {
  slides = 0.25;

  dip = 0;

  aloft = 0;

  live({ tilt, shake }, dt) {
    if (shake > 0) this.aloft = 1.3 + 0.4 * this.chance();
    this.aloft -= dt;
    // The wings hold it longer than a throw would.
    if (this.aloft > 0) this.liftSpeed = 1.6 * (this.aloft - 0.6);
    this.balance = approach(this.balance ?? 0, -tilt * 0.8, 6, dt);
    this.rests -= dt;
    const busy = this.rests > 0 && this.lift === 0;
    this.dip = approach(this.dip, busy ? 0.62 + 0.12 * Math.sin(this.time * 7) : 0, 6, dt);
    if (!busy && this.lift === 0 && Math.abs(tilt) < 0.12) this.walk(PACE, dt);
  }

  #legOf(ahead) {
    if (this.lift > 0) return [-0.22 - 0.1 * ahead, -HIP + 0.86];
    const [forward, up] = this.footOf(ahead, STRIDE, 0.16);
    return [forward, -up];
  }

  paint(ctx, art) {
    ctx.save();
    this.enter(ctx);
    for (const [ahead, color] of [[0.5, '#a08f6f'], [0, '#bda985']]) {
      const [hip, foot] = [[-0.02, -HIP], this.#legOf(ahead)];
      paintLimb(ctx, [hip, kneeOf(hip, foot, PART, -1), foot, [foot[0] + 0.12, foot[1]]], 0.035, color);
    }
    ctx.translate(0, -HIP - 0.04);
    ctx.rotate(this.dip + (this.balance ?? 0) * this.facing);
    if (this.lift > 0) this.#paintWing(ctx);
    paintBody(ctx, art, 'stilter');
    paintEye(ctx, 0.385, -0.48, 0.03, this);
    ctx.restore();
  }

  #paintWing(ctx) {
    const beat = Math.sin(this.time * 24);
    ctx.fillStyle = '#a9b3ae';
    ctx.beginPath();
    ctx.moveTo(0.14, -0.06);
    ctx.quadraticCurveTo(-0.02, -0.36 * beat - 0.12, -0.42, -0.62 * beat - 0.08);
    ctx.quadraticCurveTo(-0.32, -0.16 * beat, -0.18, -0.02);
    ctx.fill();
  }
}
