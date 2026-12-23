import assert from 'node:assert/strict';
import test from 'node:test';
import { Ground } from '../src/rules/ground.js';
import { level, near, second } from './helpers.js';

const ground = new Ground(level);

test('the level is the twelve points of the brief', () => {
  assert.deepEqual(level.ground, [[
    [0, 8], [0, 2], [8, 2], [14, 0.5], [20, 0.5], [26, 2], [30, 2], [30, 3.2], [38, 3.2], [44, 1.7], [50, 1.7], [50, 8],
  ]]);
  assert.equal(level.start, 3);
  assert.equal(level.flag, 47);
});

test('height follows the straight lines, and is the upper side at the ledge', () => {
  const heights = [[3, 2], [11, 1.25], [17, 0.5], [23, 1.25], [29.9, 2], [30, 3.2], [41, 2.45], [47, 1.7], [-4, 8], [60, 8]];
  for (const [x, y] of heights) near(assert, ground.heightAt(x), y, 1e-12, `height at ${x}`);
});

test('everything under the line and beyond the walls is solid', () => {
  for (const [x, y] of [[3, 1.9], [17, 0.4], [30.1, 3.1], [-0.1, 5], [50.1, 20], [31, -40]]) {
    assert.ok(ground.isSolid(x, y), `${x}, ${y}`);
  }
  for (const [x, y] of [[3, 2.1], [17, 0.6], [29.9, 2.1], [30.1, 3.3], [0.1, 7]]) {
    assert.ok(!ground.isSolid(x, y), `${x}, ${y}`);
  }
});

test('the way out is the nearest place on the surface', () => {
  assert.deepEqual(ground.wayOut(3, 1.9), { x: 3, y: 2, nx: 0, ny: 1 });
  const wall = ground.wayOut(30.05, 2.6);
  assert.deepEqual([wall.x, wall.y, wall.nx], [30, 2.6, -1]);
});

test('only corners that stick out count as corners', () => {
  assert.deepEqual(ground.corners.map(({ x }) => x), [8, 26, 30, 38]);
  assert.ok(ground.corners.some(({ x, y }) => x === 30 && y === 3.2));
});

test('between two lands is a pit: no height, no solid, and cliffs on both sides', () => {
  const split = new Ground(second);
  assert.equal(split.heightAt(57), null);
  assert.ok(!split.isSolid(57, -5));
  assert.ok(split.isSolid(54.9, -5) && split.isSolid(59.5, -5));
  assert.deepEqual(split.wayOut(54.95, -5), { x: 55, y: -5, nx: 1, ny: 0 });
});

test('a rock is solid all through, and a door until it is opened', () => {
  const split = new Ground(second);
  assert.ok(split.isSolid(28, 6) && !split.isSolid(28, 3));
  assert.ok(split.isShut(0) && split.isSolid(43.5, 2));
  split.open(0);
  assert.ok(!split.isShut(0) && !split.isSolid(43.5, 2));
});
