/** What lives in the valley: it sees the blobs, hangs with gravity, and is never in the rules. */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { Calm } from '../src/page/calm.js';
import { FEELINGS, Face } from '../src/page/face.js';
import { KINDS, settle } from '../src/page/living/creatures/index.js';
import { kneeOf } from '../src/page/living/creatures/parts.js';
import { Living } from '../src/page/living/index.js';
import { grow, sway } from '../src/page/living/plants.js';
import { roomIn } from '../src/page/living/room.js';
import { paintPull } from '../src/page/paint-pull.js';
import { REGIONS } from '../src/page/regions.js';
import { MAX_TILT } from '../src/rules/numbers.js';
import { createWorld } from '../src/rules/world.js';
import { fakeContext } from './fake-page.js';
import { level, levels, memory, near } from './helpers.js';

const { ground } = createWorld(level);
const PEACE = { tilt: 0, places: [], shake: 0, time: 0 };
const blobAt = (x, y = 0.5, vx = 0) => ({ x, y, vx, radius: 0.5 });
const live = (thing, around, seconds) => { for (let i = 0; i < seconds * 60; i += 1) thing.advance({ ...PEACE, ...around }, 1 / 60); };
const swayFor = (plants, around, seconds) => { for (let i = 0; i < seconds * 60; i += 1) sway(plants, { ...PEACE, ...around }, 1 / 60); };
const creature = (name) => new KINDS[name].Kind({ x: 0, y: 0, seed: 5, heightAt: () => 0 });

test('the levels fall into four regions, travelled one after the other', () => {
  const regions = levels.map(({ region }) => region);
  assert.deepEqual([...new Set(regions)], Object.keys(REGIONS));
  assert.deepEqual(regions, regions.toSorted((a, b) => Object.keys(REGIONS).indexOf(a) - Object.keys(REGIONS).indexOf(b)));
  for (const { plants, creatures } of Object.values(REGIONS)) assert.ok(plants.length >= 3 && new Set(creatures).size === 3);
});

test('every level has flowers, grass and creatures, the same on every visit', () => {
  for (const each of levels) {
    const { ground: land } = createWorld(each);
    const [plants, creatures] = [grow(each, land), settle(each, land)];
    assert.ok(new Set(plants.map(({ head }) => head)).size >= 3, `${each.name} has flowers of more than one kind`);
    assert.equal(new Set(creatures.map(({ constructor }) => constructor)).size, 3, `${each.name} has all three habits`);
    assert.deepEqual(grow(each, land), plants);
    assert.deepEqual(settle(each, land).map(({ x }) => x), creatures.map(({ x }) => x));
  }
});

test('nothing grows where a thing, a weigh-stone, a pit or the flag is', () => {
  for (const each of levels) {
    const { ground: land } = createWorld(each);
    const taken = [
      ...(each.things ?? []).filter(({ from }) => from !== undefined).map(({ from, to }) => [from, to]),
      ...(each.doors ?? []).map(({ plate }) => plate),
      [each.flag - 0.5, each.flag + 0.5],
    ];
    for (const { x } of [...grow(each, land), ...settle(each, land)]) {
      assert.ok(land.heightAt(x) !== null && taken.every(([from, to]) => x < from || x > to), `${each.name} at ${x}`);
    }
  }
  assert.equal(roomIn(level, ground)(30, 0), false, 'nor on the edge of a ledge');
});

test('plants hang the way gravity pulls, and swing back when the world is level', () => {
  const plants = grow(level, ground);
  swayFor(plants, { tilt: MAX_TILT }, 3);
  assert.ok(plants.every(({ spring }) => spring.value > 0.25));
  swayFor(plants, { tilt: -MAX_TILT }, 3);
  assert.ok(plants.every(({ spring }) => spring.value < -0.25));
  swayFor(plants, {}, 4);
  for (const { spring, lean } of plants) near(assert, spring.value, lean, 0.1);
});

test('a blob lays the plants down to both sides, a bump shakes them, and they settle', () => {
  const plants = grow(level, ground);
  const at = 6;
  swayFor(plants, { places: [blobAt(at, ground.heightAt(at) + 0.5)] }, 2);
  const beside = plants.filter(({ x }) => Math.abs(x - at) < 0.45);
  assert.ok(beside.length > 0 && beside.every(({ x, spring }) => Math.sign(spring.value) === Math.sign(x - at) || Math.abs(x - at) < 0.15));
  assert.ok(Math.max(...beside.map(({ spring }) => Math.abs(spring.value))) > 0.7);
  swayFor(plants, { places: [blobAt(at, ground.heightAt(at) + 5)] }, 3);
  assert.ok(beside.every(({ spring }) => Math.abs(spring.value) < 0.3), 'a blob in the air does not touch them');
  sway(plants, { ...PEACE, shake: 1, time: 1 }, 1 / 60);
  swayFor(plants, {}, 0.05);
  const shaken = plants.map(({ spring }) => Math.abs(spring.speed));
  assert.ok(Math.max(...shaken) > 3);
  swayFor(plants, {}, 4);
  assert.ok(plants.every(({ spring }) => Math.abs(spring.speed) < 0.3));
});

test('Snib hides when a blob comes near, and looks out again', () => {
  const snib = creature('snib');
  live(snib, { places: [blobAt(8)] }, 1);
  assert.ok(snib.out > 0.9);
  live(snib, { places: [blobAt(1.5)] }, 0.5);
  assert.ok(snib.out < 0.05);
  live(snib, {}, 4);
  assert.ok(snib.out > 0.9);
  live(snib, { tilt: MAX_TILT }, 3);
  assert.ok(snib.out < 0.7, 'in a tilted world it holds on to its hole');
});

test('Flits fly up from a blob or a bump, one after the other, and settle again', () => {
  const flit = creature('flit');
  live(flit, { places: [blobAt(2)] }, 0.15);
  assert.ok(new Set(flit.flock.map(({ up }) => up)).size > 1);
  live(flit, { places: [blobAt(2)] }, 2);
  assert.ok(flit.flock.every(({ up }) => up > 0.9));
  live(flit, {}, 8);
  assert.ok(flit.flock.every(({ up }) => up < 0.05));
  flit.advance({ ...PEACE, shake: 1 }, 1 / 60);
  live(flit, {}, 1);
  assert.ok(flit.flock.every(({ up }) => up > 0.5));
});

test('Peerpod turns its eye after the blob and draws back from one that is close', () => {
  const peerpod = creature('peerpod');
  live(peerpod, { places: [blobAt(4)] }, 2);
  assert.ok(peerpod.gaze.x > 0.8 && peerpod.bow.value > 0.2 && peerpod.neck.value > 0);
  live(peerpod, { places: [blobAt(-4)] }, 2);
  assert.ok(peerpod.gaze.x < -0.8 && peerpod.bow.value < -0.2);
  live(peerpod, { places: [blobAt(0.5)] }, 2);
  assert.ok(peerpod.neck.value < -0.2);
});

test('Dawdle floats after the blob, but not further than it dares', () => {
  const dawdle = creature('dawdle');
  live(dawdle, { places: [blobAt(6)] }, 6);
  assert.ok(dawdle.x > 3 && dawdle.x < 6, 'it keeps behind');
  for (let x = 6; x < 30; x += 0.05) live(dawdle, { places: [blobAt(x)] }, 1 / 60);
  live(dawdle, {}, 12);
  near(assert, dawdle.x, 0, 0.1, 'home again');
});

test('Plod and Stilter go about their business, blob or no blob, and a tilt or a bump interrupts them', () => {
  for (const name of ['plod', 'stilter']) {
    const [alone, met] = [creature(name), creature(name)];
    live(alone, {}, 9);
    live(met, { places: [blobAt(1)] }, 9);
    assert.ok(alone.walked > 1 && Math.abs(alone.x) < 1.6, name);
    assert.equal(met.x, alone.x, `${name} does not mind`);
    const { x } = alone;
    live(alone, { tilt: MAX_TILT }, 2);
    assert.ok(Math.abs(alone.x - x) < 0.15 && alone.slide.value > 0.1, `${name} stops and slides`);
    alone.advance({ ...PEACE, shake: 1 }, 1 / 60);
    live(alone, {}, 0.3);
    assert.ok(alone.lift > 0.1, `${name} is thrown up`);
    live(alone, {}, 4);
    assert.equal(alone.lift, 0);
  }
});

test('every creature can be drawn in peace, in fright, in the air and without its picture', () => {
  const ctx = fakeContext();
  for (const name of Object.keys(KINDS)) {
    for (const art of [{ get: () => null }, { get: () => ({}) }]) {
      const one = creature(name);
      for (const around of [{}, { places: [blobAt(1)] }, { shake: 1 }, { tilt: -MAX_TILT }]) {
        one.advance({ ...PEACE, ...around }, 1 / 60);
        for (let i = 0; i < 40; i += 1) {
          one.advance({ ...PEACE, ...around, shake: 0 }, 1 / 20);
          one.paint(ctx, art);
        }
      }
    }
  }
  assert.equal(ctx.depth, 0);
  const [x, y] = kneeOf([0, -1], [0, 0], 0.6, 1);
  near(assert, Math.hypot(x, y), 0.6, 1e-9, 'a leg keeps its length');
});

test('with less motion plants stand as they grew and creatures as they are', () => {
  const living = new Living(level, ground);
  living.advance({ ...PEACE, tilt: MAX_TILT }, 0.5);
  living.keepStill();
  assert.ok(living.plants.every(({ spring, lean }) => spring.value === lean && spring.speed === 0));
});

test('less motion is as the device asks, until the player chooses; the choice is kept', () => {
  const storage = memory();
  assert.deepEqual([true, false].map((matches) => new Calm(storage, { matches }).on), [true, false]);
  const calm = new Calm(storage, { matches: true });
  calm.toggle();
  assert.equal(calm.on, false);
  assert.equal(new Calm(storage, { matches: true }).on, false);
  const broken = new Calm({ getItem: () => { throw new Error('private'); }, setItem: () => { throw new Error('private'); } }, { matches: false });
  broken.toggle();
  assert.equal(broken.on, true);
});

test('an upright picture shows the pull: a plumb line on the side that is low', () => {
  const bobAt = (tilt) => {
    const ctx = fakeContext();
    paintPull(ctx, { width: 800, height: 600, scale: 60, toScreen: (x, y) => ({ x, y }) }, tilt, [blobAt(3)]);
    assert.equal(ctx.depth, 0);
    return ctx.calls.filter(([name]) => name === 'arc').at(-1)[1];
  };
  assert.ok(bobAt(MAX_TILT) > 20 && bobAt(-MAX_TILT) < -20);
  near(assert, bobAt(0), 0, 1e-9);
});

test('singles do not all feel the same at the same moment', () => {
  const faces = Array.from({ length: 6 }, (_, i) => new Face(i + 1));
  const state = { x: 0, y: 0, vx: 0, vy: 0, spin: 0, speed: 0, charge: 0, inAir: false, finished: false, sights: [{ x: 1, y: 0 }, { x: -2, y: 1 }] };
  faces.forEach((face) => { face.feel('startled'); face.advance(state, 0.17); });
  assert.equal(new Set(faces.map(({ mood }) => mood)).size, 2, 'some have noticed, some not yet');
  const seen = faces.map((face) => {
    const moods = new Set();
    for (let i = 0; i < 15 * 30; i += 1) { face.advance(state, 1 / 30); moods.add(face.mood); }
    return { moods, gaze: face.gaze.x };
  });
  for (const { moods } of seen) for (const mood of ['startled', 'calm', 'yawning', 'asleep']) assert.ok(moods.has(mood), mood);
  assert.ok(new Set(seen.map(({ gaze }) => gaze.toFixed(1))).size > 2, 'they look at different things');
  const { mood } = Object.assign(faces[0], {});
  faces[0].advance({ ...state, speed: 2, vx: 2 }, 0.1);
  assert.ok(mood === 'asleep' && faces[0].mood === 'calm', 'and wake when they are moved');
  assert.ok(Object.values(FEELINGS).every(({ seconds, quiver }) => seconds > 0 && quiver > 0));
});

test('nothing in the rules knows of plants, creatures, regions or pictures', () => {
  const folder = new URL('../src/rules/', import.meta.url);
  for (const file of readdirSync(folder, { recursive: true }).filter((name) => name.endsWith('.js'))) {
    const code = readFileSync(new URL(file, folder), 'utf8');
    assert.doesNotMatch(code, /page\/|region|scenery|creature|plants/, file);
  }
});
