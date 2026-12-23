import assert from 'node:assert/strict';
import test from 'node:test';
import { Progress } from '../src/page/progress.js';
import { pointOn } from '../src/page/trail.js';
import { countStars, starsOf } from '../src/rules/stars.js';
import { createWorld } from '../src/rules/world.js';
import { level, levels, memory, near } from './helpers.js';

/** A run of a level as it stands after the finish. */
const run = (time, eaten, number = 1) => Object.assign(createWorld(levels[number - 1]), { finished: true, time, eaten });

test('a star for the finish, one for every berry, one for the par time', () => {
  const all = level.berries.length;
  assert.deepEqual(starsOf(run(level.par, all)), { home: true, berries: true, par: true });
  assert.deepEqual(starsOf(run(level.par + 0.1, all - 1)), { home: true, berries: false, par: false });
  assert.equal(countStars(starsOf(createWorld(level))), 0, 'none on the way');
  assert.equal(countStars(), 0);
});

test('stars and the best time add up over several runs, and survive a visit', () => {
  const storage = memory();
  const progress = new Progress(levels, storage);
  progress.finish(run(level.par + 5, level.berries.length), true);
  progress.finish(run(level.par - 1, 0), true);
  progress.finish(run(level.par + 9, 0), true);
  const later = new Progress(levels, storage);
  assert.deepEqual(later.starsOf(1), { home: true, berries: true, par: true });
  assert.equal(later.bestOf(1), level.par - 1);
  assert.deepEqual([later.starCount, later.opened, later.bestOf(2)], [3, 2, null]);
});

test('a level opens when the one before it is finished, watched or played', () => {
  const progress = new Progress(levels, memory());
  assert.deepEqual([progress.isOpen(1), progress.isOpen(2)], [true, false]);
  progress.finish(run(5, 5), false);
  assert.deepEqual([progress.isOpen(2), progress.isOpen(3), progress.starCount], [true, false, 0]);
  progress.finish(run(5, 5, levels.length), true);
  assert.equal(progress.opened, levels.length, 'there is nothing after the last');
});

test('forgotten is forgotten', () => {
  const storage = memory();
  const progress = new Progress(levels, storage);
  progress.finish(run(5, 5), true);
  progress.visit(2);
  progress.forget();
  for (const each of [progress, new Progress(levels, storage)]) {
    assert.deepEqual([each.opened, each.here, each.starCount, each.bestOf(1)], [1, 1, 0, null]);
  }
});

test('a storage that refuses, or holds nonsense, does no harm', () => {
  const refuse = () => { throw new Error('no'); };
  const refused = new Progress(levels, { getItem: refuse, setItem: refuse });
  refused.finish(run(5, 5), true);
  assert.equal(refused.opened, 2, 'it is remembered as long as the page is open');
  assert.equal(new Progress(levels, { getItem: () => '{"opened"', setItem() {} }).opened, 1);
});

test('the trail leads through every place, in order, without a jump', () => {
  const places = levels.map(({ place }) => place);
  places.forEach(([x, y], i) => {
    const point = pointOn(places, i + 1);
    near(assert, point.x, x, 1e-9);
    near(assert, point.y, y, 1e-9);
  });
  for (let at = 1; at < places.length; at += 0.01) {
    const [a, b] = [pointOn(places, at), pointOn(places, at + 0.01)];
    assert.ok(Math.hypot(a.x - b.x, a.y - b.y) < 1, `at ${at}`);
    assert.ok(a.x > 0 && a.x < 100 && a.y > 0 && a.y < 100);
  }
});
