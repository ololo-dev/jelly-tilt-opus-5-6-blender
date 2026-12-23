/** From the map into the levels and back, without a browser. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Art } from '../src/page/art.js';
import { Board, wordsOfPlace } from '../src/page/board.js';
import { Calm } from '../src/page/calm.js';
import { Progress } from '../src/page/progress.js';
import { Readouts } from '../src/page/readouts.js';
import { Session } from '../src/page/session.js';
import { Sound } from '../src/page/sound/sound.js';
import { Tables } from '../src/page/tables.js';
import { WorldMap, wordsOf } from '../src/page/world-map.js';
import { judge } from '../src/rules/recording.js';
import { countStars } from '../src/rules/stars.js';
import { heldFrom, playWalkthrough } from '../src/rules/walkthrough.js';
import { FakeCard } from './fake-card.js';
import { fakePage } from './fake-page.js';
import { LEFT, NONE, RIGHT, level, levels, memory, second } from './helpers.js';

const nobody = () => Promise.reject(new Error('no server'));

/** A session on a page without pictures, played at sixty pictures a second; `ask` stands for the server. */
function sitting(first = null, storage = memory(), ask = nobody) {
  const page = fakePage();
  const starts = [];
  const stage = { reset: ({ level: { number } }) => starts.push(number), advance() {}, paint() {} };
  const art = new Art(async () => ({ width: 88, height: 34 }));
  const progress = new Progress(levels, storage);
  const calm = new Calm(storage, { matches: false });
  const map = new WorldMap(levels, progress, art, calm);
  const tables = new Tables(storage, ask);
  const board = new Board(levels, tables);
  const card = new FakeCard();
  const sound = new Sound(storage, () => card);
  const session = new Session(levels, first, { stage, readouts: new Readouts(), art, map, progress, board, calm, sound });
  const play = (seconds, held = NONE) => {
    for (let i = 0; i < seconds * 60; i += 1) {
      card.go(1 / 60);
      session.advance(1 / 60, held);
    }
  };
  return { ...page, storage, tables, board, sound, card, session, progress, map, starts, play, commands: session.commands };
}

/** A device on which the name has been given before. */
function named(name = 'Ada') {
  const storage = memory();
  storage.setItem('lummock.name', JSON.stringify(name));
  return storage;
}

/** The first level finished by the player: what its walkthrough holds, held by hand. */
function finishFirst({ play, session }) {
  level.walkthrough.forEach(([step, keys], i) => {
    const held = heldFrom(keys);
    if (i < level.walkthrough.length - 1) play((level.walkthrough[i + 1][0] - step) / 120, held);
    else while (!session.game.world.finished) play(1 / 60, held);
  });
}

test('the game opens on the map, with one level open and the rest out of reach', () => {
  const { map, starts, play, commands, part } = sitting();
  play(1);
  assert.ok(map.isShown);
  assert.deepEqual(map.buttons.map(({ disabled }) => disabled), levels.map((_, i) => i > 0));
  assert.equal(part('star-count').textContent, `0/${3 * levels.length}`);
  commands.open({ level: '2' });
  commands.restart();
  play(1);
  assert.deepEqual([map.isShown, starts], [true, []], 'a closed level is not started');
  commands.open({ level: '1' });
  play(0.1);
  assert.deepEqual([map.isShown, starts], [false, [1]]);
  assert.equal(part('name').textContent, level.name);
});

test('a finished level gives its stars, and Lummock rolls on to the next one on the map', () => {
  const game = sitting(level);
  finishFirst(game);
  const { part, map, commands, play, starts } = game;
  assert.equal(part('card').hidden, false);
  assert.deepEqual(['card-berries', 'next-name', 'card-par'].map((name) => part(name).textContent), ['5 of 5 berries', second.name, `par ${level.par} s`]);
  for (const name of ['home', 'berries', 'par']) assert.ok(part(`star-${name}`).classes.has('is-won'), name);
  commands.map();
  assert.deepEqual([map.at, map.goal, part('card').hidden], [1, 2, true]);
  play(1.5);
  assert.deepEqual([map.at, map.lifted], [2, 2]);
  assert.deepEqual([map.buttons[0].dataset.stars, map.buttons[1].disabled, map.buttons[2].disabled], [3, false, true]);
  commands.next();
  assert.deepEqual(starts, [1, 2]);
});

test('from the finish one can go straight on, or play again', () => {
  const { session, commands, play, part, starts } = sitting(level);
  commands.next();
  assert.deepEqual(starts, [1], 'not before the finish');
  commands.demo();
  play(12);
  assert.match(part('card-detail').textContent, /Watched/);
  commands.next();
  assert.deepEqual([session.game.level.number, session.game.demo], [2, true], 'what was watched goes on being watched');
  commands.restart();
  assert.deepEqual([session.game.level.number, session.game.demo, session.game.world.step], [2, false, 0]);
});

test('after the last level there is only the map', () => {
  const { commands, play, part, map } = sitting(levels.at(-1));
  commands.demo();
  play(30);
  assert.deepEqual([part('card').hidden, part('next').hidden], [false, true]);
  commands.next();
  assert.ok(map.isShown);
});

test('the tilt keys roll Lummock along the trail, no further than it is open', () => {
  const storage = memory();
  const { progress } = sitting(null, storage);
  progress.finish({ level: levels[1], finished: true, eaten: 0, berries: [], time: 1 }, true);
  const { map, play, commands, starts } = sitting(null, storage);
  for (const [held, goal] of [[RIGHT, 2], [RIGHT, 3], [RIGHT, 3], [LEFT, 2]]) {
    play(0.1, held);
    play(0.8);
    assert.deepEqual([map.goal, map.at], [goal, goal]);
  }
  commands.demo();
  assert.deepEqual(starts, [2], 'and P plays the level it is at');
});

test('the map can be looked at in the middle of a level, which then goes on', () => {
  const { session, commands, play, map } = sitting(level);
  play(1, RIGHT);
  const { world } = session.game;
  commands.map();
  play(1);
  assert.equal(world.step, 120, 'the valley waits');
  commands.map();
  assert.ok(!map.isShown && session.game.world === world);
});

test('everything is forgotten only after asking', () => {
  const game = sitting(level);
  finishFirst(game);
  const { commands, progress, part, map } = game;
  commands.map();
  commands.ask();
  assert.equal(part('ask').hidden, false);
  commands.keep();
  assert.deepEqual([part('ask').hidden, progress.starCount], [true, 3]);
  commands.ask();
  commands.forget();
  assert.deepEqual([part('ask').hidden, progress.starCount, map.at], [true, 0, 1]);
  assert.ok(map.buttons[1].disabled);
});

test('each place says what is to be said of it', () => {
  const { progress } = sitting();
  progress.finish({ level: levels[0], finished: true, eaten: 0, berries: [1], time: 21.5 }, true);
  progress.finish({ level: levels[1], finished: true, eaten: 0, berries: [1], time: 30 }, false);
  assert.deepEqual([1, 2, 3, 4].map((number) => wordsOf(number, progress)), ['21.50 s', 'Only watched', 'Not yet home', 'Out of reach']);
});

test('on a narrow screen the land stays wide, and the view goes along with Lummock', () => {
  const { part, map } = sitting();
  Object.assign(part('map'), { clientWidth: 375, clientHeight: 667, scrollWidth: 1186, scrollHeight: 667 });
  map.resize();
  assert.ok(Number.parseFloat(part('country').values['--width']) > 1100);
  const before = part('map').scrollLeft;
  map.at = 4;
  map.resize();
  assert.ok(part('map').scrollLeft > before + 300);
});

/** A server as the page sees it: writes down what it is sent and gives the answers it is told to give. */
function fakeServer(answers) {
  const sent = [];
  const ask = async (path, { body } = {}) => {
    const kind = path.match(/^api\/(\w+)/)[1];
    sent.push(body ? { path, ...JSON.parse(body) } : { path });
    const [status, value] = answers[body ? 'send' : kind];
    return { ok: status === 200, status, json: async () => value };
  };
  return { sent, ask };
}

const rest = () => new Promise(setImmediate);
const row = (place, name) => ({ place, name, stars: 3, time: 9 + place, at: place });
const ADA = { rows: [row(1, 'Old Valley'), row(2, '<i>Ada</i>')], own: null, count: 2 };
const ANSWERS = {
  send: [200, { place: 2, count: 2, isBest: true }], level: [200, ADA], world: [200, ADA], run: [200, { recording: level.walkthrough }],
};

test('after the first finish the name is asked for, once, and the run is sent under it', async () => {
  const { ask, sent } = fakeServer(ANSWERS);
  const game = sitting(level, memory(), ask);
  const { part, commands, play, tables } = game;
  finishFirst(game);
  play(3);
  assert.deepEqual([part('naming').hidden, sent], [false, []], 'nothing is sent without a name');
  for (const wrong of ['', '   ', 'thirteen chars', 'Old Valley']) {
    part('name-input').value = wrong;
    commands.name();
    assert.notEqual(part('name-problem').textContent, '', wrong);
  }
  commands.restart();
  assert.equal(part('card').hidden, false, 'the keys belong to the question');
  part('name-input').value = '<i>Ada</i>';
  commands.name();
  await rest();
  await rest();
  assert.equal(part('naming').hidden, true);
  assert.deepEqual([sent[0].name, sent[0].level, sent[0].stars], ['<i>Ada</i>', 1, 3]);
  assert.deepEqual(tables.unsent, {});
  assert.match(part('card-place').textContent, /Place 2 of 2/);
});

test('what was sent is played by the server to the very same end', async () => {
  const { ask, sent } = fakeServer(ANSWERS);
  const storage = named();
  const game = sitting(level, storage, ask);
  game.play(1.3);
  finishFirst(game);
  await rest();
  const { time, stars } = await judge(level, sent[0].recording);
  assert.equal(time, game.session.game.world.time);
  assert.equal(countStars(stars), sent[0].stars);
  assert.equal(sent[0].recording[0][0], 0, 'the wait before the first key is not in it');
});

test('one who does not want a name is not asked again', () => {
  const game = sitting(level);
  finishFirst(game);
  game.play(3);
  game.commands['name-later']();
  game.commands.restart();
  finishFirst(game);
  game.play(4);
  assert.equal(game.part('naming').hidden, true);
  assert.match(game.part('card-place').textContent, /name/);
});

test('the table shows its rows as text, the own one marked, and each can be watched', async () => {
  const { ask } = fakeServer(ANSWERS);
  const { part, commands, play, session, tables, progress } = sitting(null, memory(), ask);
  tables.rename('<i>Ada</i>');
  commands.board();
  await rest();
  const rows = part('board-rows').children.map(({ children: [line] }) => line);
  assert.deepEqual(rows.map(({ children }) => children[1].textContent), ['Old Valley', '<i>Ada</i>']);
  assert.deepEqual(rows.map(({ classes }) => classes.has('is-own')), [false, true]);
  commands['board-world']();
  await rest();
  assert.equal(part('board-title').textContent, 'The whole world');
  commands['board-level']();
  commands['board-on']();
  assert.match(part('board-title').textContent, /^2 /);
  commands['board-back']();
  commands.watch(rows[1].dataset);
  await rest();
  play(12);
  assert.ok(session.game.world.finished);
  assert.match(part('card-title').textContent, /<i>Ada<\/i>/);
  assert.deepEqual([progress.starCount, progress.opened, part('board').hidden], [0, 1, true], 'watching wins nothing');
});

test('one outside the ten sees the own place under the table', async () => {
  const own = row(14, 'Ada');
  const { ask } = fakeServer({ ...ANSWERS, level: [200, { ...ADA, own, count: 20 }] });
  const { part, commands, play, tables } = sitting(null, memory(), ask);
  tables.rename('Ada');
  commands.board();
  await rest();
  assert.equal(part('board-own').children[0].children[0].children[0].textContent, '14');
  part('board-own').replaceChildren();
  play(5);
  await rest();
  assert.equal(part('board-own').children.length, 1, 'an open table looks again by itself');
  commands.map();
  assert.equal(part('board').hidden, true);
});

test('without a server the game goes on, says so, and sends the run later', async () => {
  const storage = named();
  const game = sitting(level, storage);
  finishFirst(game);
  await rest();
  assert.match(game.part('card-place').textContent, /out of reach/);
  assert.equal(game.progress.starCount, 3);
  game.commands.board();
  await rest();
  assert.match(game.part('board-note').textContent, /out of reach/);
  await game.commands.watch({ level: '1', name: 'Bo' });
  assert.ok(game.session.game.world.finished, 'and nothing is started');
  const { ask, sent } = fakeServer(ANSWERS);
  const later = sitting(null, storage, ask);
  later.commands.board();
  await rest();
  await rest();
  assert.equal(sent.filter(({ recording }) => recording).length, 1);
  assert.deepEqual(later.tables.unsent, {});
});

test('a run that was refused does not wait to be sent again, and the better one of two waits', async () => {
  const { ask } = fakeServer({ ...ANSWERS, send: [422, { error: 'no' }] });
  const tables = new Tables(memory(), ask);
  tables.rename('Ada');
  for (const [stars, time] of [[2, 20], [3, 30], [3, 40], [2, 5]]) tables.add({ level: 1, recording: [], stars, time });
  assert.deepEqual([tables.unsent[1].stars, tables.unsent[1].time], [3, 30]);
  const { 1: answer } = await tables.send();
  assert.equal(wordsOfPlace(answer), 'This run is not in the table.');
  assert.deepEqual(tables.unsent, {});
  assert.match(wordsOfPlace({ ok: true, isBest: false, place: 3, count: 9 }), /best run stands: place 3 of 9/);
});

test('a run that began by itself is not the own one, even if one takes over', () => {
  const { commands, play, part, progress, tables } = sitting(level);
  commands.demo();
  play(8);
  play(4, RIGHT);
  assert.equal(part('card').hidden, false);
  assert.deepEqual([progress.starCount, tables.unsent], [0, {}]);
});

test('two sendings at once send a run once, and the first one says its place', async () => {
  const { ask, sent } = fakeServer(ANSWERS);
  const storage = named();
  const game = sitting(level, storage, ask);
  finishFirst(game);
  game.commands.board();
  await rest();
  await rest();
  assert.equal(sent.filter(({ recording }) => recording).length, 1);
  assert.match(game.part('card-place').textContent, /Place 2 of 2/);
});

test('the place is that of the level just finished, and a late answer stays off the next card', async () => {
  const { ask } = fakeServer(ANSWERS);
  const { board, part, tables } = sitting(level, memory(), ask);
  tables.rename('Ada');
  const world = { ...playWalkthrough(level), level: levels[2] };
  await board.finish(world, []);
  assert.match(part('card-place').textContent, /Place 2 of 2/);
  const answer = board.finish(world, []);
  board.leave();
  await answer;
  assert.equal(part('card-place').textContent, '');
});

test('"not now" is remembered on the device', () => {
  const storage = memory();
  const first = sitting(level, storage);
  finishFirst(first);
  first.play(3);
  first.commands['name-later']();
  const again = sitting(level, storage);
  finishFirst(again);
  again.play(4);
  assert.equal(again.part('naming').hidden, true);
});

test('a pause stops the world, its clock and the music, and all go on from the same moment', () => {
  const { session, sound, card, commands, play, part, root } = sitting(level);
  sound.wake();
  play(1, RIGHT);
  const { world } = session.game;
  commands.pause();
  const [{ step, tilt }, { reached }] = [world, sound.conductor].map((one) => ({ ...one }));
  play(3, LEFT);
  commands.split();
  play(1);
  assert.deepEqual([world.step, world.tilt, sound.conductor.reached], [step, tilt, reached]);
  assert.ok(sound.isResting && root.classes.has('is-paused') && !part('paused').hidden);
  commands.pause();
  play(0.1, RIGHT);
  assert.ok(world.step > step && world.step <= step + 13 && part('paused').hidden);
  assert.equal(card.state, 'running');
});

test('a page out of sight stands still, and comes back paused only if it was', () => {
  const { session, sound, commands, play } = sitting(level);
  sound.wake();
  play(1);
  const { step } = session.game.world;
  session.hide(true);
  play(2, RIGHT);
  assert.deepEqual([session.game.world.step, sound.card.state], [step, 'suspended']);
  session.hide(false);
  play(0.5);
  assert.ok(session.game.world.step > step);
  commands.pause();
  session.hide(true);
  session.hide(false);
  assert.ok(session.isPaused && sound.isResting);
});

test('leaving, starting again, watching and Enter all end a pause; a finished level has none', () => {
  const game = sitting(level);
  const { session, commands, play, map } = game;
  for (const command of ['map', 'restart', 'demo', 'next']) {
    if (map.isShown) commands.map();
    play(0.1);
    commands.pause();
    assert.ok(session.isPaused, command);
    commands[command]();
    assert.equal(session.isPaused, false, command);
  }
  commands.restart();
  finishFirst(game);
  commands.pause();
  assert.equal(session.isPaused, false);
});

test('the page says whether music and sounds are on, from the start', () => {
  const { part, commands, storage } = sitting();
  assert.deepEqual(['music', 'sounds'].map((name) => part(name).values['aria-pressed']), ['true', 'true']);
  commands.music();
  assert.deepEqual(['music', 'sounds'].map((name) => part(name).values['aria-pressed']), ['false', 'true']);
  commands.sounds();
  const later = sitting(null, storage);
  assert.deepEqual(['music', 'sounds'].map((name) => later.part(name).values['aria-pressed']), ['false', 'false']);
});
