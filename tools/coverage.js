/** Runs the test suite with coverage: a table on the screen, lcov in coverage/. */
import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';

mkdirSync('coverage', { recursive: true });
const { status } = spawnSync(process.execPath, [
  '--test', '--experimental-test-coverage', '--test-coverage-include=src/**', '--test-coverage-include=server/**', '--test-coverage-include=tools/serve.js',
  '--test-reporter=spec', '--test-reporter-destination=stdout',
  '--test-reporter=lcov', '--test-reporter-destination=coverage/lcov.info',
  'test/*.test.js',
], { stdio: 'inherit' });
process.exitCode = status ?? 1;
