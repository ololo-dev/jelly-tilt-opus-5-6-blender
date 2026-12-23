/** How the music follows the play: which voices are heard, and what is played for a moment. */

/** Loudness of each voice when it is there, from 0 to 1. */
const FULL = { melody: 0.8, pluck: 0.5, bass: 0.75, beat: 0.6, second: 0.42, scatter: 0.3, shimmer: 0.3 };

/** From which size of the biggest blob on a voice is there. */
const JOINS_AT = { melody: 1, pluck: 1, bass: 2, beat: 3, second: 4 };

/** On the map the tune is whole, but quiet at the edges. */
const ON_MAP = { melody: 0.7, pluck: 0.5, bass: 0.6, beat: 0.35, second: 0.35, scatter: 0, shimmer: 0.12 };

/**
 * The loudness of every voice for what is seen of a level: {size of the biggest
 * blob, blobs, inAir, isComplete (all berries eaten), isAlarmed (just lost some), finished}.
 */
export function voicesFor(play) {
  if (!play) return ON_MAP;
  const { size, blobs, inAir, isComplete, isAlarmed, finished } = play;
  const isThere = (voice) => {
    if (finished) return ['melody', 'pluck', 'shimmer', 'second'].includes(voice);
    if (voice === 'shimmer') return isComplete;
    // Many small ones: the melody goes to pieces and the ground under it is gone.
    if (voice === 'scatter') return blobs > 1;
    if (voice === 'bass' && blobs > 1) return false;
    // In the air, and after a loss, the tune thins out to what carries it.
    if ((inAir || isAlarmed) && JOINS_AT[voice] > 1) return false;
    return size >= JOINS_AT[voice] || (voice === 'beat' && blobs > 2);
  };
  const share = (voice) => (inAir && voice === 'pluck' ? 0.45 : 1);
  return Object.fromEntries(Object.entries(FULL).map(([voice, level]) => [voice, isThere(voice) ? level * share(voice) : 0]));
}

/** Phrases for a moment: [beats after the next beat, tone of the chord that sounds then, length in beats]. */
export const PHRASES = {
  grow: [[0, 6, 0.25], [0.25, 7, 0.25], [0.5, 8, 0.5]],
  split: [[0, 9, 0.2], [0.17, 7, 0.2], [0.33, 8, 0.2], [0.5, 6, 0.2], [0.67, 7, 0.2], [0.83, 5, 0.2]],
  gather: [[0, 3, 0.25], [0.25, 4, 0.25], [0.5, 5, 0.25], [0.75, 6, 0.75]],
  lastBerry: [[0, 6, 0.25], [0.25, 7, 0.25], [0.5, 8, 0.25], [0.75, 9, 0.75], [1.5, 8, 0.25], [1.75, 9, 1]],
  lost: [[0, 5, 0.5], [0.5, 4, 0.5], [1, 3, 0.5], [1.5, 2, 1]],
  flag: [[0, 3, 0.5], [0.5, 5, 0.5], [1, 6, 0.5], [1.5, 7, 0.5], [2, 9, 2], [2, 6, 2], [2, 4, 2]],
};

/** When several things happen at once one phrase is enough: the first of these. */
const WEIGHT = ['flag', 'lost', 'lastBerry', 'split', 'gather', 'grow'];
const KINDS = { finish: 'flag', lost: 'lost', prick: 'lost', split: 'split', join: 'gather', eat: 'grow' };

/** The phrase that answers what has happened in one picture, or null. `left` is how many berries are left. */
export function phraseFor(events, left) {
  const names = events.map(({ type }) => (type === 'eat' && left === 0 ? 'lastBerry' : KINDS[type]));
  return WEIGHT.find((name) => names.includes(name)) ?? null;
}
