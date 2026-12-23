import { Spring, approach, clamp } from '../../ease.js';
import { Creature } from './creature.js';
import { paintBody, paintEye } from './parts.js';

const TALL = 0.95;
const LEANS = 0.42;

/** Peerpod watches: it is rooted to its place, and its one eye follows the blob wherever it goes. */
export class Peerpod extends Creature {
  slides = 0;

  neck = new Spring(90, 7);

  bow = new Spring(60, 6);

  wonder = 0;

  live({ nearest, tilt, shake }, dt) {
    if (shake > 0) this.neck.push(6 * shake);
    const near = nearest ? clamp(1 - (nearest.distance - nearest.place.radius) / 2.4, 0, 1) : 0;
    // It stretches to see what is far, and draws back from what is close.
    this.neck.advance(dt, nearest ? 0.12 - 0.42 * near : 0);
    this.bow.advance(dt, (nearest ? clamp(nearest.dx * 0.1, -LEANS, LEANS) * (1 - 1.6 * near) : 0) + tilt * 0.7);
    this.wonder = approach(this.wonder, near, 6, dt);
  }

  paint(ctx, art) {
    ctx.save();
    this.enter(ctx);
    const height = TALL * clamp(1 + this.neck.value, 0.5, 1.5);
    const [x, y] = [Math.sin(this.bow.value) * height, -Math.cos(this.bow.value) * height];
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#8fa98a';
    ctx.lineWidth = 0.085;
    ctx.beginPath();
    ctx.moveTo(0, -0.12);
    ctx.quadraticCurveTo(-x * 0.35, y * 0.55, x, y + 0.08);
    ctx.stroke();
    paintBody(ctx, art, 'peerpod-foot');
    ctx.translate(x, y);
    ctx.rotate(this.bow.value * 0.5 + this.gaze.x * 0.12);
    paintBody(ctx, art, 'peerpod-head');
    paintEye(ctx, 0.03, 0, 0.115 * (1 + 0.12 * this.wonder), this);
    ctx.restore();
  }
}
