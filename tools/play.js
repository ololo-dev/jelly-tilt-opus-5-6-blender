/** Plays every level's walkthrough without a browser and prints a line of JSON for each. */
import { kindsIn } from '../src/rules/things/index.js';
import { countStars, starsOf } from '../src/rules/stars.js';
import { playWalkthrough } from '../src/rules/walkthrough.js';
import { levels } from './levels.js';

for (const level of levels) {
  const world = playWalkthrough(level);
  const { finished, time, bumps, eaten, berries, arrived } = world;
  console.log(JSON.stringify({
    level: level.number, name: level.name, finished, time: Number(time.toFixed(3)), bumps, berries: eaten, of: berries.length,
    arrived, things: kindsIn(level), stars: countStars(starsOf(world)),
  }));
  if (!finished) process.exitCode = 1;
}
