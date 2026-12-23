import { REGIONS } from './regions.js';

/**
 * The pictures rendered in Blender by the scripts in art/. The game never waits
 * for them: until one has come, `get` gives null and plain shapes are drawn.
 */
const FILES = {
  blob: 'assets/blob.webp',
  flag: 'assets/flag.webp',
  berry: 'assets/berry.webp',
  door: 'assets/door.webp',
  'weigh-stone': 'assets/weigh-stone.webp',
  bramble: 'assets/bramble.webp',
  'drum-post': 'assets/drum-post.webp',
  vent: 'assets/vent.webp',
  cloud: 'assets/cloud.webp',
};

/** The pictures that belong to a region: its distance, what grows there and who lives there. */
function regionFiles(name) {
  const { plants, creatures } = REGIONS[name];
  const bodies = creatures.flatMap((kind) => PARTS[kind] ?? [kind]);
  return [
    ...['far', 'near'].map((layer) => [`${layer}-${name}`, `assets/${layer}-${name}.webp`]),
    ...plants.map(({ head }) => [head, `assets/plants/${head}.webp`]),
    ...bodies.map((body) => [body, `assets/creatures/${body}.webp`]),
  ];
}
/** Creatures whose picture is not one of their own name. */
const PARTS = { peerpod: ['peerpod-foot', 'peerpod-head'], flit: ['flit-wing'] };

const groundTile = (level, i) => `ground-${level.number}-${i}`;

export class Art {
  #images = new Map();

  constructor(load = loadImage) {
    this.load = load;
    for (const [name, url] of Object.entries(FILES)) this.#want(name, url);
  }

  #want(name, url) {
    if (this.#images.has(name)) return;
    this.#images.set(name, null);
    this.load(url).then((image) => {
      if (this.#images.has(name)) this.#images.set(name, image);
    }, () => {});
  }

  /** Starts fetching the ground and the plants of a level, and lets go of the ground of others: a phone has little room. */
  prepare(level) {
    const mine = new Set(Array.from({ length: level.picture.tiles }, (_, i) => groundTile(level, i)));
    for (const name of this.#images.keys()) {
      if (name.startsWith('ground-') && !mine.has(name)) this.#images.delete(name);
    }
    this.prepareRegion(level.region);
    for (const { prop } of level.scenery) this.#want(prop, `assets/props/${prop}.webp`);
    for (let i = 0; i < level.picture.tiles; i += 1) {
      this.#want(groundTile(level, i), `assets/level-${level.number}/ground-${i}.webp`);
    }
  }

  /** Starts fetching what a region looks like. */
  prepareRegion(name) {
    for (const [file, url] of regionFiles(name)) this.#want(file, url);
  }

  get(name) {
    return this.#images.get(name) ?? null;
  }

  ground(level, i) {
    return this.get(groundTile(level, i));
  }
}

async function loadImage(url) {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}
