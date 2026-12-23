import { BERRY_RADIUS } from '../rules/numbers.js';
import { COLORS } from './colors.js';

/** The berry's picture is wider than the berry: leaf and stem stand out of it. */
const BERRY_PICTURE = { size: 0.6, x: 0.3, y: 0.35 };
/** A weigh-stone's picture is this wide for each metre of its height. */
const STONE_SHAPE = 3 / 0.62;
const SOCKET = 0.11;

const circle = (ctx, x, y, radius) => {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, 7);
  ctx.fill();
};

export function paintBerries(ctx, camera, art, berries, time) {
  const image = art.get('berry');
  ctx.save();
  camera.enter(ctx);
  for (const { x, y, eaten } of berries) {
    if (eaten) continue;
    ctx.save();
    ctx.translate(x, -y + Math.sin(time * 2.2 + x) * 0.05);
    ctx.fillStyle = 'rgba(255, 250, 230, 0.4)';
    circle(ctx, 0, 0, BERRY_RADIUS * 1.9);
    ctx.fillStyle = COLORS.berry;
    if (image) ctx.drawImage(image, -BERRY_PICTURE.x, -BERRY_PICTURE.y, BERRY_PICTURE.size, BERRY_PICTURE.size);
    else circle(ctx, 0, 0, BERRY_RADIUS);
    ctx.restore();
  }
  ctx.restore();
}

function paintSlab(ctx, image, x, y, width, height) {
  ctx.fillStyle = COLORS.stone;
  if (image) ctx.drawImage(image, x, y, width, height);
  else ctx.fillRect(x, y, width, height);
}

/** Doors stand behind the ground, so that an open one is gone up into its rock. `lifts` says how far, 0 to 1. */
export function paintDoors(ctx, camera, art, doors, lifts) {
  ctx.save();
  camera.enter(ctx);
  doors.forEach(({ shape }, i) => {
    const xs = shape.map(([x]) => x);
    const ys = shape.map(([, y]) => y);
    const [left, bottom] = [Math.min(...xs), Math.min(...ys)];
    const [width, height] = [Math.max(...xs) - left, Math.max(...ys) - bottom];
    paintSlab(ctx, art.get('door'), left, -bottom - height * (1 + lifts[i]), width, height);
  });
  ctx.restore();
}

/** A weigh-stone lies flush in the ground, with a socket for each pip it wants; those that are there glow. */
export function paintWeighStones(ctx, camera, art, doors, ground) {
  ctx.save();
  camera.enter(ctx);
  for (const { plate: [from, to], needs, load, open } of doors) {
    const width = to - from;
    const height = width / STONE_SHAPE;
    const top = -ground.heightAt((from + to) / 2);
    paintSlab(ctx, art.get('weigh-stone'), from, top - 0.04, width, height);
    for (let i = 0; i < needs; i += 1) {
      const x = from + (width * (i + 1)) / (needs + 1);
      ctx.fillStyle = COLORS.ink;
      circle(ctx, x, top + height * 0.46, SOCKET);
      if (!open && i >= load) continue;
      ctx.fillStyle = 'rgba(242, 182, 50, 0.35)';
      circle(ctx, x, top + height * 0.46, SOCKET * 1.8);
      ctx.fillStyle = COLORS.flag;
      circle(ctx, x, top + height * 0.46, SOCKET * 0.8);
    }
  }
  ctx.restore();
}

/** Room on the edges of the screen for the readouts and the pads. */
export const MARKER_INSET = { side: 30, top: 130, bottom: 150 };

/** A blob out of view has a small sign at the edge that points to it. */
export function paintMarkers(ctx, camera, motions) {
  for (const { x, y } of motions) {
    const marker = camera.markerFor(x, y, MARKER_INSET);
    if (!marker) continue;
    ctx.save();
    ctx.translate(marker.x, marker.y);
    ctx.rotate(marker.angle);
    ctx.fillStyle = COLORS.paper;
    circle(ctx, 0, 0, 17);
    ctx.fillStyle = COLORS.jelly;
    circle(ctx, 0, 0, 13);
    ctx.beginPath();
    ctx.moveTo(26, 0);
    ctx.lineTo(16, -8);
    ctx.lineTo(16, 8);
    ctx.fill();
    ctx.restore();
  }
}
