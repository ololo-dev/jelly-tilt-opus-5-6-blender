import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { heldAt, heldFrom, playWalkthrough } from '../src/rules/walkthrough.js';
import { countStars, starsOf } from '../src/rules/stars.js';
import { BOTH, LEFT, NONE, RIGHT, level, levels, second } from './helpers.js';

test('a walkthrough holds each entry from its own step to the next', () => {
  const list = [[2, 'right'], [5, 'both'], [6, 'left'], [9, 'none']];
  assert.deepEqual([0, 1].map((step) => heldAt(list, step)), [NONE, NONE]);
  assert.deepEqual([2, 4, 5, 6, 8, 9, 500].map((step) => heldAt(list, step)), [RIGHT, RIGHT, BOTH, LEFT, LEFT, NONE, NONE]);
});

test('every recorded walkthrough earns three stars, and brings home all that was not lost', () => {
  for (const each of levels) {
    const world = playWalkthrough(each);
    assert.ok(world.finished, each.name);
    assert.equal(countStars(starsOf(world)), 3, `${each.name}: ${world.eaten} berries in ${world.time} s`);
    assert.equal(world.arrived, 1 + world.eaten - world.lost);
  }
});

test('that of level 1 is not a lucky one: a tenth of a second late still works', () => {
  for (const late of [-12, 12]) {
    const shifted = level.walkthrough.map(([step, keys]) => [Math.max(0, step + late), keys]);
    assert.ok(playWalkthrough(level, shifted).finished, `${late} steps`);
  }
});

test('the second level needs all of it: without a split, a gather or a bump it is not finished', () => {
  const without = (from, to) => second.walkthrough.map(([step, keys]) => [step, keys.replace(from, to)]);
  for (const [from, to] of [['+split', ''], ['+gather', ''], ['both', 'right']]) {
    assert.equal(playWalkthrough(second, without(from, to), 40).finished, false, from);
  }
  assert.equal(playWalkthrough({ ...second, berries: second.berries.slice(0, 4) }, second.walkthrough, 40).finished, false, 'four berries');
});

test('keys are written by name, one or more together', () => {
  assert.deepEqual(heldFrom('right+gather'), { ...RIGHT, gather: true });
  assert.deepEqual(heldFrom('none'), NONE);
});

test('one that goes nowhere ends at the limit, not finished', () => {
  const world = playWalkthrough(level, [], 1);
  assert.equal(world.finished, false);
  assert.equal(world.step, 120);
});

test('the play command prints the same line of JSON for each level each time', () => {
  const play = () => execFileSync(process.execPath, [fileURLToPath(new URL('../tools/play.js', import.meta.url))], { encoding: 'utf8' });
  const lines = play();
  assert.equal(play(), lines);
  const [one, two, ...more] = lines.trim().split('\n').map((line) => JSON.parse(line));
  assert.equal(more.length, levels.length - 2);
  assert.deepEqual(more.slice(0, 4).map(({ level: number, things }) => [number, things]), [
    [3, ['bounce']], [4, ['wind']], [5, ['thorns']], [6, ['water']],
  ]);
  assert.deepEqual(Object.keys(one), ['level', 'name', 'finished', 'time', 'bumps', 'berries', 'of', 'arrived', 'things', 'stars']);
  assert.deepEqual({ ...one, time: 0 }, {
    level: 1, name: level.name, finished: true, time: 0, bumps: 1, berries: 5, of: 5, arrived: 6, things: [], stars: 3,
  });
  assert.deepEqual({ ...two, time: 0 }, {
    level: 2, name: second.name, finished: true, time: 0, bumps: 2, berries: 7, of: 7, arrived: 8, things: [], stars: 3,
  });
  assert.ok(one.time > 5 && two.time > one.time);
});
