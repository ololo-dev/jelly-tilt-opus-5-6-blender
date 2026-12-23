/**
 * Captures from the running game, in demo mode, into a folder:
 *   npm run capture -- --to docs/split film-2 stopped    these
 *   npm run capture -- --to /some/dir                    all stills
 * The moments are found by playing the walkthrough first, so they stay right
 * when a level or its recording changes.
 */
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout } from 'node:timers/promises';
import { parseArgs } from 'node:util';
import { motionOf } from '../src/rules/body.js';
import { STEP } from '../src/rules/numbers.js';
import { heldAt } from '../src/rules/walkthrough.js';
import { createWorld, stepWorld } from '../src/rules/world.js';
import { seconds, withGame } from './browser.js';
import { levels } from './levels.js';

const FFMPEG = '/opt/homebrew/bin/ffmpeg';
const FRAMES_A_SECOND = 30;
/** The card and the buttons move by CSS, on real time and not on the game's clock: ms. */
const CSS_SETTLES = 2200;

/** Seconds into a level's walkthrough at which `is(world, events)` first holds. */
function momentWhen(number, is) {
  const level = levels[number - 1];
  const world = createWorld(level);
  while (!world.finished) {
    const events = stepWorld(world, heldAt(level.walkthrough, world.step));
    if (is(world, events)) return world.step * STEP;
  }
  throw new Error(`Level ${number} has no such moment`);
}

const places = ({ blobs }) => blobs.map(({ body }) => motionOf(body));
const happens = (type) => (_, events) => events.some((event) => event.type === type);
const pastSeconds = (count) => (world) => world.step * STEP >= count;
const frontPast = (x) => (world) => places(world).some((place) => place.x > x);
const inside = (from, to, count) => (world) => places(world).filter(({ x }) => x > from && x < to).length >= count;

/** Name: the screen, the level, the moment (null: before the first key), seconds to add to it, a key pressed before all, and a list of keys pressed at the moment. */
const STILLS = {
  start: ['desktop', 1, null],
  tilt: ['desktop', 1, pastSeconds(2.6)],
  air: ['desktop', 1, frontPast(30)],
  flag: ['desktop', 1, happens('finish'), 0.9],
  phone: ['phone', 1, pastSeconds(2.6)],
  small: ['small', 1, pastSeconds(2.6)],
  'phone-start': ['small', 1, null],
  'phone-flag': ['small', 1, happens('finish'), 0.9],
  sideways: ['sideways', 1, frontPast(29)],
  'start-2': ['desktop', 2, null],
  berry: ['desktop', 2, happens('eat'), 0.1],
  stopped: ['desktop', 2, happens('split'), -0.1],
  split: ['desktop', 2, happens('split'), 0.25],
  squeeze: ['desktop', 2, inside(25.6, 31.4, 3)],
  gather: ['desktop', 2, happens('join'), 0.2],
  open: ['desktop', 2, happens('open'), 0.5],
  pit: ['desktop', 2, frontPast(57.5)],
  'late-7': ['desktop', 7, happens('split'), 1.2],
  'late-8': ['desktop', 8, frontPast(27)],
  'late-9': ['desktop', 9, frontPast(33)],
  'late-10': ['desktop', 10, frontPast(27)],
  'late-11': ['desktop', 11, frontPast(45), 1],
  'late-12': ['desktop', 12, frontPast(24)],
  'flag-2': ['desktop', 2, happens('finish'), 0.9],
  drum: ['desktop', 3, happens('bounce'), 0.12],
  'drum-wall': ['desktop', 3, frontPast(17), 2.6],
  'drum-pit': ['desktop', 3, frontPast(35), 0.5],
  wind: ['desktop', 4, happens('split'), 1.6],
  'wind-first': ['desktop', 4, frontPast(8.6)],
  headwind: ['desktop', 4, frontPast(42.3)],
  thorns: ['desktop', 5, happens('prick'), 0.1],
  hedge: ['desktop', 5, frontPast(26.6)],
  hanging: ['desktop', 5, frontPast(48.5)],
  water: ['desktop', 6, happens('splash'), 0.5],
  tarn: ['desktop', 6, happens('bump'), -0.6],
  'tarn-2': ['desktop', 6, frontPast(45.5), 3],
  'phone-drum': ['small', 3, frontPast(17), 1.2],
  'phone-wind': ['small', 4, happens('split'), 1.6],
  'phone-thorns': ['small', 5, frontPast(26.6)],
  'phone-water': ['small', 6, happens('bump'), -0.6],
  'sideways-water': ['sideways', 6, happens('bump'), -0.6],
  meadow: ['desktop', 1, frontPast(33), 0.2],
  banks: ['desktop', 5, frontPast(6)],
  heath: ['desktop', 7, frontPast(6)],
  ridge: ['desktop', 12, frontPast(75.5)],
  creature: ['desktop', 1, frontPast(8.4)],
  calm: ['desktop', 1, frontPast(8.4), 0, 'KeyL'],
  'phone-calm': ['small', 5, frontPast(8), 0, 'KeyL'],
  'phone-meadow': ['small', 1, frontPast(8.4)],
  'phone-ridge': ['small', 12, frontPast(75.5)],
  'phone-heath': ['small', 8, frontPast(12)],
  controls: ['desktop', 4, frontPast(8.6), 0, 'KeyU'],
  'phone-controls': ['small', 6, frontPast(45.5), 3],
  paused: ['desktop', 10, frontPast(27), 0, null, ['Space']],
  'phone-paused': ['small', 3, frontPast(17), 1.2, null, ['KeyU', 'Space']],
  'sideways-paused': ['sideways', 6, happens('bump'), -0.6, null, ['KeyO', 'Space']],
  'phone-start-2': ['small', 2, null],
  'phone-split': ['small', 2, happens('split'), 1.4],
  'phone-squeeze': ['small', 2, inside(25.6, 31.4, 3)],
  'phone-gather': ['small', 2, happens('join'), 0.2],
  'phone-flag-2': ['small', 2, happens('finish'), 0.9],
  'sideways-gather': ['sideways', 2, happens('join'), 0.2],
  'sideways-flag': ['sideways', 2, happens('finish'), 0.9],
};
/** What a player has kept who has come as far as the ninth level. */
const HALFWAY = {
  opened: 9,
  here: 9,
  stars: Object.fromEntries([7, 3, 7, 5, 1, 3, 7, 3].map((won, i) => [i + 1, { home: true, berries: (won & 2) > 0, par: (won & 4) > 0 }])),
  best: { 1: 9.8, 2: 31.42, 3: 24.07, 4: 28.33, 5: 52.6, 6: 40.18, 7: 26.51, 8: 24.9 },
};
/** Pictures of the map: the screen and what is kept. */
const MAPS = {
  map: ['desktop', HALFWAY],
  'map-start': ['desktop', null],
  'phone-map': ['small', HALFWAY],
  'sideways-map': ['sideways', HALFWAY],
};
/** film-1 to film-12 are the levels; phone-film-1 and so on the same on a phone. */
const FILMS = Object.fromEntries(levels.flatMap(({ number }) => [
  [`film-${number}`, ['desktop', number]], [`phone-film-${number}`, ['phone', number]],
]));
const FILM_TAIL = 3.5;

const KEYS = { left: 'ArrowLeft', right: 'ArrowRight', gather: 'ArrowUp', split: 'ArrowDown' };
const press = (key) => (page) => page.keyboard.press(key);

/** What a walkthrough holds, as keys that go down and up, from `start` seconds on. */
function byKeys({ walkthrough }, start) {
  let before = {};
  return walkthrough.flatMap(([step]) => {
    const held = heldAt(walkthrough, step);
    const changes = Object.keys(KEYS).filter((name) => Boolean(held[name]) !== Boolean(before[name]));
    before = held;
    return changes.map((name) => [start + step * STEP, (page) => page.keyboard[held[name] ? 'down' : 'up'](KEYS[name])]);
  });
}

const lengthOf = (number) => momentWhen(number, happens('finish'));
const letGo = (page) => Promise.all(Object.values(KEYS).map((key) => page.keyboard.up(key)));

const tap = (selector) => (page) => page.locator(selector).dispatchEvent('click');

/** A run of the first level, the name asked for and given, then `more`, as [seconds after the name, what to do]. */
function untilNamed(more = []) {
  const flag = 1 + lengthOf(1);
  const letters = [...'Persi'];
  const named = flag + 4.4 + letters.length * 0.15;
  return [
    ...byKeys(levels[0], 1),
    [flag + 1, letGo],
    ...letters.map((letter, i) => [flag + 4 + i * 0.15, (page) => page.locator('#name').pressSequentially(letter)]),
    [named, (page) => page.locator('.naming [type="submit"]').click()],
    ...more.map(([after, act]) => [named + after, act]),
  ];
}
const TABLE = [2.5, press('KeyT')];

/** Pictures of the leaderboard: the screen, how long it is played, and what is done when. */
const TABLES = {
  naming: ['desktop', 1 + lengthOf(1) + 4.9, untilNamed()],
  table: ['desktop', 22, untilNamed([TABLE])],
  'table-world': ['desktop', 24, untilNamed([TABLE, [4, tap('[data-part="board-world"]')]])],
  placed: ['desktop', 17.6, untilNamed()],
  'phone-naming': ['small', 1 + lengthOf(1) + 4.9, untilNamed()],
  'phone-table': ['small', 22, untilNamed([TABLE])],
  'phone-placed': ['small', 17.6, untilNamed()],
  'sideways-table': ['sideways', 22, untilNamed([TABLE])],
};

/** Others who play on the same server: the walkthroughs held a little later, sent as every run is sent. */
const NEIGHBOURS = { Bramka: 9, 'Tuva & Ib': 21, Moss: 40, Øyvind: 3, 'Ms. Pebble': 60, '<b>Zed</b>': 75, Juno: 14, 'Old Tom': 90, 'Pip Pip': 52, Hazel: 33 };

async function inviteNeighbours(origin) {
  const runs = Object.entries(NEIGHBOURS).flatMap(([name, late], i) => levels.slice(0, 1 + (i % 3)).map((level) => ({
    level: level.number, name, recording: level.walkthrough.map(([step, keys], n) => [n === 0 ? step : step + late, keys]),
  })));
  await Promise.all(runs.map((run) => fetch(`${origin}/api/run`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(run),
  })));
}

/** Films that tell more than one level: the screen, the level it opens in, or none for the map, the seconds they last, and what is done when. */
const STORIES = {
  board: () => ['desktop', 1, 39, untilNamed([
    TABLE,
    [6, tap('[data-part="board-world"]')],
    [10, tap('[data-part="board-level"]')],
    [12, tap('.row[data-name="Moss"]')],
  ])],
  'phone-board': () => ['small', 1, 24, untilNamed([
    TABLE,
    [5, (page) => page.tap('[data-part="board-on"]')],
    [7.5, (page) => page.tap('[data-part="board-world"]')],
  ])],
  /** From the map into a level that plays itself; music and sounds turned off and on, two pauses, and back to the map. */
  music: () => ['desktop', null, 32, [
    [2, press('KeyU')], [3.2, press('KeyU')],
    [4, press('Enter')], [5, press('KeyP')],
    [8, press('KeyU')], [9.5, press('KeyO')], [11, press('KeyU')], [12, press('KeyO')],
    [14, press('Space')], [17.5, press('Space')],
    [20.5, tap('[data-part="pause"]')], [22, tap('[data-part="music"]')], [23, tap('[data-part="music"]')], [24, tap('.paused .main')],
    [28.5, press('KeyM')],
  ], { ...HALFWAY, here: 4 }],
  'phone-music': () => ['small', 3, 16, [
    [0.5, press('KeyP')],
    [4, (page) => page.tap('[data-part="music"]')], [5.5, (page) => page.tap('[data-part="sounds"]')],
    [7, (page) => page.tap('[data-part="pause"]')], [10, (page) => page.tap('.paused .main')],
  ]],
  /** A level of each region in demo mode, reached over the map, and the first once more with less motion. */
  living() {
    const acts = [];
    let now = 1.5;
    for (const [number, watched] of [[1, 10.5], [5, 12], [8, 10.5], [12, 15]]) {
      if (number > 1) {
        acts.push([now, press('KeyM')], [now + 1.6, tap(`[data-command="open"][data-level="${number}"]`)]);
        now += 4;
      }
      acts.push([now, press('KeyP')]);
      now += watched;
    }
    acts.push([now, press('KeyM')], [now + 1.6, tap('[data-command="open"][data-level="1"]')], [now + 4, press('KeyL')], [now + 4.5, press('KeyP')]);
    return ['desktop', 1, now + 13, acts, { ...HALFWAY, opened: levels.length, here: 1 }];
  },
  world() {
    const first = 2;
    const back = first + lengthOf(1) + 5;
    return ['desktop', null, back + 11, [
      [first - 0.5, press('Enter')],
      ...byKeys(levels[0], first),
      [back - 4, letGo],
      [back - 1, tap('[data-command="name-later"]')],
      [back, press('KeyM')],
      [back + 5, press('Enter')],
      [back + 6, (page) => page.keyboard.down('ArrowRight')],
    ]];
  },
};

async function takeStill(open, name, folder) {
  const [screen, level, moment, more = 0, before = null, after = []] = STILLS[name];
  const page = await open(screen, level);
  if (before) await page.keyboard.press(before);
  if (moment) await page.keyboard.press('KeyP');
  await seconds(page, moment ? momentWhen(level, moment) + more : 0.5);
  for (const key of after) await page.keyboard.press(key);
  if (after.length > 0) await seconds(page, 0.5);
  await setTimeout(CSS_SETTLES);
  await page.screenshot({ path: join(folder, `${name}.png`) });
  await page.close();
}

async function takeMap(open, name, folder) {
  const [screen, kept] = MAPS[name];
  const page = await open(screen, null, kept);
  await seconds(page, 1);
  await setTimeout(CSS_SETTLES);
  await page.screenshot({ path: join(folder, `${name}.png`) });
  await page.close();
}

async function takeTable(open, name, folder) {
  const [screen, length, acts] = TABLES[name];
  const page = await open(screen, 1);
  let now = 0;
  for (const [at, act] of [...acts.filter(([when]) => when < length), [length, () => {}]]) {
    await seconds(page, at - now);
    await act(page);
    // The server answers on real time.
    if (at > lengthOf(1) + 1) await setTimeout(400);
    now = at;
  }
  await setTimeout(CSS_SETTLES);
  await page.screenshot({ path: join(folder, `${name}.png`) });
  await page.close();
}

/** One picture for each 1/30 s of the game's own clock, put together by ffmpeg; `acts` are [second, what to do]. */
async function film(page, length, acts, file) {
  const encoder = spawn(FFMPEG, [
    '-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FRAMES_A_SECOND), '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libvpx-vp9', '-crf', '34', '-b:v', '0', '-deadline', 'realtime', '-cpu-used', '6', '-row-mt', '1',
    '-pix_fmt', 'yuv420p', file,
  ], { stdio: ['pipe', 'inherit', 'inherit'] });
  const waiting = [...acts];
  for (let frame = 0; frame < length * FRAMES_A_SECOND; frame += 1) {
    while (waiting.length > 0 && waiting[0][0] <= frame / FRAMES_A_SECOND) await waiting.shift()[1](page);
    await page.clock.runFor(frame % 3 === 0 ? 34 : 33);
    if (!encoder.stdin.write(await page.screenshot({ type: 'jpeg', quality: 92 }))) await once(encoder.stdin, 'drain');
  }
  encoder.stdin.end();
  await once(encoder, 'close');
  await page.close();
}

async function takeFilm(open, name, folder) {
  const [screen, level] = FILMS[name];
  await film(await open(screen, level), lengthOf(level) + FILM_TAIL, [[0.5, press('KeyP')]], join(folder, `${name}.webm`));
}

async function takeStory(open, name, folder) {
  const [screen, level, length, acts, kept] = STORIES[name]();
  await film(await open(screen, level, kept), length, acts, join(folder, `${name}.webm`));
}

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { to: { type: 'string', default: 'docs/demo' } },
});
const wanted = positionals.length > 0 ? positionals : Object.keys({ ...STILLS, ...MAPS, ...TABLES });
const takerOf = (name) => (STORIES[name] && takeStory) || (FILMS[name] && takeFilm) || (MAPS[name] && takeMap) || (TABLES[name] && takeTable) || takeStill;
mkdirSync(values.to, { recursive: true });
await withGame(async (open, origin) => {
  if (wanted.some((name) => TABLES[name] || name.endsWith('board'))) await inviteNeighbours(origin);
  await Promise.all(wanted.map((name) => takerOf(name)(open, name, values.to)));
});
console.log(`Captured ${wanted.join(', ')} into ${values.to}`);
