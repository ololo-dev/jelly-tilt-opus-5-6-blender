/** The twelve levels as a world: each its own, each harder to get through than by holding a key. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { kindsIn } from '../src/rules/things/index.js';
import { playWalkthrough } from '../src/rules/walkthrough.js';
import { levels } from './helpers.js';

test('there are at least twelve, each with a name, a place, a layout and a par of its own', () => {
  assert.ok(levels.length >= 12);
  for (const key of ['name', 'place', 'ground', 'berries']) {
    assert.equal(new Set(levels.map((level) => JSON.stringify(level[key]))).size, levels.length, key);
  }
  assert.ok(levels.every(({ par }) => par > 0));
});

test('no level is finished by holding one key, or the bump', () => {
  for (const level of levels) {
    for (const key of ['left', 'right', 'both']) {
      assert.equal(playWalkthrough(level, [[0, key]], 40).finished, false, `${level.name}: ${key}`);
    }
  }
});

test('the later ones combine what the earlier ones brought in, the last one most of it', () => {
  const late = levels.slice(6);
  assert.ok(late.every((level) => kindsIn(level).length + Number(Boolean(level.rocks)) >= 2));
  const last = levels.at(-1);
  assert.equal(kindsIn(last).length, 4);
  assert.ok(last.rocks.length > 0, 'and a squeeze');
  assert.ok(late.every(({ walkthrough }) => walkthrough.some(([, keys]) => keys.includes('split'))));
});

test('whoever does not split does not get through the later ones', () => {
  for (const level of levels.slice(6)) {
    const whole = level.walkthrough.map(([step, keys]) => [step, keys.replace('+split', '')]);
    assert.equal(playWalkthrough(level, whole, 60).finished, false, level.name);
  }
});
