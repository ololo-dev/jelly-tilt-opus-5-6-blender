import { motionOf, throwBody } from '../body.js';

/** It gives back more speed than it got, up to a limit, m/s: the jelly swallows some of it. */
const GIVES_BACK = 1.4;
const FASTEST = 10.6;
/** Slower than this a blob just settles on it, m/s. */
const SLOWEST = 1.1;
/** A point this near the skin touches it, m. */
const TOUCH = 0.03;

/**
 * A taut skin over a stretch of ground, {from, to}. A blob that comes down on it
 * is squashed, and when it has stopped it is thrown back the way the skin faces,
 * faster than it came: left on it, a blob bounces higher and higher.
 */
export function bounce({ from, to }, ground) {
  const falls = new Map();
  const isTouched = ({ x, y }) => x.some((at, i) => at >= from && at <= to && y[i] < ground.heightAt(at) + TOUCH);

  function meetOne({ id, body }) {
    const { x, vx, vy } = motionOf(body);
    const up = ground.normalAt(Math.min(to, Math.max(from, x)));
    const falling = -(vx * up.x + vy * up.y);
    if (!isTouched(body)) {
      falls.set(id, falling);
      return null;
    }
    const fall = Math.max(falling, falls.get(id) ?? 0);
    falls.set(id, fall);
    if (falling > 0 || fall < SLOWEST) return null;
    falls.set(id, 0);
    const speed = Math.min(FASTEST, fall * GIVES_BACK);
    throwBody(body, up, speed);
    return { type: 'bounce', x, y: ground.heightAt(x), speed };
  }

  return { from, to, meet: ({ blobs }) => blobs.map(meetOne).filter(Boolean) };
}
