import { motionOf } from './body.js';
import { Gathering, eat, isOnGround, moveCrowd, singleAt, sizeOf, splitCrowd, throwCrowd } from './crowd.js';
import { Ground } from './ground.js';
import {
  FLAG_HEIGHT, FLAG_REACH, FULL_BUMP_SPEED, FULL_CHARGE_TIME, GRAVITY, LOST_BELOW, MAX_TILT, SINGLE_RADIUS, STEP,
  STEPS_PER_SECOND, TILT_SPEED,
} from './numbers.js';
import { makeThings } from './things/index.js';
import { length, sinCos } from './trig.js';

const SETTLING_STEPS = 2 * STEPS_PER_SECOND;

/** What the player can hold down. A split happens at the step its key goes down. */
export const NOTHING_HELD = Object.freeze({ left: false, right: false, split: false, gather: false });

const isAnyHeld = (held) => held.left || held.right || held.split || held.gather;

/** The state a level starts in, with the blob already at rest under its own weight. */
function freshState(level) {
  const ground = new Ground(level);
  const world = {
    level,
    ground,
    blobs: [singleAt(0, level.start, ground.heightAt(level.start) + SINGLE_RADIUS)],
    born: 1,
    berries: level.berries.map(([x, y]) => ({ x, y, eaten: false })),
    doors: (level.doors ?? []).map(({ plate, needs }) => ({ plate, needs, load: 0, open: false })),
    things: makeThings(level, ground),
    gathering: new Gathering(),
    splitHeld: false,
    tilt: 0,
    charging: 0,
    startedAt: null,
    step: 0,
    time: 0,
    bumps: 0,
    eaten: 0,
    arrived: 0,
    lost: 0,
    finished: false,
  };
  for (let i = 0; i < SETTLING_STEPS; i += 1) moveBlobs(world);
  for (const { body } of world.blobs) {
    body.vx.fill(0);
    body.vy.fill(0);
  }
  return world;
}

export const createWorld = freshState;

/** How full the bump is, from 0 to 1. */
export const chargeOf = (world) => Math.min(1, (world.charging * STEP) / FULL_CHARGE_TIME);

/** Straight up against gravity, in the level's own frame. */
function upOf(world) {
  const { sin, cos } = sinCos(world.tilt);
  return { x: -sin, y: cos };
}

function swing(world, held) {
  const target = (Number(held.right) - Number(held.left)) * MAX_TILT;
  const reach = TILT_SPEED * STEP;
  world.tilt += Math.min(reach, Math.max(-reach, target - world.tilt));
}

/** Charges while both tilt keys are held; when one is let go, bumps. */
function chargeOrBump(world, held) {
  if (held.left && held.right) {
    world.charging += 1;
    return [];
  }
  const speed = chargeOf(world) * FULL_BUMP_SPEED;
  world.charging = 0;
  if (speed === 0) return [];
  const thrown = throwCrowd(world.blobs, upOf(world), speed);
  if (thrown.length > 0) world.bumps += 1;
  return [{ type: 'bump', speed, blobs: thrown }];
}

function splitOrGather(world, held) {
  const splits = held.split && !world.splitHeld;
  world.splitHeld = held.split;
  if (splits && world.blobs.some(({ body }) => body.size > 1)) {
    const parents = world.blobs.filter(({ body }) => body.size > 1).map(({ body }) => motionOf(body));
    world.blobs = splitCrowd(world.blobs, () => world.born++);
    return parents.map(({ x, y }) => ({ type: 'split', x, y }));
  }
  const joined = held.gather ? world.gathering.join(world.blobs) : null;
  return joined ? [{ type: 'join', blob: joined }] : [];
}

function moveBlobs(world) {
  const up = upOf(world);
  const gravity = { x: -up.x * GRAVITY, y: -up.y * GRAVITY };
  return moveCrowd(world.blobs, { ground: world.ground, gravity, things: world.things }, up).map((landing) => ({ type: 'land', ...landing }));
}

const meetThings = (world) => world.things.flatMap((thing) => thing.meet?.(world) ?? []);

function eatBerries(world) {
  const meals = eat(world.blobs, world.berries);
  world.eaten += meals.length;
  return meals.map(([blob, { x, y }]) => ({ type: 'eat', blob, x, y }));
}

/** A weigh-stone feels only the heaviest single blob on it; heavy enough, it opens its door for good. */
function weigh(world) {
  const events = [];
  world.doors.forEach((door, i) => {
    if (door.open) return;
    const [from, to] = door.plate;
    const onPlate = world.blobs.filter((blob) => {
      const { x } = motionOf(blob.body);
      return isOnGround(blob) && x >= from && x <= to;
    });
    door.load = Math.max(0, ...onPlate.map(({ body }) => body.size));
    if (door.load < door.needs) return;
    door.open = true;
    world.ground.open(i);
    events.push({ type: 'open', door: i });
  });
  return events;
}

/** The flag is a pole standing on the ground: how far the point is from it. */
export function distanceToFlag(world, { x, y }) {
  const foot = world.ground.heightAt(world.level.flag);
  const nearestY = Math.min(foot + FLAG_HEIGHT, Math.max(foot, y));
  return length(x - world.level.flag, y - nearestY);
}

/** Takes the blobs for which `gone` holds out of the level, and gives them back. */
function takeOut(world, gone) {
  const taken = world.blobs.filter(gone);
  if (taken.length > 0) world.blobs = world.blobs.filter((blob) => !taken.includes(blob));
  return taken;
}

function countLeavers(world) {
  const home = takeOut(world, ({ body }) => distanceToFlag(world, motionOf(body)) <= FLAG_REACH);
  const lost = takeOut(world, ({ body }) => motionOf(body).y < world.ground.lowest - LOST_BELOW);
  world.arrived += sizeOf(home);
  world.lost += sizeOf(lost);
  return [
    ...home.map((blob) => ({ type: 'home', blob })),
    ...lost.map((blob) => ({ type: 'lost', blob, left: sizeOf(world.blobs) })),
  ];
}

/** With no blob left the level is finished; if none came home, it starts over. */
function endOrStartOver(world) {
  if (world.finished || world.blobs.length > 0) return [];
  if (world.arrived === 0) {
    Object.assign(world, freshState(world.level));
    return [{ type: 'over' }];
  }
  world.finished = true;
  return [{ type: 'finish', time: world.time }];
}

function keepTime(world, held) {
  if (world.startedAt === null && isAnyHeld(held)) world.startedAt = world.step;
  world.step += 1;
  if (world.startedAt !== null && !world.finished) world.time = (world.step - world.startedAt) * STEP;
}

/**
 * Moves the world one fixed step with the given keys held, and returns what
 * happened, in order. After the finish the keys do nothing.
 */
export function stepWorld(world, held) {
  const keys = world.finished ? NOTHING_HELD : held;
  keepTime(world, keys);
  swing(world, keys);
  for (const thing of world.things) thing.advance?.(world.tilt);
  return [
    ...chargeOrBump(world, keys),
    ...splitOrGather(world, keys),
    ...moveBlobs(world),
    ...meetThings(world),
    ...eatBerries(world),
    ...weigh(world),
    ...countLeavers(world),
    ...endOrStartOver(world),
  ];
}
