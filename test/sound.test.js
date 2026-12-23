/** What is heard: the first touch, the sounds, the two switches and the pause. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { loudnessOf, rollingAt } from '../src/page/sound/noises.js';
import { Sound } from '../src/page/sound/sound.js';
import { heldAt } from '../src/rules/walkthrough.js';
import { createWorld, stepWorld } from '../src/rules/world.js';
import { FakeCard } from './fake-card.js';
import { level, levels, memory } from './helpers.js';

/** Sound on a card that only writes down; `picture` is one picture of a level. */
function listening(storage = memory(), world = createWorld(level)) {
  const card = new FakeCard();
  let opened = 0;
  const sound = new Sound(storage, () => { opened += 1; return card; });
  const picture = (events = [], count = 1) => {
    for (let i = 0; i < count; i += 1) {
      card.go(1 / 60);
      sound.inLevel(world, i === 0 ? events : [], 1 / 60);
    }
  };
  return { card, sound, storage, world, picture, opened: () => opened };
}
/** What started since: the sources that go straight or by a gain into this bus. */
const leadsTo = (node, bus) => node === bus || (node.kind !== 'delay' && node.outputs?.some((next) => leadsTo(next, bus)));
const playing = (card, bus) => card.nodes.filter((node) => node.stopsAt && leadsTo(node, bus));
/** The loudest that the gains behind these sources are asked to be. */
const peakOf = (sources) => Math.max(0, ...sources.flatMap(function gains(node) {
  return [...node.gain.asked.map(([, value]) => value), ...node.outputs.filter(({ kind }) => kind === 'gain' || kind === 'filter').flatMap(gains)];
}));

test('nothing is opened and nothing heard before the first touch', () => {
  const { sound, card, picture, opened } = listening();
  picture([{ type: 'eat', x: 0, y: 0 }], 60);
  sound.onMap();
  sound.rest(true);
  sound.rest(false);
  assert.deepEqual([opened(), card.nodes.length], [0, 0]);
  sound.wake();
  sound.wake();
  picture([], 30);
  assert.equal(opened(), 1);
  assert.ok(playing(card, sound.buses.music).length > 0, 'the music begins with it');
});

test('a device without a sound card plays the game in silence', () => {
  const sound = new Sound(memory(), () => { throw new Error('none'); });
  sound.wake();
  sound.inLevel(createWorld(level), [{ type: 'eat', x: 0, y: 0 }], 0.1);
  sound.toggle('music');
  sound.rest(true);
  assert.equal(sound.card, null);
});

test('a landing is louder the harder it is, rolling follows the speed', () => {
  const speeds = [0.5, 2, 4, 7, 10];
  const rising = (values) => values.every((value, i) => i === 0 || value > values[i - 1]);
  assert.ok(rising(speeds.map(loudnessOf)) && loudnessOf(30) === 1);
  assert.ok(rising(speeds.map((speed) => rollingAt(speed).loudness)) && rising(speeds.map((speed) => rollingAt(speed).frequency)));
  assert.equal(rollingAt(0).loudness, 0);
  const peaks = [2, 5, 10].map((speed) => {
    const { sound, card, world, picture } = listening();
    sound.wake();
    picture([{ type: 'land', speed, blob: world.blobs[0] }]);
    return peakOf(playing(card, sound.buses.sounds));
  });
  assert.ok(rising(peaks) && peaks[0] > 0, String(peaks));
});

test('everything that happens has a sound of its own', () => {
  const place = { x: 0, y: 0, speed: 5 };
  for (const type of ['land', 'bump', 'eat', 'split', 'join', 'lost', 'prick', 'bounce', 'splash', 'open', 'home', 'finish']) {
    const { sound, card, world, picture } = listening();
    sound.wake();
    picture([{ type, ...place, blob: world.blobs[0] }]);
    const count = playing(card, sound.buses.sounds).length;
    assert.ok(count > 0, type);
    picture([{ type, ...place, blob: world.blobs[0] }]);
    assert.ok(playing(card, sound.buses.sounds).length <= count, `${type} does not stutter`);
  }
});

test('each star that was won has its own note', () => {
  const { sound, card, picture } = listening();
  sound.wake();
  picture();
  const count = (won) => {
    const before = new Set(card.nodes);
    sound.noises.stars(won, 1);
    return [...new Set(card.nodes.filter((node) => !before.has(node) && node.kind === 'oscillator').map(({ startsAt }) => startsAt))].length;
  };
  assert.deepEqual([count([true, true, true]), count([true, false, true]), count([false, false, false])], [3, 2, 0]);
});

test('the music goes with the place: the map, then the region of the level', () => {
  const { sound, card, picture } = listening(memory(), createWorld(levels[7]));
  sound.wake();
  card.go(0.01);
  sound.onMap();
  assert.equal(sound.conductor.score.for, 'map');
  picture([], 90);
  assert.equal(sound.conductor.score.for, 'heath');
});

test('music and sounds are turned off separately, and stay off', () => {
  const { sound, card, storage, picture } = listening();
  sound.wake();
  const { music, sounds } = sound.buses;
  picture([], 60);
  sound.toggle('music');
  assert.deepEqual([music.gain.value, sounds.gain.value > 0], [0, true]);
  card.go(5);
  picture([], 60);
  assert.equal(playing(card, music).length, 0, 'no work for what nobody hears');
  sound.toggle('sounds');
  assert.equal(sounds.gain.value, 0);
  const again = listening(storage);
  again.sound.wake();
  assert.deepEqual([again.sound.buses.music.gain.value, again.sound.buses.sounds.gain.value], [0, 0], 'still silent at the next visit');
  again.sound.toggle('music');
  again.picture([], 60);
  assert.ok(playing(again.card, again.sound.buses.music).length > 0);
});

test('a pause stops the time of the music, and it goes on from the same moment', async () => {
  const { sound, card, picture } = listening();
  sound.wake();
  picture([], 100);
  const { reached } = sound.conductor;
  sound.rest(true, true);
  assert.equal(card.state, 'suspended');
  const { currentTime } = card;
  sound.wake();
  picture([], 300);
  assert.deepEqual([card.state, card.currentTime, sound.conductor.reached], ['suspended', currentTime, reached], 'a touch does not wake it');
  sound.rest(false);
  assert.equal(card.state, 'running');
  picture();
  assert.ok(sound.conductor.reached - reached < 0.2);
  sound.rest(true);
  assert.equal(card.state, 'running', 'a moment to fade in');
  await new Promise((done) => { setTimeout(done, 90); });
  assert.equal(card.state, 'suspended');
});

test('a whole level is heard without a fault, and the tune follows it', () => {
  const { sound, card, world } = listening(memory(), createWorld(levels[1]));
  sound.wake();
  const heard = new Set();
  let events = [];
  while (!world.finished) {
    events.push(...stepWorld(world, heldAt(levels[1].walkthrough, world.step)));
    if (world.step % 4 !== 0 && !world.finished) continue;
    card.go(1 / 30);
    sound.inLevel(world, events, 1 / 30);
    heard.add(Object.entries(sound.conductor.levels).filter(([, loud]) => loud > 0).map(([voice]) => voice).join());
    events = [];
    assert.ok(card.nodes.filter(({ stopsAt }) => stopsAt).length < 80, 'what has sounded is let go');
  }
  assert.ok(heard.size >= 5, [...heard].join(' / '));
});
