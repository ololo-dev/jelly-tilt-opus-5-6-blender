import { chanceAt } from '../../chance.js';
import { REGIONS } from '../../regions.js';
import { roomIn } from '../room.js';
import { Dawdle } from './dawdle.js';
import { Flit } from './flit.js';
import { Peerpod } from './peerpod.js';
import { Plod } from './plod.js';
import { Snib } from './snib.js';
import { Stilter } from './stilter.js';

/** A kind of creature: its class, and the room it needs to both sides, in metres. */
export const KINDS = {
  snib: { Kind: Snib, room: 0.5 },
  peerpod: { Kind: Peerpod, room: 0.4 },
  plod: { Kind: Plod, room: 1.3 },
  stilter: { Kind: Stilter, room: 1.1 },
  flit: { Kind: Flit, room: 0.7 },
  dawdle: { Kind: Dawdle, room: 0 },
};
/** Metres from one creature to the next, and how far a place is looked for. */
const APART = [4.6, 7.4];
const LOOKS_FOR = 3;

/**
 * Who lives in a level: the kinds of its region, one after the other along the
 * way. It follows from the level alone, so they are the same on every visit.
 */
export function settle(level, ground) {
  const isFree = roomIn(level, ground);
  // The rarest so far is asked first, so that every habit is met in every level.
  const kinds = REGIONS[level.region].creatures.map((name) => ({ ...KINDS[name], count: 0 }));
  const placeFor = (room, from) => {
    for (let x = from; x < Math.min(from + LOOKS_FOR, ground.right - 1); x += 0.25) if (isFree(x, room)) return x;
    return null;
  };
  const settled = [];
  let from = ground.left + 1.6;
  for (let i = 0; from < ground.right - 1.5; i += 1) {
    kinds.sort((one, other) => one.count - other.count);
    const kind = kinds.find(({ room }) => placeFor(room, from) !== null);
    if (kind) {
      const x = placeFor(kind.room, from);
      kind.count += 1;
      settled.push(new kind.Kind({ x, y: ground.heightAt(x), seed: level.number * 100 + i, heightAt: (at) => ground.heightAt(at) }));
      from = x;
    }
    from += APART[0] + (APART[1] - APART[0]) * chanceAt(level.number, i);
  }
  return settled;
}
