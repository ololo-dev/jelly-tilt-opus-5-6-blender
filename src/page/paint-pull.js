import { MAX_TILT } from '../rules/numbers.js';
import { COLORS } from './colors.js';

/** Where the plumb line hangs, in shares of the screen's height, but clear of the readouts; and its size: pixels. */
const HANGS_AT = 0.235;
const HIGHEST = 168;
const RADIUS = 38;

/**
 * For a level that is drawn upright: which way gravity pulls. A plumb line for
 * the exact lean, and an arrow at each blob, longer the harder it is pulled aside.
 */
export function paintPull(ctx, camera, tilt, places) {
  ctx.save();
  ctx.translate(camera.width / 2, Math.min(camera.height * 0.45, Math.max(HIGHEST, camera.height * HANGS_AT)));
  ctx.lineCap = 'round';
  ctx.fillStyle = 'rgba(246, 241, 223, 0.92)';
  ctx.beginPath();
  ctx.arc(0, 0, RADIUS + 8, 0, 7);
  ctx.fill();
  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = -2; i <= 2; i += 1) {
    const angle = (i / 2) * MAX_TILT;
    const inner = RADIUS - (i % 2 === 0 ? 1 : -2);
    ctx.moveTo(Math.sin(angle) * inner, Math.cos(angle) * inner - 8);
    ctx.lineTo(Math.sin(angle) * (RADIUS + 5), Math.cos(angle) * (RADIUS + 5) - 8);
  }
  ctx.moveTo(0, -30);
  ctx.lineTo(Math.sin(tilt) * 48, -30 + Math.cos(tilt) * 48);
  ctx.stroke();
  ctx.fillStyle = COLORS.flag;
  ctx.beginPath();
  ctx.arc(Math.sin(tilt) * 48, -30 + Math.cos(tilt) * 48, 8, 0, 7);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  for (const place of places) paintArrow(ctx, camera, tilt, place);
}

function paintArrow(ctx, camera, tilt, { x, y, radius }) {
  const at = camera.toScreen(x, y);
  const from = (radius + 0.2) * camera.scale;
  const long = (0.22 + 0.5 * Math.abs(tilt / MAX_TILT)) * camera.scale;
  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.rotate(-tilt);
  ctx.beginPath();
  ctx.moveTo(0, from + long);
  ctx.lineTo(-9, from + long - 13);
  ctx.moveTo(0, from + long);
  ctx.lineTo(9, from + long - 13);
  ctx.moveTo(0, from + long);
  ctx.lineTo(0, from);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [width, color] of [[9, COLORS.paper], [4.5, COLORS.ink]]) {
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.stroke();
  }
  ctx.restore();
}
