import { bodyFrom, createBody, motionOf, pointsFor, radiusOf, velocityAt } from './body.js';
import { nearestEdge } from './contact.js';
import { length } from './trig.js';

/** Singles fly out of a burst this fast, m/s. */
const BURST_SPEED = 1.6;

const pointsOf = (body) => Array.from(body.x, (x, i) => ({ x, y: body.y[i], vx: body.vx[i], vy: body.vy[i] }));

/** The same closed line with `count` points spread evenly along it, the first one kept. */
export function resample(points, count) {
  const sides = points.map((from, i) => {
    const to = points[(i + 1) % points.length];
    return { from, to, size: length(to.x - from.x, to.y - from.y) };
  });
  const stride = sides.reduce((sum, { size }) => sum + size, 0) / count;
  const result = [];
  let side = 0;
  let passed = 0;
  for (let i = 0; i < count; i += 1) {
    const along = i * stride;
    while (side < sides.length - 1 && passed + sides[side].size <= along) {
      passed += sides[side].size;
      side += 1;
    }
    const { from, to, size } = sides[side];
    const share = Math.min(1, (along - passed) / size);
    const between = (key) => from[key] + (to[key] - from[key]) * share;
    result.push({ x: between('x'), y: between('y'), vx: between('vx'), vy: between('vy') });
  }
  return result;
}

/** The same outline and motion, with the room and the points of another size. */
function resized(body, size) {
  const other = bodyFrom(resample(pointsOf(body), pointsFor(size)), size, Math.min(body.radius, radiusOf(size)));
  other.heart = size < body.size ? 0 : body.heart;
  return other;
}

/** The body one bigger, and one smaller. */
export const grown = (body) => resized(body, body.size + 1);
export const shrunk = (body) => resized(body, body.size - 1);

/** The tightest line around points, anticlockwise. */
export function hullOf(points) {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  const turnsRight = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) <= 0;
  const half = (list) => {
    const line = [];
    for (const point of list) {
      while (line.length > 1 && turnsRight(line.at(-2), line.at(-1), point)) line.pop();
      line.push(point);
    }
    return line.slice(0, -1);
  };
  return [...half(sorted), ...half(sorted.reverse())];
}

/** Turns the list so that it starts with the point that lies furthest along a direction. */
function startTowards(points, { x, y }) {
  let first = 0;
  points.forEach((point, i) => {
    if (point.x * x + point.y * y > points[first].x * x + points[first].y * y) first = i;
  });
  return [...points.slice(first), ...points.slice(0, first)];
}

/** Two bodies in one skin. What they had of motion and of spin they share. */
export function joined(a, b) {
  const size = a.size + b.size;
  const [one, other] = [motionOf(a), motionOf(b)];
  const shared = (key) => (one[key] * a.size + other[key] * b.size) / size;
  const motion = { x: shared('x'), y: shared('y'), vx: shared('vx'), vy: shared('vy'), spin: shared('spin') };
  const hull = startTowards(hullOf([...pointsOf(a), ...pointsOf(b)]), { x: a.x[0] - one.x, y: a.y[0] - one.y });
  const ring = resample(hull, pointsFor(size)).map(({ x, y }) => ({ x, y, ...velocityAt(motion, x, y) }));
  return bodyFrom(ring, size);
}

const ROW = Math.sqrt(3) / 2;
/** Where a heap can have its middle: on a single, between two, between three. */
const MIDDLES = [{ x: 0, y: 0 }, { x: 0.5, y: 0 }, { x: 0.5, y: ROW / 3 }];

/** `count` places 1 apart, packed as tight as they go, around (0, 0). */
export function packed(count) {
  const reach = Math.floor(Math.sqrt(count)) + 1;
  const heaps = MIDDLES.map((middle) => {
    const places = [];
    for (let row = -reach; row <= reach; row += 1) {
      for (let i = -reach - 1; i <= reach + 1; i += 1) {
        const x = i + (row % 2 === 0 ? 0 : 0.5) - middle.x;
        const y = row * ROW - middle.y;
        places.push({ x, y, distance: length(x, y) });
      }
    }
    return places.sort((a, b) => a.distance - b.distance).slice(0, count);
  });
  return heaps.sort((a, b) => a.at(-1).distance - b.at(-1).distance)[0];
}

/** The singles a body bursts into: small ones packed in its outline, swelling and flying apart. */
export function burst(body) {
  const motion = motionOf(body);
  const room = nearestEdge(body, motion.x, motion.y).distance;
  const places = packed(body.size);
  const spacing = room / (places.at(-1).distance + 0.5);
  return places.map(({ x, y }) => {
    const [px, py] = [motion.x + x * spacing, motion.y + y * spacing];
    const { vx, vy } = velocityAt(motion, px, py);
    const out = { vx: vx + (x * BURST_SPEED), vy: vy + (y * BURST_SPEED) };
    return createBody(px, py, 1, spacing * 0.48, out);
  });
}
