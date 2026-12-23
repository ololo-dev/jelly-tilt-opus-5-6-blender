import { COLORS } from '../colors.js';

/** The picture of a bramble: a clump this wide for each metre of its height, and how much of it is overlap. */
const CLUMP = 1.7;
const OVERLAP = 0.72;

/** Without the picture: a few bent canes with thorns on them. */
function paintCanes(ctx, width, height) {
  ctx.strokeStyle = COLORS.thorn;
  ctx.lineCap = 'round';
  for (let i = 0; i < 4; i += 1) {
    const x = -width / 2 + (width * (i + 0.5)) / 4;
    ctx.lineWidth = 0.07;
    ctx.beginPath();
    ctx.moveTo(x - 0.1, 0);
    ctx.quadraticCurveTo(x - 0.2, -height * 1.2, x + 0.3, -height * 0.5);
    ctx.stroke();
    ctx.lineWidth = 0.04;
    ctx.beginPath();
    for (const up of [0.35, 0.6, 0.85]) {
      ctx.moveTo(x - 0.1, -height * up);
      ctx.lineTo(x + (i % 2 === 0 ? 0.12 : -0.3), -height * (up + 0.18));
    }
    ctx.stroke();
  }
}

/** A thicket of clumps that overlap, lower at the two ends as in the rules; upside down where it hangs. */
export function onGround(ctx, { from, to, height, hangs }, { art, ground, time }) {
  const image = art.get('bramble');
  const width = Math.min(to - from + 0.2, height * CLUMP);
  const count = Math.max(1, Math.round((to - from) / (width * OVERLAP)));
  for (let i = 0; i < count; i += 1) {
    const x = count === 1 ? (from + to) / 2 : from + width * 0.4 + ((to - from - width * 0.8) * i) / (count - 1);
    const atEnd = count > 2 && (i === 0 || i === count - 1);
    const tall = height * (atEnd ? 0.95 : 1.15);
    ctx.save();
    ctx.translate(x, hangs === undefined ? -ground.heightAt(x) + 0.05 : -hangs - 0.05);
    ctx.scale(i % 2 === 0 ? 1 : -1, hangs === undefined ? 1 : -1);
    ctx.transform(1, 0, Math.sin(time * 1.3 + x) * 0.025, 1, 0, 0);
    if (image) ctx.drawImage(image, -width / 2, -tall, width, tall);
    else paintCanes(ctx, width, tall);
    ctx.restore();
  }
}
