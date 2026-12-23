import { shareAlong } from './ground.js';
import { length } from './trig.js';

/** Friction of ground that can be stood on, of walls, and between two blobs. */
const GRIP = 1;
const WALL_GRIP = 0.1;
const BLOB_GRIP = 0.1;
/** Ground whose normal leans further from the level's up than this is a wall. */
const WALL_NORMAL = 0.5;

const groundGrip = (ny) => (ny > WALL_NORMAL ? GRIP : WALL_GRIP);

/** What contact does to a velocity: nothing goes in, and friction holds the rest. */
function contactChange(vx, vy, nx, ny, grip) {
  const into = Math.min(0, vx * nx + vy * ny);
  const along = vx * ny - vy * nx;
  const held = Math.min(Math.abs(along), -into * grip) * Math.sign(along);
  return { x: -into * nx - held * ny, y: -into * ny + held * nx };
}

function shift(body, i, move, change, weight) {
  body.x[i] += move.x * weight;
  body.y[i] += move.y * weight;
  body.vx[i] += change.x * weight;
  body.vy[i] += change.y * weight;
}

export function contains({ x, y, count }, px, py) {
  let inside = false;
  for (let i = count - 1, j = 0; j < count; i = j, j += 1) {
    if (y[i] > py !== y[j] > py && px < x[i] + ((x[j] - x[i]) * (py - y[i])) / (y[j] - y[i])) inside = !inside;
  }
  return inside;
}

/** The place on the outline nearest to a point: its edge i-j, the share along it, and the way from it to the point. */
export function nearestEdge({ x, y, count }, px, py) {
  let best = { distance: Infinity };
  for (let i = count - 1, j = 0; j < count; i = j, j += 1) {
    const a = { x: x[i], y: y[i] };
    const b = { x: x[j], y: y[j] };
    const share = shareAlong(a, b, px, py);
    const dx = px - (a.x + (b.x - a.x) * share);
    const dy = py - (a.y + (b.y - a.y) * share);
    const distance = length(dx, dy);
    if (distance < best.distance) best = { i, j, share, dx, dy, distance };
  }
  return best;
}

/** Moves the place on an edge, and changes its velocity, by moving the edge's two ends. */
function shiftEdge(body, { i, j, share }, move, change) {
  const spread = (1 - share) ** 2 + share ** 2;
  shift(body, i, move, change, (1 - share) / spread);
  shift(body, j, move, change, share / spread);
}

const velocityOfEdge = ({ vx, vy }, { i, j, share }) => ({
  x: vx[i] * (1 - share) + vx[j] * share,
  y: vy[i] * (1 - share) + vy[j] * share,
});

/** No point of the ring stays in the solid. `touch(nx, ny)` is told of each contact. */
export function keepPointsOut(body, ground, touch) {
  for (let i = 0; i < body.count; i += 1) {
    if (!ground.isSolid(body.x[i], body.y[i])) continue;
    const out = ground.wayOut(body.x[i], body.y[i]);
    const change = contactChange(body.vx[i], body.vy[i], out.nx, out.ny, groundGrip(out.ny));
    shift(body, i, { x: out.x - body.x[i], y: out.y - body.y[i] }, change, 1);
    touch(out.nx, out.ny);
  }
}

/** A corner of the ground may poke in between two points: it pushes both. */
export function keepCornersOut(body, ground, touch) {
  for (const corner of ground.corners) {
    if (!contains(body, corner.x, corner.y)) continue;
    const edge = nearestEdge(body, corner.x, corner.y);
    if (edge.distance === 0) continue;
    const nx = edge.dx / edge.distance;
    const ny = edge.dy / edge.distance;
    const { x, y } = velocityOfEdge(body, edge);
    shiftEdge(body, edge, { x: edge.dx, y: edge.dy }, contactChange(x, y, nx, ny, groundGrip(ny)));
    touch(nx, ny);
  }
}

export function boxOf({ x, y, count }) {
  const box = { left: Infinity, right: -Infinity, bottom: Infinity, top: -Infinity };
  for (let i = 0; i < count; i += 1) {
    box.left = Math.min(box.left, x[i]);
    box.right = Math.max(box.right, x[i]);
    box.bottom = Math.min(box.bottom, y[i]);
    box.top = Math.max(box.top, y[i]);
  }
  return box;
}

const boxesMeet = (a, b, gap) => (
  a.left < b.right + gap && b.left < a.right + gap && a.bottom < b.top + gap && b.bottom < a.top + gap
);
const inBox = (box, x, y) => x > box.left && x < box.right && y > box.bottom && y < box.top;

/** Points of `a` inside `b`: each goes half the way out, and the side of `b` the other half. */
function pushOutOf(a, b, box, touch) {
  for (let i = 0; i < a.count; i += 1) {
    if (!inBox(box, a.x[i], a.y[i]) || !contains(b, a.x[i], a.y[i])) continue;
    const edge = nearestEdge(b, a.x[i], a.y[i]);
    if (edge.distance === 0) continue;
    // From the point to the outline of b: out of b, and the way a is pushed.
    const nx = -edge.dx / edge.distance;
    const ny = -edge.dy / edge.distance;
    const side = velocityOfEdge(b, edge);
    const change = contactChange(a.vx[i] - side.x, a.vy[i] - side.y, nx, ny, BLOB_GRIP);
    shift(a, i, { x: -edge.dx, y: -edge.dy }, change, 0.5);
    shiftEdge(b, edge, { x: edge.dx / 2, y: edge.dy / 2 }, { x: -change.x / 2, y: -change.y / 2 });
    touch(nx, ny);
  }
}

/** Two blobs never sit inside one another. `touch(nx, ny)` gives the way `a` is pushed. */
export function pushApart(a, b, touch) {
  const boxA = boxOf(a);
  const boxB = boxOf(b);
  if (!boxesMeet(boxA, boxB, 0)) return;
  pushOutOf(a, b, boxB, touch);
  pushOutOf(b, a, boxA, (nx, ny) => touch(-nx, -ny));
}

/** Whether a point is in the body or no further than `gap` from its outline. */
export function reaches(body, x, y, gap) {
  const box = boxOf(body);
  if (!inBox({ left: box.left - gap, right: box.right + gap, bottom: box.bottom - gap, top: box.top + gap }, x, y)) return false;
  return contains(body, x, y) || nearestEdge(body, x, y).distance <= gap;
}

export function areTouching(a, b, gap) {
  if (!boxesMeet(boxOf(a), boxOf(b), gap)) return false;
  for (let i = 0; i < a.count; i += 1) {
    if (reaches(b, a.x[i], a.y[i], gap)) return true;
  }
  return false;
}
