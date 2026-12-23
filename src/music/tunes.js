/**
 * The tunes of Lummock, written for it. One bar stands between two strokes; a
 * note is its name and its length in beats, '-' is a rest.
 *   chords   one for each bar
 *   pluck, bass   what the accompaniment plays in every bar: [beat, tone of the chord, length]
 *   beat     the drums of every bar: [beat, drum]
 *   shimmer  the high bells of every bar, as the pluck is written
 *   sounds   which instrument plays the melody, the second voice and the pluck
 */
export const TUNES = [
  {
    name: 'The Folded Country',
    for: 'map',
    key: 'F major',
    tempo: 84,
    beats: 3,
    melody: `
      C5:2 A4:1 | D5:2 Bb4:1 | C5:1 A4:1 F4:1 | G4:3
      | A4:2 D5:1 | F5:1 D5:1 Bb4:1 | C5:1 Bb4:1 G4:1 | A4:3
      | F5:2 D5:1 | E5:2 C5:1 | D5:1 F5:1 D5:1 | C5:3
      | Bb4:1 D5:1 G5:1 | E5:2 C5:1 | F5:2 C5:1 | A4:2 -:1`,
    chords: 'F Bb F C Dm Bb C F Dm Am Bb F Gm C F F',
    pluck: [[1, 1, 0.8], [1, 2, 0.8], [2, 1, 0.8], [2, 2, 0.8]],
    bass: [[0, 0, 1.6]],
    beat: [[1, 'brush'], [2, 'brush']],
    shimmer: [[0.5, 6, 0.5], [2.5, 7, 0.5]],
    sounds: { melody: 'whistle', second: 'reed', pluck: 'harp' },
  },
  {
    name: 'Dew on the Slope',
    for: 'meadow',
    key: 'G major',
    tempo: 104,
    beats: 4,
    melody: `
      D5:1 B4:.5 D5:.5 G5:1 D5:1 | E5:1 C5:.5 E5:.5 G5:2 | D5:1 B4:.5 G4:.5 B4:1 D5:1 | A4:3 -:1
      | D5:1 B4:.5 D5:.5 G5:1 D5:1 | E5:.5 F#5:.5 G5:1 E5:1 B4:1 | C5:1 E5:.5 D5:.5 C5:1 G4:1 | A4:1 D5:2 -:1
      | G5:1 F#5:.5 E5:.5 B4:2 | E5:1 D5:.5 C5:.5 G4:2 | B4:.5 C5:.5 D5:1 G5:1 B4:1 | A4:1.5 B4:.5 A4:1 F#4:1
      | D5:1 B4:.5 D5:.5 G5:1 D5:1 | E5:1 G5:.5 E5:.5 C5:1 E5:1 | D5:.5 E5:.5 D5:.5 C5:.5 A4:1 F#4:1 | G4:3 -:1`,
    chords: 'G C G D G Em C D Em C G D G C D G',
    pluck: [[0, 0, 0.5], [0.5, 1, 0.5], [1, 2, 0.5], [1.5, 3, 0.5], [2, 2, 0.5], [2.5, 1, 0.5], [3, 2, 0.5], [3.5, 1, 0.5]],
    bass: [[0, 0, 1.4], [1.5, -1, 0.5], [2, 0, 1], [3, -1, 0.9]],
    beat: [[0, 'thump'], [1, 'wood'], [2, 'thump'], [2.5, 'brush'], [3, 'wood']],
    shimmer: [[0, 7, 0.5], [1.5, 8, 0.5], [3, 6, 0.5]],
    sounds: { melody: 'whistle', second: 'reed', pluck: 'harp' },
  },
  {
    name: 'Salt Grass',
    for: 'banks',
    key: 'D mixolydian',
    tempo: 132,
    beats: 5,
    melody: `
      A4:1.5 D5:1.5 E5:1 F#5:1 | D5:1.5 A4:1.5 -:2 | G4:1.5 C5:1.5 E5:1 D5:1 | B4:3 -:2
      | A4:1.5 D5:1.5 E5:1 F#5:1 | G5:1.5 E5:1.5 C5:2 | D5:1.5 B4:1.5 G4:1 B4:1 | A4:3 -:2
      | B4:1 D5:1 G5:1 F#5:1 E5:1 | E5:1.5 G5:1.5 E5:1 C5:1 | D5:1 F#5:1 A5:1 F#5:1 D5:1 | D5:3 -:2`,
    chords: 'D D C G D C G D G C D D',
    pluck: [[0, 3, 0.6], [1.5, 2, 0.6], [1.5, 4, 0.6], [3, 3, 0.6], [4, 2, 0.6], [4, 4, 0.6]],
    bass: [[0, 0, 2.6], [3, -1, 1.6]],
    beat: [[0, 'thump'], [1.5, 'brush'], [3, 'thump'], [4, 'brush'], [4.5, 'brush']],
    shimmer: [[1.5, 6, 0.5], [3, 7, 0.5], [4, 8, 0.5]],
    sounds: { melody: 'squeeze', second: 'whistle', pluck: 'harp' },
  },
  {
    name: 'Lamps Under Hoods',
    for: 'heath',
    key: 'A dorian',
    tempo: 66,
    beats: 4,
    melody: `
      E5:2 -:1 C5:1 | D5:1 A4:1 F#4:2 | E4:1 A4:1 C5:1 B4:1 | G4:3 -:1
      | E5:1.5 G5:.5 E5:2 | D5:1 B4:1 G4:2 | F#4:1 A4:1 D5:1 F#5:1 | E5:3 -:1
      | -:1 A5:2 E5:1 | F#5:1 D5:1 A4:2 | C5:1 E5:1 A4:2 | G4:1 B4:1 E5:2
      | C5:1.5 D5:.5 E5:1 G5:1 | B4:2 D5:2 | A4:1 C5:1 D5:1 F#4:1 | A4:3 -:1`,
    chords: 'Am D Am Em C G D Am Am D Am Em C G D Am',
    pluck: [[0, 0, 2], [0.5, 2, 2], [1, 4, 2], [2.5, 3, 1.5]],
    bass: [[0, 0, 3.6]],
    beat: [[0, 'thump'], [2.5, 'brush']],
    shimmer: [[1, 7, 1], [3, 9, 1]],
    sounds: { melody: 'bell', second: 'reed', pluck: 'harp' },
  },
  {
    name: 'Ember Walk',
    for: 'ridge',
    key: 'E minor',
    tempo: 116,
    beats: 4,
    melody: `
      E4:.5 G4:.5 B4:1 E5:1.5 D5:.5 | C5:1 B4:.5 G4:.5 E4:2 | F#4:.5 A4:.5 D5:1 C5:.5 B4:.5 A4:1 | G4:1 F#4:.5 G4:.5 E4:2
      | E5:1.5 F#5:.5 G5:1 E5:1 | D5:1.5 B4:.5 G4:1 B4:1 | A4:.5 B4:.5 D5:1 F#5:1.5 E5:.5 | D5:1 B4:1 F#4:2
      | E5:1 C5:.5 A4:.5 E4:1 A4:1 | B4:1 G4:.5 B4:.5 E5:2 | E5:.5 D5:.5 C5:1 G4:1 C5:1 | D5:1 F#5:.5 E5:.5 D5:1 A4:1
      | E4:.5 G4:.5 B4:1 E5:1.5 D5:.5 | C5:1 B4:.5 G4:.5 E4:2 | F#4:.5 A4:.5 D5:1 C5:.5 B4:.5 A4:1 | G4:.5 B4:.5 F#4:1 E4:2`,
    chords: 'Em C D Em Em G D Bm Am Em C D Em C D Em',
    pluck: [[0, 0, 0.4], [0.75, 2, 0.4], [1.5, 0, 0.4], [2, 3, 0.4], [2.75, 2, 0.4], [3.5, 1, 0.4]],
    bass: [[0, 0, 0.8], [1, 0, 0.8], [2, -1, 0.8], [3, 0, 0.8]],
    beat: [[0, 'thump'], [0.75, 'wood'], [1.5, 'wood'], [2, 'thump'], [3, 'brush'], [3.5, 'wood']],
    shimmer: [[0.5, 6, 0.4], [2.5, 8, 0.4]],
    sounds: { melody: 'reed', second: 'whistle', pluck: 'harp' },
  },
];
