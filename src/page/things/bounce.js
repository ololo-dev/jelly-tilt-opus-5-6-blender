import { COLORS } from '../colors.js';

const BAND = 0.2;
/** How far the skin stands out where nothing presses on it, m. */
const BULGE = 0.15;
const LACE = 0.42;
const HUM_LASTS = 0.9;

/** The skin gives way under a blob that lies on it. */
function pressedAt(x, y, places) {
  return places.reduce((most, place) => {
    const near = Math.max(0, 1 - Math.max(0, place.y - place.radius - y) / 0.4);
    return Math.max(most, near * Math.exp(-(((x - place.x) / place.radius) ** 2) * 1.6));
  }, 0);
}

/** After a throw the skin hums, most where it was hit. */
function humAt(x, hums) {
  return hums.reduce((sum, { x: at, age }) => {
    const left = Math.max(0, 1 - age / HUM_LASTS);
    return sum + 0.16 * left * left * Math.cos(age * 42) * Math.exp(-(((x - at) / 1.3) ** 2));
  }, 0);
}

function skinLine({ from, to }, { ground, places, hums }) {
  const count = Math.ceil((to - from) / 0.12);
  return Array.from({ length: count + 1 }, (_, i) => {
    const x = from + ((to - from) * i) / count;
    const y = ground.heightAt(x);
    const round = Math.sin((Math.PI * i) / count) ** 0.5;
    return { x, y: -(y + round * (BULGE * (1 - pressedAt(x, y, places)) + humAt(x, hums))), foot: -y };
  });
}

const follow = (ctx, points) => points.forEach(({ x, y }, i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));

/** Cords that hold the skin down in the earth, in a zigzag. */
function paintLaces(ctx, line, { from, to }) {
  const count = Math.max(2, 2 * Math.round((to - from) / 0.7));
  const points = Array.from({ length: count + 1 }, (_, i) => {
    const { x, foot } = line[Math.round((i / count) * (line.length - 1))];
    return { x, y: foot + (i % 2 === 0 ? BAND * 0.6 : BAND + LACE) };
  });
  ctx.beginPath();
  follow(ctx, points);
  ctx.lineWidth = 0.07;
  ctx.strokeStyle = COLORS.cord;
  ctx.stroke();
  ctx.fillStyle = COLORS.peg;
  for (const { x, y } of points.filter((_, i) => i % 2 === 1)) {
    ctx.beginPath();
    ctx.arc(x, y, 0.09, 0, 7);
    ctx.fill();
  }
}

function paintPost(ctx, image, x, y, flip) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(flip, 1);
  if (image) {
    ctx.drawImage(image, -0.3, -0.36, 0.6, 0.9);
  } else {
    ctx.fillStyle = COLORS.peg;
    ctx.beginPath();
    ctx.roundRect(-0.16, -0.24, 0.32, 0.7, 0.12);
    ctx.fill();
  }
  ctx.restore();
}

/** A drum in the ground: a pale skin, stretched tight between two posts and laced down. */
export function onGround(ctx, thing, view) {
  const line = skinLine(thing, view);
  ctx.lineJoin = 'round';
  paintLaces(ctx, line, thing);
  ctx.beginPath();
  follow(ctx, line);
  for (const { x, foot } of [...line].reverse()) ctx.lineTo(x, foot + BAND);
  ctx.closePath();
  ctx.fillStyle = COLORS.skin;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.beginPath();
  follow(ctx, line.map(({ x, y }) => ({ x, y: y + BAND + 0.08 })));
  ctx.lineWidth = 0.2;
  ctx.strokeStyle = COLORS.skinShade;
  ctx.stroke();
  ctx.restore();
  ctx.beginPath();
  follow(ctx, line);
  ctx.lineWidth = 0.055;
  ctx.strokeStyle = COLORS.paper;
  ctx.stroke();
  const post = view.art.get('drum-post');
  paintPost(ctx, post, line[0].x, line[0].foot, 1);
  paintPost(ctx, post, line.at(-1).x, line.at(-1).foot, -1);
}
