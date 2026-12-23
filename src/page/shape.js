/** The outline of the blob as a picture: centre, stretch and a smooth path. */

/**
 * The stretch [a, b; b, d] that turns a circle of radius 1 into the ellipse the
 * points lie on. It keeps the direction of light: nothing in it turns.
 */
export function stretchOf(points) {
  const count = points.length;
  const x = points.reduce((sum, p) => sum + p.x, 0) / count;
  const y = points.reduce((sum, p) => sum + p.y, 0) / count;
  let xx = 0;
  let xy = 0;
  let yy = 0;
  for (const p of points) {
    xx += ((p.x - x) ** 2 * 2) / count;
    xy += ((p.x - x) * (p.y - y) * 2) / count;
    yy += ((p.y - y) ** 2 * 2) / count;
  }
  // The square root of a symmetric 2 by 2 matrix, in closed form.
  const root = Math.sqrt(Math.max(0, xx * yy - xy * xy));
  const size = Math.sqrt(xx + yy + 2 * root);
  return { x, y, a: (xx + root) / size, b: xy / size, d: (yy + root) / size };
}

/** How many times bigger than 1 the circle must be for its stretched picture to cover every point. */
export function coverOf({ x, y, a, b, d }, points) {
  const size = a * d - b * b;
  const furthest = points.reduce((most, p) => {
    const [dx, dy] = [p.x - x, p.y - y];
    return Math.max(most, Math.hypot((d * dx - b * dy) / size, (a * dy - b * dx) / size));
  }, 0);
  return Math.max(1, furthest);
}

/** A closed curve that runs through the middles of the sides. */
export function traceSmooth(ctx, points) {
  const middle = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const start = middle(points.at(-1), points[0]);
  ctx.beginPath();
  ctx.moveTo(start.x, start.y);
  points.forEach((point, i) => {
    const end = middle(point, points[(i + 1) % points.length]);
    ctx.quadraticCurveTo(point.x, point.y, end.x, end.y);
  });
  ctx.closePath();
}

/** Moves points out from their centre, to make up for what the smooth curve cuts off. */
export function swell(points, { x, y }, by) {
  return points.map((p) => {
    const size = Math.hypot(p.x - x, p.y - y) || 1;
    return { x: p.x + ((p.x - x) / size) * by, y: p.y + ((p.y - y) / size) * by };
  });
}
