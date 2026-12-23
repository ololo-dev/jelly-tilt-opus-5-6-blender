import assert from 'node:assert/strict';
import test from 'node:test';
import { SOFTNESS, areaOf, createBody, motionOf, moveBody, throwBody } from '../src/rules/body.js';
import { Ground } from '../src/rules/ground.js';
import { NONE, RIGHT, bodyOf, boxOf, hold, level, near, placeOf, worldAt } from './helpers.js';

const ground = new Ground(level);
const noGravity = { x: 0, y: 0 };
const float = (body, seconds) => {
  for (let i = 0; i < seconds * 480; i += 1) moveBody(body, { ground, gravity: noGravity }, false, 1 / 480, () => {});
};

test('the blob is a ring of at least twelve points, 1 m across', () => {
  const body = createBody(10, 6);
  assert.ok(body.count >= 12);
  assert.equal(body.x.length, body.count);
  const { width, height } = boxOf(body);
  near(assert, width, 1, 0.01);
  near(assert, height, 1, 0.01);
});

test('free and undisturbed it stays round: springs and pressure cancel out', () => {
  const body = createBody(10, 6);
  float(body, 1);
  for (let i = 0; i < body.count; i += 1) near(assert, Math.hypot(body.x[i] - 10, body.y[i] - 6), 0.5, 1e-6);
});

test('squeezed in the air it springs back to round', () => {
  const body = createBody(10, 6);
  body.y.forEach((y, i) => { body.y[i] = 6 + (y - 6) * 0.6; });
  float(body, 3);
  const { width, height } = boxOf(body);
  near(assert, width / height, 1, 0.02, 'roundness');
  near(assert, areaOf(body), body.restArea, 0.005, 'area');
});

test('one point pushed by the ground moves its neighbours through the springs', () => {
  const body = createBody(10, 6);
  body.y[0] += 0.2;
  float(body, 0.02);
  assert.ok(body.y[1] > createBody(10, 6).y[1] + 0.001);
});

test('it sits flattened under its own weight', () => {
  const { width, height } = boxOf(bodyOf(worldAt(3)));
  assert.ok(height < 0.92 && height > 0.8, `height ${height}`);
  assert.ok(width > 1.03, `width ${width}`);
});

test('a landing squashes it, and it springs back', () => {
  const world = worldAt(3);
  bodyOf(world).y.forEach((y, i) => { bodyOf(world).y[i] = y + 2; });
  let flattest = Infinity;
  hold(world, NONE, 1.2, () => { flattest = Math.min(flattest, boxOf(bodyOf(world)).height); });
  assert.ok(flattest < 0.7, `flattest ${flattest}`);
  hold(world, NONE, 5);
  near(assert, boxOf(bodyOf(world)).height, boxOf(bodyOf(worldAt(3))).height, 0.02);
});

test('leaning on a wall it flattens against the wall', () => {
  const world = worldAt(29);
  hold(world, RIGHT, 5);
  assert.ok(boxOf(bodyOf(world)).width < boxOf(bodyOf(worldAt(29))).width - 0.04);
  const touching = bodyOf(world).x.filter((x) => x > 29.99);
  assert.ok(touching.length >= 3, `${touching.length} points on the wall`);
});

test('no point ever ends a step inside the ground', () => {
  const world = worldAt(3);
  hold(world, RIGHT, 9, () => {
    const body = bodyOf(world);
    for (let i = 0; i < body.count; i += 1) {
      const [x, y] = [body.x[i], body.y[i]];
      const { x: outX, y: outY } = world.ground.wayOut(x, y);
      const deep = world.ground.isSolid(x, y) ? Math.hypot(outX - x, outY - y) : 0;
      assert.ok(deep < 1e-3, `point ${i} is ${deep} m deep at ${x}, ${y}`);
    }
  });
});

test('a corner of the ground pushes a side of the ring away', () => {
  const world = worldAt(30.25);
  bodyOf(world).vx.fill(-1.5);
  hold(world, NONE, 1.5, () => {
    const { x, y } = placeOf(world);
    const toCorner = Math.hypot(x - 30, y - 3.2);
    assert.ok(toCorner > 0.2, `the corner is ${toCorner} from the middle`);
    assert.ok(areaOf(bodyOf(world)) > 0.5, 'it keeps its area');
  });
  assert.ok(placeOf(world).x < 30, 'it slid off the ledge');
});

test('a body turns as a whole at the spin that is measured', () => {
  const body = createBody(10, 6);
  body.x.forEach((x, i) => {
    body.vx[i] = 1 - 2 * (body.y[i] - 6);
    body.vy[i] = 2 * (x - 10);
  });
  const motion = motionOf(body);
  near(assert, motion.spin, 2, 1e-9);
  near(assert, motion.vx, 1, 1e-9);
});

test('a throw sets the speed along up, and never slows a faster body', () => {
  const body = createBody(10, 6);
  body.vy.fill(-3);
  throwBody(body, { x: 0, y: 1 }, 7);
  near(assert, motionOf(body).vy, 7, 1e-9);
  throwBody(body, { x: 0, y: 1 }, 2);
  near(assert, motionOf(body).vy, 7, 1e-9);
  assert.equal(SOFTNESS.mass, 1);
});
