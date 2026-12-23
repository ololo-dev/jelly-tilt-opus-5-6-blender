import { countStars } from '../rules/stars.js';
import { approach, clamp } from './ease.js';
import { Face } from './face.js';
import { MapLife } from './living/map-life.js';
import { Veil, nearness, paintMap } from './paint-map.js';
import { showTime } from './readouts.js';
import { pointOn } from './trail.js';

/** The land is never drawn narrower than this: a narrow screen shows a part of it and moves along the trail. */
const NARROWEST = 1100;
const SHAPE = 16 / 9;
/** Levels a second that Lummock rolls along the trail, and how fast the mist lifts. */
const ROLLS = 1.9;
const LIFTS = 1.6;
/** The land leans the way it is tilted, like the valley of a level: degrees. */
const LEAN = 1.3;
/** Turns of the body from one level to the next. */
const TURNS = 1.6;

const find = (name) => document.querySelector(`[data-part="${name}"]`);

/** A place on the map: a button on its stone, with the name, the stars and the best time under it. */
function makePlace({ number, name, place: [x, y] }) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'place';
  Object.assign(button.dataset, { command: 'open', level: number });
  button.style.setProperty('--x', `${x}%`);
  button.style.setProperty('--y', `${y}%`);
  button.innerHTML = `<svg class="lock" viewBox="0 0 24 24"><use href="#lock"/></svg><span class="sign">
    <b><i>${number}</i> ${name}</b><span class="earned">${'<svg viewBox="0 0 24 24"><use href="#star"/></svg>'.repeat(3)}</span><small></small></span>`;
  return button;
}

/** What is said of a place: its best time, or what else there is to know. */
export function wordsOf(number, progress) {
  if (!progress.isOpen(number)) return 'Out of reach';
  const best = progress.bestOf(number);
  if (best !== null) return showTime(best);
  return number < progress.opened ? 'Only watched' : 'Not yet home';
}

/** The country with all levels in it: shows how far the player is, and lets Lummock roll from one to another. */
export class WorldMap {
  constructor(levels, progress, art, calm) {
    Object.assign(this, { progress, art, calm, time: 0, isShown: false, lean: 0, wasHeld: 0 });
    this.places = levels.map(({ place }) => place);
    this.root = document.documentElement;
    this.window = find('map');
    this.country = find('country');
    this.ctx = find('map-picture').getContext('2d');
    this.levels = levels;
    this.buttons = levels.map(makePlace);
    this.country.append(...this.buttons);
    this.veil = new Veil();
    this.life = new MapLife(levels, nearness);
    this.face = new Face();
    this.at = progress.here;
    this.goal = progress.here;
    this.lifted = progress.opened;
    /** The level to open when Lummock gets there. */
    this.onArrival = null;
  }

  /** Lummock stands at `from` and rolls on to the level the player is at now. */
  show(from = this.progress.here) {
    this.isShown = true;
    this.at = from;
    this.goal = this.progress.here;
    this.onArrival = null;
    this.root.classList.toggle('is-map', true);
    for (const { region } of this.levels.slice(0, this.progress.opened)) this.art.prepareRegion(region);
    this.refresh();
    this.resize();
  }

  hide() {
    this.isShown = false;
    this.root.classList.toggle('is-map', false);
  }

  /** Writes on every place what is kept of it. */
  refresh() {
    const { progress } = this;
    find('star-count').textContent = `${progress.starCount}/${3 * this.places.length}`;
    this.buttons.forEach((button, i) => {
      const number = i + 1;
      const stars = countStars(progress.starsOf(number));
      button.disabled = !progress.isOpen(number);
      button.dataset.stars = stars;
      button.querySelector('small').textContent = wordsOf(number, progress);
      button.setAttribute('aria-label', `Level ${number}, ${this.levels[i].name}: ${wordsOf(number, progress)}, ${stars} of 3 stars`);
    });
    this.lifted = Math.min(this.lifted, progress.opened);
  }

  resize() {
    const { clientWidth, clientHeight } = this.window;
    const width = Math.max(NARROWEST, clientWidth, clientHeight * SHAPE);
    this.country.style.setProperty('--width', `${width}px`);
    const pixels = Math.min(2, window.devicePixelRatio || 1);
    Object.assign(this.ctx.canvas, { width: Math.round(width * pixels), height: Math.round((width / SHAPE) * pixels) });
    this.#follow();
  }

  /** Brings Lummock into the middle of a screen that is smaller than the land. */
  #follow() {
    const { x, y } = pointOn(this.places, this.at);
    const { clientWidth, clientHeight, scrollWidth, scrollHeight } = this.window;
    this.window.scrollLeft = (x / 100) * scrollWidth - clientWidth / 2;
    this.window.scrollTop = (y / 100) * scrollHeight - clientHeight / 2;
  }

  /** Rolls to a level; `then` is called when it is there. */
  goTo(number, then = null) {
    if (!this.progress.isOpen(number)) return;
    this.goal = number;
    this.onArrival = then;
  }

  /** A tilt key that goes down sends Lummock one place on, or back. */
  #steer({ left, right }) {
    const held = Number(right) - Number(left);
    if (held !== 0 && held !== this.wasHeld) this.goTo(clamp(Math.round(this.goal) + held, 1, this.progress.opened));
    this.wasHeld = held;
  }

  #roll(dt) {
    const way = this.goal - this.at;
    // Far places are reached as soon as near ones.
    const step = Math.sign(way) * Math.min(Math.abs(way), dt * ROLLS * Math.max(1, Math.abs(way)));
    this.at += step;
    if (step !== 0) this.#follow();
    if (step !== 0 || !this.onArrival) return step / Math.max(dt, 1e-6);
    const arrived = this.onArrival;
    this.onArrival = null;
    arrived();
    return 0;
  }

  advance(dt, held) {
    // With less motion the clouds and all that lives here keep still; Lummock still rolls.
    if (!this.calm.on) this.time += dt;
    this.#steer(held);
    const speed = this.#roll(dt);
    this.lifted = Math.min(this.progress.opened, this.lifted + LIFTS * dt);
    this.lean = approach(this.lean, clamp(speed, -1, 1) || this.wasHeld * 0.6, 6, dt);
    this.country.style.setProperty('--lean', `${this.lean * LEAN}deg`);
    const forward = pointOn(this.places, this.at + 0.05).x - pointOn(this.places, this.at - 0.05).x;
    const way = Math.sign(forward) * speed;
    if (!this.calm.on) this.life.advance({ at: pointOn(this.places, this.at), vx: way * 2, lean: this.lean * 0.2, shape: SHAPE }, dt);
    this.face.advance({ finished: false, charge: 0, inAir: false, speed: Math.abs(speed) * 2, vx: way * 2, vy: 0, spin: 0, x: 0, y: 0 }, dt);
  }

  paint() {
    const { places, lifted, time, at, face, goal, progress, life } = this;
    const isRolling = at !== goal;
    paintMap(this.ctx, this.art, this.veil, {
      places,
      lifted,
      time,
      at,
      face,
      life,
      opened: progress.opened,
      roll: at * TURNS * 2 * Math.PI,
      hop: isRolling ? 0.35 * Math.abs(Math.sin(at * 3 * Math.PI)) : 0,
      squash: isRolling ? 0 : 0.05 + 0.025 * Math.sin(time * 2.4),
    });
  }
}
