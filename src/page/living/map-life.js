import { REGIONS } from '../regions.js';
import { KINDS } from './creatures/index.js';
import { makePlant, paintPlants, still, sway } from './plants.js';

/** Pixels in a metre of a creature, on a map drawn 1280 wide and in its middle distance. */
const METRE = 36;
/** Where they stand, in per cent of the map from the stone of their level: the creature, and the flowers around it. */
const ASIDE = { x: 5.6, y: -1.2 };
const FLOWERS = 6;
const FLOWER_SIZE = 1.15;

/** What stands beside a level on the map: a creature of its region among the flowers that grow there. */
class Spot {
  constructor(level, place, side) {
    const { creatures } = REGIONS[level.region];
    const { Kind } = KINDS[creatures[(level.number - 1) % creatures.length]];
    this.place = { x: place[0] + side * ASIDE.x, y: place[1] + ASIDE.y };
    this.creature = new Kind({ x: 0, y: 0, seed: level.number, heightAt: () => 0 });
    this.plants = Array.from({ length: FLOWERS }, (_, i) => {
      const x = (i - (FLOWERS - 1) / 2) * 0.42;
      return makePlant(level.region, { x, y: 0, i: level.number * 20 + i, patch: i, hasHead: true, isFront: i % 2 === 0 });
    });
    still(this.plants);
  }
}

/** The plants and creatures on the map. They see Lummock on the trail as those in the levels see the blobs. */
export class MapLife {
  /** `nearness(y)` is how big things are at a height of the picture. */
  constructor(levels, nearness) {
    this.nearness = nearness;
    this.time = 0;
    this.spots = levels.map((level, i) => {
      const next = levels[i + 1] ?? levels[i - 1];
      // On the side the trail does not take, and not over the edge.
      const away = next.place[0] > level.place[0] ? -1 : 1;
      const side = level.place[0] + away * ASIDE.x < 6 || level.place[0] + away * ASIDE.x > 94 ? -away : away;
      return new Spot(level, level.place, side);
    });
  }

  /** `at` is where Lummock is, in per cent; `lean` how the map leans, as a tilt; the picture is `shape` times as wide as high. */
  advance({ at, vx, lean, shape }, dt) {
    this.time += dt;
    for (const { place, creature, plants } of this.spots) {
      const metres = (100 * METRE * this.nearness(place.y)) / 1280;
      const places = [{ x: (at.x - place.x) / metres, y: (place.y - at.y) / shape / metres + 0.5, vx, radius: 0.5 }];
      const around = { tilt: lean, places, shake: 0, time: this.time };
      creature.advance(around, dt);
      sway(plants, around, dt);
    }
  }

  /** Draws those that the mist has set free; `scale` is pixels for each pixel of a map 1280 wide. */
  paint(ctx, art, lifted, scale) {
    const { width, height } = ctx.canvas;
    this.spots.slice(0, Math.floor(lifted)).forEach(({ place, creature, plants }) => {
      const camera = {
        x: 0,
        reach: Infinity,
        enter: () => {
          ctx.translate((place.x / 100) * width, (place.y / 100) * height);
          const size = METRE * this.nearness(place.y) * scale;
          ctx.scale(size, size);
        },
      };
      paintPlants(ctx, camera, art, plants, { isFront: false, down: 0, size: FLOWER_SIZE });
      ctx.save();
      camera.enter();
      creature.paint(ctx, art);
      ctx.restore();
      paintPlants(ctx, camera, art, plants, { isFront: true, down: 0, size: FLOWER_SIZE });
    });
  }
}
