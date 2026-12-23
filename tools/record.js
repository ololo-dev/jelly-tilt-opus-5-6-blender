/**
 * Plays the levels by the tactics in tactics.js, writes down which keys were held
 * from which step, and puts that into the level's file as its walkthrough.
 *   npm run record            all levels
 *   npm run record -- 2 --try only level 2, without writing
 */
import { readFile, writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { motionOf } from '../src/rules/body.js';
import { STEPS_PER_SECOND } from '../src/rules/numbers.js';
import { heldFrom, playWalkthrough } from '../src/rules/walkthrough.js';
import { createWorld, stepWorld } from '../src/rules/world.js';
import { LEVELS_FOLDER, levels } from './levels.js';
import { TACTICS } from './tactics.js';

const LONGEST_WAIT = 30 * STEPS_PER_SECOND;

const REACHED = {
  ahead: ({ places }, x) => Math.max(...places) > x,
  behind: ({ places }, x) => Math.min(...places) > x,
  blobs: ({ places }, count) => places.length <= count,
  seconds: ({ steps }, seconds) => steps >= Math.round(seconds * STEPS_PER_SECOND),
};

function isDone(world, goal, steps) {
  const state = { places: world.blobs.map(({ body }) => motionOf(body).x), steps };
  return Object.entries(goal).every(([name, value]) => REACHED[name](state, value));
}

/** Plays the tactics and returns the walkthrough; `watch` hears of every event. */
function record(level, tactics, watch) {
  const world = createWorld(level);
  const walkthrough = [];
  for (const [keys, goal] of tactics) {
    walkthrough.push([world.step, keys]);
    for (let steps = 0; !isDone(world, goal, steps); steps += 1) {
      const events = stepWorld(world, heldFrom(keys));
      events.forEach((event) => watch(world, event));
      if (events.some(({ type }) => type === 'over')) throw new Error(`All lost while holding ${keys} until ${JSON.stringify(goal)}`);
      if (steps > LONGEST_WAIT) throw new Error(`Never came: ${JSON.stringify(goal)} while holding ${keys}`);
    }
  }
  // Of what begins at the same step only the last is ever held.
  const held = walkthrough.filter(([step], i) => step !== walkthrough[i + 1]?.[0]);
  return held.filter(([, keys], i) => i === 0 || keys !== held[i - 1][1]);
}

/** Replaces the walkthrough in the file and leaves the rest of it as it is. */
async function write(level, walkthrough) {
  const file = new URL(`level-${level.number}.json`, LEVELS_FOLDER);
  const lines = walkthrough.map((entry) => `    ${JSON.stringify(entry).replace(',', ', ')}`).join(',\n');
  const text = await readFile(file, 'utf8');
  await writeFile(file, text.replace(/"walkthrough": \[\s*(\[[^\]]*\],?\s*)*\]/, `"walkthrough": [\n${lines}\n  ]`));
}

const { values, positionals } = parseArgs({ allowPositionals: true, options: { try: { type: 'boolean', default: false } } });

const tell = (world, { type, blob }) => {
  if (type !== 'land') console.log(`${world.time.toFixed(2)} s  ${type}${blob ? `, size ${blob.body.size}` : ''}`);
};

for (const level of levels) {
  if (positionals.length > 0 && !positionals.includes(String(level.number))) continue;
  const walkthrough = record(level, TACTICS[level.number], tell);
  const { finished, time, arrived } = playWalkthrough(level, walkthrough);
  if (!finished) throw new Error(`Level ${level.number}: the recording does not finish`);
  if (!values.try) await write(level, walkthrough);
  console.log(`Level ${level.number}: ${arrived} home in ${time.toFixed(2)} s`);
}
