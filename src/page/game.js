import { FixedClock } from '../rules/clock.js';
import { Recorder } from '../rules/recording.js';
import { heldAt } from '../rules/walkthrough.js';
import { NOTHING_HELD, createWorld, stepWorld } from '../rules/world.js';

/** One sitting at one level: the world, its clock, and who holds the keys. */
export class Game {
  constructor(level) {
    this.open(level);
  }

  /** Opens a level, played by the player, or by itself from a recording: the walkthrough, or a run of someone's. */
  open(level, demo = false, recording = level.walkthrough) {
    this.level = level;
    this.demo = demo;
    /** Whether the player has held the keys all the way from the start. */
    this.isOwn = !demo;
    this.played = recording;
    this.#begin();
    this.held = NOTHING_HELD;
    this.splitWanted = false;
  }

  #begin() {
    this.world = createWorld(this.level);
    this.clock = new FixedClock();
    this.recorder = new Recorder();
  }

  /** Starts again with the player at the keys. */
  restart() {
    this.open(this.level);
  }

  /** Turns demo mode on, from the start of the level, or off where it is. */
  toggleDemo() {
    if (this.demo && !this.world.finished) this.demo = false;
    else this.open(this.level, true);
  }

  /** Splits at the next step, however short the tap was. */
  split() {
    this.splitWanted = true;
  }

  #heldNow(playerHeld) {
    if (this.world.finished) return NOTHING_HELD;
    if (this.demo) return heldAt(this.played, this.world.step);
    const held = { ...playerHeld, split: this.splitWanted };
    this.splitWanted = false;
    return held;
  }

  /** Moves the world by the time gone; returns what happened in it. */
  advance(seconds, playerHeld) {
    const { left, right, gather } = playerHeld;
    if (!this.world.finished && (left || right || gather || this.splitWanted)) this.demo = false;
    // The first key begins the level: a recording holds no waiting.
    const isWaiting = !this.demo && this.isOwn && this.world.startedAt === null;
    if (isWaiting && this.world.step > 0 && (left || right || gather || this.splitWanted)) this.#begin();
    const events = [];
    for (let steps = this.clock.stepsFor(seconds); steps > 0; steps -= 1) {
      this.held = this.#heldNow(playerHeld);
      this.recorder.note(this.world.step, this.held);
      events.push(...stepWorld(this.world, this.held));
      if (events.at(-1)?.type === 'over') this.recorder = new Recorder();
    }
    return events;
  }
}
