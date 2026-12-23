import assert from 'node:assert/strict';
import test from 'node:test';
import { listen, listenForTouch } from '../src/page/input.js';
import { Readouts } from '../src/page/readouts.js';
import { createWorld } from '../src/rules/world.js';
import { FakePart, fakePage } from './fake-page.js';
import { BOTH, GATHER, LEFT, NONE, RIGHT, SPLIT, hold, level, worldWith } from './helpers.js';

const fire = (target, type, detail = {}) => {
  const event = Object.assign(new Event(type, { cancelable: true }), detail);
  target.dispatchEvent(event);
  return event;
};

/** A click as the document hears it, with the part that was clicked as its target. */
const click = (target) => {
  const event = new Event('click');
  Object.defineProperty(event, 'target', { value: target });
  document.dispatchEvent(event);
};

function controls() {
  const page = fakePage();
  const pads = { left: new FakePart(), right: new FakePart(), gather: new FakePart() };
  const tap = new FakePart();
  const done = [];
  const commands = Object.fromEntries(['split', 'restart', 'demo', 'next', 'open', 'map'].map((name) => [name, () => done.push(name)]));
  return { ...page, pads, tap, done, keys: listen(pads, tap, commands) };
}

test('a form is sent by being submitted, not by a click somewhere in it', () => {
  const { done } = controls();
  const form = new FakePart();
  form.dataset.submit = 'next';
  click(form);
  assert.deepEqual(done, []);
  const event = new Event('submit', { cancelable: true });
  Object.defineProperty(event, 'target', { value: form });
  document.dispatchEvent(event);
  assert.deepEqual([done, event.defaultPrevented], [['next'], true]);
});

test('arrows and letters hold a tilt for as long as they are down', () => {
  const { keys } = controls();
  assert.ok(fire(window, 'keydown', { code: 'ArrowRight' }).defaultPrevented, 'the page does not scroll');
  fire(window, 'keydown', { code: 'KeyA' });
  assert.deepEqual(keys.now, BOTH);
  fire(window, 'keyup', { code: 'KeyA' });
  assert.deepEqual(keys.now, RIGHT);
  fire(window, 'blur');
  assert.deepEqual(keys.now, NONE, 'a window left behind lets go');
});

test('up gathers for as long as it is held, down splits at a tap', () => {
  const { keys, done } = controls();
  fire(window, 'keydown', { code: 'ArrowUp' });
  fire(window, 'keydown', { code: 'ArrowDown' });
  assert.deepEqual(keys.now, GATHER);
  assert.deepEqual(done, ['split']);
});

test('R and P give their command once, and the browser keeps its own shortcuts', () => {
  const { done } = controls();
  fire(window, 'keydown', { code: 'KeyR' });
  fire(window, 'keydown', { code: 'KeyR', repeat: true });
  fire(window, 'keydown', { code: 'KeyR', metaKey: true });
  fire(window, 'keydown', { code: 'KeyP' });
  fire(window, 'keydown', { code: 'KeyZ' });
  fire(window, 'keydown', { code: 'Escape' });
  assert.deepEqual(done, ['restart', 'demo', 'map']);
});

test('thumbs hold the pads, each its own, and buttons give commands', () => {
  const { keys, pads, tap, done } = controls();
  fire(pads.left, 'pointerdown', { pointerId: 1 });
  fire(pads.right, 'pointerdown', { pointerId: 2 });
  assert.deepEqual(keys.now, BOTH);
  fire(pads.right, 'pointercancel', { pointerId: 2 });
  assert.deepEqual(keys.now, LEFT);
  assert.ok(fire(pads.left, 'contextmenu').defaultPrevented, 'a long press opens no menu');
  fire(pads.gather, 'pointerdown', { pointerId: 3 });
  assert.deepEqual(keys.now, { ...LEFT, gather: true }, 'one thumb gathers while the other tilts');
  fire(tap, 'pointerdown', { pointerId: 4 });
  const button = new FakePart();
  button.dataset.command = 'restart';
  click(button);
  click(new FakePart());
  assert.deepEqual(done, ['split', 'restart']);
});

test('the readouts follow the world', () => {
  const { part, root } = fakePage();
  const readouts = new Readouts();
  const world = createWorld(level);
  hold(world, BOTH, 0.25);
  readouts.show(world, { ...BOTH, gather: true }, true, 'tilt');
  assert.equal(part('time').textContent, '0.25 s');
  assert.deepEqual(['berries', 'here', 'home'].map((name) => part(name).textContent), ['0/5', '1', '0']);
  assert.ok(Math.abs(root.values['--charge'] - 0.5) < 1e-9);
  assert.ok(root.classes.has('is-demo'));
  assert.equal(root.dataset.lesson, '', 'no lessons for a demo');
  for (const name of ['left', 'right', 'gather']) assert.ok(part(name).classes.has('is-held'), name);
  readouts.show(worldWith(4, 17), SPLIT, false, 'split');
  assert.equal(root.dataset.lesson, 'split');
  assert.equal(part('here').textContent, '4');
  assert.ok(part('split').classes.has('is-held'));
});

test('news stays for a while and goes', () => {
  const { part } = fakePage();
  const readouts = new Readouts();
  readouts.tell('1 lost, 2 left', 0.1);
  readouts.tell(null, 1);
  assert.deepEqual([part('news').hidden, part('news').textContent], [false, '1 lost, 2 left']);
  readouts.tell(null, 2);
  assert.equal(part('news').hidden, true);
});

test('any touch or key may be the first that wakes the sound', () => {
  fakePage();
  let woken = 0;
  listenForTouch(() => { woken += 1; });
  fire(window, 'keydown', { code: 'KeyX' });
  fire(window, 'pointerup');
  assert.equal(woken, 2);
});
