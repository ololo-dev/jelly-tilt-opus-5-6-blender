/** Force of the wind on a metre of outline that stands across it, for each m/s it is faster, N s/m². */
const DRAG = 1.4;

/**
 * Air that streams through a box [left, bottom, right, top] at `speed` [x, y].
 * It presses on the side of the outline that faces it. A bigger blob offers it
 * more side, but is heavier still: what lifts a single does not lift a big one.
 */
export function wind({ box, speed: [windX, windY] }) {
  const [left, bottom, right, top] = box;
  const size = Math.sqrt(windX * windX + windY * windY);
  const [alongX, alongY] = [windX / size, windY / size];

  function push(body) {
    const { x, y, vx, vy, count, forceX, forceY } = body;
    for (let i = 0; i < count; i += 1) {
      if (x[i] < left || x[i] > right || y[i] < bottom || y[i] > top) continue;
      const before = i === 0 ? count - 1 : i - 1;
      const after = i === count - 1 ? 0 : i + 1;
      // The outline runs anticlockwise: this is how much of it faces the wind here.
      const facing = ((x[after] - x[before]) * alongY - (y[after] - y[before]) * alongX) / 2;
      if (facing <= 0) continue;
      forceX[i] += DRAG * facing * (windX - vx[i]);
      forceY[i] += DRAG * facing * (windY - vy[i]);
    }
  }
  return { box, speed: [windX, windY], push };
}
