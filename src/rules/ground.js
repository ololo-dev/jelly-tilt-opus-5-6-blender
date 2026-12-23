import { LOST_BELOW } from './numbers.js';
import { length } from './trig.js';

/** The walls of a pit go down much further than a blob falls before it is lost. */
const PIT_DEPTH = 3 * LOST_BELOW;

/** Where on the segment a-b the point is nearest, as a share from 0 to 1. */
export function shareAlong(a, b, x, y) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const share = ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy);
  return Math.min(1, Math.max(0, share));
}

function makeSegment(a, b) {
  const size = length(b.x - a.x, b.y - a.y);
  // Every line runs with the solid on its right: the way out is on its left.
  return { a, b, nx: (a.y - b.y) / size, ny: (b.x - a.x) / size };
}

const segmentsAlong = (points) => points.slice(1).map((point, i) => makeSegment(points[i], point));

/** Corners that stick out of the solid: where the line turns right. */
const cornersAlong = (segments) => segments.slice(1)
  .filter((after, i) => segments[i].nx * after.ny - segments[i].ny * after.nx < -1e-9)
  .map(({ a }) => a);

const pointFrom = ([x, y]) => ({ x, y });
const heightBetween = ({ a, b }, x) => a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x);

/** A stretch of land: everything under its line. Towards a pit it ends in a cliff. */
function makeLand(points, depth, cliffBefore, cliffAfter) {
  const line = points.map(pointFrom);
  const left = line[0].x;
  const right = line.at(-1).x;
  const edge = [...line];
  if (cliffBefore) edge.unshift({ x: left, y: depth });
  if (cliffAfter) edge.push({ x: right, y: depth });
  const segments = segmentsAlong(edge);
  const slopes = segments.filter(({ a, b }) => a.x < b.x);
  const holds = (x, y) => {
    if (x < left || x > right) return false;
    const under = slopes.find(({ a, b }) => x >= a.x && x < b.x) ?? slopes.at(-1);
    return y < heightBetween(under, x);
  };
  return { line, left, right, segments, holds, corners: cornersAlong(segments) };
}

/** A rock in the air or a closed door: a shape given by its corners, clockwise. */
function makeRock(points) {
  const corners = points.map(pointFrom);
  const segments = segmentsAlong([...corners, corners[0]]);
  // All rocks bulge out: a point is inside when it is behind every side.
  const holds = (x, y) => segments.every(({ a, nx, ny }) => (x - a.x) * nx + (y - a.y) * ny < 0);
  return { segments, holds, corners };
}

/**
 * The solid world of a level: stretches of land with pits between them, rocks,
 * and doors for as long as they are shut. Beyond the two ends all is solid.
 */
export class Ground {
  constructor({ ground, rocks = [], doors = [] }) {
    this.lowest = Math.min(...ground.flat().map(([, y]) => y));
    const last = ground.length - 1;
    this.lands = ground.map((points, i) => makeLand(points, this.lowest - PIT_DEPTH, i > 0, i < last));
    this.left = this.lands[0].left;
    this.right = this.lands[last].right;
    this.rocks = rocks.map(makeRock);
    this.doors = new Map(doors.map((door, i) => [i, makeRock(door.shape)]));
    this.#gather();
  }

  #gather() {
    this.solids = [...this.lands, ...this.rocks, ...this.doors.values()];
    this.segments = this.solids.flatMap(({ segments }) => segments);
    this.corners = this.solids.flatMap(({ corners }) => corners);
  }

  isShut(door) {
    return this.doors.has(door);
  }

  open(door) {
    this.doors.delete(door);
    this.#gather();
  }

  /**
   * Height of the land at x: at a wall or a ledge the higher side, beyond the
   * ends the wall's top, and null over a pit.
   */
  heightAt(anyX) {
    const x = Math.min(this.right, Math.max(this.left, anyX));
    const land = this.lands.find(({ left, right }) => x >= left && x <= right);
    if (!land) return null;
    const heights = land.segments
      .filter(({ a, b }) => x >= a.x && x <= b.x)
      .map((segment) => (segment.a.x < segment.b.x ? heightBetween(segment, x) : Math.max(segment.a.y, segment.b.y)));
    return Math.max(...heights);
  }

  /** The way the land faces at x; at a ledge the way its upper side does. */
  normalAt(x) {
    const slopes = this.lands.flatMap(({ segments }) => segments).filter(({ a, b }) => a.x < b.x);
    const { nx, ny } = slopes.findLast(({ a }) => a.x <= x) ?? slopes[0];
    return { x: nx, y: ny };
  }

  isSolid(x, y) {
    return x < this.left || x > this.right || this.solids.some((solid) => solid.holds(x, y));
  }

  /** For a point in the solid: the nearest place on the surface, and the way out. */
  wayOut(x, y) {
    let best = null;
    let bestDistance = Infinity;
    for (const { a, b, nx, ny } of this.segments) {
      const share = shareAlong(a, b, x, y);
      const px = a.x + (b.x - a.x) * share;
      const py = a.y + (b.y - a.y) * share;
      const distance = length(px - x, py - y);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = { x: px, y: py, nx, ny };
      }
    }
    return best;
  }
}
