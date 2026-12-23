import { motionOf, radiusOf } from '../rules/body.js';
import { isHeldUp } from '../rules/crowd.js';
import { FLAG_HEIGHT, FULL_BUMP_SPEED } from '../rules/numbers.js';
import { chargeOf } from '../rules/world.js';
import { Camera, focusOf } from './camera.js';
import { approach } from './ease.js';
import { Effects } from './effects.js';
import { Face } from './face.js';
import { Living } from './living/index.js';
import { paintBits, paintBlob } from './paint-blob.js';
import {
  paintDistance, paintFlag, paintGround, paintHollows, paintScenery, paintShadow, paintSky,
} from './paint-land.js';
import { paintPull } from './paint-pull.js';
import { REGIONS } from './regions.js';
import { paintThings } from './things/index.js';
import { paintBerries, paintDoors, paintMarkers, paintWeighStones } from './paint-things.js';

/** Sharper than this costs a phone more than the eye gets back. */
const MOST_PIXELS = 2;
const DOOR_RATE = 3;
/** Room over a blob, in metres from its middle, that makes it duck. */
const LOW = 1.25;
/** A landing at this speed is felt in the face, m/s. */
const HARD = 4.5;

/** How far the ring has turned since the start, clockwise as on the screen. */
function rollOf(body, { x, y }) {
  return Math.atan2(x - body.x[0], y - body.y[0]);
}

/** The ground right under a place, and its slope there; null over a pit. */
function footUnder(ground, { x }) {
  const y = ground.heightAt(x);
  if (y === null) return null;
  const rise = (ground.heightAt(x + 0.1) ?? y) - (ground.heightAt(x - 0.1) ?? y);
  return { x, y, slope: Math.abs(rise) < 0.2 ? Math.atan(rise / 0.2) : 0 };
}

const isUnderRock = (rocks, { x, y }) => rocks.some(({ corners }) => {
  const above = corners.filter((corner) => corner.y > y);
  return above.length > 1 && Math.min(...corners.map((corner) => corner.x)) < x && Math.max(...corners.map((corner) => corner.x)) > x
    && Math.min(...above.map((corner) => corner.y)) - y < LOW;
});

const flagTop = ({ level, ground }) => ({ x: level.flag, y: ground.heightAt(level.flag) + FLAG_HEIGHT });

/** Everything the player sees of a world: camera, feelings, effects, painting. */
export class Stage {
  /** `calm` says whether less motion is wanted; it may change at any moment. */
  constructor(canvas, art, calm) {
    this.canvas = canvas;
    this.calm = calm;
    this.ctx = canvas.getContext('2d');
    this.art = art;
    this.time = 0;
  }

  /** Sets the stage for a new start. */
  reset(world) {
    this.#look(world);
    this.camera = new Camera(this.focus, world.ground);
    this.faces = new Map();
    this.effects = new Effects(Math.random, () => this.calm.on);
    this.living = new Living(world.level, world.ground);
    this.lifts = world.doors.map(() => 0);
    this.resize();
  }

  resize() {
    const { clientWidth, clientHeight } = this.canvas;
    this.pixels = Math.min(MOST_PIXELS, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(clientWidth * this.pixels);
    this.canvas.height = Math.round(clientHeight * this.pixels);
    this.camera.resize(clientWidth, clientHeight);
  }

  /** Takes in where every blob is. With none left the eye stays where the last one was. */
  #look(world) {
    this.seen = world.blobs.map((blob) => ({ blob, motion: motionOf(blob.body) }));
    this.places = this.seen.map(({ blob, motion: { x, y, vx } }) => ({ x, y, vx, radius: radiusOf(blob.body.size) }));
    if (this.seen.length > 0) this.focus = focusOf(this.seen.map(({ motion }) => motion));
    else this.focus = { ...this.focus, vx: 0 };
  }

  #reactions(world) {
    const { effects } = this;
    const footOf = ({ body }) => footUnder(world.ground, motionOf(body));
    const onFoot = (blob, react) => {
      const foot = footOf(blob);
      if (foot) react(foot);
    };
    const feel = ({ id }, name) => this.#faceOf(id).feel(name);
    return {
      land: ({ blob, speed }) => {
        onFoot(blob, (foot) => effects.land(foot, speed));
        if (speed > HARD) feel(blob, 'flat');
      },
      bump: ({ blobs, speed }) => {
        this.#jolt(speed / FULL_BUMP_SPEED);
        for (const blob of blobs) onFoot(blob, (foot) => effects.bump(foot, speed));
      },
      eat: (place) => {
        effects.eat(place);
        this.#nearestFace(place)?.feel('yum');
      },
      split: (place) => {
        effects.split(place);
        this.startled = true;
      },
      bounce: (place) => effects.bounce(place),
      splash: (place) => effects.splash(place),
      prick: ({ blob, x, y }) => {
        effects.prick({ x, y });
        feel(blob, 'hurt');
      },
      join: ({ blob }) => {
        effects.join(motionOf(blob.body));
        feel(blob, 'cosy');
      },
      open: ({ door }) => {
        const [x, y] = world.level.doors[door].shape[0];
        effects.open({ x, y });
        this.#jolt(0.5);
      },
      home: ({ blob }) => effects.home(flagTop(world), blob.body.size),
      over: () => this.reset(world),
    };
  }

  /** The world jolts, and all that lives on it feels it. */
  #jolt(share) {
    this.shake = share;
    if (!this.calm.on) this.camera.bump(share);
  }

  #faceOf(id) {
    if (!this.faces.has(id)) this.faces.set(id, new Face(id));
    return this.faces.get(id);
  }

  #nearestFace({ x, y }) {
    const distance = ({ motion }) => Math.hypot(motion.x - x, motion.y - y);
    const nearest = this.seen.toSorted((a, b) => distance(a) - distance(b))[0];
    return nearest && this.#faceOf(nearest.blob.id);
  }

  /** What a blob at rest might look at: berries, creatures and other blobs. */
  #sightsFor(world, blob) {
    return [
      ...world.berries.filter(({ eaten }) => !eaten),
      ...this.living.creatures,
      ...this.seen.filter((other) => other.blob !== blob).map(({ motion }) => motion),
    ];
  }

  #advanceFaces(world, dt) {
    const charge = chargeOf(world);
    const faces = new Map();
    for (const { blob, motion } of this.seen) {
      if (this.startled && !this.faces.has(blob.id)) this.#faceOf(blob.id).feel('startled');
      const face = this.#faceOf(blob.id);
      const speed = Math.hypot(motion.vx, motion.vy);
      face.advance({
        ...motion,
        speed,
        charge,
        inAir: !isHeldUp(blob),
        squeezed: isUnderRock(world.ground.rocks, motion),
        finished: this.#isNearFlag(world, motion),
        sights: speed < 1.2 ? this.#sightsFor(world, blob) : [],
      }, dt);
      if (this.calm.on) face.settle();
      faces.set(blob.id, face);
    }
    this.faces = faces;
    this.startled = false;
  }

  #isNearFlag(world, { x }) {
    return Math.abs(x - world.level.flag) < 3.5;
  }

  /** Moves everything that is only for the eye by `dt` seconds. */
  advance(world, events, dt) {
    this.time += dt;
    this.#look(world);
    this.shake = 0;
    const isCalm = this.calm.on;
    const reactions = this.#reactions(world);
    for (const event of events) reactions[event.type]?.(event);
    // Drawn upright, the picture neither leans nor sinks under a bump.
    if (isCalm) this.camera.follow(this.focus, 0, 0, dt);
    else this.camera.follow(this.focus, world.tilt, chargeOf(world), dt);
    this.effects.advance(dt, world.tilt);
    this.lifts = world.doors.map(({ open }, i) => approach(this.lifts[i], Number(open), DOOR_RATE, dt));
    this.#advanceFaces(world, dt);
    if (isCalm) this.living.keepStill();
    else this.living.advance({ tilt: world.tilt, places: this.places, shake: this.shake }, dt);
  }

  #paintBlobs(world, gathering) {
    const charge = chargeOf(world);
    for (const { blob: { id, body }, motion } of this.seen) {
      const look = { body, face: this.faces.get(id), roll: rollOf(body, motion), charge, gathering };
      paintBlob(this.ctx, this.camera, this.art, look);
    }
  }

  #paintShadows({ ground }) {
    for (const { blob: { body }, motion } of this.seen) {
      const foot = footUnder(ground, motion);
      const radius = radiusOf(body.size);
      if (foot) paintShadow(this.ctx, this.camera, foot, motion.y - foot.y - radius, radius);
    }
  }

  /** What the painters of the things may look at. */
  #viewOf(ground) {
    return { art: this.art, ground, time: this.time, places: this.places, hums: this.effects.hums };
  }

  paint(world, gathering) {
    const { ctx, camera, art, living } = this;
    // What only sways for the eye stands still for those who asked for it.
    const time = this.calm.on ? 0 : this.time;
    const { level, ground, doors, berries, things } = world;
    ctx.setTransform(this.pixels, 0, 0, this.pixels, 0, 0);
    paintSky(ctx, camera, level.sky, REGIONS[level.region].sun);
    paintDistance(ctx, camera, art, level.region);
    paintHollows(ctx, camera, ground);
    paintScenery(ctx, camera, art, level, ground, time);
    living.paintBehind(ctx, camera, art);
    paintFlag(ctx, camera, art, level, ground, time);
    paintDoors(ctx, camera, art, level.doors ?? [], this.lifts);
    const view = this.#viewOf(ground);
    paintThings(ctx, camera, 'behind', things, view);
    paintBerries(ctx, camera, art, berries, time);
    this.#paintBlobs(world, gathering);
    paintThings(ctx, camera, 'over', things, view);
    paintGround(ctx, camera, art, level, ground);
    living.paintInFront(ctx, camera, art);
    paintThings(ctx, camera, 'onGround', things, view);
    paintWeighStones(ctx, camera, art, doors, ground);
    this.#paintShadows(world);
    paintBits(ctx, camera, this.effects.bits);
    if (this.calm.on) paintPull(ctx, camera, world.tilt, this.places);
    paintMarkers(ctx, camera, this.seen.map(({ motion }) => motion));
  }
}
