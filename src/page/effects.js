import { FULL_BUMP_SPEED, GRAVITY } from '../rules/numbers.js';

const DUST = ['#f3ead2', '#d9dfc0', '#b9c9a4'];
const PETALS = ['#f2b632', '#f7ead0', '#e8573a', '#2f6f68'];
const CRUMBS = ['#4d6b3c', '#6d8a4a', '#3a4a3c'];
const JUICE = ['#5546a6', '#7b6bd0', '#cfc6f5'];
const JELLY = ['#ea5530', '#ff9a63', '#c43c28'];
const GRIT = ['#8fa09a', '#b9c4ba', '#6b7c78'];
const FOAM = ['#e9fbf6', '#a9dfe0', '#58b3bd'];
const HUM_LASTS = 1;
const MOST_BITS = 220;

/** The bits that fly when something happens: dust, turf and petals. */
export class Effects {
  /** `isCalm` leaves out all that flies about, and keeps the numbers. */
  constructor(random = Math.random, isCalm = () => false) {
    this.random = random;
    this.isCalm = isCalm;
    this.bits = [];
    /** Where drum skins were hit, and how long ago. */
    this.hums = [];
  }

  #between(low, high) {
    return low + (high - low) * this.random();
  }

  #throwBits(count, make) {
    if (this.isCalm()) return;
    for (let i = 0; i < count; i += 1) this.bits.push({ age: 0, turn: this.#between(0, 6), ...make() });
    this.bits.splice(0, this.bits.length - MOST_BITS);
  }

  #pick(colors) {
    return colors[Math.floor(this.random() * colors.length)];
  }

  /** Dust pressed out to both sides from under the blob. */
  land(foot, speed) {
    const strength = Math.min(1, speed / FULL_BUMP_SPEED);
    if (strength < 0.15) return;
    this.#throwBits(Math.round(6 + 16 * strength), () => {
      const side = this.random() < 0.5 ? -1 : 1;
      return {
        kind: 'dust',
        x: foot.x + side * this.#between(0.2, 0.5),
        y: foot.y + 0.05,
        vx: side * this.#between(0.6, 3.4) * strength,
        vy: this.#between(0.2, 1.6) * strength,
        size: this.#between(0.06, 0.16),
        life: this.#between(0.35, 0.8),
        fall: 0.12,
        color: this.#pick(DUST),
      };
    });
  }

  /** The bump tears a few crumbs off the ground. */
  bump(foot, speed) {
    this.land(foot, speed);
    this.#throwBits(Math.round(speed * 1.6), () => ({
      kind: 'crumb',
      x: foot.x + this.#between(-0.7, 0.7),
      y: foot.y + 0.04,
      vx: this.#between(-1.2, 1.2),
      vy: this.#between(0.4, 0.75) * speed,
      size: this.#between(0.025, 0.06),
      life: this.#between(0.5, 0.9),
      fall: 1,
      color: this.#pick(CRUMBS),
    }));
  }

  /** Drops that fly from a place to all sides. */
  #spray(count, { x, y }, speed, colors, kind = 'drop') {
    this.#throwBits(count, () => {
      const angle = this.#between(0, 2 * Math.PI);
      const fast = speed * this.#between(0.35, 1);
      return {
        kind,
        x: x + Math.cos(angle) * 0.15,
        y: y + Math.sin(angle) * 0.15,
        vx: Math.cos(angle) * fast,
        vy: Math.sin(angle) * fast + 1,
        size: this.#between(0.04, 0.1),
        life: this.#between(0.35, 0.8),
        fall: 0.8,
        color: this.#pick(colors),
      };
    });
  }

  eat(place) {
    this.#spray(14, place, 3.2, JUICE);
  }

  split(place) {
    this.#spray(26, place, 6, JELLY);
  }

  join(place) {
    this.#spray(9, place, 2.6, JELLY);
  }

  /** A door of stone grinds up: dust along its foot. */
  open(foot) {
    this.land(foot, 7);
    this.#spray(20, foot, 3, GRIT);
  }

  /** A number that rises and fades. */
  #count(text, { x, y }) {
    const vy = this.isCalm() ? 0 : 1.6;
    this.bits.push({ kind: 'count', text, x, y, vx: 0, vy, size: 0.42, life: 1.6, fall: 0, color: '#12302d', age: 0, turn: 0 });
  }

  bounce(place) {
    this.hums.push({ x: place.x, age: 0 });
    this.land(place, 6);
  }

  /** A single is lost to the thorns. */
  prick(place) {
    this.#spray(20, place, 5, JELLY);
    this.#count('−1', { x: place.x, y: place.y + 1.2 });
  }

  /** Drops leap up from where something falls into the water. */
  splash({ x, y, speed }) {
    this.#throwBits(Math.round(4 + 5 * Math.min(6, speed)), () => ({
      kind: 'drop',
      x: x + this.#between(-0.5, 0.5),
      y: y + 0.05,
      vx: this.#between(-1.6, 1.6),
      vy: this.#between(0.4, 1) * (1.4 + 0.75 * speed),
      size: this.#between(0.035, 0.09),
      life: this.#between(0.4, 0.9),
      fall: 1,
      color: this.#pick(FOAM),
    }));
  }

  /** `size` singles came home: petals from the flag, and the number itself. */
  home(top, size) {
    this.#throwBits(Math.min(70, 26 + 8 * size), () => ({
      kind: 'petal',
      x: top.x + this.#between(-0.3, 0.3),
      y: top.y,
      vx: this.#between(-4, 4),
      vy: this.#between(1.5, 6.5),
      size: this.#between(0.05, 0.11),
      life: this.#between(1.6, 3.2),
      fall: 0.32,
      color: this.#pick(PETALS),
    }));
    this.#count(`+${size}`, { x: top.x, y: top.y + 0.5 });
  }

  advance(dt, tilt) {
    const pullX = Math.sin(tilt) * GRAVITY;
    const pullY = -Math.cos(tilt) * GRAVITY;
    const drag = Math.exp(-1.6 * dt);
    for (const bit of this.bits) {
      bit.age += dt;
      bit.turn += dt * 5;
      bit.vx = (bit.vx + pullX * bit.fall * dt) * drag;
      bit.vy = (bit.vy + pullY * bit.fall * dt) * drag;
      bit.x += bit.vx * dt;
      bit.y += bit.vy * dt;
    }
    this.bits = this.bits.filter((bit) => bit.age < bit.life);
    for (const hum of this.hums) hum.age += dt;
    this.hums = this.hums.filter(({ age }) => age < HUM_LASTS);
  }
}
