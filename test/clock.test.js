import assert from 'node:assert/strict';
import test from 'node:test';
import { FixedClock } from '../src/rules/clock.js';
import { STEPS_PER_SECOND } from '../src/rules/numbers.js';
import { RIGHT, level, near, placeOf } from './helpers.js';
import { Game } from '../src/page/game.js';

function stepsAt(picturesPerSecond, seconds) {
  const clock = new FixedClock();
  let steps = 0;
  for (let i = 0; i < picturesPerSecond * seconds; i += 1) steps += clock.stepsFor(1 / picturesPerSecond);
  return steps;
}

test('a second is as many steps at any picture rate', () => {
  for (const rate of [2, 7, 24, 60, 90, 144, 240]) near(assert, stepsAt(rate, 10), 10 * STEPS_PER_SECOND, 1, `${rate} a second`);
});

test('at 60 pictures a second every picture is two steps', () => {
  const clock = new FixedClock();
  for (let i = 0; i < 600; i += 1) assert.equal(clock.stepsFor(1 / 60), 2);
});

test('a slow page covers the same distance as a fast one', () => {
  const far = [5, 60].map((rate) => {
    const game = new Game(level);
    for (let i = 0; i < rate * 3; i += 1) game.advance(1 / rate, RIGHT);
    return placeOf(game.world).x;
  });
  near(assert, far[0], far[1], 0.05);
});

test('after a long sleep, or a clock set back, the world does not jump', () => {
  const clock = new FixedClock();
  assert.equal(clock.stepsFor(3600), STEPS_PER_SECOND);
  assert.equal(clock.stepsFor(-5), 0);
});
