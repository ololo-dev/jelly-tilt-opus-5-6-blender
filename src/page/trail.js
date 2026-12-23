/**
 * The trail over the map: a Catmull-Rom curve through the places of the levels,
 * in per cent of the picture. art/map.py wears the same curve into the land.
 */
const mix = (a, b, c, d, t) => 0.5
  * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3);

/** The point at `at`: 1 is the first place, 1.5 is half the way from it to the second. */
export function pointOn(places, at) {
  const from = Math.min(places.length - 2, Math.max(0, Math.floor(at - 1)));
  const [b, c] = [places[from], places[from + 1]];
  const a = places[from - 1] ?? b.map((value, i) => 2 * value - c[i]);
  const d = places[from + 2] ?? c.map((value, i) => 2 * value - b[i]);
  const t = Math.min(1, Math.max(0, at - 1 - from));
  return { x: mix(a[0], b[0], c[0], d[0], t), y: mix(a[1], b[1], c[1], d[1], t) };
}
