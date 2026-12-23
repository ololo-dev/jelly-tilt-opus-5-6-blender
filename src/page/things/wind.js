import { COLORS } from '../colors.js';

/** Streaks for each square metre of wind. */
const STREAKS = 1.15;
const FLUFF_EACH = 4;

/** A number from 0 to 1 that is always the same for the same i. */
const scatter = (i) => (Math.sin(i * 127.1) * 43758.5453) % 1 * 0.5 + 0.5;

function paintFluff(ctx, x, y, turn, alpha) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.globalAlpha = Math.min(1, alpha * 1.6);
  ctx.strokeStyle = COLORS.paper;
  ctx.lineWidth = 0.022;
  ctx.beginPath();
  for (let i = -2; i <= 2; i += 1) {
    ctx.moveTo(0, 0);
    ctx.lineTo(i * 0.06, -0.15 + Math.abs(i) * 0.02);
  }
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 0.13);
  ctx.stroke();
  ctx.fillStyle = COLORS.peg;
  ctx.beginPath();
  ctx.arc(0, 0.14, 0.028, 0, 7);
  ctx.fill();
  ctx.restore();
}

/** Stones with a dark mouth, where wind comes out of the ground. */
function paintVent(ctx, image, left, right, y) {
  const width = right - left;
  const count = Math.max(1, Math.round(width / 1.7));
  for (let i = 0; i < count; i += 1) {
    const x = left + (width * (i + 0.5)) / count;
    if (image) {
      ctx.drawImage(image, x - 0.8, -y - 0.42, 1.6, 0.8);
    } else {
      ctx.fillStyle = COLORS.stone;
      ctx.beginPath();
      ctx.ellipse(x, -y, 0.7, 0.24, 0, 0, 7);
      ctx.fill();
      ctx.fillStyle = COLORS.ink;
      ctx.beginPath();
      ctx.ellipse(x, -y - 0.05, 0.5, 0.13, 0, 0, 7);
      ctx.fill();
    }
  }
}

/** The air itself is a little brighter where it streams, and fades out to its edges. */
function paintAir(ctx, long, wide) {
  ctx.save();
  ctx.scale(long / 2, wide / 2);
  const air = ctx.createRadialGradient(0, 0, 0.3, 0, 0, 1);
  air.addColorStop(0, 'rgba(255, 255, 255, 0.28)');
  air.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = air;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

/** Long pale streaks that run with the wind and as fast as it, and seeds that ride on it. */
export function behind(ctx, { box: [left, bottom, right, top], speed: [windX, windY] }, { time }) {
  const speed = Math.hypot(windX, windY);
  const [width, height] = [right - left, top - bottom];
  const long = Math.abs(windX / speed) * width + Math.abs(windY / speed) * height;
  const wide = Math.abs(windY / speed) * width + Math.abs(windX / speed) * height;
  ctx.save();
  ctx.beginPath();
  ctx.rect(left, -top, width, height);
  ctx.clip();
  ctx.translate((left + right) / 2, -(top + bottom) / 2);
  ctx.rotate(Math.atan2(-windY, windX));
  ctx.lineCap = 'round';
  paintAir(ctx, long, wide);
  const count = Math.round(long * wide * STREAKS);
  for (let i = 0; i < count; i += 1) {
    const along = (scatter(i) + (time * speed * (0.5 + 0.35 * scatter(i + 99))) / long) % 1;
    const x = (along - 0.5) * long;
    const y = ((i + scatter(i + 7)) / count - 0.5) * wide;
    const sway = Math.sin(time * 2 + i) * 0.12;
    const alpha = 0.95 * Math.sin(Math.PI * along) ** 0.6;
    if (i % FLUFF_EACH === 0) {
      paintFluff(ctx, x, y + sway, Math.PI / 2 + Math.sin(time * 3 + i) * 0.6, alpha);
      continue;
    }
    const length = 0.7 + 1.1 * scatter(i + 31);
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = COLORS.gust;
    ctx.lineWidth = 0.05 + 0.05 * scatter(i + 3);
    ctx.beginPath();
    ctx.moveTo(x - length, y);
    ctx.bezierCurveTo(x - length * 0.6, y + sway, x - length * 0.4, y - sway, x, y + sway * 0.5);
    ctx.stroke();
  }
  ctx.restore();
}

export function onGround(ctx, { box: [left, bottom, right], speed: [windX, windY] }, { art, ground }) {
  const y = ground.heightAt((left + right) / 2);
  if (windY > Math.abs(windX) && y !== null && Math.abs(y - bottom) < 0.5) paintVent(ctx, art.get('vent'), left, right, y);
}
