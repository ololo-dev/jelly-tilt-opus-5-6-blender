/**
 * Makes the pictures in assets/ with Blender:
 *   npm run art                    everything
 *   npm run art -- props blob      only these scripts
 *   npm run art -- ground --level 2 --only 5,6 --out /some/dir
 *   npm run art -- map --share 0.3  a small, quick one
 */
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { levels } from './levels.js';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    only: { type: 'string' },
    level: { type: 'string' },
    share: { type: 'string', default: '1' },
    out: { type: 'string', default: 'assets' },
  },
});
const only = values.only?.split(',').map((item) => (Number.isNaN(Number(item)) ? item : Number(item)));

/** Scripts that make many small pictures, each into a folder of its name. */
const IN_FOLDERS = ['props', 'plants', 'creatures'];

function runBlender(script, options) {
  const { status } = spawnSync('blender', [
    '-b', '--factory-startup', '--python-exit-code', '1', '-P', `art/${script}.py`, '--', JSON.stringify(options),
  ], { stdio: 'inherit' });
  if (status !== 0) process.exit(1);
}

for (const script of positionals.length > 0 ? positionals : ['blob', 'flag', 'things', 'props', 'plants', 'creatures', 'far', 'map', 'ground']) {
  if (script === 'ground') {
    const wanted = levels.filter(({ number }) => !values.level || number === Number(values.level));
    for (const level of wanted) runBlender(script, { level, only, out: resolve(values.out, `level-${level.number}`) });
  } else if (script === 'map') {
    runBlender(script, { levels, only, share: Number(values.share), out: resolve(values.out) });
  } else {
    runBlender(script, { only, out: resolve(values.out, IN_FOLDERS.includes(script) ? script : '') });
  }
}
