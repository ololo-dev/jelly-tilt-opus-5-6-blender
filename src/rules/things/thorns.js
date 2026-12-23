import { motionOf, throwBody } from '../body.js';
import { sizeOf } from '../crowd.js';
import { STEPS_PER_SECOND } from '../numbers.js';
import { shrunk } from '../reshape.js';
import { length } from '../trig.js';

/** A pricked blob starts back at least this fast, and faster the faster it came, m/s. */
const START = 2.6;
const STARTS_BACK = 0.3;
/** After a prick a blob has this long to get away, in steps. */
const GRACE = 0.6 * STEPS_PER_SECOND;

/**
 * A bramble on the ground, {from, to, height}; or hanging down from `hangs`. A
 * blob that touches it loses one single and starts away from where it was pricked
 * and from the bramble. A single that touches it is lost.
 */
export function thorns({ from, to, height, hangs }, ground) {
  const outwards = hangs === undefined ? 1 : -1;
  const isIn = (x, y) => {
    if (x < from || x > to) return false;
    // Lower towards its two ends, as a bush is.
    const tall = height * Math.min(1, 0.4 + 2 * Math.min(x - from, to - x));
    return hangs === undefined ? y < ground.heightAt(x) + tall : y > hangs - tall && y < hangs;
  };

  function touchOf({ x, y }) {
    const inside = Array.from(x.keys()).filter((i) => isIn(x[i], y[i]));
    if (inside.length === 0) return null;
    const middle = (values) => inside.reduce((sum, i) => sum + values[i], 0) / inside.length;
    return { x: middle(x), y: middle(y) };
  }

  function prick(world, blob, touch) {
    const { x, y, vx, vy } = motionOf(blob.body);
    const distance = length(x - touch.x, y - touch.y);
    const [awayX, awayY] = [(x - touch.x) / distance, (y - touch.y) / distance + outwards];
    const size = length(awayX, awayY);
    const away = { x: awayX / size, y: awayY / size };
    if (blob.body.size === 1) world.blobs = world.blobs.filter((other) => other !== blob);
    else blob.body = shrunk(blob.body);
    throwBody(blob.body, away, START + STARTS_BACK * Math.max(0, -(vx * away.x + vy * away.y)));
    blob.prickedAt = world.step;
    world.lost += 1;
    return { type: 'prick', blob, ...touch, left: sizeOf(world.blobs) };
  }

  function meet(world) {
    return world.blobs.flatMap((blob) => {
      if (world.step - blob.prickedAt < GRACE) return [];
      const touch = touchOf(blob.body);
      return touch ? [prick(world, blob, touch)] : [];
    });
  }

  return { from, to, height, hangs, meet };
}
