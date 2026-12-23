import { loadLevels } from '../levels/load.js';
import { Art } from './art.js';
import { Board } from './board.js';
import { Calm } from './calm.js';
import { listen, listenForTouch } from './input.js';
import { Progress } from './progress.js';
import { Readouts } from './readouts.js';
import { Session } from './session.js';
import { Sound } from './sound/sound.js';
import { Stage } from './stage.js';
import { Tables } from './tables.js';
import { WorldMap } from './world-map.js';

const levels = await loadLevels(async (name) => (await fetch(`src/levels/${name}`)).json());
/** The address may name a level, as in #2; without one the map opens. */
const first = levels[Number(window.location.hash.slice(1)) - 1];

const calm = new Calm();
const art = new Art();
const stage = new Stage(document.querySelector('canvas'), art, calm);
const readouts = new Readouts();
const progress = new Progress(levels);
const map = new WorldMap(levels, progress, art, calm);
const board = new Board(levels, new Tables());
const sound = new Sound();
const session = new Session(levels, first, { stage, readouts, art, map, progress, board, calm, sound });
const keys = listen(readouts.pads, readouts.split, session.commands);

listenForTouch(() => sound.wake());

let last = null;

function drawNext(now) {
  const seconds = last === null ? 0 : (now - last) / 1000;
  last = now;
  session.advance(seconds, keys.now);
  requestAnimationFrame(drawNext);
}

document.addEventListener('visibilitychange', () => {
  // The time out of sight is not made up for.
  last = null;
  session.hide(document.hidden);
});
window.addEventListener('resize', () => {
  stage.resize();
  map.resize();
});
requestAnimationFrame(drawNext);
