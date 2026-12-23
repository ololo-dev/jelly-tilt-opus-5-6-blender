import assert from 'node:assert/strict';
import test from 'node:test';
import { Game } from '../src/page/game.js';
import { playWalkthrough } from '../src/rules/walkthrough.js';
import { BOTH, GATHER, LEFT, NONE, RIGHT, level, placeOf, second, sizesOf } from './helpers.js';

const play = (game, seconds, held = NONE) => {
  const events = [];
  for (let i = 0; i < seconds * 60; i += 1) events.push(...game.advance(1 / 60, held));
  return events;
};

test('demo mode plays the same walkthrough as the play command', () => {
  const game = new Game(level);
  play(game, 1, RIGHT);
  game.toggleDemo();
  const events = play(game, 12);
  assert.equal(events.filter(({ type }) => type === 'finish').length, 1);
  assert.equal(game.world.time, playWalkthrough(level).time);
  assert.ok(game.demo, 'the finish knows it was a demo');
});

test('the player takes the world back with one tilt key, from where it is', () => {
  const game = new Game(level);
  game.toggleDemo();
  play(game, 2);
  const { world } = game;
  play(game, 0.1, LEFT);
  assert.equal(game.demo, false);
  assert.equal(game.world, world);
  assert.deepEqual(game.held, LEFT);
});

test('the demo key turns demo off as well, and on again from the start', () => {
  const game = new Game(level);
  game.toggleDemo();
  play(game, 1);
  game.toggleDemo();
  assert.equal(game.demo, false);
  assert.ok(game.world.step > 0);
  game.toggleDemo();
  assert.equal(game.demo, true);
  assert.equal(game.world.step, 0);
});

test('restart begins again at any moment, with the player at the keys', () => {
  const game = new Game(level);
  game.toggleDemo();
  play(game, 3);
  game.restart();
  assert.equal(game.demo, false);
  assert.equal(game.world.step, 0);
  assert.equal(game.world.bumps, 0);
  assert.ok(Math.abs(placeOf(game.world).x - 3) < 1e-3);
});

test('after the finish no key is shown as held', () => {
  const game = new Game(level);
  game.toggleDemo();
  play(game, 12, NONE);
  play(game, 0.1, BOTH);
  assert.deepEqual(game.held, NONE);
});

test('a tap splits once, at the next step, and takes the world back from demo mode', () => {
  const game = new Game(level);
  game.toggleDemo();
  play(game, 6);
  const [size] = sizesOf(game.world);
  assert.ok(size > 2);
  game.split();
  play(game, 0.1);
  assert.equal(game.demo, false);
  assert.deepEqual(sizesOf(game.world), Array(size).fill(1));
  play(game, 1);
  play(game, 2, GATHER);
  assert.ok(game.world.blobs.length < size, 'gather is held like a tilt');
});

test('demo mode plays whichever level is open', () => {
  const game = new Game(level);
  game.open(second, true);
  const kinds = new Set(play(game, 21).map(({ type }) => type));
  for (const kind of ['eat', 'split', 'join', 'open', 'bump', 'home', 'finish']) assert.ok(kinds.has(kind), kind);
  assert.equal(game.world.arrived, 8);
});
