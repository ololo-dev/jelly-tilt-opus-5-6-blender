/** Names of notes and chords, and what they sound like. A pitch is a number of half tones, 69 for the A of 440 Hz. */
const STEPS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];
const SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
};

const stepOf = (letter, sign) => STEPS[letter] + (sign === '#') - (sign === 'b');

/** 'F#5' as a pitch. */
export function pitchOf(name) {
  const [, letter, sign, octave] = name.match(/^([A-G])([#b]?)(\d)$/);
  return 12 * (Number(octave) + 1) + stepOf(letter, sign);
}

export const nameOf = (pitch) => `${NAMES[pitch % 12]}${Math.floor(pitch / 12) - 1}`;
export const frequencyOf = (pitch) => 440 * 2 ** ((pitch - 69) / 12);

/** The seven notes of a key such as 'D mixolydian', as half tones from C. */
export function scaleOf(key) {
  const [, letter, sign, mode] = key.match(/^([A-G])([#b]?) (\w+)$/);
  return SCALES[mode].map((step) => (stepOf(letter, sign) + step) % 12);
}

/**
 * The tones of a chord such as 'Em', from the third octave up: tone 0 is its
 * root, 1 its third, 2 its fifth, 3 the root again an octave higher; -1 the fifth below.
 */
export function toneOf(chord, tone) {
  const [, letter, sign, minor] = chord.match(/^([A-G])([#b]?)(m?)$/);
  const triad = [0, minor ? 3 : 4, 7];
  return 48 + stepOf(letter, sign) + triad[((tone % 3) + 3) % 3] + 12 * Math.floor(tone / 3);
}
