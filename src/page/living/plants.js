import { chanceAt, between } from '../chance.js';
import { Spring, clamp } from '../ease.js';
import { REGIONS } from '../regions.js';
import { roomIn } from './room.js';

/** The pictures of the heads, in metres from the end of the stem: left, bottom, width, height. As in art/plants.py. */
const HEADS = {
  moonpenny: [-0.16, -0.1, 0.32, 0.3],
  dewbell: [-0.14, -0.24, 0.28, 0.28],
  seedclock: [-0.15, -0.02, 0.3, 0.3],
  reedmace: [-0.08, -0.03, 0.16, 0.42],
  thrift: [-0.14, -0.04, 0.28, 0.2],
  foamcup: [-0.16, -0.03, 0.32, 0.22],
  cottontuft: [-0.12, -0.04, 0.28, 0.3],
  duskspike: [-0.08, -0.04, 0.16, 0.46],
  shyhood: [-0.12, -0.18, 0.24, 0.22],
  plume: [-0.12, -0.03, 0.26, 0.56],
  paperlamp: [-0.13, -0.27, 0.26, 0.3],
  saucer: [-0.2, -0.02, 0.4, 0.18],
};
const HEAD_SIZE = 1.2;
/** Heads grow in patches of one kind, with grass between them: metres. */
const PATCH = 3.1;
const TUFT = [0.16, 0.36];
/** How far a stem follows the pull of a tilted world, and how far a blob presses it down: radians. */
const FOLLOWS = 0.95;
const PRESSED = 1.45;
const FURTHEST = 1.5;
const BREEZE = 0.05;
/** Speed that a full bump gives to a stem, rad/s. */
const SHAKEN = 9;
/** One tuft in so many stands in front of the blobs, and those are low. */
const IN_FRONT = 5;

/** One plant of a region: `i` is its number, from which all that is its own follows; those of a patch are of a kind. */
export function makePlant(region, { x, y, i, patch, hasHead, isFront }) {
  const { plants, grass } = REGIONS[region];
  const kind = plants[Math.floor(plants.length * chanceAt(chanceAt(i, 3) < 0.75 ? patch : i, 4))];
  const height = hasHead ? between(kind.height, i, 5) : between(TUFT, i, 5) * (isFront ? 0.7 : 1);
  return {
    x,
    y,
    height,
    isFront,
    color: hasHead ? kind.stem : grass[i % grass.length],
    head: hasHead ? kind.head : null,
    hangs: hasHead && Boolean(kind.hangs),
    lean: 0.24 * (chanceAt(i, 6) - 0.5),
    phase: 6 * chanceAt(i, 7),
    blades: 4 + Math.floor(3 * chanceAt(i, 8)),
    // A tall stem swings slower than a short one.
    spring: new Spring(95 / (0.35 + height), 6.5),
  };
}

/** What grows on the ground of a level: the same on every visit, for it follows from the level and nothing else. */
export function grow(level, ground) {
  const isFree = roomIn(level, ground);
  const grown = [];
  let x = ground.left + 0.4;
  for (let i = 0; x < ground.right - 0.3; i += 1) {
    const patch = Math.floor(x / PATCH);
    const hasHead = chanceAt(patch, 1) > 0.25 && chanceAt(i, 2) > 0.45;
    const isFront = !hasHead && i % IN_FRONT === 0;
    if (isFree(x)) grown.push(makePlant(level.region, { x, y: ground.heightAt(x), i, patch, hasHead, isFront }));
    x += 0.24 + 0.42 * chanceAt(i, 9);
  }
  return grown;
}

/** How far the blobs press a plant down, and to which side. */
function pressOn({ x, y, height }, places) {
  let press = 0;
  for (const place of places) {
    const away = x - place.x;
    const reach = place.radius + 0.3 * height;
    if (Math.abs(away) >= reach || place.y - place.radius > y + height) continue;
    const side = Math.abs(away) < 0.15 ? Math.sign(place.vx) : Math.sign(away);
    press += side * PRESSED * Math.sqrt(1 - Math.abs(away) / reach);
  }
  return press;
}

/** Moves the plants: they hang with gravity, lie down under a blob and swing back. */
export function sway(plants, { time, tilt, places, shake }, dt) {
  for (const plant of plants) {
    const breeze = BREEZE * Math.sin(time * 1.4 + plant.phase + plant.x * 0.6);
    const rest = plant.lean + breeze + FOLLOWS * tilt + pressOn(plant, places);
    if (shake > 0) plant.spring.push(shake * SHAKEN * (chanceAt(plant.x, time) - 0.5) * 2);
    plant.spring.advance(dt, clamp(rest, -FURTHEST, FURTHEST));
  }
}

/** Adds the blades of a tuft to the path. */
function traceTuft(ctx, { x, y, height, blades, phase, spring }) {
  for (let i = 0; i < blades; i += 1) {
    const share = i / (blades - 1) - 0.5;
    const tall = height * (1 - 0.7 * Math.abs(share)) * (0.85 + 0.15 * Math.sin(phase + i * 2));
    const angle = spring.value + share * 0.9;
    const foot = x + share * 0.12;
    ctx.moveTo(foot, 0.04 - y);
    ctx.quadraticCurveTo(foot + Math.sin(angle * 0.3) * tall * 0.5, -y - tall * 0.55, foot + Math.sin(angle) * tall, -y - Math.cos(angle) * tall);
  }
}

/** All tufts of a colour are one stroke: there are many of them, and a phone has to draw them sixty times a second. */
function paintTufts(ctx, tufts) {
  ctx.lineWidth = 0.034;
  for (const color of new Set(tufts.map((tuft) => tuft.color))) {
    ctx.strokeStyle = color;
    ctx.beginPath();
    for (const tuft of tufts) if (tuft.color === color) traceTuft(ctx, tuft);
    ctx.stroke();
  }
}

function paintFlower(ctx, art, { height, color, head, hangs, lean }, bend, down) {
  const tip = { x: Math.sin(bend) * height, y: -Math.cos(bend) * height };
  ctx.strokeStyle = color;
  ctx.lineWidth = 0.03;
  ctx.beginPath();
  ctx.moveTo(0, 0.05);
  ctx.quadraticCurveTo(Math.sin(bend * 0.25) * height * 0.6, -height * 0.6, tip.x, tip.y);
  // Two leaves low on the stem.
  for (const side of [-1, 1]) {
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(side * 0.1, -height * 0.26, side * 0.17 + tip.x * 0.2, -height * (0.24 + 0.1 * side));
  }
  ctx.translate(tip.x, tip.y);
  if (hangs) {
    const side = lean < 0 ? -1 : 1;
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(side * 0.02, -0.09, side * 0.09, -0.05);
    ctx.stroke();
    ctx.translate(side * 0.09, -0.05);
  } else ctx.stroke();
  ctx.rotate(hangs ? down : bend * 1.15);
  const [left, bottom, width, tall] = HEADS[head].map((size) => size * HEAD_SIZE);
  const image = art.get(head);
  if (image) {
    ctx.drawImage(image, left, -bottom - tall, width, tall);
  } else {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, hangs ? 0.08 : -0.08, 0.09, 0, 7);
    ctx.fill();
  }
}

/** Draws the plants in front of the blobs, or those behind them, in metres. `down` is the angle at which things hang. */
export function paintPlants(ctx, camera, art, plants, { isFront, down, size = 1 }) {
  ctx.save();
  camera.enter(ctx);
  ctx.lineCap = 'round';
  const inView = plants.filter((plant) => plant.isFront === isFront && Math.abs(plant.x - camera.x) < camera.reach + 1);
  paintTufts(ctx, inView.filter(({ head }) => !head));
  for (const plant of inView) {
    if (!plant.head) continue;
    ctx.save();
    ctx.translate(plant.x, -plant.y);
    ctx.scale(size, size);
    paintFlower(ctx, art, plant, clamp(plant.spring.value, -FURTHEST, FURTHEST), down);
    ctx.restore();
  }
  ctx.restore();
}

/** Plants that keep still stand as they grew. */
export function still(plants) {
  for (const { spring, lean } of plants) Object.assign(spring, { value: lean, speed: 0 });
}
