/**
 * How the levels are played for their recordings: hold these keys until that is
 * so, one line after the other. The conditions look at the world:
 *   ahead: the blob in front is past x      behind: the last blob is past x
 *   blobs: that many are left in the level  seconds: this long
 */
const FULL_BUMP = { seconds: 0.5 };
const TAP = { seconds: 0.05 };

export const TACTICS = {
  1: [
    ['right', { ahead: 23.5 }],
    ['both', FULL_BUMP],
    ['right', { blobs: 0 }],
  ],
  2: [
    // Eat all the way down to the squeeze, and find that one does not fit.
    ['right', { ahead: 23.6 }],
    ['right', { seconds: 0.7 }],
    ['right+split', TAP],
    ['right', { behind: 32 }],
    // Six of them together are heavy enough for the weigh-stone.
    ['right+gather', { blobs: 1 }],
    ['right', { ahead: 43.6 }],
    ['both', FULL_BUMP],
    ['right', { ahead: 52.2 }],
    ['both', FULL_BUMP],
    ['right', { blobs: 0 }],
  ],
  3: [
    // The second skin throws it higher and higher, until it is over the wall.
    ['right', { ahead: 41 }],
    ['none', { seconds: 1 }],
    ['right', { ahead: 64.6 }],
    ['right', { seconds: 1 }],
    ['both', FULL_BUMP],
    ['right', { blobs: 0 }],
  ],
  4: [
    // Five are too heavy for the draught in the shaft; one by one they rise.
    ['right', { ahead: 28.5 }],
    ['right', { seconds: 2.5 }],
    ['right+split', TAP],
    ['right', { behind: 33 }],
    // The headwind blows singles back: it takes all of them together.
    ['left+gather', { seconds: 1.2 }],
    ['right+gather', { blobs: 1 }],
    ['right', { blobs: 0 }],
  ],
  5: [
    ['right', { ahead: 8.8 }],
    ['both', FULL_BUMP],
    ['right', { ahead: 20.1 }],
    ['both', FULL_BUMP],
    ['right', { ahead: 31.7 }],
    ['left', { seconds: 1.2 }],
    ['none', { seconds: 1.2 }],
    // Too big to pass under the hanging bramble.
    ['none+split', TAP],
    ['right', { behind: 50.5 }],
    ['left+gather', { seconds: 1.2 }],
    ['right+gather', { seconds: 0.8 }],
    ['left+gather', { seconds: 1 }],
    ['none+gather', { blobs: 1 }],
    ['right', { ahead: 66.8 }],
    ['right', { seconds: 0.5 }],
    ['both', FULL_BUMP],
    ['right', { ahead: 69.9 }],
    ['both', FULL_BUMP],
    ['right', { blobs: 0 }],
  ],
  6: [
    // Tilted, the water carries it to the bank; the bump does the rest.
    ['right', { ahead: 26 }],
    ['right', { seconds: 4 }],
    ['both', FULL_BUMP],
    ['right', { ahead: 46 }],
    ['right', { seconds: 3.4 }],
    ['both', FULL_BUMP],
    ['right', { blobs: 0 }],
  ],
  7: [
    // A bump wakes the skin; the skin does the climbing.
    ['right', { ahead: 11 }],
    ['both', FULL_BUMP],
    ['right', { ahead: 14.5 }],
    ['right+split', TAP],
    ['right', { behind: 27 }],
    ['right+gather', { seconds: 0.6 }],
    ['both', FULL_BUMP],
    ['right', { blobs: 0 }],
  ],
  8: [
    // The draught carries singles over the bramble, and nothing bigger.
    ['right', { ahead: 12.9 }],
    ['right+split', TAP],
    ['right', { behind: 32.9 }],
    ['right+gather', { blobs: 1 }],
    ['both', FULL_BUMP],
    ['right', { ahead: 46.2 }],
    ['both', FULL_BUMP],
    ['right', { blobs: 0 }],
  ],
  9: [
    ['right', { ahead: 11.2 }],
    ['right+split', TAP],
    ['right', { behind: 20.8 }],
    // Only all of them together float against the wind.
    ['right+gather', { blobs: 1 }],
    ['right', { ahead: 36.7 }],
    ['right', { seconds: 4.4 }],
    ['both', FULL_BUMP],
    ['right', { blobs: 0 }],
  ],
  10: [
    // Over the bramble and onto the skin, from ledge to ledge, down to a squeeze.
    ['right', { ahead: 5.6 }],
    ['both', FULL_BUMP],
    ['right', { ahead: 23.6 }],
    ['both', FULL_BUMP],
    ['right', { ahead: 44.6 }],
    ['both', FULL_BUMP],
    ['right', { ahead: 52 }],
    ['right+split', TAP],
    ['right', { behind: 60.9 }],
    ['right', { seconds: 0.8 }],
    ['right+gather', { seconds: 2 }],
    ['both', FULL_BUMP],
    ['right', { blobs: 0 }],
  ],
  11: [
    ['right', { ahead: 12.9 }],
    ['right+split', TAP],
    ['right', { behind: 20.7 }],
    ['right', { ahead: 26 }],
    ['right+gather', { seconds: 5.6 }],
    ['both+gather', FULL_BUMP],
    ['right+gather', { ahead: 34 }],
    // The weigh-stone wants every one of them.
    ['right+gather', { blobs: 1 }],
    ['right', { ahead: 45.1 }],
    ['none', { seconds: 0.7 }],
    ['right', { ahead: 50.6 }],
    ['both', FULL_BUMP],
    ['right', { ahead: 67.2 }],
    ['both', FULL_BUMP],
    ['right', { blobs: 0 }],
  ],
  12: [
    ['right', { ahead: 11.9 }],
    ['right+split', TAP],
    ['right', { behind: 27 }],
    ['left+gather', { seconds: 1 }],
    ['right+gather', { blobs: 1 }],
    ['right', { ahead: 44.6 }],
    ['both', FULL_BUMP],
    ['right', { ahead: 63.8 }],
    ['right', { seconds: 2.3 }],
    ['both', FULL_BUMP],
    ['right', { blobs: 0 }],
  ],
};
