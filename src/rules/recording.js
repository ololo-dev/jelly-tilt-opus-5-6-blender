/**
 * A run as it is sent and watched: written like a walkthrough, [[step, keys], ...],
 * an entry for every change of the keys. The same rules play it everywhere.
 */
import { STEPS_PER_SECOND } from './numbers.js';
import { starsOf } from './stars.js';
import { heldFrom, wordsFor } from './walkthrough.js';
import { NOTHING_HELD, createWorld, stepWorld } from './world.js';

/** No level takes longer than this; a recording that does is not played. */
export const LONGEST_RUN = 5 * 60 * STEPS_PER_SECOND;
/** More changes than anyone's thumbs make in that time. */
const MOST_CHANGES = 5000;
const WORDS = /^(none|left|right|both)(\+split)?(\+gather)?$/;

/** Writes down the keys as they are held, step by step. */
export class Recorder {
  entries = [];
  #last = wordsFor(NOTHING_HELD);

  note(step, held) {
    const words = wordsFor(held);
    if (words !== this.#last) this.entries.push([step, words]);
    this.#last = words;
  }
}

const isEntry = (entry) => Array.isArray(entry) && entry.length === 2
  && Number.isInteger(entry[0]) && typeof entry[1] === 'string' && WORDS.test(entry[1]);

/** Whether something that came from outside is a recording short enough to be played. */
export function isRecording(entries) {
  if (!Array.isArray(entries) || entries.length === 0 || entries.length > MOST_CHANGES) return false;
  if (!entries.every(isEntry)) return false;
  const isInOrder = entries.every(([step], i) => step >= 0 && (i === 0 || step > entries[i - 1][0]));
  return isInOrder && entries.at(-1)[0] < LONGEST_RUN;
}

/**
 * Plays a recording and gives {time, stars} as it earned them, or null if it does not
 * bring anyone home. `breathe` is awaited now and then, so that others get their turn.
 */
export async function judge(level, recording, breathe = () => {}) {
  const world = createWorld(level);
  let held = NOTHING_HELD;
  let next = 0;
  while (!world.finished && world.step < LONGEST_RUN) {
    if (recording[next]?.[0] === world.step) {
      held = heldFrom(recording[next][1]);
      next += 1;
    }
    if (stepWorld(world, held).some(({ type }) => type === 'over')) return null;
    if (world.step % STEPS_PER_SECOND === 0) await breathe();
  }
  return world.finished ? { time: world.time, stars: starsOf(world) } : null;
}
