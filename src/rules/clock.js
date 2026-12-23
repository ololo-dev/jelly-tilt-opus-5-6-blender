import { STEP } from './numbers.js';

/** A page that slept longer than this does not have to catch up. */
const LONGEST_NAP = 1;

/** Turns the uneven time between pictures into a whole number of fixed steps. */
export class FixedClock {
  #owed = 0;

  stepsFor(seconds) {
    this.#owed += Math.min(LONGEST_NAP, Math.max(0, seconds));
    // The hair on top keeps an exact 1/60 s from now and then counting as one step.
    const steps = Math.floor(this.#owed / STEP + 1e-9);
    this.#owed = Math.max(0, this.#owed - steps * STEP);
    return steps;
  }
}
