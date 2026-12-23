import { GRAVITY, STEP } from '../numbers.js';
import { sinCos } from '../trig.js';

/** Mass of a square metre of water. A blob has 1.27: about two thirds of it is under. */
const DENSITY = 2;
/** How water takes along what moves in it, 1/s. */
const DRAG = 0.8;
/** Leaning water streams along its surface to the side that is down, m/s for each radian. */
const STREAM = 6;
/**
 * The surface comes after the tilt slowly, like a weight on a soft spring, 1/s² and
 * 1/s. So a bump, for which the world swings level, still finds it high.
 */
const SWING = 6;
const CALM = 4.6;
/** The bed is measured in this many columns, and the surface found in this many halvings. */
const COLUMNS = 80;
const HALVINGS = 30;

/**
 * Water in a hollow of the ground, {from, to, level}: from one bank to the other,
 * filled up to `level` while the world is level. Its surface stays level on the
 * screen, so tilting lifts it at one bank; there is always as much of it. It
 * presses on every side of the outline that is under, more the deeper it is.
 */
export function water({ from, to, level }, ground) {
  const middle = (from + to) / 2;
  const half = (to - from) / 2;
  const width = (2 * half) / COLUMNS;
  const columns = Array.from({ length: COLUMNS }, (_, i) => {
    const x = from + (i + 0.5) * width;
    return { away: x - middle, bed: ground.heightAt(x) };
  });
  const [bankLeft, bankRight] = [from, to].map((x) => ground.heightAt(x));
  const amountAt = (height, slope) => columns.reduce((sum, { away, bed }) => sum + Math.max(0, height + slope * away - bed), 0);
  const amount = amountAt(level, 0);

  const state = { angle: 0, turning: 0, height: level, slope: 0 };
  /** Straight out of the surface, and straight against gravity: the surface comes after. */
  let up = { x: 0, y: 1 };
  let upright = up;

  /** Finds how high the surface is in the middle, so that the amount is the same; it does not rise above a bank. */
  function settle() {
    const { sin, cos } = sinCos(state.angle);
    up = { x: -sin, y: cos };
    state.slope = sin / cos;
    let high = Math.min(bankRight - state.slope * half, bankLeft + state.slope * half);
    let low = Math.min(...columns.map(({ bed }) => bed)) - Math.abs(state.slope) * half;
    if (amountAt(high, state.slope) > amount) {
      for (let i = 0; i < HALVINGS; i += 1) {
        const between = (low + high) / 2;
        if (amountAt(between, state.slope) > amount) high = between;
        else low = between;
      }
    }
    state.height = high;
  }

  function advance(tilt) {
    const { sin, cos } = sinCos(tilt);
    upright = { x: -sin, y: cos };
    state.turning += (SWING * (tilt - state.angle) - CALM * state.turning) * STEP;
    state.angle += state.turning * STEP;
    settle();
  }

  const surfaceAt = (x) => state.height + state.slope * (x - middle);
  /** How deep under the surface a place is, straight down against its lie; negative above it. */
  const depthAt = (x, y) => (x < from || x > to ? -1 : (surfaceAt(x) - y) * up.y);

  /** The mean depth of an edge from its two ends; only what is under counts. */
  function depthBetween(one, other) {
    const [deep, shallow] = one > other ? [one, other] : [other, one];
    if (deep <= 0) return 0;
    return shallow >= 0 ? (deep + shallow) / 2 : (deep * deep) / (deep - shallow) / 2;
  }

  /** What the pressure on every edge under water adds up to, and the stream that takes the blob along. */
  function push(body) {
    const { x, y, vx, vy, count, forceX, forceY, pointMass } = body;
    const stream = STREAM * state.angle;
    let lift = 0;
    for (let i = count - 1, j = 0; j < count; i = j, j += 1) {
      const pressed = DENSITY * GRAVITY * depthBetween(depthAt(x[i], y[i]), depthAt(x[j], y[j]));
      if (pressed === 0) continue;
      const inX = ((y[i] - y[j]) * pressed) / 2;
      const inY = ((x[j] - x[i]) * pressed) / 2;
      forceX[i] += inX - DRAG * pointMass * (vx[i] - stream * up.y);
      forceY[i] += inY - DRAG * pointMass * (vy[i] + stream * up.x);
      forceX[j] += inX;
      forceY[j] += inY;
      lift += 2 * (inX * up.x + inY * up.y);
    }
    // A leaning surface does not throw a blob aside: water lifts against gravity.
    for (let i = 0; i < count; i += 1) {
      forceX[i] += (lift * (upright.x - up.x)) / count;
      forceY[i] += (lift * (upright.y - up.y)) / count;
    }
  }

  const swimmers = new Set();
  /** Water holds a blob up as the ground does. Tells of each blob that falls in. */
  function meet({ blobs }) {
    return blobs.flatMap((blob) => {
      const { id, body } = blob;
      const under = body.y.reduce((lowest, y, i) => (y < body.y[lowest] ? i : lowest), 0);
      const [x, y] = [body.x[under], body.y[under]];
      if (depthAt(x, y) <= 0) {
        swimmers.delete(id);
        return [];
      }
      blob.isAfloat = true;
      if (swimmers.has(id)) return [];
      swimmers.add(id);
      return [{ type: 'splash', x, y: surfaceAt(x), speed: Math.max(0, -body.vy[under]) }];
    });
  }

  settle();
  return { from, to, surfaceAt, advance, push, meet };
}
