import { COLORS } from '../colors.js';

const RIPPLE = 0.035;

const surfaceOf = ({ from, to, surfaceAt }, time) => {
  const count = Math.ceil((to - from) / 0.25);
  return Array.from({ length: count + 1 }, (_, i) => {
    const x = from + ((to - from) * i) / count;
    return { x, y: -surfaceAt(x) + RIPPLE * Math.sin(x * 2.3 + time * 2.6) + RIPPLE * 0.6 * Math.sin(x * 4.1 - time * 1.9) };
  });
};

const follow = (ctx, points) => {
  ctx.beginPath();
  points.forEach(({ x, y }, i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
};

/** Fills from the surface down past the bed; the ground is painted over what is too much. */
function fill(ctx, { from, to }, surface, { ground }, color) {
  const deep = -ground.lowest + 1;
  follow(ctx, surface);
  ctx.lineTo(to, deep);
  ctx.lineTo(from, deep);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

export function behind(ctx, thing, view) {
  const surface = surfaceOf(thing, view.time);
  const highest = Math.min(...surface.map(({ y }) => y));
  const color = ctx.createLinearGradient(0, highest, 0, highest + 7);
  color.addColorStop(0, COLORS.waterLight);
  color.addColorStop(1, COLORS.waterDeep);
  fill(ctx, thing, surface, view, color);
  // The far edge of the surface: one looks a little down on it.
  follow(ctx, surface.map(({ x, y }) => ({ x, y: y - 0.07 })));
  ctx.lineWidth = 0.16;
  ctx.strokeStyle = COLORS.waterRim;
  ctx.stroke();
}

/** What is under water is seen through it; light runs along the surface and glints below it. */
export function over(ctx, thing, view) {
  const { time } = view;
  const surface = surfaceOf(thing, time);
  fill(ctx, thing, surface, view, COLORS.waterVeil);
  follow(ctx, surface);
  ctx.lineWidth = 0.06;
  ctx.strokeStyle = COLORS.foam;
  ctx.stroke();
  ctx.lineWidth = 0.035;
  ctx.lineCap = 'round';
  ctx.globalAlpha = 0.35;
  ctx.beginPath();
  for (let i = 2; i < surface.length - 3; i += 5) {
    const { x, y } = surface[i];
    const down = 0.35 + 0.5 * (i % 3);
    const drift = 0.3 * Math.sin(time * 0.9 + i);
    ctx.moveTo(x + drift, y + down);
    ctx.quadraticCurveTo(x + drift + 0.3, y + down + 0.08, x + drift + 0.6, y + down);
  }
  ctx.stroke();
  ctx.globalAlpha = 1;
}
