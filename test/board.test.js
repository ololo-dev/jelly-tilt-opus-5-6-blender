/** The tables as the server keeps them: a run enters only by being played. */
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { Board } from '../server/board.js';
import { HOUSE, compareRuns, isName, tableOf } from '../src/rules/ranking.js';
import { LONGEST_RUN, Recorder, isRecording, judge } from '../src/rules/recording.js';
import { heldFrom, wordsFor } from '../src/rules/walkthrough.js';
import { serve } from '../tools/serve.js';
import { level, second } from './helpers.js';

const two = [level, second];
const ALL = level.walkthrough;
/** The first level by hand: the same way, `late` steps later at each turn. */
const later = (late) => ALL.map(([step, keys], i) => [i === 0 ? step : step + late, keys]);

async function inFolder(use) {
  const folder = await mkdtemp(join(tmpdir(), 'lummock-'));
  try {
    await use(join(folder, 'deep', 'board.json'), folder);
  } finally {
    await rm(folder, { recursive: true });
  }
}

test('a name is 1 to 12 letters, whatever letters they are', () => {
  for (const name of ['A', 'Øyvind', '<b>Zed</b>', '猫の手も借りたい', 'twelve chars', '🫐🫐🫐🫐🫐🫐🫐🫐🫐🫐🫐🫐', ' a ']) assert.ok(isName(name), name);
  for (const name of ['', '   ', 'thirteen char', 'a\nb', 'a\u202eb', '\ud800', null, 7, ['A']]) assert.ok(!isName(name), String(name));
});

test('more stars stand first, then the shorter time, then the earlier run', () => {
  const runs = [[2, 5, 1], [3, 9, 3], [3, 9, 2], [3, 8, 4]].map(([stars, time, at]) => ({ name: `n${at}`, stars, time, at }));
  assert.deepEqual(runs.toSorted(compareRuns).map(({ at }) => at), [4, 2, 3, 1]);
  const many = Array.from({ length: 14 }, (_, i) => ({ name: `n${i}`, stars: 1, time: i, at: i }));
  const table = tableOf(many, 'n12');
  assert.deepEqual([table.rows.length, table.own.place, table.count, tableOf(many, 'x').own], [10, 13, 14, null]);
});

test('keys are written down as they change, and read back the same', () => {
  for (const words of ['none', 'left', 'right+split', 'both+gather', 'none+split+gather']) assert.equal(wordsFor(heldFrom(words)), words);
  const recorder = new Recorder();
  ['none', 'right', 'right', 'both', 'none'].forEach((words, step) => recorder.note(step, heldFrom(words)));
  assert.deepEqual(recorder.entries, [[1, 'right'], [3, 'both'], [4, 'none']]);
});

test('only a list of steps in order with keys that exist is a recording', () => {
  assert.ok(isRecording(ALL));
  const wrong = [
    null, [], 'right', { length: 1 }, [[0]], [[0, 'up']], [[0, 'right+right']], [[-1, 'right']], [[0.5, 'right']], [[5, 'right'], [5, 'none']],
    [[5, 'right'], [4, 'none']], [[0, '__proto__']], [[LONGEST_RUN, 'right']], Array.from({ length: 6000 }, (_, i) => [i, i % 2 ? 'left' : 'right']),
  ];
  for (const each of wrong) assert.equal(isRecording(each), false, JSON.stringify(each)?.slice(0, 40));
});

test('the judge plays by the rules of the page, and lets others have their turn', async () => {
  let breaths = 0;
  const { time, stars } = await judge(level, ALL, () => { breaths += 1; });
  assert.ok(time > 5 && breaths > 5);
  assert.deepEqual(stars, { home: true, berries: true, par: true });
  assert.equal(await judge(level, [[0, 'left']]), null, 'nobody comes home');
  assert.equal(await judge(second, [...second.walkthrough.slice(0, 3)]), null);
});

test('every table begins with the house run, and a slower run does not replace a better one', async () => {
  const board = new Board(two);
  assert.deepEqual((await board.level(1, null)).rows.map(({ name, stars, place }) => [name, stars, place]), [[HOUSE, 3, 1]]);
  assert.deepEqual(await board.recording(1, HOUSE), ALL);
  const slow = await board.enter(1, 'Ada', later(90));
  const quick = await board.enter(1, 'Ada', later(40));
  const slower = await board.enter(1, 'Ada', later(90));
  assert.deepEqual([slow.isBest, quick.isBest, slower.isBest], [true, true, false]);
  const { rows, own } = await board.level(1, 'Ada');
  assert.deepEqual([rows.length, own.time], [2, quick.time], 'one row a name');
  assert.ok(!('recording' in rows[0]));
});

test('the world adds up the stars and the best times of each name', async () => {
  const board = new Board(two);
  const one = await board.enter(1, 'Ada', later(9));
  const other = await board.enter(2, 'Ada', second.walkthrough);
  await board.enter(1, 'Bo', ALL);
  const { rows, count } = await board.world('Bo');
  assert.equal(count, 3);
  const ada = rows.find(({ name }) => name === 'Ada');
  assert.deepEqual([ada.stars, ada.time, ada.levels], [6, one.time + other.time, 2]);
  assert.equal(rows.at(-1).name, 'Bo');
});

test('the tables survive a restart, and are played again if a level has changed', async () => {
  await inFolder(async (file, folder) => {
    const before = new Board(two, file);
    await before.enter(1, 'Ada', later(40));
    await before.enter(2, 'Bo', second.walkthrough);
    await before.full;
    const after = new Board(two, file);
    assert.deepEqual(await after.level(1, 'Ada'), await before.level(1, 'Ada'));
    const { at } = (await after.level(2, 'Bo')).own;
    await after.full;
    await after.enter(1, 'Cy', ALL);
    assert.ok((await after.level(1, 'Cy')).own.at > at, 'and time goes on');
    const changed = new Board([{ ...level, par: 1 }, { ...second, flag: 30 }], file);
    assert.equal((await changed.level(1, 'Ada')).own.stars, 2, 'the par is out of reach now');
    await changed.full;
    await writeFile(file, '{"1": {');
    const mended = new Board(two, file);
    assert.equal((await mended.level(1, 'Ada')).own, null);
    assert.ok((await readdir(join(folder, 'deep'))).includes('board.json.broken'), 'what could not be read is put aside');
    await mended.full;
    assert.ok(JSON.parse(await readFile(file, 'utf8'))[1]);
  });
});

test('the server enters what a recording gives, and nothing else', async () => {
  const server = await serve(0);
  const at = (path) => `http://localhost:${server.address().port}/api/${path}`;
  const send = (run, type = 'application/json') => fetch(at('run'), {
    method: 'POST', headers: { 'content-type': type }, body: typeof run === 'string' ? run : JSON.stringify(run),
  });
  const run = { level: 1, name: '<b>&Zed', recording: later(40) };
  try {
    const answer = await (await send({ ...run, time: 0.1, stars: 99 })).json();
    assert.ok(answer.time > 5 && answer.stars === 3, 'not what it claims');
    const table = await (await fetch(at(`level?${new URLSearchParams({ number: 1, name: run.name })}`))).json();
    assert.deepEqual([table.own.name, table.own.time], [run.name, answer.time], 'on any device, letter for letter');
    const { recording } = await (await fetch(at(`run?${new URLSearchParams({ number: 1, name: run.name })}`))).json();
    assert.deepEqual(recording, run.recording);
    assert.equal((await (await fetch(at('world'))).json()).count, 2);
    const refused = [
      [422, { ...run, recording: [[0, 'left'], [90, 'none']] }], [400, { ...run, recording: [[LONGEST_RUN + 5, 'right']] }],
      [400, { ...run, name: '' }], [400, { ...run, name: 'thirteen char' }], [400, { ...run, name: HOUSE }],
      [404, { ...run, level: 99 }], [404, null], [400, '{"level"'], [413, 'x'.repeat(300_000)],
    ];
    for (const [status, body] of refused) assert.equal((await send(body)).status, status, JSON.stringify(body)?.slice(0, 60));
    assert.equal((await send(run, 'text/plain')).status, 415);
    for (const path of ['level?number=x', 'run?number=1&name=nobody', 'other']) assert.equal((await fetch(at(path))).status, 404, path);
    assert.equal((await (await fetch(at('level?number=1'))).json()).count, 2, 'none of them left a trace');
  } finally {
    server.close();
    server.closeAllConnections();
  }
});
