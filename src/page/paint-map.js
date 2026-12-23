import { bodyFrom } from '../rules/body.js';
import { COLORS } from './colors.js';
import { paintBlob } from './paint-blob.js';
import { pointOn } from './trail.js';

/** The width the measures below are meant for. */
const DRAWN_FOR = 1280;
const LUMMOCK = 27;
const DROPS_A_LEVEL = 9;
/** The mist is soft, so a small picture of it is enough. */
const VEIL = { width: 256, height: 144 };
const CLOUDS = [
  { back: 0, x: 0.4, y: -2.4, size: 21, swing: 0.7 },
  { back: 0.42, x: 1.2, y: 1, size: 18, swing: 1.1 },
  { back: 0.72, x: -1, y: -3.4, size: 15, swing: 0.9 },
];

/** What is further away is drawn smaller, as in the picture under it. */
export const nearness = (y) => 0.55 + 0.55 * (y / 85);

/** Pale mist over the whole land, with a hole along the trail as far as it has lifted. */
export class Veil {
  constructor(canvas = new OffscreenCanvas(VEIL.width, VEIL.height)) {
    this.canvas = canvas;
    this.lifted = null;
  }

  update(places, lifted) {
    if (this.lifted === lifted) return;
    this.lifted = lifted;
    const { width, height } = this.canvas;
    const ctx = this.canvas.getContext('2d');
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = 'rgba(214, 228, 226, 0.8)';
    ctx.fillRect(0, 0, width, height);
    ctx.globalCompositeOperation = 'destination-out';
    for (let at = 1; at <= lifted; at += 0.2) {
      const { x, y } = pointOn(places, at);
      const [cx, cy, reach] = [(x / 100) * width, (y / 100) * height, width * 0.15 * nearness(y)];
      const hole = ctx.createRadialGradient(cx, cy, reach * 0.35, cx, cy, reach);
      hole.addColorStop(0, 'rgba(0, 0, 0, 0.6)');
      hole.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = hole;
      ctx.fillRect(cx - reach, cy - reach, 2 * reach, 2 * reach);
    }
  }
}

/** The way that is behind the player, as drops of jelly on the trail. */
function paintTravelled(ctx, places, opened, scale) {
  for (let i = 1; i < (opened - 1) * DROPS_A_LEVEL; i += 1) {
    if (i % DROPS_A_LEVEL === 0) continue;
    const { x, y } = pointOn(places, 1 + i / DROPS_A_LEVEL);
    const size = 4.4 * nearness(y) * scale;
    ctx.beginPath();
    ctx.ellipse((x / 100) * ctx.canvas.width, (y / 100) * ctx.canvas.height, size * 1.25, size, 0, 0, 7);
    ctx.fillStyle = COLORS.jelly;
    ctx.fill();
    ctx.lineWidth = 1.4 * scale;
    ctx.strokeStyle = COLORS.jellyDark;
    ctx.stroke();
  }
}

function paintClouds(ctx, picture, { places, lifted, time }, scale) {
  if (!picture) return;
  for (let number = Math.floor(lifted) + 1; number <= places.length; number += 1) {
    const there = Math.min(1, number - lifted);
    for (const { back, x: aside, y: up, size, swing } of CLOUDS) {
      const { x, y } = pointOn(places, number - back);
      const wide = size * nearness(y) * 12.8 * scale;
      const high = (wide * picture.height) / picture.width;
      const drift = Math.sin(time * 0.35 * swing + number * 1.7 + back * 9) * 0.6 + (1 - there) * 7;
      ctx.globalAlpha = 0.94 * there;
      ctx.drawImage(picture, ((x + aside + drift) / 100) * ctx.canvas.width - wide / 2,
        ((y + up * nearness(y)) / 100) * ctx.canvas.height - high / 2, wide, high);
    }
  }
  ctx.globalAlpha = 1;
}

/** Lummock on the trail, a ring of points like the real one, a little flat while it rests. */
function paintLummock(ctx, art, { places, at, hop, squash, face, roll }, scale) {
  const { x, y } = pointOn(places, at);
  const radius = LUMMOCK * nearness(y) * scale;
  const [wide, high] = [1 + squash, 1 - squash];
  const ring = Array.from({ length: 24 }, (_, i) => {
    const angle = (i / 24) * 2 * Math.PI;
    return { x: 0.5 * wide * Math.cos(angle), y: 0.5 * high * Math.sin(angle) };
  });
  const [cx, foot] = [(x / 100) * ctx.canvas.width, (y / 100) * ctx.canvas.height + radius * 0.1];
  ctx.fillStyle = 'rgba(18, 48, 45, 0.32)';
  ctx.beginPath();
  ctx.ellipse(cx, foot, radius * (1.02 - hop * 0.5), radius * 0.3, 0, 0, 7);
  ctx.fill();
  const camera = {
    scale: 2 * radius,
    toScreen: (px, py) => ({ x: cx + px * 2 * radius, y: foot - radius * (high + hop) - py * 2 * radius }),
  };
  const body = { ...bodyFrom(ring, 1), size: 1 };
  paintBlob(ctx, camera, art, { body, face, roll, charge: 0, gathering: false });
}

/** Everything on the map that moves; the land itself is a picture under this canvas. */
export function paintMap(ctx, art, veil, view) {
  const { width, height } = ctx.canvas;
  const scale = width / DRAWN_FOR;
  ctx.clearRect(0, 0, width, height);
  veil.update(view.places, view.lifted);
  ctx.drawImage(veil.canvas, 0, 0, width, height);
  paintTravelled(ctx, view.places, view.opened, scale);
  view.life.paint(ctx, art, view.lifted, scale);
  paintClouds(ctx, art.get('cloud'), view, scale);
  paintLummock(ctx, art, view, scale);
}
