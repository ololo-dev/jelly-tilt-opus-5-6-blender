import { Choice } from './choice.js';

/** Whether the player wants less motion: as the device asks, until the player chooses in the game. */
export class Calm extends Choice {
  constructor(storage = undefined, asked = window.matchMedia('(prefers-reduced-motion: reduce)')) {
    super('lummock.calm', () => asked.matches, storage);
  }
}
