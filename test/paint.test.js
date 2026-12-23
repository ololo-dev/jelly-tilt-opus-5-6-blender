import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { Art } from '../src/page/art.js';
import { Stage } from '../src/page/stage.js';
import { traceSmooth } from '../src/page/shape.js';
import { heldAt } from '../src/rules/walkthrough.js';
import { createWorld, stepWorld } from '../src/rules/world.js';
import { fakeContext } from './fake-page.js';
import { BOTH, NONE, RIGHT, hold, level, levels, second } from './helpers.js';

const root = fileURLToPath(new URL('..', import.meta.url));

const image = (url) => ({ url, naturalWidth: 768, naturalHeight: 512, width: 768, height: 512 });

async function stageFor(world, load = async (url) => image(url), [clientWidth, clientHeight] = [1280, 720], isCalm = false) {
  globalThis.window = { devicePixelRatio: 3, matchMedia: () => ({ matches: false }) };
  const art = new Art(load);
  art.prepare(world.level);
  await new Promise(setImmediate);
  const ctx = fakeContext();
  const stage = new Stage({ clientWidth, clientHeight, getContext: () => ctx }, art, { on: isCalm });
  stage.reset(world);
  return { stage, ctx };
}

const drawnPictures = ({ calls }) => new Set(calls.filter(([name]) => name === 'drawImage').map(([, picture]) => picture.url));

test('every moment of all levels can be drawn, in every mood', async () => {
  const moods = new Set();
  for (const each of levels) {
    const world = createWorld(each);
    const { stage, ctx } = await stageFor(world);
    while (!world.finished || world.step % 60 > 0) {
      const events = [];
      do events.push(...stepWorld(world, heldAt(each.walkthrough, world.step))); while (world.step % 12 > 0);
      stage.advance(world, events, 0.1);
      stage.paint(world, heldAt(each.walkthrough, world.step).gather);
      for (const { mood } of stage.faces.values()) moods.add(mood);
    }
    assert.equal(ctx.depth, 0, 'every save has its restore');
    assert.ok(stage.effects.bits.some(({ kind }) => kind === 'count'), 'the arrivals are counted at the flag');
  }
  assert.deepEqual([...moods].sort(), ['amazed', 'braced', 'calm', 'cosy', 'flat', 'glad', 'hurt', 'squeezed', 'startled', 'thrilled', 'yum']);
});

test('with less motion the level is drawn upright and still, and says which way gravity pulls', async () => {
  const world = createWorld(level);
  const { stage, ctx } = await stageFor(world, undefined, undefined, true);
  for (let i = 0; i < 20; i += 1) stage.advance(world, hold(world, i < 10 ? RIGHT : BOTH, 0.1), 0.1);
  stage.advance(world, hold(world, RIGHT, 0.2), 0.1);
  ctx.calls.length = 0;
  stage.paint(world, false);
  assert.notEqual(world.tilt, 0);
  assert.deepEqual([stage.camera.tilt, stage.camera.jolt.value], [0, 0]);
  assert.equal(stage.effects.bits.length, 0);
  assert.equal(ctx.depth, 0);
});

test('a level that starts over sets the stage anew', async () => {
  const world = createWorld({ ...second, start: 53 });
  const { stage } = await stageFor(world);
  const { camera } = stage;
  for (let i = 0; i < 45; i += 1) {
    stage.advance(world, hold(world, i < 25 ? RIGHT : NONE, 0.1), 0.1);
    stage.paint(world, false);
  }
  assert.notEqual(stage.camera, camera);
  assert.ok(Math.abs(stage.camera.x - 53) < 6);
});

test('an open door slides up into its rock, and eaten berries are not drawn', async () => {
  const world = createWorld(second);
  const { stage, ctx } = await stageFor(world);
  const picture = (name) => ctx.calls.filter(([call, { url } = {}]) => call === 'drawImage' && url === `assets/${name}.webp`);
  const draw = () => {
    ctx.calls.length = 0;
    stage.advance(world, [], 0.1);
    stage.paint(world, false);
  };
  draw();
  const shut = picture('door')[0][3];
  assert.equal(picture('berry').length, 7);
  world.doors[0].open = true;
  world.berries[0].eaten = true;
  for (let i = 0; i < 40; i += 1) draw();
  assert.ok(picture('door')[0][3] < shut - 3);
  assert.equal(picture('berry').length, 6);
});

test('a blob out of view has its sign at the edge of the screen', async () => {
  const world = createWorld({ ...second, start: 18 });
  const { stage, ctx } = await stageFor(world, undefined, [375, 667]);
  stage.advance(world, [], 0.01);
  stage.paint(world, false);
  const translations = () => ctx.calls.filter(([name, x]) => name === 'translate' && x === 375 - 30).length;
  assert.equal(translations(), 0);
  stage.seen.push({ ...stage.seen[0], motion: { ...stage.seen[0].motion, x: 60 } });
  stage.paint(world, false);
  assert.equal(translations(), 1);
});

test('only tiles in view are drawn, and the far layers always', async () => {
  const world = createWorld(level);
  const { stage, ctx } = await stageFor(world, undefined, [375, 667]);
  stage.advance(world, [], 0.01);
  stage.paint(world, false);
  const drawn = drawnPictures(ctx);
  assert.ok(drawn.has('assets/far-meadow.webp') && drawn.has('assets/near-meadow.webp') && drawn.has('assets/blob.webp'));
  assert.ok(drawn.has('assets/level-1/ground-2.webp'), 'the tile under the blob');
  assert.ok(!drawn.has('assets/level-1/ground-8.webp'), 'the tile at the flag');
});

test('each new thing has a look of its own, with pictures and without', async () => {
  for (const [each, name] of [[levels[2], 'drum-post'], [levels[3], 'vent'], [levels[4], 'bramble']]) {
    const world = createWorld({ ...each, start: 9 });
    for (const load of [undefined, () => Promise.reject(new Error('gone'))]) {
      const { stage, ctx } = await stageFor(world, load);
      stage.advance(world, [], 0.01);
      stage.paint(world, false);
      assert.equal(drawnPictures(ctx).has(`assets/${name}.webp`), !load, name);
      assert.equal(ctx.depth, 0);
    }
  }
});

test('without any picture the game is drawn in plain shapes', async () => {
  const world = createWorld(level);
  const { stage, ctx } = await stageFor(world, () => Promise.reject(new Error('gone')));
  stage.advance(world, [], 0.01);
  stage.paint(world, false);
  assert.equal(drawnPictures(ctx).size, 0);
  assert.ok(ctx.calls.filter(([name]) => name === 'fill').length > 5);
});

test('the canvas is never sharper than two pixels to one', async () => {
  const { stage } = await stageFor(createWorld(level), undefined, [400, 300]);
  assert.deepEqual([stage.canvas.width, stage.canvas.height], [800, 600]);
});

test('the outline is one closed curve with a piece for each point', () => {
  const ctx = fakeContext();
  traceSmooth(ctx, [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }]);
  assert.deepEqual(ctx.calls.map(([name]) => name), ['beginPath', 'moveTo', ...Array(3).fill('quadraticCurveTo'), 'closePath']);
});

test('every picture the levels ask for is in assets, and no level is heavy', () => {
  for (const each of levels) {
    const asked = [];
    new Art(async (url) => { asked.push(url); }).prepare(each);
    let bytes = 0;
    for (const url of asked) {
      assert.ok(existsSync(root + url), url);
      bytes += statSync(root + url).size;
    }
    assert.equal(new Set(asked).size, asked.length, 'each is fetched once');
    assert.ok(bytes < 1_200_000, `${each.name}: ${bytes} bytes`);
  }
});

test('the ground of a level that is left is let go', async () => {
  const art = new Art(async (url) => image(url));
  for (const each of levels) {
    art.prepare(each);
    await new Promise(setImmediate);
  }
  assert.equal(art.ground(level, 0), null);
  art.prepare(second);
  await new Promise(setImmediate);
  assert.ok(art.ground(second, 0) && art.get('berry'));
});
