import { COLORS } from '../../colors.js';

/** The pictures of the bodies, in metres: left, bottom, width, height. As in art/creatures.py. */
const BODIES = {
  snib: [-0.35, -0.02, 0.7, 0.86],
  'peerpod-head': [-0.3, -0.24, 0.6, 0.66],
  'peerpod-foot': [-0.35, -0.05, 0.7, 0.32],
  plod: [-0.68, 0, 1.4, 0.9],
  stilter: [-0.45, -0.2, 1.25, 0.95],
  'flit-wing': [-0.03, -0.15, 0.27, 0.38],
  dawdle: [-0.33, -0.04, 0.66, 0.48],
};

/** A body from its picture; without one, a plain soft shape in its place. */
export function paintBody(ctx, art, name) {
  const [left, bottom, width, height] = BODIES[name];
  const image = art.get(name);
  if (image) {
    ctx.drawImage(image, left, -bottom - height, width, height);
    return;
  }
  ctx.fillStyle = '#b5bba4';
  ctx.beginPath();
  ctx.ellipse(left + width / 2, -bottom - height / 2, width * 0.36, height * 0.36, 0, 0, 7);
  ctx.fill();
}

/** A round eye that looks to a side, or a line while it blinks. `facing` undoes the turn of the body. */
export function paintEye(ctx, x, y, size, { gaze, isBlinking, facing = 1 }, white = COLORS.paper) {
  if (isBlinking) {
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = size * 0.34;
    ctx.beginPath();
    ctx.moveTo(x - size * 0.8, y);
    ctx.lineTo(x + size * 0.8, y);
    ctx.stroke();
    return;
  }
  const dot = (dx, dy, radius, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x + dx, y + dy, radius, 0, 7);
    ctx.fill();
  };
  const [lookX, lookY] = [gaze.x * facing * size * 0.4, gaze.y * size * 0.4];
  dot(0, 0, size, white);
  dot(lookX, lookY, size * 0.58, COLORS.ink);
  dot(lookX - size * 0.18, lookY - size * 0.22, size * 0.19, '#fff');
}

/** A soft line through points: a neck, a leg, a thread. */
export function paintLimb(ctx, points, width, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.stroke();
}

/** Where the knee of a leg is between hip and foot, bent to one side: a leg of two equal parts. */
export function kneeOf([hipX, hipY], [footX, footY], part, side) {
  const [dx, dy] = [footX - hipX, footY - hipY];
  const length = Math.min(Math.hypot(dx, dy), 2 * part - 0.001) || 0.001;
  const out = Math.sqrt(part * part - (length / 2) ** 2) * side;
  return [hipX + dx / 2 + (dy / length) * out, hipY + dy / 2 - (dx / length) * out];
}
