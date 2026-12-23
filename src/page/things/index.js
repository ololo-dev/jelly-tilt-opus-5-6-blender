import * as bounce from './bounce.js';
import * as thorns from './thorns.js';
import * as water from './water.js';
import * as wind from './wind.js';

/**
 * How each kind of thing in src/rules/things looks. A painter may have three
 * parts, all drawn in metres with y running down:
 *   behind   behind the blobs
 *   over     over the blobs, under the ground
 *   onGround on top of the ground
 * and is given the thing and the view: {art, ground, time, places, hums}.
 */
const PAINTERS = { bounce, thorns, water, wind };

export function paintThings(ctx, camera, part, things, view) {
  ctx.save();
  camera.enter(ctx);
  for (const thing of things) PAINTERS[thing.kind][part]?.(ctx, thing, view);
  ctx.restore();
}
