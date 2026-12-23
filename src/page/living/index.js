import { grow, paintPlants, still, sway } from './plants.js';
import { settle } from './creatures/index.js';

/** Everything that lives in a level and is not in its rules: it sees the blobs, and no blob ever feels it. */
export class Living {
  constructor(level, ground) {
    this.plants = grow(level, ground);
    this.creatures = settle(level, ground);
    this.time = 0;
    still(this.plants);
  }

  /** `around` is {tilt, places, shake}: the lean, the blobs as {x, y, vx, radius}, and the bump of this moment, 0 to 1. */
  advance(around, dt) {
    this.time += dt;
    sway(this.plants, { ...around, time: this.time }, dt);
    for (const creature of this.creatures) creature.advance(around, dt);
  }

  /** For those who asked for less motion: the plants stand as they grew, and the creatures as they are. */
  keepStill() {
    still(this.plants);
  }

  paintBehind(ctx, camera, art) {
    ctx.save();
    camera.enter(ctx);
    for (const creature of this.creatures) {
      if (Math.abs(creature.x - camera.x) < camera.reach + 2) creature.paint(ctx, art);
    }
    ctx.restore();
    paintPlants(ctx, camera, art, this.plants, { isFront: false, down: -camera.tilt });
  }

  paintInFront(ctx, camera, art) {
    paintPlants(ctx, camera, art, this.plants, { isFront: true, down: -camera.tilt });
  }
}
