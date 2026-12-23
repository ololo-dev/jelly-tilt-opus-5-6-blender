# The music of Lummock

Five tunes, written for this game. They are data: `src/music/tunes.js` holds the melodies, chords
and figures, `src/music/score.js` makes the voices of them, and `npm run --silent music` prints a
line for each. The page plays them with instruments made of waves (`src/page/sound/instruments.js`);
there is no recording and no sample.

| Tune | Where | Key | Tempo | Bar | Loop | Melody is played by |
|---|---|---|---|---|---|---|
| The Folded Country | the map | F major | 84 beats a minute | 3 beats | 16 bars, 34 s | a whistle |
| Dew on the Slope | Dew Meadows, levels 1-3 | G major | 104 beats a minute | 4 beats | 16 bars, 37 s | a whistle |
| Salt Grass | Windbanks, levels 4-6 | D mixolydian | 132 beats a minute | 5 beats (3 + 2) | 12 bars, 27 s | a squeeze-box |
| Lamps Under Hoods | Dusk Heath, levels 7-9 | A dorian | 66 beats a minute | 4 beats | 16 bars, 58 s | a bell |
| Ember Walk | Ember Ridge, levels 10-12 | E minor | 116 beats a minute | 4 beats | 16 bars, 33 s | a reed |

## The voices

Every tune has the same seven, so that the play can do the same with each of them:

1. **melody** - as written below
2. **pluck** - a harp, a figure of its own in every tune, on the chord of the bar
3. **bass** - roots and fifths
4. **beat** - thump, wood and brush
5. **second** - under each long note of the melody the next tone of the chord, a third or more below
6. **scatter** - each long note of the melody answered half a beat later, an octave higher and short
7. **shimmer** - high bells

## The melodies

A note is followed by its length in beats where that is not one; `-` is a rest.

### The Folded Country - the map, F major

A slow, turning waltz: the country seen from above, unfolded like a sheet of paper.

    | C5 (2) A4 | D5 (2) Bb4 | C5 A4 F4 | G4 (3) |
    | A4 (2) D5 | F5 D5 Bb4 | C5 Bb4 G4 | A4 (3) |

Chords: F Bb F C, Dm Bb C F, Dm Am Bb F, Gm C F F.

### Dew on the Slope - Dew Meadows, G major

Skips up the chord and rolls back down, as Lummock does in the first dip.

    | D5 B4 (1/2) D5 (1/2) G5 D5 | E5 C5 (1/2) E5 (1/2) G5 (2) | D5 B4 (1/2) G4 (1/2) B4 D5 | A4 (3) - |
    | D5 B4 (1/2) D5 (1/2) G5 D5 | E5 (1/2) F#5 (1/2) G5 E5 B4 | C5 E5 (1/2) D5 (1/2) C5 G4 | A4 D5 (2) - |

Chords: G C G D, G Em C D, Em C G D, G C D G.

### Salt Grass - Windbanks, D mixolydian

Five beats, three and two: a gust and a lull. The low seventh (C) is the salt in it.

    | A4 (3/2) D5 (3/2) E5 F#5 | D5 (3/2) A4 (3/2) - (2) | G4 (3/2) C5 (3/2) E5 D5 | B4 (3) - (2) |

Chords: D D C G, D C G D, G C D D.

### Lamps Under Hoods - Dusk Heath, A dorian

Slow bells with much room between them. The raised sixth (F#) keeps the dusk friendly.

    | E5 (2) - C5 | D5 A4 F#4 (2) | E4 A4 C5 B4 | G4 (3) - |
    | E5 (3/2) G5 (1/2) E5 (2) | D5 B4 G4 (2) | F#4 A4 D5 F#5 | E5 (3) - |

Chords: Am D Am Em, C G D Am, Am D Am Em, C G D Am.

### Ember Walk - Ember Ridge, E minor

A walking bass under a low reed: the last way home, uphill.

    | E4 (1/2) G4 (1/2) B4 E5 (3/2) D5 (1/2) | C5 B4 (1/2) G4 (1/2) E4 (2) |
    | F#4 (1/2) A4 (1/2) D5 C5 (1/2) B4 (1/2) A4 | G4 F#4 (1/2) G4 (1/2) E4 (2) |

Chords: Em C D Em, Em G D Bm, Am Em C D, Em C D Em.

## What the play does to a tune

The same in every region (`src/music/answers.js`). Melody and harp are always there.

| What happens | What the tune does | Phrase, on the bells |
|---|---|---|
| the blob grows | the bass joins at size 2, the beat at 3, the second voice at 4 | three steps up the chord |
| a split | bass and second voice leave, and the scatter takes the melody to pieces while there is more than one blob | six quick drops |
| a gather | scatter leaves; the voices of the new size are back | four steps up from below |
| a blob in the air (longer than 0.3 s) | thins out to the melody and a soft harp until it lands | none |
| the last berry | the shimmer joins and stays to the end | a run up with a long last note |
| a blob lost, or pricked | thins out to melody and harp for five seconds | four slow steps down |
| the flag | beat, bass and scatter stop; second voice and shimmer stay | a climb that ends in a chord |
| another place | the tune of that place takes over; on a later visit the first goes on from the bar where it was left | none |

## How it keeps time

`src/music/conductor.js` hands out every note a quarter of a second before it is due, by the clock
of the sound card. A change (a voice, a phrase or another tune) counts from the next beat that has
not been handed out: the notes before it are played as they were meant, and the beat never moves. The
loop is counted on and on, so its end is a bar line like any other. A pause stops the clock of the
sound card, so the tune goes on from the very same moment.

## The sounds

They take their pitches from the chord that sounds at that moment, so they are never out of tune.

| What | How it sounds |
|---|---|
| rolling | a soft rumble, louder and higher the faster the fastest blob on the ground |
| landing | a thud, louder the harder it is, deeper the bigger the blob |
| the bump | a deep knock of the whole valley, by the strength of the bump |
| a berry | a pop and two high tones |
| a split | four quick plops downwards |
| a gather | a slide up into one tone |
| a blob lost | a long slide down |
| the flag | a flap of cloth and three bells |
| each star | a bell as it drops into its place: the fifth octave's root, third and next root |
| drum skins, thorns, water, doors | a boing by its speed, a prick, a splash by its speed, a rumble of stone |

Music and sounds have a switch each (U and O, or the two buttons), and the choices are kept.
Before the first touch or key there is no sound.
