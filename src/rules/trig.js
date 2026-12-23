/**
 * Sine and cosine that give the same bits in every engine. The standard leaves
 * the accuracy of Math.sin to the browser; a walkthrough would drift apart.
 */

const TERMS = 9;

/** Taylor series, good to the last few bits for |angle| up to a quarter turn. */
export function sinCos(angle) {
  let sin = 0;
  let cos = 0;
  let term = 1;
  for (let n = 0; n < TERMS; n += 1) {
    const sign = n % 2 === 0 ? 1 : -1;
    cos += sign * term;
    term = (term * angle) / (2 * n + 1);
    sin += sign * term;
    term = (term * angle) / (2 * n + 2);
  }
  return { sin, cos };
}

/** `count` unit vectors evenly around the circle, anticlockwise from straight down. */
export function circleOfDirections(count) {
  const turn = sinCos((2 * Math.PI) / count);
  const directions = [{ x: 0, y: -1 }];
  while (directions.length < count) {
    const { x, y } = directions.at(-1);
    directions.push({ x: x * turn.cos - y * turn.sin, y: x * turn.sin + y * turn.cos });
  }
  return directions;
}

export function length(x, y) {
  return Math.sqrt(x * x + y * y);
}
