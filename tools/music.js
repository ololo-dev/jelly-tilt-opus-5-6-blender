/** Prints one line of JSON for each tune, read from the score the page plays. */
import { describe } from '../src/music/score.js';
import { TUNES } from '../src/music/tunes.js';

for (const tune of TUNES) console.log(JSON.stringify(describe(tune)));
