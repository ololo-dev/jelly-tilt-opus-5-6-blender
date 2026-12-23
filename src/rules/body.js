import { SINGLE_RADIUS } from './numbers.js';
import { keepCornersOut, keepPointsOut } from './contact.js';
import { circleOfDirections, length, sinCos } from './trig.js';

/**
 * The soft body: a ring of points, each neighbour pulled by a spring, the whole
 * blown up from inside by pressure, like a balloon full of jelly. At rest and
 * free the pull of the springs and the pressure cancel out in a round shape.
 * The numbers are those of a single; a bigger blob is as much stronger as it is
 * heavier, and so just as soft for its size.
 */
export const SOFTNESS = {
  points: 28,
  mass: 1,
  /** Pull along the ring when the blob is round, N. */
  tension: 11,
  /** How much a spring pulls for each metre it is stretched, N/m. */
  stiffness: 340,
  /** Damping along a spring, N s/m. */
  springDamping: 0.6,
  /** Extra pressure for each share of the area that is squeezed away, N/m. */
  bulk: 220,
  /** How fast wobble dies, 1/s: only what is not rolling or flying. */
  wobbleDamping: 6,
  /** Drag of the air on the motion as a whole, 1/s. */
  airDrag: 0.03,
  /** What rolling on the ground costs, m/s². */
  rollingDrag: 0.6,
  /** How fast a body that has eaten swells to its new size, m/s of radius. */
  swelling: 1.4,
};

/**
 * Three pips or more lie in a knot in the middle, and the knot does not give: a
 * blob that has one cannot be pressed thinner than this. One or two pips line up.
 */
const HEART = { from: 3, thickness: 1.46, stiffness: 5200, damping: 7, growth: 2.2 };

export const radiusOf = (size) => SINGLE_RADIUS * Math.sqrt(size);

/** An even number, so that every point has one opposite. */
export const pointsFor = (size) => 4 * Math.floor((SOFTNESS.points / 4) * Math.sqrt(size) + 0.5);

/** Sets what the springs and the pressure aim for, from the radius the body has now. */
function fit(body) {
  const { sin, cos } = sinCos(Math.PI / body.count);
  const edge = 2 * body.radius * sin;
  body.springLength = edge - SOFTNESS.tension / SOFTNESS.stiffness;
  body.restArea = body.count * body.radius * body.radius * sin * cos;
  // On a regular ring with side e, pressure p pushes a point out by p·e·cos(h),
  // and two springs pull it in by 2·T·sin(h), h being half a point's turn.
  body.restPressure = (2 * SOFTNESS.tension * body.size * sin) / (cos * edge);
}

/** A body of `size` from a ring of `pointsFor(size)` points {x, y, vx, vy}; it swells from `radius` to its own. */
export function bodyFrom(points, size, radius = radiusOf(size)) {
  const column = (key) => Float64Array.from(points, (point) => point[key]);
  const body = {
    size,
    count: points.length,
    pointMass: (SOFTNESS.mass * size) / points.length,
    radius,
    heart: 0,
    x: column('x'),
    y: column('y'),
    vx: column('vx'),
    vy: column('vy'),
    forceX: new Float64Array(points.length),
    forceY: new Float64Array(points.length),
  };
  fit(body);
  return body;
}

/** A round body around a centre. `motion` gives it a velocity. */
export function createBody(centerX, centerY, size = 1, radius = radiusOf(size), motion = { vx: 0, vy: 0 }) {
  const ring = circleOfDirections(pointsFor(size)).map(({ x, y }) => ({
    x: centerX + x * radius, y: centerY + y * radius, vx: motion.vx, vy: motion.vy,
  }));
  return bodyFrom(ring, size, radius);
}

const next = (body, i) => (i + 1 === body.count ? 0 : i + 1);

export function areaOf({ x, y, count }) {
  let twice = 0;
  for (let i = count - 1, j = 0; j < count; i = j, j += 1) twice += x[i] * y[j] - x[j] * y[i];
  return twice / 2;
}

const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;

/** The motion of the body as if it were rigid: centre, velocity, spin. */
export function motionOf(body) {
  const x = mean(body.x);
  const y = mean(body.y);
  const vx = mean(body.vx);
  const vy = mean(body.vy);
  let turning = 0;
  let inertia = 0;
  for (let i = 0; i < body.count; i += 1) {
    const rx = body.x[i] - x;
    const ry = body.y[i] - y;
    turning += rx * (body.vy[i] - vy) - ry * (body.vx[i] - vx);
    inertia += rx * rx + ry * ry;
  }
  return { x, y, vx, vy, spin: turning / inertia };
}

/** The velocity a place has when it moves with the body as a whole. */
export const velocityAt = (motion, x, y) => ({
  vx: motion.vx - motion.spin * (y - motion.y),
  vy: motion.vy + motion.spin * (x - motion.x),
});

function push(body, i, x, y) {
  body.forceX[i] += x;
  body.forceY[i] += y;
}

/** Pulls points i and j together with what `pull(distance, parting)` says; negative pushes. */
function pullTogether(body, i, j, pull) {
  const dx = body.x[j] - body.x[i];
  const dy = body.y[j] - body.y[i];
  const size = length(dx, dy);
  const ux = dx / size;
  const uy = dy / size;
  const parting = (body.vx[j] - body.vx[i]) * ux + (body.vy[j] - body.vy[i]) * uy;
  const force = pull(size, parting);
  push(body, i, ux * force, uy * force);
  push(body, j, -ux * force, -uy * force);
}

function pullSprings(body) {
  const stiffness = SOFTNESS.stiffness * body.size;
  const damping = SOFTNESS.springDamping * body.size;
  const pull = (size, parting) => stiffness * (size - body.springLength) + damping * parting;
  for (let i = 0; i < body.count; i += 1) pullTogether(body, i, next(body, i), pull);
}

function pushPressure(body) {
  const squeezed = 1 - areaOf(body) / body.restArea;
  const half = (body.restPressure + SOFTNESS.bulk * Math.sqrt(body.size) * squeezed) / 2;
  for (let i = 0; i < body.count; i += 1) {
    const j = next(body, i);
    const outX = (body.y[j] - body.y[i]) * half;
    const outY = (body.x[i] - body.x[j]) * half;
    push(body, i, outX, outY);
    push(body, j, outX, outY);
  }
}

/** Opposite points that come nearer than the heart is thick are pushed back. */
function pushHeart(body) {
  if (body.heart === 0) return;
  const pull = (size, parting) => (size < body.heart ? HEART.stiffness * (size - body.heart) + HEART.damping * parting : 0);
  for (let i = 0; i < body.count / 2; i += 1) pullTogether(body, i, i + body.count / 2, pull);
}

/** Slows the motion as a whole a little, and the wobble on top of it a lot. */
function damp(body, resting, dt) {
  const motion = motionOf(body);
  const speed = length(motion.vx, motion.vy);
  const rolling = resting && speed > 0 ? Math.max(0, 1 - (SOFTNESS.rollingDrag * dt) / speed) : 1;
  const keep = rolling * (1 - SOFTNESS.airDrag * dt);
  const wobble = 1 - SOFTNESS.wobbleDamping * dt;
  for (let i = 0; i < body.count; i += 1) {
    const whole = velocityAt(motion, body.x[i], body.y[i]);
    body.vx[i] = whole.vx * keep + (body.vx[i] - whole.vx) * wobble;
    body.vy[i] = whole.vy * keep + (body.vy[i] - whole.vy) * wobble;
  }
}

/**
 * Moves the body by `dt` in its surroundings: the `ground`, `gravity` ({x, y}) and
 * `things`, some of which push. `resting` says whether it was on the ground
 * before. `touch(nx, ny)` is called for each contact.
 */
export function moveBody(body, { ground, gravity, things = [] }, resting, dt, touch) {
  // All forces are found from the same moment, and only then set anything moving.
  body.forceX.fill(gravity.x * body.pointMass);
  body.forceY.fill(gravity.y * body.pointMass);
  pullSprings(body);
  pushPressure(body);
  pushHeart(body);
  for (const thing of things) thing.push?.(body);
  damp(body, resting, dt);
  for (let i = 0; i < body.count; i += 1) {
    body.vx[i] += (body.forceX[i] / body.pointMass) * dt;
    body.vy[i] += (body.forceY[i] / body.pointMass) * dt;
    body.x[i] += body.vx[i] * dt;
    body.y[i] += body.vy[i] * dt;
  }
  keepPointsOut(body, ground, touch);
  keepCornersOut(body, ground, touch);
}

/** Brings a body that is not yet as big, or as firm, as its size some way there. */
export function swell(body, dt) {
  const goal = radiusOf(body.size);
  if (body.radius < goal) {
    body.radius = Math.min(goal, body.radius + SOFTNESS.swelling * dt);
    fit(body);
  }
  if (body.size >= HEART.from) body.heart = Math.min(HEART.thickness, body.heart + HEART.growth * dt);
}

/** Throws the whole body so that it moves along `up` at `speed`, or faster if it already does. */
export function throwBody(body, up, speed) {
  const missing = speed - (mean(body.vx) * up.x + mean(body.vy) * up.y);
  if (missing <= 0) return;
  for (let i = 0; i < body.count; i += 1) {
    body.vx[i] += up.x * missing;
    body.vy[i] += up.y * missing;
  }
}
