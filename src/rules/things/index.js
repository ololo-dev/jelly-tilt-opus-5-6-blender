import { bounce } from './bounce.js';
import { thorns } from './thorns.js';
import { water } from './water.js';
import { wind } from './wind.js';

/**
 * The kinds of thing a level can hold. Each makes a thing from its entry in the
 * level's file, and the thing may have
 *   advance(tilt)         its own motion, once a step
 *   push(body)            forces on the points of a body, many times a step
 *   meet(world)           what it does to the blobs that meet it, once a step;
 *                         returns what happened
 */
const KINDS = { bounce, thorns, water, wind };

export const makeThings = ({ things = [] }, ground) => things.map((entry) => ({ kind: entry.kind, ...KINDS[entry.kind](entry, ground) }));

/** The kinds in a level, each once, in the order they are met. */
export const kindsIn = ({ things = [] }) => [...new Set(things.map(({ kind }) => kind))];
