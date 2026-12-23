/** The levels, for everything that runs without a browser. */
import { readFile } from 'node:fs/promises';
import { loadLevels } from '../src/levels/load.js';

export const LEVELS_FOLDER = new URL('../src/levels/', import.meta.url);

export const levels = await loadLevels(async (name) => JSON.parse(await readFile(new URL(name, LEVELS_FOLDER), 'utf8')));
