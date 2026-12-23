import assert from 'node:assert/strict';
import test from 'node:test';
import { isOnGround } from '../src/rules/crowd.js';
import { MAX_TILT } from '../src/rules/numbers.js';
import { chargeOf, createWorld, distanceToFlag, stepWorld } from '../src/rules/world.js';
import { BOTH, LEFT, NONE, RIGHT, bare, bodyOf, highestDuring, hold, near, placeOf, typesOf, worldAt } from './helpers.js';

const degrees = (radians) => (radians * 180) / Math.PI;

test('the blob starts at rest on the ground at x = 3', () => {
  const world = createWorld(bare);
  near(assert, placeOf(world).x, 3, 1e-3);
  assert.ok(isOnGround(world.blobs[0]));
  hold(world, NONE, 3);
  near(assert, placeOf(world).x, 3, 1e-3);
  assert.equal(world.time, 0, 'the time waits for the first key');
});

test('a held key swings to 30° in half a second, a released key swings back as fast', () => {
  const world = createWorld(bare);
  hold(world, RIGHT, 0.25);
  near(assert, degrees(world.tilt), 15, 0.01);
  hold(world, RIGHT, 0.25);
  near(assert, degrees(world.tilt), 30, 0.01);
  hold(world, RIGHT, 1);
  assert.ok(world.tilt <= MAX_TILT + 1e-12);
  hold(world, NONE, 0.5);
  near(assert, degrees(world.tilt), 0, 0.01);
  hold(world, LEFT, 0.5);
  near(assert, degrees(world.tilt), -30, 0.01);
});

test('gravity is 10 m/s² and leans with the world', () => {
  const world = createWorld(bare);
  hold(world, RIGHT, 0.5);
  bodyOf(world).y.forEach((y, i) => { bodyOf(world).y[i] = y + 4; });
  bodyOf(world).vx.fill(0);
  bodyOf(world).vy.fill(0);
  hold(world, RIGHT, 0.2);
  const { vx, vy } = placeOf(world);
  near(assert, degrees(Math.atan2(vx, -vy)), 30, 0.2, 'direction of the fall');
  near(assert, Math.hypot(vx, vy) / 0.2, 10, 0.15, 'acceleration');
});

test('tilting right rolls it right, gathering speed, and tilting left rolls it left', () => {
  const world = createWorld(bare);
  hold(world, RIGHT, 1);
  const early = placeOf(world);
  hold(world, RIGHT, 1);
  const late = placeOf(world);
  assert.ok(early.vx > 0.5 && late.vx > early.vx + 0.5, `${early.vx} then ${late.vx}`);
  near(assert, -late.spin * 0.5, late.vx, late.vx * 0.15, 'it rolls, it does not slide');
  const other = worldAt(6);
  hold(other, LEFT, 1);
  assert.ok(placeOf(other).vx < -0.5);
});

test('on level ground it slows down and comes to rest', () => {
  const world = createWorld(bare);
  hold(world, RIGHT, 1);
  hold(world, NONE, 8);
  const rested = placeOf(world);
  near(assert, rested.vx, 0, 0.01);
  hold(world, NONE, 3);
  near(assert, placeOf(world).x, rested.x, 0.005);
});

test('left alone in the dip it stays in the dip', () => {
  const world = worldAt(11);
  hold(world, NONE, 25, () => {
    const { x } = placeOf(world);
    assert.ok(x > 10.5 && x < 23.5, `x ${x}`);
  });
  const { x, vx } = placeOf(world);
  assert.ok(x > 13.5 && x < 20.5, `rests at ${x}`);
  near(assert, vx, 0, 0.02);
});

const speedAfterCharge = (seconds) => {
  const world = createWorld(bare);
  hold(world, BOTH, seconds);
  const events = stepWorld(world, NONE);
  return { world, events, vy: placeOf(world).vy };
};

test('a full bump throws the blob up at 7 m/s, and a longer hold adds nothing', () => {
  near(assert, speedAfterCharge(0.5).vy, 7, 0.15);
  near(assert, speedAfterCharge(2).vy, 7, 0.15);
  const { events: [bump], world } = speedAfterCharge(0.5);
  assert.deepEqual([bump.type, bump.speed, bump.blobs], ['bump', 7, world.blobs]);
});

test('the longer the keys were held, the higher it goes', () => {
  const heights = [0.15, 0.3, 0.5].map((seconds) => highestDuring(speedAfterCharge(seconds).world, NONE, 1.5));
  assert.ok(heights[0] < heights[1] && heights[1] < heights[2], heights.join(' < '));
  near(assert, heights[2] - 2.43, 2.45, 0.2, 'rise of a full bump');
});

test('letting go of one key is enough, and the other goes on tilting', () => {
  const world = createWorld(bare);
  hold(world, BOTH, 0.5);
  near(assert, chargeOf(world), 1, 1e-9);
  hold(world, RIGHT, 0.1);
  assert.equal(world.bumps, 1);
  assert.ok(world.tilt > 0);
});

test('a blob in the air is not thrown again', () => {
  const { world } = speedAfterCharge(0.5);
  hold(world, NONE, 0.1);
  hold(world, BOTH, 0.5);
  const before = placeOf(world).vy;
  const [bump] = stepWorld(world, NONE);
  assert.deepEqual(bump.blobs, []);
  assert.ok(placeOf(world).vy < before);
  assert.equal(world.bumps, 1);
});

test('a landing is told once, with its speed', () => {
  const { world } = speedAfterCharge(0.5);
  const [landing] = hold(world, NONE, 1.6).filter(({ type }) => type === 'land');
  near(assert, landing.speed, 6.5, 0.5);
});

test('from the foot of the ledge no tilting gets it over', () => {
  const world = worldAt(29.4);
  hold(world, RIGHT, 6);
  for (const run of [0.3, 0.6, 0.9, 1.2, 1.5, 1.8]) {
    hold(world, LEFT, run);
    assert.ok(highestDuring(world, RIGHT, 3) < 3.2, 'its middle stays under the top');
    assert.ok(placeOf(world).x < 30);
  }
});

test('from the foot of the ledge one bump gets it over', () => {
  const world = worldAt(29.4);
  hold(world, RIGHT, 1);
  hold(world, BOTH, 0.5);
  hold(world, RIGHT, 1.5);
  assert.ok(placeOf(world).x > 30.5, `x ${placeOf(world).x}`);
  assert.equal(world.bumps, 1);
});

test('the flag is reached within 1 m of its pole, and then the time stands', () => {
  const world = worldAt(45.2);
  near(assert, distanceToFlag(world, { x: 46, y: 2.2 }), 1, 1e-9);
  near(assert, distanceToFlag(world, { x: 47, y: 5.1 }), 1, 1e-9);
  assert.ok(!world.finished);
  const events = hold(world, RIGHT, 3);
  assert.equal(typesOf(events).filter((type) => type !== 'land').join(), 'home,finish');
  assert.deepEqual([world.arrived, world.blobs.length], [1, 0]);
  assert.ok(world.finished);
  const { time } = world;
  hold(world, RIGHT, 2);
  assert.equal(world.time, time);
  near(assert, world.tilt, 0, 1e-9, 'keys do nothing after the finish');
});
