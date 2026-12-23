/** The tables of all levels, kept in a file. A run comes in only by being played here. */
import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { setImmediate } from 'node:timers/promises';
import { HOUSE, compareRuns, tableOf } from '../src/rules/ranking.js';
import { judge } from '../src/rules/recording.js';
import { countStars } from '../src/rules/stars.js';

/** Names kept for each level: enough to tell everyone their place, not enough to fill a disk. */
const NAMES_A_LEVEL = 1000;

/** Changes when anything changes that a run depends on. */
const markOf = ({ start, flag, par, ground, rocks, doors, things, berries, walkthrough }) => (
  createHash('sha256').update(JSON.stringify([start, flag, par, ground, rocks, doors, things, berries, walkthrough])).digest('hex')
);

/** What everybody may see of a run: not the recording, which is asked for by itself. */
const shown = ({ name, stars, time, at }) => ({ name, stars, time, at });

export class Board {
  #file;
  #saving = Promise.resolve();

  /**
   * Without a file the tables last as long as the server. It can be asked at once:
   * `ready` holds a promise for each level's table, and they are filled one after the other.
   */
  constructor(levels, file = null) {
    this.#file = file;
    this.levels = levels;
    this.tables = new Map();
    this.count = 0;
    this.isFull = false;
    this.ready = new Map();
    const kept = this.#read();
    let before = kept;
    for (const level of levels) {
      before = before.then(async () => this.tables.set(level.number, await this.#tableFor(level, (await kept)[level.number])));
      this.ready.set(level.number, before);
    }
    this.full = before.then(() => {
      this.isFull = true;
      return this.#save();
    });
  }

  async #read() {
    if (!this.#file) return {};
    const text = await readFile(this.#file, 'utf8').catch(() => null);
    if (text === null) return {};
    try {
      return JSON.parse(text);
    } catch {
      // Whatever it is, someone may still want to look at it.
      await rename(this.#file, `${this.#file}.broken`);
      return {};
    }
  }

  /** The runs of a level, by name, the house run first. If the level has changed since, each is played again. */
  async #tableFor(level, kept) {
    const table = new Map();
    const isSame = kept?.mark === markOf(level);
    const house = { name: HOUSE, recording: level.walkthrough, at: 0 };
    const runs = isSame ? kept.runs : [house, ...(kept?.runs ?? []).filter(({ name }) => name !== HOUSE)];
    for (const run of runs) {
      const valid = isSame ? run : await this.#play(level, run.name, run.recording);
      if (valid) table.set(run.name, { ...valid, at: run.at });
      this.count = Math.max(this.count, run.at);
    }
    return table;
  }

  async #play(level, name, recording) {
    const result = await judge(level, recording, setImmediate);
    return result && { name, stars: countStars(result.stars), time: result.time, recording };
  }

  /** Writes to one side and then into place, one after the other: a crash leaves the old file or the new one. */
  #save() {
    // What comes in while the tables are being filled is written with all of them.
    if (!this.#file || !this.isFull) return this.#saving;
    this.#saving = this.#saving.catch(() => {}).then(async () => {
      const kept = Object.fromEntries(this.levels.map((level) => [
        level.number, { mark: markOf(level), runs: [...this.tables.get(level.number).values()] },
      ]));
      await mkdir(dirname(this.#file), { recursive: true });
      await writeFile(`${this.#file}.new`, JSON.stringify(kept));
      await rename(`${this.#file}.new`, this.#file);
    });
    return this.#saving;
  }

  /** Plays a run and enters it if it is this name's best; gives what it earned and the name's place, or null. */
  async enter(number, name, recording) {
    await this.ready.get(number);
    const run = await this.#play(this.levels[number - 1], name, recording);
    if (!run) return null;
    this.count += 1;
    run.at = this.count;
    const table = this.tables.get(number);
    const before = table.get(name);
    const isBest = !before || compareRuns(run, before) < 0;
    if (isBest) {
      table.set(name, run);
      if (table.size > NAMES_A_LEVEL) table.delete([...table.values()].toSorted(compareRuns).at(-1).name);
      await this.#save();
    }
    const { own, count } = await this.level(number, name);
    return { stars: run.stars, time: run.time, isBest, place: own?.place ?? null, count };
  }

  async level(number, name) {
    await this.ready.get(number);
    return tableOf([...this.tables.get(number).values()].map(shown), name);
  }

  /** The names by all their stars and the sum of their best times. */
  async world(name) {
    await this.full;
    const sums = new Map();
    for (const run of [...this.tables.values()].flatMap((table) => [...table.values()])) {
      const sum = sums.get(run.name) ?? { name: run.name, stars: 0, time: 0, at: 0, levels: 0 };
      sums.set(run.name, {
        ...sum, stars: sum.stars + run.stars, time: sum.time + run.time, at: Math.max(sum.at, run.at), levels: sum.levels + 1,
      });
    }
    return tableOf([...sums.values()], name);
  }

  async recording(number, name) {
    await this.ready.get(number);
    return this.tables.get(number).get(name)?.recording ?? null;
  }
}
