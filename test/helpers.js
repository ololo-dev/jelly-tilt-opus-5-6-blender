import { motionOf } from '../src/rules/body.js';
import { STEPS_PER_SECOND } from '../src/rules/numbers.js';
import { grown } from '../src/rules/reshape.js';
import { heldFrom } from '../src/rules/walkthrough.js';
import { createWorld, stepWorld } from '../src/rules/world.js';
import { levels } from '../tools/levels.js';

export { levels };
export const [level, second] = levels;
/** Level 1 with nothing to eat, for what a single does. */
export const bare = { ...level, berries: [] };

export const [NONE, LEFT, RIGHT, BOTH, SPLIT, GATHER] = ['none', 'left', 'right', 'both', 'split', 'gather'].map(heldFrom);

/** Level 1 without berries, with the blob resting at another x. */
export const worldAt = (x) => createWorld({ ...bare, start: x });

/** A level with a blob of some size resting at x: it was fed where it stands. */
export function worldWith(size, x, on = bare) {
  const world = createWorld({ ...on, start: x, berries: [] });
  for (let i = 1; i < size; i += 1) world.blobs[0].body = grown(world.blobs[0].body);
  hold(world, NONE, 2);
  return world;
}

export const bodyOf = (world) => world.blobs[0].body;
export const placesOf = (world) => world.blobs.map(({ body }) => motionOf(body));
export const sizesOf = (world) => world.blobs.map(({ body }) => body.size);
export const typesOf = (events) => events.map(({ type }) => type);

/** Holds keys for some seconds; `watch` sees the world after every step. */
export function hold(world, held, seconds, watch = () => {}) {
  const events = [];
  for (let i = Math.round(seconds * STEPS_PER_SECOND); i > 0; i -= 1) {
    events.push(...stepWorld(world, held));
    watch(world);
  }
  return events;
}

export const placeOf = (world) => motionOf(bodyOf(world));

/** Width and height of a body, in the level's frame. */
export function boxOf(body) {
  return {
    width: Math.max(...body.x) - Math.min(...body.x),
    height: Math.max(...body.y) - Math.min(...body.y),
  };
}

/** The highest the middle of the blob gets while keys are held. */
export function highestDuring(world, held, seconds) {
  let highest = -Infinity;
  hold(world, held, seconds, () => { highest = Math.max(highest, placeOf(world).y); });
  return highest;
}

export function near(assert, actual, expected, by, what = 'value') {
  assert.ok(Math.abs(actual - expected) <= by, `${what}: ${actual} is not within ${by} of ${expected}`);
}

/** As much of the browser's localStorage as the game uses. */
export function memory() {
  const kept = new Map();
  return { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value) };
}
