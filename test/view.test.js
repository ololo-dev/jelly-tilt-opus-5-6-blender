import assert from 'node:assert/strict';
import test from 'node:test';
import { Camera, focusOf, scaleFor } from '../src/page/camera.js';
import { Spring, wrapAngle } from '../src/page/ease.js';
import { Effects } from '../src/page/effects.js';
import { Face } from '../src/page/face.js';
import { HeldKeys, meaningOf } from '../src/page/keys.js';
import { lessonFor } from '../src/page/lesson.js';
import { finishWords, newsOf, progressOf, showTime } from '../src/page/readouts.js';
import { coverOf, stretchOf, swell } from '../src/page/shape.js';
import { heldAt } from '../src/rules/walkthrough.js';
import { createWorld, stepWorld } from '../src/rules/world.js';
import {
  BOTH, GATHER, LEFT, NONE, RIGHT, SPLIT, bare, bodyOf, hold, level, levels, near, placeOf, placesOf, second, worldWith,
} from './helpers.js';

const SCREENS = [[1280, 720], [2560, 1080], [375, 667], [390, 844], [812, 375]];

function cameraOn(world, [width, height]) {
  const camera = new Camera(focusOf(placesOf(world)), world.ground);
  camera.resize(width, height);
  camera.follow(focusOf(placesOf(world)), world.tilt, 0, 1 / 60);
  return camera;
}

test('down on the screen is where gravity pulls, however the world leans', () => {
  for (const keys of [LEFT, NONE, RIGHT]) {
    const world = createWorld(bare);
    hold(world, keys, 0.5);
    const camera = cameraOn(world, SCREENS[0]);
    const { x, y } = placeOf(world);
    const from = camera.toScreen(x, y);
    const to = camera.toScreen(x + Math.sin(world.tilt), y - Math.cos(world.tilt));
    near(assert, to.x - from.x, 0, 1e-6, 'sideways');
    near(assert, to.y - from.y, camera.scale, 1e-6, 'down');
  }
});

test('tilted right, the right side of the picture goes down', () => {
  const world = createWorld(bare);
  hold(world, RIGHT, 0.5);
  const camera = cameraOn(world, SCREENS[0]);
  assert.ok(camera.toScreen(10, 2).y > camera.toScreen(4, 2).y + 100);
});

test('the blob stays in view on every screen, all the way, from wall to wall', () => {
  for (const screen of SCREENS) {
    const world = createWorld(bare);
    const camera = cameraOn(world, screen);
    const inView = () => {
      camera.follow(focusOf(placesOf(world)), world.tilt, 0, 1 / 120);
      const { x, y } = placeOf(world);
      const at = camera.toScreen(x, y);
      const edge = camera.scale * 0.5;
      assert.ok(at.x > edge && at.x < screen[0] - edge && at.y > edge && at.y < screen[1] - edge, `${screen}: ${at.x}, ${at.y}`);
    };
    hold(world, LEFT, 3, inView);
    hold(world, RIGHT, 7, inView);
  }
});

test('on the way through every level each blob is in view, or a marker points to it', () => {
  const inset = { side: 30, top: 130, bottom: 150 };
  for (const each of levels) {
    for (const screen of SCREENS) {
      const world = createWorld(each);
      const camera = cameraOn(world, screen);
      let hidden = 0;
      while (!world.finished) {
        stepWorld(world, heldAt(each.walkthrough, world.step));
        if (world.blobs.length === 0) break;
        camera.follow(focusOf(placesOf(world)), world.tilt, 0, 1 / 120);
        for (const { x, y } of placesOf(world)) {
          const at = camera.toScreen(x, y);
          const inView = at.x > 0 && at.x < screen[0] && at.y > 0 && at.y < screen[1];
          assert.equal(camera.markerFor(x, y, inset) === null, inView);
          hidden += Number(!inView);
        }
      }
      assert.ok(hidden < 0.1 * world.step, `${each.name} on ${screen}: ${hidden} of ${world.step}`);
    }
  }
});

test('the view widens for a scattered crowd, and a marker stands at the edge for one far off', () => {
  const world = createWorld(bare);
  const camera = cameraOn(world, SCREENS[2]);
  const usual = camera.scale;
  for (let i = 0; i < 200; i += 1) camera.follow({ x: 20, y: 2, vx: 0, reach: 5 }, 0, 0, 1 / 60);
  assert.ok(camera.scale < 0.8 * usual && camera.scale >= 0.5 * usual);
  const marker = camera.markerFor(60, 2, { side: 30, top: 100, bottom: 100 });
  assert.equal(marker.x, 375 - 30);
  near(assert, marker.angle, 0, 0.3, 'points to the right');
});

test('a narrow screen shows at least 8 m, a wide one no more than 16 m', () => {
  for (const [width, height] of SCREENS) {
    const metres = width / scaleFor(width, height);
    assert.ok(metres > 8 && metres <= 16.01, `${width}: ${metres}`);
  }
});

test('a bump jolts the picture up and it comes to rest again', () => {
  const world = createWorld(bare);
  const camera = cameraOn(world, SCREENS[0]);
  const still = camera.toScreen(3, 2).y;
  camera.bump(1);
  camera.follow(focusOf(placesOf(world)), 0, 0, 0.05);
  assert.ok(camera.toScreen(3, 2).y < still - 5);
  for (let i = 0; i < 120; i += 1) camera.follow(focusOf(placesOf(world)), 0, 0, 1 / 60);
  near(assert, camera.toScreen(3, 2).y, still, 0.5);
});

test('a thing is held until the last finger or key leaves it', () => {
  const keys = new HeldKeys();
  keys.press('left', 'KeyA');
  keys.press('left', 7);
  keys.press('right', 8);
  assert.deepEqual(keys.now, BOTH);
  keys.release('KeyA');
  assert.deepEqual(keys.now, BOTH);
  keys.release(7);
  assert.deepEqual(keys.now, RIGHT);
  keys.press('gather', 9);
  assert.deepEqual(keys.now, { ...RIGHT, gather: true });
  keys.release(8);
  assert.deepEqual(keys.now, GATHER);
  keys.releaseAll();
  assert.deepEqual(keys.now, NONE);
});

test('the keys are the arrows or W, A, S and D, and letters for the rest', () => {
  const holds = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'gather', KeyW: 'gather' };
  for (const [code, name] of Object.entries(holds)) assert.deepEqual(meaningOf(code), { hold: name });
  const commands = { ArrowDown: 'split', KeyS: 'split', KeyR: 'restart', KeyP: 'demo', KeyN: 'next', Enter: 'next' };
  for (const [code, command] of Object.entries(commands)) assert.deepEqual(meaningOf(code), { command });
  assert.equal(meaningOf('KeyQ'), null);
});

test('the outline becomes a stretched circle, and a leaning one leans', () => {
  const ring = Array.from({ length: 24 }, (_, i) => ({ x: Math.cos(i * Math.PI / 12), y: Math.sin(i * Math.PI / 12) }));
  const wide = stretchOf(ring.map(({ x, y }) => ({ x: 5 + 3 * x, y: 2 * y })));
  for (const [key, value] of Object.entries({ x: 5, y: 0, a: 3, b: 0, d: 2 })) near(assert, wide[key], value, 1e-9, key);
  assert.ok(stretchOf(ring.map(({ x, y }) => ({ x: x + 0.5 * y, y }))).b > 0.1);
  near(assert, swell(ring, { x: 0, y: 0 }, 0.5)[0].x, 1.5, 1e-9);
});

test('the skin is drawn large enough to cover a dent and a bulge', () => {
  const ring = [{ x: 2, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 0, y: -1 }];
  near(assert, coverOf({ x: 0, y: 0, a: 1, b: 0, d: 1 }, ring), 2, 1e-9);
  assert.equal(coverOf({ x: 0, y: 0, a: 3, b: 0, d: 3 }, ring), 1);
});

const calm = { vx: 0, vy: 0, spin: 0, speed: 0, charge: 0, inAir: false, finished: false };

test('the face shows what is going on, blinks, and rights itself', () => {
  const face = new Face();
  const moodFor = (change) => { face.advance({ ...calm, ...change }, 1 / 60); return face.mood; };
  assert.deepEqual(
    [{}, { speed: 5 }, { inAir: true }, { charge: 0.4 }, { finished: true }].map(moodFor),
    ['calm', 'thrilled', 'amazed', 'braced', 'glad'],
  );
  face.advance({ ...calm, spin: -10 }, 0.2);
  assert.ok(Math.abs(face.angle) > 1.5, 'it rolls along');
  const open = [];
  for (let i = 0; i < 240; i += 1) { face.advance(calm, 1 / 60); open.push(face.open); }
  near(assert, face.angle, 0, 0.01, 'upright again');
  assert.ok(Math.min(...open) < 0.4 && Math.max(...open) === 1, 'it blinked');
});

test('the pip lags behind when the body is stopped, and swings back', () => {
  const face = new Face();
  face.advance({ ...calm, vx: 5 }, 1 / 60);
  face.advance(calm, 1 / 60);
  assert.ok(face.pipOffset().x > 0);
  for (let i = 0; i < 300; i += 1) face.advance(calm, 1 / 60);
  near(assert, face.pipOffset().x, 0, 0.001);
});

test('effects answer to how hard it was, fall with gravity and fade away', () => {
  const effects = new Effects(() => 0.5);
  effects.land({ x: 0, y: 0 }, 0.5);
  assert.equal(effects.bits.length, 0, 'a soft touch raises no dust');
  effects.land({ x: 0, y: 0 }, 3);
  const few = effects.bits.length;
  effects.bump({ x: 0, y: 0 }, 7);
  assert.ok(effects.bits.length > 2 * few);
  effects.home({ x: 0, y: 3 }, 4);
  assert.equal(effects.bits.find(({ kind }) => kind === 'count').text, '+4');
  effects.advance(0.1, Math.PI / 6);
  assert.ok(effects.bits.find(({ kind }) => kind === 'crumb').vx > 0, 'pulled to the low side');
  for (let i = 0; i < 40; i += 1) effects.advance(0.1, 0);
  assert.equal(effects.bits.length, 0);
});

test('a splash, a prick and a throw each have their answer', () => {
  const effects = new Effects(() => 0.5);
  effects.splash({ x: 1, y: 2, speed: 0 });
  const drops = effects.bits.length;
  effects.splash({ x: 1, y: 2, speed: 5 });
  assert.ok(effects.bits.length > 4 * drops, 'a harder fall splashes more');
  effects.prick({ x: 0, y: 0 });
  assert.equal(effects.bits.find(({ kind }) => kind === 'count').text, '−1');
  effects.bounce({ x: 3, y: 0 });
  assert.equal(effects.hums[0].x, 3);
  effects.advance(1.1, 0);
  assert.equal(effects.hums.length, 0, 'the skin comes to rest');
  const face = new Face();
  face.feel('hurt');
  face.advance(calm, 0.4);
  assert.equal(face.mood, 'hurt');
});

test('springs stay calm after a long picture', () => {
  const spring = new Spring(520, 18);
  spring.push(9);
  spring.advance(1);
  assert.ok(Math.abs(spring.value) < 0.01);
  near(assert, wrapAngle(7), 7 - 2 * Math.PI, 1e-9);
});

test('the readouts: time, way, and words for the finish', () => {
  assert.equal(showTime(9.575), '9.57 s');
  const world = createWorld(bare);
  near(assert, progressOf(world), 0, 1e-6);
  assert.equal(progressOf({ ...world, blobs: [] }), 1);
  const run = { time: 10, lost: 0 };
  assert.match(finishWords(run, { isOwn: false }).detail, /Watched/);
  assert.match(finishWords(run, { isOwn: true, best: null }).detail, /first time/);
  assert.match(finishWords({ ...run, lost: 2 }, { isOwn: true, best: null }).title, /^Most of/);
  assert.equal(finishWords(run, { isOwn: true, best: 12 }).title, 'Your fastest yet');
  assert.match(finishWords(run, { isOwn: true, best: 8 }).detail, /best is 8\.00 s/);
});

test('the news tells how many are left, and that a level starts over', () => {
  assert.equal(newsOf([{ type: 'land' }]), null);
  const lost = { type: 'lost', blob: { body: { size: 2 } }, left: 3 };
  assert.equal(newsOf([lost]), '2 lost, 3 left');
  assert.equal(newsOf([{ ...lost, type: 'prick', left: 4 }]), '1 lost, 4 left', 'thorns take one');
  assert.match(newsOf([{ ...lost, left: 0 }, { type: 'over' }]), /starts over/);
});

test('a lesson comes when it is of use, and goes when it is learned', () => {
  const learned = new Set();
  assert.equal(lessonFor(createWorld(second), learned), 'tilt');
  learned.add('bump');
  assert.equal(lessonFor(createWorld(second), learned), null);
  const big = worldWith(5, 18, second);
  assert.equal(lessonFor(big, learned), 'split');
  hold(big, SPLIT, 0.1);
  learned.add('split');
  assert.equal(lessonFor(big, learned), 'gather');
  learned.add('join');
  assert.equal(lessonFor(big, learned), null);
  assert.equal(bodyOf(big).size, 1);
  assert.equal(lessonFor(worldWith(4, 41, second), learned), 'weigh');
});
