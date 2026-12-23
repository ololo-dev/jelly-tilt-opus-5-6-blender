import assert from 'node:assert/strict';
import test from 'node:test';
import { kindsIn } from '../src/rules/things/index.js';
import { createWorld, stepWorld } from '../src/rules/world.js';
import {
  BOTH, LEFT, NONE, RIGHT, bodyOf, highestDuring, hold, level, levels, near, placeOf, placesOf, sizesOf, typesOf, worldWith,
} from './helpers.js';

const [, , drums, breath, hedge, tarn] = levels;
/** A long flat with walls, and some things on it. */
const flatWith = (...things) => ({ ...level, flag: 38, ground: [[[0, 20], [0, 0], [40, 0], [40, 20]]], berries: [], things });

/** Moves all blobs up by some metres, and to the side. */
function lift(world, up, aside = 0) {
  for (const { body } of world.blobs) {
    body.x.forEach((x, i) => { body.x[i] = x + aside; });
    body.y.forEach((y, i) => { body.y[i] = y + up; });
  }
}

const withoutThings = (each) => ({ ...each, things: [] });
const bumps = (count, side) => Array.from({ length: count }, () => [[BOTH, 0.5], [side, 1.6]]).flat();

/** How far right and how high the foremost blob gets while keys are held in turn. */
function reachOf(world, ways) {
  const reach = { x: -Infinity, y: -Infinity };
  for (const [held, seconds] of ways) {
    hold(world, held, seconds, () => {
      for (const { x, y } of placesOf(world)) Object.assign(reach, { x: Math.max(reach.x, x), y: Math.max(reach.y, y) });
    });
  }
  return reach;
}

test('levels 3 to 6 bring in one new thing each, and the first two none', () => {
  assert.deepEqual(levels.slice(0, 6).map(kindsIn), [[], [], ['bounce'], ['wind'], ['thorns'], ['water']]);
});

test('the same meeting ends the same way every time', () => {
  for (const each of [drums, breath, hedge, tarn]) {
    const runs = [1, 2].map(() => {
      const world = createWorld(each);
      const events = hold(world, RIGHT, 12).map(({ type, speed }) => [type, speed]);
      return { events, places: placesOf(world) };
    });
    assert.deepEqual(runs[0], runs[1], each.name);
  }
});

const skin = { kind: 'bounce', from: 5, to: 15 };

test('a skin throws a blob back by how fast it came, a single and a grown one alike', () => {
  for (const size of [1, 5]) {
    const speeds = [0.6, 1.5, 4].map((height) => {
      const world = worldWith(size, 10, flatWith(skin));
      lift(world, height);
      return hold(world, NONE, 2).find(({ type }) => type === 'bounce').speed;
    });
    assert.ok(speeds[0] < speeds[1] && speeds[1] < speeds[2], `size ${size}: ${speeds}`);
    assert.ok(speeds[2] <= 10.6);
  }
});

test('left on a skin a blob goes higher and higher; beside it, it comes to rest', () => {
  const world = worldWith(1, 10, flatWith(skin));
  lift(world, 0.6);
  const first = highestDuring(world, NONE, 1.5);
  hold(world, NONE, 3);
  assert.ok(highestDuring(world, NONE, 2) > first + 1);
  const beside = worldWith(1, 20, flatWith(skin));
  lift(beside, 0.6);
  assert.ok(!typesOf(hold(beside, NONE, 3)).includes('bounce'));
  near(assert, placeOf(beside).vy, 0, 0.05);
});

test('a blob that only lies on a skin is left in peace', () => {
  const world = worldWith(2, 10, flatWith(skin));
  assert.ok(!typesOf(hold(world, NONE, 3)).includes('bounce'));
});

const draught = { kind: 'wind', box: [5, 0, 15, 6], speed: [0, 10] };

test('wind lifts a single and leaves a grown one on the ground, by one rule', () => {
  const highest = [1, 2, 3, 6].map((size) => {
    const world = worldWith(size, 10, flatWith(draught));
    return highestDuring(world, NONE, 3) - Math.sqrt(size) / 2;
  });
  assert.ok(highest[0] > 4, `a single rises ${highest[0]}`);
  assert.ok(highest[2] < highest[1] - 2 && highest[3] < 0.5, `grown ones stay: ${highest}`);
});

test('wind blows only inside its box, and the way it is said to', () => {
  const gust = { kind: 'wind', box: [5, 0, 15, 6], speed: [6, 0] };
  const inside = worldWith(1, 8, flatWith(gust));
  hold(inside, NONE, 1);
  assert.ok(placeOf(inside).x > 9);
  const outside = worldWith(1, 20, flatWith(gust));
  hold(outside, NONE, 1);
  near(assert, placeOf(outside).x, 20, 0.01);
});

const bramble = { kind: 'thorns', from: 10, to: 12, height: 0.6 };

test('thorns cost a blob one single for each prick, and it starts away', () => {
  const world = worldWith(4, 7, flatWith(bramble));
  const pricks = [];
  hold(world, RIGHT, 2.5, () => {}).filter(({ type }) => type === 'prick').forEach((event) => pricks.push(event));
  assert.ok(pricks.length >= 1);
  assert.equal(pricks[0].left, 3);
  assert.ok(pricks[0].x > 9.9 && pricks[0].y < 0.7, 'it is told where');
  assert.equal(sizesOf(world)[0], 4 - pricks.length);
  assert.equal(world.lost, pricks.length);
});

test('it starts away faster when it came faster', () => {
  const speeds = [0.8, 5].map((height) => {
    const world = worldWith(3, 20, flatWith(bramble));
    lift(world, height, -9);
    let fastest = 0;
    hold(world, NONE, 1.6, () => { if (world.blobs.length > 0) fastest = Math.max(fastest, placeOf(world).vy); });
    return fastest;
  });
  assert.ok(speeds[1] > speeds[0] + 0.5, speeds.join(' then '));
});

test('a single that is pricked is lost, and the last one starts the level over', () => {
  const world = worldWith(1, 7, flatWith(bramble));
  const types = typesOf(hold(world, RIGHT, 3));
  assert.ok(types.includes('prick') && types.includes('over'));
});

test('thorns that hang take only what reaches up to them', () => {
  const hanging = flatWith({ kind: 'thorns', from: 10, to: 14, height: 0.7, hangs: 2.8 });
  assert.equal(typesOf(hold(worldWith(1, 7, hanging), RIGHT, 2.5)).includes('prick'), false);
  assert.equal(typesOf(hold(worldWith(7, 7, hanging), RIGHT, 2.5)).includes('prick'), true);
});

const pool = {
  ...flatWith({ kind: 'water', from: 10, to: 20, level: 0 }),
  ground: [[[0, 20], [0, 4], [10, 4], [10, -4], [20, -4], [20, 4], [40, 4], [40, 20]]],
};
const afloat = (size) => {
  const world = worldWith(size, 15, pool);
  hold(world, NONE, 10);
  return world;
};

test('water carries a blob of any size, about two thirds of it under', () => {
  for (const size of [1, 4]) {
    const world = afloat(size);
    const { y, vy } = placeOf(world);
    near(assert, vy, 0, 0.2, 'it has come to rest');
    near(assert, y, 0.14 * Math.sqrt(size) * -1, 0.14 * Math.sqrt(size), `size ${size} floats at`);
  }
});

test('the surface stays level on the screen: tilted, it stands high at one bank, with as much water', () => {
  const world = afloat(1);
  hold(world, RIGHT, 6);
  const [water] = world.things;
  near(assert, (water.surfaceAt(20) - water.surfaceAt(10)) / 10, Math.tan(world.tilt), 0.01);
  near(assert, water.surfaceAt(15), 0, 0.02, 'the middle');
  assert.ok(placeOf(world).x > 18.5 && placeOf(world).y > 1, 'and it takes the blob along');
  hold(world, LEFT, 8);
  assert.ok(placeOf(world).x < 11.5);
});

test('it never stands above a bank', () => {
  const full = createWorld({ ...pool, start: 3, things: [{ kind: 'water', from: 10, to: 20, level: 3.5 }] });
  hold(full, LEFT, 4);
  assert.ok(full.things[0].surfaceAt(10) <= 4 + 1e-9);
});

test('a fall into water splashes once, and a bump throws what floats', () => {
  const world = afloat(1);
  lift(world, 3);
  const splashes = hold(world, NONE, 1).filter(({ type }) => type === 'splash');
  assert.equal(splashes.length, 1);
  assert.ok(splashes[0].speed > 5);
  hold(world, NONE, 6);
  hold(world, BOTH, 0.5);
  stepWorld(world, NONE);
  assert.equal(world.bumps, 1);
  assert.ok(highestDuring(world, NONE, 1) > 1.4);
});

test('Drum Hollow: neither the wall nor the pit is passed without the skins', () => {
  for (const size of [1, 3]) {
    assert.ok(reachOf(worldWith(size, 16, withoutThings(drums)), [[RIGHT, 2], ...bumps(4, RIGHT)]).x < 18, 'the wall');
  }
  for (const size of [1, 6]) {
    const world = worldWith(size, 32, withoutThings(drums));
    const over = hold(world, LEFT, 1).concat(hold(world, RIGHT, 3), hold(world, BOTH, 0.5), hold(world, RIGHT, 4));
    assert.ok(typesOf(over).includes('lost'), 'the pit');
  }
  assert.ok(reachOf(worldWith(1, 16, drums), [[BOTH, 0.5], [RIGHT, 9]]).x > 18, 'with them one bump and waiting is enough');
});

test('Breath of the Hill: only singles rise in the shaft, and only a gathered blob passes the headwind', () => {
  assert.ok(reachOf(worldWith(1, 28.9, breath), [[RIGHT, 6]]).x > 31);
  assert.ok(reachOf(worldWith(1, 28.9, withoutThings(breath)), [[RIGHT, 2], ...bumps(4, RIGHT)]).x < 31);
  for (const size of [3, 6]) assert.ok(reachOf(worldWith(size, 28.9, breath), [[RIGHT, 2], ...bumps(4, RIGHT)]).x < 31, `size ${size}`);
  assert.ok(reachOf(worldWith(1, 36, breath), [[RIGHT, 6], ...bumps(4, RIGHT)]).x < 45);
  assert.ok(reachOf(worldWith(6, 36, breath), [[RIGHT, 12]]).x > 46);
});

test('Tipping Tarn: a bump alone does not reach the bank, nor does tilting alone, both together do', () => {
  for (const size of [1, 4]) {
    assert.ok(reachOf(worldWith(size, 23, tarn), bumps(5, NONE)).x < 28);
    assert.ok(reachOf(worldWith(size, 23, tarn), [[RIGHT, 6], [LEFT, 2], [RIGHT, 6]]).x < 28);
    assert.ok(reachOf(worldWith(size, 23, tarn), [[RIGHT, 5], ...bumps(2, RIGHT)]).x > 28);
  }
});

test('The Toll Hedge: whoever only tilts pays at every bramble', () => {
  const world = createWorld(hedge);
  const pricks = hold(world, RIGHT, 9).filter(({ type }) => type === 'prick');
  assert.ok(pricks.length >= 2);
});

test('one more thing is one more entry, with its own numbers', () => {
  const both = flatWith({ kind: 'wind', box: [4, 0, 9, 5], speed: [4, 0] }, skin, { ...skin, from: 20, to: 24 });
  const world = createWorld({ ...both, start: 6 });
  assert.deepEqual(world.things.map(({ kind }) => kind), ['wind', 'bounce', 'bounce']);
  assert.deepEqual([world.things[2].from, world.things[2].to], [20, 24]);
  assert.equal(bodyOf(world).size, 1);
});
