import { Spring, approach, clamp } from './ease.js';

/** How far ahead of the rolling blobs the camera looks: seconds of their motion, and metres at most. */
const LOOK_AHEAD = 0.35;
const FURTHEST_AHEAD = 2;
const FOLLOW_RATE = 6;
const TURN_RATE = 2.5;
const ZOOM_RATE = 2.2;
/** How small the picture may get to hold a scattered crowd, as a share of its usual size. */
const SMALLEST = 0.55;
/** Metres of wall that may show beyond an end of the level: the rest of the view is for the way. */
const WALL_SHOWN = 2.2;
/** Metres the blobs keep from the edge of the view. */
const EDGE_ROOM = 1.2;

/** Pixels in a metre, so that a wide window sees far and a narrow one still sees enough. */
export function scaleFor(width, height) {
  return Math.max(width / 16, Math.min(width / 8.5, height / 8));
}

const middleOf = (values) => (Math.min(...values) + Math.max(...values)) / 2;
const spanOf = (values) => Math.max(...values) - Math.min(...values);

/** The middle of a crowd, how it moves, and how far it reaches from its middle; from the motions of its blobs. */
export function focusOf(motions) {
  const xs = motions.map(({ x }) => x);
  const ys = motions.map(({ y }) => y);
  return {
    x: middleOf(xs),
    y: middleOf(ys),
    vx: motions.reduce((sum, { vx }) => sum + vx, 0) / motions.length,
    reach: Math.hypot(spanOf(xs), spanOf(ys)) / 2,
  };
}

/** Follows the blobs and leans the picture by the tilt of the world. */
export class Camera {
  constructor(focus, ground) {
    this.jolt = new Spring(520, 18);
    this.ground = ground;
    this.zoom = 1;
    this.resize(1, 1);
    this.y = focus.y;
    this.ahead = 0;
    this.tilt = 0;
  }

  resize(width, height) {
    this.width = width;
    this.height = height;
    this.base = scaleFor(width, height);
    this.scale = this.base * this.zoom;
    this.anchorX = width / 2;
    this.anchorY = height * (width > height ? 0.56 : 0.52);
  }

  /** Smaller for a wide crowd, so that all of it fits. */
  #zoomFor(reach) {
    const pixels = Math.min(this.width / 2, this.height - this.anchorY);
    return clamp(pixels / (reach + EDGE_ROOM) / this.base, SMALLEST, 1);
  }

  /** Where the middle of the view should be: not too far into a wall, nor too far from the blobs. */
  #middleFor({ x, reach }) {
    const inside = Math.max(0, this.width / 2 / this.scale - WALL_SHOWN);
    const middle = clamp(x + this.ahead, this.ground.left + inside, this.ground.right - inside);
    // At full tilt what is 2 m to the side is 1 m lower or higher.
    const room = 2 * ((this.height - this.anchorY) / this.scale - EDGE_ROOM);
    const furthest = Math.max(0, Math.min(room, this.width / 2 / this.scale - EDGE_ROOM) - reach);
    return clamp(middle, x - furthest, x + furthest);
  }

  /** `charge` sinks the world a little before the bump throws it up. */
  follow(focus, tilt, charge, dt) {
    this.zoom = approach(this.zoom, this.#zoomFor(focus.reach), ZOOM_RATE, dt);
    this.scale = this.base * this.zoom;
    const ahead = clamp(focus.vx * LOOK_AHEAD, -FURTHEST_AHEAD, FURTHEST_AHEAD);
    this.ahead = approach(this.ahead, ahead, TURN_RATE, dt);
    const middle = this.#middleFor(focus);
    this.x = approach(this.x ?? middle, middle, FOLLOW_RATE * 2, dt);
    this.y = approach(this.y, focus.y, FOLLOW_RATE, dt);
    this.tilt = tilt;
    this.jolt.advance(dt, -0.14 * charge);
    this.#setMatrix();
  }

  /** The world jolts upwards, harder for a fuller bump. */
  bump(share) {
    this.jolt.push(9 * share);
  }

  #setMatrix() {
    this.cos = Math.cos(this.tilt) * this.scale;
    this.sin = Math.sin(this.tilt) * this.scale;
    this.offsetX = this.anchorX;
    this.offsetY = this.anchorY - this.jolt.value * this.scale;
  }

  /** From metres in the level to pixels on the screen. */
  toScreen(x, y) {
    const dx = x - this.x;
    const dy = this.y - y;
    return { x: this.offsetX + dx * this.cos - dy * this.sin, y: this.offsetY + dx * this.sin + dy * this.cos };
  }

  /** For a place out of view: where on the edge its marker stands, and which way it points; else null. */
  markerFor(x, y, inset) {
    const at = this.toScreen(x, y);
    if (at.x > 0 && at.x < this.width && at.y > 0 && at.y < this.height) return null;
    const edge = {
      x: clamp(at.x, inset.side, this.width - inset.side),
      y: clamp(at.y, inset.top, this.height - inset.bottom),
    };
    return { ...edge, angle: Math.atan2(at.y - edge.y, at.x - edge.x) };
  }

  /**
   * Lets `ctx` draw in metres, with y running DOWN as pictures do: a thing at
   * height y is drawn at -y. `depth` below 1 is for layers far behind.
   */
  enter(ctx, depth = 1) {
    ctx.translate(this.offsetX, this.offsetY);
    ctx.rotate(this.tilt);
    ctx.scale(this.scale, this.scale);
    ctx.translate(-this.x * depth, this.y * depth);
  }

  /** Metres from the middle of the view to its furthest corner. */
  get reach() {
    const up = Math.max(this.anchorY, this.height - this.anchorY);
    return Math.hypot(this.width / 2, up) / this.scale;
  }
}
