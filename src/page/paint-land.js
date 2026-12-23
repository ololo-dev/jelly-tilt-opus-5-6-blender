import { FLAG_HEIGHT } from '../rules/numbers.js';
import { COLORS } from './colors.js';
import { REGIONS } from './regions.js';

/** Far layers: how much they move with the camera, and where they stand, in metres. */
const LAYERS = [
  { name: 'far', depth: 0.12, bottom: -2.3, width: 23 },
  { name: 'near', depth: 0.34, bottom: -3.1, width: 28 },
];
const FLAG_FRAMES = 12;
const FLAG_FRAMES_A_SECOND = 11;
/** The flag's picture, in metres: its size, and where the foot of the pole is in it. */
const FLAG_PICTURE = { width: 1.92, height: 2.88, footX: 0.36, footY: 2.76 };

/** The sky of a level, and the sun of its region. */
export function paintSky(ctx, camera, { top, low }, sun) {
  const { width, height } = camera;
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, top);
  sky.addColorStop(0.62, low);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
  const size = Math.max(width, height) * sun.reach;
  const glow = ctx.createRadialGradient(width * sun.x, height * sun.y, 0, width * sun.x, height * sun.y, size);
  for (const [at, strength] of [[0, 1], [0.09, 1], [0.12, 0.72], [1, 0]]) glow.addColorStop(at, `rgba(${sun.color}, ${strength})`);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);
}

/** Repeats a layer's picture along the view, leaning with the world. */
function paintLayer(ctx, camera, image, color, { depth, bottom, width }) {
  ctx.save();
  camera.enter(ctx, depth);
  const { reach } = camera;
  const middle = camera.x * depth;
  const height = image ? (width * image.naturalHeight) / image.naturalWidth : 5;
  ctx.fillStyle = color;
  ctx.fillRect(middle - reach, -bottom - 0.05, reach * 2, reach * 2 + 8);
  const first = Math.floor((middle - reach) / width);
  const last = Math.floor((middle + reach) / width);
  for (let i = first; image && i <= last; i += 1) {
    ctx.drawImage(image, i * width, -bottom - height, width + 0.02, height);
  }
  ctx.restore();
}

export function paintDistance(ctx, camera, art, region) {
  for (const layer of LAYERS) paintLayer(ctx, camera, art.get(`${layer.name}-${region}`), REGIONS[region].mists[layer.name], layer);
}

/** Trees and bushes stand behind the blob and give a little when the world leans. */
export function paintScenery(ctx, camera, art, level, ground, time) {
  ctx.save();
  camera.enter(ctx);
  for (const { prop, x, size, flip } of level.scenery) {
    const image = art.get(prop);
    if (!image || Math.abs(x - camera.x) > camera.reach + size) continue;
    const width = (size * image.naturalWidth) / image.naturalHeight;
    const lean = Math.sin(time * 1.1 + x) * 0.012 + camera.tilt * 0.12;
    ctx.save();
    ctx.translate(x, -ground.heightAt(x) + size * 0.03);
    ctx.transform(flip ? -1 : 1, 0, lean, 1, 0, 0);
    ctx.drawImage(image, -width / 2, -size, width, size);
    ctx.restore();
  }
  ctx.restore();
}

/** The shade under a hanging rock, and the dark that a pit goes down into. */
export function paintHollows(ctx, camera, { lands, rocks, lowest }) {
  ctx.save();
  camera.enter(ctx);
  for (const { corners } of rocks) {
    const bottom = Math.min(...corners.map(({ y }) => y));
    const under = corners.filter(({ y }) => y === bottom).map(({ x }) => x);
    const [from, to] = [Math.min(...under), Math.max(...under)];
    const shade = ctx.createLinearGradient(from, 0, to, 0);
    for (const [at, dark] of [[0, 0], [0.22, 0.5], [0.78, 0.5], [1, 0]]) shade.addColorStop(at, `rgba(18, 46, 46, ${dark})`);
    ctx.fillStyle = shade;
    ctx.fillRect(from, -bottom - 0.3, to - from, bottom - lowest + 0.3);
  }
  lands.slice(1).forEach(({ left, line }, i) => {
    const from = lands[i].right;
    const top = Math.min(line[0].y, lands[i].line.at(-1).y);
    const dark = ctx.createLinearGradient(0, -top, 0, -top + 6);
    dark.addColorStop(0, 'rgba(18, 46, 46, 0)');
    dark.addColorStop(1, 'rgba(18, 46, 46, 0.92)');
    ctx.fillStyle = dark;
    ctx.fillRect(from - 0.1, -top, left - from + 0.2, camera.reach * 2 + 20);
  });
  ctx.restore();
}

function traceSolids(ctx, camera, { lands, rocks }) {
  const beyond = camera.reach + 20;
  const deep = camera.reach * 2 + 40;
  ctx.beginPath();
  lands.forEach(({ line, left, right }, i) => {
    const start = i === 0 ? left - beyond : left;
    const end = i === lands.length - 1 ? right + beyond : right;
    ctx.moveTo(start, deep);
    ctx.lineTo(start, -line[0].y);
    for (const { x, y } of line) ctx.lineTo(x, -y);
    ctx.lineTo(end, -line.at(-1).y);
    ctx.lineTo(end, deep);
    ctx.closePath();
  });
  for (const { corners } of rocks) {
    corners.forEach(({ x, y }, i) => (i === 0 ? ctx.moveTo(x, -y) : ctx.lineTo(x, -y)));
    ctx.closePath();
  }
}

/** The solid ground: a plain shape first, the rendered tiles on top of it. */
export function paintGround(ctx, camera, art, level, ground) {
  ctx.save();
  camera.enter(ctx);
  traceSolids(ctx, camera, ground);
  ctx.fillStyle = COLORS.earth;
  ctx.fill();
  const { left, top, tileWidth, tileHeight, tiles } = level.picture;
  const plain = !art.ground(level, 0);
  if (plain) {
    ctx.lineWidth = 0.12;
    ctx.strokeStyle = COLORS.turf;
    ctx.stroke();
  }
  for (let i = 0; i < tiles; i += 1) {
    const image = art.ground(level, i);
    const x = left + i * tileWidth;
    if (!image || x > camera.x + camera.reach || x + tileWidth < camera.x - camera.reach) continue;
    // A hair wider than it is, so that no seam shows between two tiles.
    ctx.drawImage(image, x, -top, tileWidth + 0.012, tileHeight);
  }
  ctx.restore();
}

function paintPlainFlag(ctx) {
  ctx.fillStyle = COLORS.ink;
  ctx.fillRect(-0.04, -FLAG_HEIGHT, 0.08, FLAG_HEIGHT);
  ctx.fillStyle = COLORS.flag;
  ctx.fillRect(0.04, -FLAG_HEIGHT, 1.1, 0.7);
}

export function paintFlag(ctx, camera, art, level, ground, time) {
  const sheet = art.get('flag');
  ctx.save();
  camera.enter(ctx);
  ctx.translate(level.flag, -ground.heightAt(level.flag));
  if (sheet) {
    const frame = Math.floor(time * FLAG_FRAMES_A_SECOND) % FLAG_FRAMES;
    const width = sheet.naturalWidth / FLAG_FRAMES;
    const { footX, footY } = FLAG_PICTURE;
    ctx.drawImage(
      sheet, frame * width, 0, width, sheet.naturalHeight, -footX, -footY, FLAG_PICTURE.width, FLAG_PICTURE.height,
    );
  } else {
    paintPlainFlag(ctx);
  }
  ctx.restore();
}

/** The dark the blob throws on the ground right under it, softer from higher up. */
export function paintShadow(ctx, camera, foot, height, radius) {
  const near = Math.max(0, 1 - height / 3);
  if (near === 0) return;
  ctx.save();
  camera.enter(ctx);
  ctx.translate(foot.x, -foot.y);
  ctx.rotate(-foot.slope);
  ctx.scale(radius * (1.24 + 0.5 * (1 - near)), 0.13);
  const shade = ctx.createRadialGradient(0, 0.4, 0, 0, 0.4, 1);
  shade.addColorStop(0, `rgba(10, 28, 30, ${0.55 * near})`);
  shade.addColorStop(1, 'rgba(10, 28, 30, 0)');
  ctx.fillStyle = shade;
  ctx.fillRect(-1, -0.2, 2, 1.6);
  ctx.restore();
}
