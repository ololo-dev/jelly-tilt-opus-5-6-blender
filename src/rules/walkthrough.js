import { NOTHING_HELD, createWorld, stepWorld } from './world.js';
import { STEPS_PER_SECOND } from './numbers.js';

const KEYS = {
  none: {},
  left: { left: true },
  right: { right: true },
  both: { left: true, right: true },
  split: { split: true },
  gather: { gather: true },
};

/** Reads 'right+gather' as the keys that are held. */
export const heldFrom = (words) => Object.assign({ ...NOTHING_HELD }, ...words.split('+').map((word) => KEYS[word]));

/** Which keys a walkthrough, [[step, keys], ...] in order, has down at a step. */
export function heldAt(walkthrough, step) {
  const current = walkthrough.findLast(([from]) => from <= step);
  return heldFrom(current ? current[1] : 'none');
}

/** Plays a level's walkthrough from the start until it is finished or `limit` seconds have gone. */
export function playWalkthrough(level, walkthrough = level.walkthrough, limit = 180) {
  const world = createWorld(level);
  for (let i = 0; i < limit * STEPS_PER_SECOND && !world.finished; i += 1) {
    stepWorld(world, heldAt(walkthrough, world.step));
  }
  return world;
}

/** Writes the keys that are held as a walkthrough has them: 'right+gather'. */
export function wordsFor({ left, right, split, gather }) {
  const tilt = (left && right && 'both') || (left && 'left') || (right && 'right') || 'none';
  return [tilt, ...(split ? ['split'] : []), ...(gather ? ['gather'] : [])].join('+');
}
