import { createBody, motionOf, moveBody, swell, throwBody } from './body.js';
import { areTouching, pushApart, reaches } from './contact.js';
import { BERRY_RADIUS, STEP } from './numbers.js';
import { burst, grown, joined } from './reshape.js';

/** The springs are stiff: each step of the world is taken in this many parts. */
const PARTS = 4;
/** A contact counts as ground when it holds the blob up at least this much. */
const GROUND_NORMAL = 0.35;
/** The blob ripples as it rolls: ground lost for this few steps is still ground. */
const GRACE_STEPS = 5;
/** Blobs this near each other touch, in metres. */
const TOUCH = 0.04;
/** Steps between two joins, so that one can see them run together. */
const STEPS_BETWEEN_JOINS = 7;

/** A blob in the level: its body, a name that stays the same, and its hold on the ground. */
export const makeBlob = (id, body) => ({ id, body, stepsInAir: 0, isAfloat: false, prickedAt: -Infinity });
export const singleAt = (id, x, y) => makeBlob(id, createBody(x, y));

export const sizeOf = (blobs) => blobs.reduce((sum, { body }) => sum + body.size, 0);
export const isOnGround = (blob) => blob.stepsInAir <= GRACE_STEPS;
/** On the ground or on water: a bump throws it. */
export const isHeldUp = (blob) => isOnGround(blob) || blob.isAfloat;

const pairsOf = (blobs) => blobs.flatMap((a, i) => blobs.slice(i + 1).map((b) => [a, b]));

/**
 * Moves all blobs one step in their surroundings ({ground, gravity, things});
 * gravity pulls against `up`. Returns the
 * landings: each blob that met the ground after a flight, and how fast it fell.
 */
export function moveCrowd(blobs, surroundings, up) {
  const standing = new Set();
  const falls = new Map(blobs.map((blob) => {
    const { vx, vy } = motionOf(blob.body);
    return [blob, -(vx * up.x + vy * up.y)];
  }));
  const pairs = pairsOf(blobs);
  const holdsUp = (nx, ny) => nx * up.x + ny * up.y > GROUND_NORMAL;
  for (let part = 0; part < PARTS; part += 1) {
    for (const blob of blobs) {
      const resting = blob.stepsInAir === 0;
      moveBody(blob.body, surroundings, resting, STEP / PARTS, (nx, ny) => {
        if (holdsUp(nx, ny)) standing.add(blob);
      });
    }
    for (const [a, b] of pairs) {
      // Standing on a blob that stands on the ground is standing on the ground.
      pushApart(a.body, b.body, (nx, ny) => {
        if (holdsUp(nx, ny) && b.stepsInAir === 0) standing.add(a);
        if (holdsUp(-nx, -ny) && a.stepsInAir === 0) standing.add(b);
      });
    }
  }
  const landings = [];
  for (const blob of blobs) {
    swell(blob.body, STEP);
    blob.isAfloat = false;
    if (standing.has(blob) && !isOnGround(blob)) landings.push({ blob, speed: Math.max(0, falls.get(blob)) });
    blob.stepsInAir = standing.has(blob) ? 0 : blob.stepsInAir + 1;
  }
  return landings;
}

/** Throws every blob that the ground or water holds up at `speed`; returns those thrown. */
export function throwCrowd(blobs, up, speed) {
  const thrown = blobs.filter(isHeldUp);
  for (const blob of thrown) {
    throwBody(blob.body, up, speed);
    blob.stepsInAir = GRACE_STEPS + 1;
  }
  return thrown;
}

/** Feeds each berry that is touched to one blob that touches it; returns [blob, berry] pairs. */
export function eat(blobs, berries) {
  const meals = [];
  for (const berry of berries) {
    const eater = berry.eaten ? undefined : blobs.find(({ body }) => reaches(body, berry.x, berry.y, BERRY_RADIUS));
    if (!eater) continue;
    berry.eaten = true;
    eater.body = grown(eater.body);
    meals.push([eater, berry]);
  }
  return meals;
}

/** Bursts every blob into singles. `nextId()` names the new ones; the first keeps the old name. */
export function splitCrowd(blobs, nextId) {
  return blobs.flatMap((blob) => {
    if (blob.body.size === 1) return [blob];
    return burst(blob.body).map((body, i) => ({ ...makeBlob(i === 0 ? blob.id : nextId(), body), stepsInAir: blob.stepsInAir }));
  });
}

/** Joins, at most one pair at a time, blobs that touch while the player gathers. */
export class Gathering {
  #pause = 0;

  /** Returns the blob a pair became, or null. Changes the list `blobs` in place. */
  join(blobs) {
    this.#pause -= 1;
    if (this.#pause > 0) return null;
    const pair = pairsOf(blobs).find(([a, b]) => areTouching(a.body, b.body, TOUCH));
    if (!pair) return null;
    const [kept, taken] = pair[0].body.size >= pair[1].body.size ? pair : [pair[1], pair[0]];
    kept.body = joined(kept.body, taken.body);
    kept.stepsInAir = Math.min(kept.stepsInAir, taken.stepsInAir);
    blobs.splice(blobs.indexOf(taken), 1);
    this.#pause = STEPS_BETWEEN_JOINS;
    return kept;
  }
}
