import { radiusOf } from '../rules/body.js';
import { packed } from '../rules/reshape.js';
import { COLORS } from './colors.js';
import { clamp } from './ease.js';
import { coverOf, stretchOf, swell, traceSmooth } from './shape.js';

/** The picture of the skin reaches this far from its middle, in radii of the ball in it. */
const SKIN_REACH = 1.12;
/** A bigger blob has a bigger face, but not by as much. */
const FACE_SHRINKS = 0.17;
/** So little that the picture never leaves the ground the rules have put it on. */
const MOST_QUIVER = 0.05;

/** Bubbles caught in the jelly: angle, distance and size, in shares of the radius. */
const BUBBLES = [
  [0.4, 0.72, 0.055], [1.5, 0.58, 0.035], [2.3, 0.78, 0.045], [3.6, 0.66, 0.06], [4.4, 0.8, 0.03], [5.5, 0.62, 0.04],
];

function paintPlainJelly(ctx) {
  const jelly = ctx.createRadialGradient(-0.35, -0.4, 0.1, 0, 0, 1.15);
  jelly.addColorStop(0, COLORS.jellyLight);
  jelly.addColorStop(0.5, COLORS.jelly);
  jelly.addColorStop(1, COLORS.jellyDark);
  ctx.fillStyle = jelly;
  ctx.fillRect(-1.5, -1.5, 3, 3);
}

/** Where the pips lie, in shares of the radius: one near the skin, more of them in a heap. */
function pipPlaces(size) {
  if (size === 1) return [{ x: 0.2, y: 0.56 }];
  const heap = packed(size);
  const spacing = 0.62 / Math.max(0.7, heap.at(-1).distance);
  return heap.map(({ x, y }) => ({ x: x * spacing, y: y * spacing }));
}

function paintPip(ctx, { x, y }, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.beginPath();
  ctx.moveTo(0, -0.24);
  ctx.bezierCurveTo(0.2, -0.08, 0.17, 0.2, 0, 0.2);
  ctx.bezierCurveTo(-0.17, 0.2, -0.2, -0.08, 0, -0.24);
  ctx.fill();
  ctx.restore();
}

/** What rolls with the body: the bubbles, and a pip for each single in it, lagging behind. */
function paintInside(ctx, size, roll, pip) {
  ctx.save();
  ctx.rotate(roll);
  ctx.fillStyle = 'rgba(255, 226, 190, 0.5)';
  for (const [angle, distance, bubble] of BUBBLES) {
    ctx.beginPath();
    ctx.arc(Math.cos(angle) * distance, Math.sin(angle) * distance, bubble, 0, 7);
    ctx.fill();
  }
  ctx.restore();
  ctx.save();
  ctx.translate(pip.x, pip.y);
  ctx.rotate(roll);
  ctx.fillStyle = 'rgba(90, 22, 38, 0.5)';
  for (const place of pipPlaces(size)) paintPip(ctx, place, 1.05 / Math.sqrt(size + 0.7));
  ctx.restore();
}

function paintOpenEye(ctx, { x, y, size }, face, wide) {
  const height = size * 1.25 * wide * Math.max(0.08, face.open);
  ctx.fillStyle = COLORS.paper;
  ctx.beginPath();
  ctx.ellipse(x, y, size * wide, height, 0, 0, 7);
  ctx.fill();
  if (face.open < 0.35) return;
  const lookX = x + face.gaze.x * size * 0.34;
  const lookY = y + face.gaze.y * size * 0.36;
  ctx.fillStyle = COLORS.ink;
  ctx.beginPath();
  ctx.ellipse(lookX, lookY, size * 0.62, Math.min(height, size * 0.74), 0, 0, 7);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(lookX - size * 0.22, lookY - size * 0.26, size * 0.2, 0, 7);
  ctx.fill();
}

function stroke(ctx, draw) {
  ctx.beginPath();
  draw();
  ctx.stroke();
}

/** Eyes shut tight: a bent line, up for joy, inwards for effort. */
function paintShutEye(ctx, { x, y, size }, mood) {
  if (mood === 'glad') {
    stroke(ctx, () => ctx.arc(x, y + size * 0.4, size * 0.85, Math.PI * 1.12, Math.PI * 1.88));
    return;
  }
  const inwards = -Math.sign(x) * size * 0.7;
  stroke(ctx, () => {
    ctx.moveTo(x - inwards, y - size * 0.6);
    ctx.lineTo(x + inwards, y);
    ctx.lineTo(x - inwards, y + size * 0.6);
  });
}

/** Asleep: lids that lie down, and a small sigh. */
function paintSleep(ctx, face) {
  for (const { x, y, size } of EYES) stroke(ctx, () => ctx.arc(x, y - size * 0.3, size * 0.8, 0.35, Math.PI - 0.35));
  const breath = 0.5 + 0.5 * Math.sin(face.time * 1.8);
  paintOpenMouth(ctx, () => ctx.ellipse(0.04, 0.34, 0.05 + 0.02 * breath, 0.035 + 0.035 * breath, 0, 0, 7));
}

function paintWavyMouth(ctx) {
  stroke(ctx, () => {
    ctx.moveTo(-0.13, 0.34);
    ctx.quadraticCurveTo(-0.06, 0.26, 0.01, 0.34);
    ctx.quadraticCurveTo(0.08, 0.42, 0.15, 0.34);
  });
}

const MOUTHS = {
  calm: (ctx) => stroke(ctx, () => ctx.arc(0.04, 0.16, 0.13, 0.35, Math.PI - 0.35)),
  braced: paintWavyMouth,
  hurt: paintWavyMouth,
  amazed: (ctx) => paintOpenMouth(ctx, () => ctx.ellipse(0.03, 0.36, 0.1, 0.14, 0, 0, 7)),
  thrilled: (ctx) => paintOpenMouth(ctx, () => ctx.arc(0.03, 0.24, 0.2, 0, Math.PI)),
  startled: (ctx) => paintOpenMouth(ctx, () => ctx.ellipse(0.03, 0.34, 0.07, 0.08, 0, 0, 7)),
  yawning: (ctx) => paintOpenMouth(ctx, () => ctx.ellipse(0.03, 0.34, 0.13, 0.19, 0, 0, 7)),
  squeezed: (ctx) => stroke(ctx, () => {
    ctx.moveTo(-0.09, 0.32);
    ctx.lineTo(0.15, 0.32);
  }),
  flat: paintWavyMouth,
  cosy: (ctx) => stroke(ctx, () => ctx.arc(0.03, 0.14, 0.19, 0.4, Math.PI - 0.4)),
  yum: (ctx, face) => {
    // Chewing: the cheek with the berry in it goes round.
    const chew = Math.sin(face.time * 17);
    ctx.fillStyle = 'rgba(255, 190, 130, 0.75)';
    ctx.beginPath();
    ctx.ellipse(0.26, 0.26 + 0.02 * chew, 0.13, 0.11, 0, 0, 7);
    ctx.fill();
    stroke(ctx, () => ctx.ellipse(0.02, 0.31, 0.09 + 0.025 * chew, 0.035 - 0.02 * chew, 0, 0, 7));
  },
  glad: (ctx) => paintOpenMouth(ctx, () => ctx.arc(0.03, 0.22, 0.24, 0, Math.PI)),
};

function paintOpenMouth(ctx, draw) {
  ctx.fillStyle = COLORS.pip;
  ctx.beginPath();
  draw();
  ctx.closePath();
  ctx.fill();
}

/** One eye is bigger than the other: that is how one knows Lummock. */
const EYES = [{ x: -0.3, y: -0.12, size: 0.24 }, { x: 0.33, y: -0.16, size: 0.18 }];

/** Moods with shut eyes, for joy or for effort; and moods that open them wide. */
const SHUT = { glad: 'glad', cosy: 'glad', yum: 'glad', braced: 'braced', hurt: 'braced', flat: 'braced' };
const WIDE = { amazed: 1.14, startled: 1.24, squeezed: 0.88 };

function paintFace(ctx, face) {
  ctx.lineWidth = 0.065;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = COLORS.ink;
  if (face.mood === 'asleep') {
    paintSleep(ctx, face);
    return;
  }
  const shut = SHUT[face.mood];
  for (const eye of EYES) {
    if (shut) paintShutEye(ctx, eye, shut);
    else paintOpenEye(ctx, eye, face, WIDE[face.mood] ?? 1);
  }
  MOUTHS[face.mood](ctx, face);
}

/** While the player gathers, the skin reaches out in a soft, beating rim. */
function paintLonging(ctx, outline, scale, time) {
  traceSmooth(ctx, outline);
  ctx.lineWidth = scale * (0.16 + 0.05 * Math.sin(time * 9));
  ctx.strokeStyle = 'rgba(255, 214, 160, 0.65)';
  ctx.stroke();
}

/** The bump filling up, as a ring around the blob. */
function paintCharge(ctx, { x, y }, radius, charge) {
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.min(radius, 60) * 0.13;
  ctx.strokeStyle = 'rgba(18, 48, 45, 0.22)';
  stroke(ctx, () => ctx.arc(x, y, radius * 1.36, 0, 7));
  ctx.strokeStyle = charge < 1 ? COLORS.flag : COLORS.paper;
  stroke(ctx, () => ctx.arc(x, y, radius * 1.36, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * charge));
}

/** What a shock leaves in the skin: it swings between wide and high, a little, and settles. */
function quivering(points, { x, y }, by) {
  if (Math.abs(by) < 0.002) return points;
  return points.map((point) => ({ x: x + (point.x - x) * (1 + by), y: y + (point.y - y) * (1 - by) }));
}

/**
 * Draws the blob from its ring of points, so that the picture is as soft as the
 * rules say. The light stays where the sun is; bubbles and pip roll.
 */
export function paintBlob(ctx, camera, art, { body, face, roll, charge, gathering }) {
  const points = Array.from(body.x, (x, i) => camera.toScreen(x, body.y[i]));
  const ring = quivering(points, stretchOf(points), clamp(face.quiver.value, -MOST_QUIVER, MOST_QUIVER));
  const shape = stretchOf(ring);
  const outline = swell(ring, shape, camera.scale * 0.006);
  ctx.save();
  traceSmooth(ctx, outline);
  ctx.save();
  ctx.clip();
  ctx.transform(shape.a, shape.b, shape.b, shape.d, shape.x, shape.y);
  const skin = art.get('blob');
  paintPlainJelly(ctx);
  const reach = SKIN_REACH * coverOf(shape, outline);
  if (skin) ctx.drawImage(skin, -reach, -reach, 2 * reach, 2 * reach);
  paintInside(ctx, body.size, roll, face.pipOffset());
  ctx.rotate(face.angle);
  const small = body.size ** -FACE_SHRINKS;
  ctx.scale(small, small);
  paintFace(ctx, face);
  ctx.restore();
  traceSmooth(ctx, outline);
  ctx.lineWidth = camera.scale * 0.035;
  ctx.strokeStyle = COLORS.jellyDark;
  ctx.stroke();
  ctx.restore();
  const radius = camera.scale * radiusOf(body.size);
  if (gathering) paintLonging(ctx, outline, camera.scale, face.time);
  if (charge > 0) paintCharge(ctx, shape, radius, charge);
}

export function paintBits(ctx, camera, bits) {
  for (const bit of bits) {
    const { x, y } = camera.toScreen(bit.x, bit.y);
    const left = 1 - bit.age / bit.life;
    const size = bit.size * camera.scale;
    ctx.save();
    ctx.globalAlpha = Math.min(1, left * 2) * (bit.kind === 'dust' ? 0.75 : 1);
    ctx.fillStyle = bit.color;
    ctx.translate(x, y);
    if (bit.kind === 'count') {
      ctx.font = `800 ${size}px ui-rounded, "Arial Rounded MT Bold", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(bit.text, 0, 0);
      ctx.restore();
      continue;
    }
    ctx.rotate(bit.turn);
    ctx.beginPath();
    if (bit.kind === 'dust') ctx.arc(0, 0, size * (1.6 - 0.8 * left), 0, 7);
    else ctx.ellipse(0, 0, size, size * (bit.kind === 'petal' ? 0.25 + 0.5 * Math.abs(Math.sin(bit.turn)) : 0.8), 0, 0, 7);
    ctx.fill();
    ctx.restore();
  }
}
