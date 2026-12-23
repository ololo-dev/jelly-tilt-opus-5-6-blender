import assert from 'node:assert/strict';
import test from 'node:test';
import { areaOf, radiusOf } from '../src/rules/body.js';
import { contains } from '../src/rules/contact.js';
import { sizeOf } from '../src/rules/crowd.js';
import { createWorld, stepWorld } from '../src/rules/world.js';
import {
  BOTH, GATHER, LEFT, NONE, RIGHT, SPLIT, bare, bodyOf, boxOf, highestDuring, hold, level, near, placeOf, placesOf, second,
  sizesOf, typesOf, worldWith,
} from './helpers.js';

const eatenBy = (berries) => createWorld({ ...level, berries });

test('level 1 has its five berries half a metre above the ground', () => {
  const { ground, berries } = createWorld(level);
  assert.deepEqual(berries.map(({ x }) => x), [11, 17, 23, 34, 41]);
  for (const { x, y } of berries) near(assert, y - ground.heightAt(x), 0.5, 1e-9, `berry at ${x}`);
});

test('a berry that is touched is gone, and the blob is one bigger', () => {
  const world = eatenBy([[5, 2.5], [20, 1]]);
  hold(world, NONE, 1);
  assert.equal(world.eaten, 0, 'only a touch eats');
  const events = hold(world, RIGHT, 2);
  assert.deepEqual(typesOf(events).filter((type) => type === 'eat'), ['eat']);
  assert.deepEqual([world.eaten, sizesOf(world)], [1, [2]]);
  assert.deepEqual(world.berries.map(({ eaten }) => eaten), [true, false]);
});

test('a blob of size n has n times the body, about √n metres across', () => {
  for (const size of [2, 4, 7]) {
    const world = worldWith(size, 4);
    const body = bodyOf(world);
    near(assert, body.restArea / bodyOf(worldWith(1, 4)).restArea, size, 0.03 * size, 'body');
    near(assert, 2 * radiusOf(size), Math.sqrt(size), 1e-9, 'across');
    const { width, height } = boxOf(body);
    near(assert, Math.sqrt(width * height), Math.sqrt(size), 0.12 * Math.sqrt(size), `size ${size}`);
  }
});

test('a bigger blob is still soft, still rolls and is still thrown', () => {
  const world = worldWith(5, 4);
  const { width, height } = boxOf(bodyOf(world));
  assert.ok(width > height * 1.05, 'it sits flattened');
  hold(world, RIGHT, 1);
  assert.ok(placeOf(world).vx > 1);
  const other = worldWith(5, 4);
  const before = placeOf(other).y;
  hold(other, BOTH, 0.5);
  assert.ok(highestDuring(other, NONE, 1.5) > before + 1.9);
});

test('a split makes as many singles as the size, which push apart', () => {
  const world = worldWith(6, 17);
  const events = stepWorld(world, SPLIT);
  assert.ok(typesOf(events).includes('split'));
  assert.deepEqual(sizesOf(world), [1, 1, 1, 1, 1, 1]);
  assert.equal(new Set(world.blobs.map(({ id }) => id)).size, 6, 'each has a name of its own');
  hold(world, NONE, 2.5);
  for (const { body } of world.blobs) {
    near(assert, areaOf(body), body.restArea, 0.12, 'full size');
    for (const { body: other } of world.blobs) {
      const inside = other === body ? 0 : Array.from(body.x).filter((x, i) => contains(other, x, body.y[i])).length;
      assert.ok(inside <= 1, `${inside} points inside another`);
    }
  }
  const xs = placesOf(world).map(({ x }) => x).sort((a, b) => a - b);
  assert.ok(xs.at(-1) - xs[0] > 3, 'they spread');
});

test('a key held down splits only once, and a single has nothing to split', () => {
  const world = worldWith(3, 17);
  hold(world, SPLIT, 0.3);
  bodyOf(world).size = 1;
  assert.equal(world.blobs.length, 3);
  const single = worldWith(1, 17);
  assert.deepEqual(typesOf(stepWorld(single, SPLIT)), []);
});

test('after a split each rolls on its own under the same tilt', () => {
  const world = worldWith(3, 4);
  stepWorld(world, SPLIT);
  hold(world, NONE, 1);
  const before = placesOf(world);
  hold(world, RIGHT, 2);
  placesOf(world).forEach(({ x, vx }, i) => assert.ok(x > before[i].x + 1 && vx > 1, `${x} from ${before[i].x}, ${vx} m/s`));
});

test('singles that touch join while gather is held, and the sizes add up', () => {
  const world = worldWith(4, 17);
  stepWorld(world, SPLIT);
  hold(world, NONE, 2);
  assert.equal(world.blobs.length, 4, 'nothing joins by itself');
  const events = [LEFT, RIGHT, LEFT].flatMap((side) => hold(world, { ...side, gather: true }, 2.5));
  assert.equal(typesOf(events).filter((type) => type === 'join').length, 3);
  assert.deepEqual(sizesOf(world), [4]);
  hold(world, NONE, 2);
  near(assert, areaOf(bodyOf(world)), bodyOf(world).restArea, 0.4);
});

test('singles that are apart stay apart until the tilt brings them together', () => {
  const world = worldWith(2, 17);
  stepWorld(world, SPLIT);
  world.blobs[1].body.x.forEach((x, i, all) => { all[i] = x + 4; });
  hold(world, NONE, 0.2);
  hold(world, GATHER, 0.5);
  assert.equal(world.blobs.length, 2);
  hold(world, { ...LEFT, gather: true }, 3);
  hold(world, { ...RIGHT, gather: true }, 3);
  assert.equal(world.blobs.length, 1);
});

/** Leans, rocks and bumps a blob against the squeeze from the left. */
function forceThrough(world) {
  let furthest = -Infinity;
  const watch = () => { furthest = Math.max(furthest, ...placesOf(world).map(({ x }) => x)); };
  hold(world, RIGHT, 5, watch);
  hold(world, LEFT, 1.2, watch);
  hold(world, RIGHT, 3, watch);
  hold(world, BOTH, 0.5, watch);
  hold(world, RIGHT, 3, watch);
  return furthest;
}

test('the passage is 1.3 m high', () => {
  const [rock] = second.rocks;
  near(assert, Math.min(...rock.map(([, y]) => y)) - createWorld(second).ground.heightAt(28), 1.3, 1e-9);
});

test('singles roll through the squeeze', () => {
  assert.ok(forceThrough(worldWith(1, 18, second)) > 32);
});

for (const size of [3, 4, 6, 8]) {
  test(`a blob of size ${size} does not fit, however hard the world is tilted`, () => {
    assert.ok(forceThrough(worldWith(size, 18, second)) < 27);
  });
}

test('a weigh-stone wants its weight in one blob, and then its door stays open', () => {
  const light = worldWith(5, 41, second);
  hold(light, RIGHT, 4);
  assert.deepEqual([light.doors[0].load, light.doors[0].open], [5, false]);
  assert.ok(placeOf(light).x < 43);
  const heavy = worldWith(6, 41, second);
  assert.ok(heavy.doors[0].open);
  stepWorld(heavy, SPLIT);
  assert.ok(typesOf(hold(heavy, RIGHT, 3)).every((type) => type !== 'open'));
  assert.ok(Math.max(...placesOf(heavy).map(({ x }) => x)) > 44, 'the way is free');
});

test('the ledge of level 2 takes a bump, whatever the size', () => {
  for (const size of [1, 6, 8]) {
    const world = worldWith(size, 45.2, second);
    hold(world, RIGHT, 4);
    assert.ok(placeOf(world).x < 47, `size ${size}`);
    hold(world, BOTH, 0.5);
    hold(world, RIGHT, 1.2);
    assert.ok(placeOf(world).x > 47, `size ${size} is up`);
  }
});

test('a blob that falls 10 m below the lowest ground is lost, and with the last the level starts over', () => {
  const world = createWorld({ ...second, start: 53 });
  const told = [];
  let deepest = Infinity;
  hold(world, RIGHT, 5, () => { if (told.length === 0 && world.blobs.length > 0) deepest = Math.min(deepest, placeOf(world).y); })
    .filter(({ type }) => type === 'lost' || type === 'over')
    .forEach(({ type, left }) => told.push([type, left]));
  assert.deepEqual(told, [['lost', 0], ['over', undefined]]);
  assert.ok(deepest < 1 - 9.5, `it fell to ${deepest}`);
  near(assert, placeOf(world).x, 53, 4);
  assert.ok(world.step < 600 && !world.finished);
});

test('one lost of several leaves the others, and the level goes on', () => {
  const world = worldWith(2, 65, second);
  stepWorld(world, SPLIT);
  const { body } = world.blobs[0];
  const { x, y } = placeOf(world);
  body.x.forEach((at, i) => { body.x[i] = at - x + 57.2; });
  body.y.forEach((at, i) => { body.y[i] = at - y - 9.5; });
  const lost = stepWorld(world, NONE).find(({ type }) => type === 'lost');
  assert.equal(lost.left, 1);
  assert.deepEqual([world.lost, sizeOf(world.blobs), world.finished], [1, 1, false]);
  hold(world, RIGHT, 5);
  assert.deepEqual([world.arrived, world.finished], [1, true]);
});

test('a blob at the flag leaves the level and counts by its size', () => {
  const world = worldWith(3, 44);
  const events = hold(world, RIGHT, 3).filter(({ type }) => type !== 'land');
  assert.deepEqual(typesOf(events), ['home', 'finish']);
  assert.deepEqual([world.arrived, world.blobs.length], [3, 0]);
});

test('a level is only data: a third one needs no code', () => {
  const third = {
    number: 3, name: 'A made-up one', start: 1, flag: 9, ground: [[[0, 5], [0, 1], [10, 0], [10, 5]]], berries: [[4, 1.1]],
    walkthrough: [[0, 'right']],
  };
  const world = createWorld(third);
  hold(world, RIGHT, 5);
  assert.deepEqual([world.finished, world.eaten, world.arrived], [true, 1, 2]);
  assert.equal(bare.berries.length, 0);
});
