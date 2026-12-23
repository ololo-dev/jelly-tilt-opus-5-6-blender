import { STARS, countStars, starsOf } from '../rules/stars.js';

const KEY = 'lummock.progress';
const NOTHING = { opened: 1, here: 1, stars: {}, best: {} };

/** How far the player has come, kept between visits where the browser allows it. */
export class Progress {
  constructor(levels, storage = globalThis.localStorage) {
    this.levels = levels;
    this.storage = storage;
    this.kept = this.#read();
  }

  #read() {
    try {
      return { ...structuredClone(NOTHING), ...JSON.parse(this.storage.getItem(KEY)) };
    } catch {
      return structuredClone(NOTHING);
    }
  }

  #keep(change) {
    Object.assign(this.kept, change);
    try {
      this.storage.setItem(KEY, JSON.stringify(this.kept));
    } catch {
      // A private window may forbid it; the game goes on without a memory.
    }
  }

  /** The highest level that is open: the one after the last that was finished. */
  get opened() {
    return Math.min(this.kept.opened, this.levels.length);
  }

  /** The level the player was at last. */
  get here() {
    return Math.min(this.kept.here, this.opened);
  }

  isOpen(number) {
    return number <= this.opened;
  }

  starsOf(number) {
    return this.kept.stars[number] ?? {};
  }

  bestOf(number) {
    return this.kept.best[number] ?? null;
  }

  get starCount() {
    return this.levels.reduce((sum, { number }) => sum + countStars(this.starsOf(number)), 0);
  }

  visit(number) {
    this.#keep({ here: number });
  }

  /** A finished level opens the next; stars and times are only for the player's own runs. */
  finish(world, isOwn) {
    const { number } = world.level;
    this.#keep({ opened: Math.max(this.kept.opened, number + 1) });
    if (!isOwn) return;
    const [had, won] = [this.starsOf(number), starsOf(world)];
    const stars = Object.fromEntries(STARS.map((name) => [name, Boolean(had[name] || won[name])]));
    this.#keep({
      stars: { ...this.kept.stars, [number]: stars },
      best: { ...this.kept.best, [number]: Math.min(world.time, this.bestOf(number) ?? Infinity) },
    });
  }

  forget() {
    this.#keep(structuredClone(NOTHING));
  }
}
