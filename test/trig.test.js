import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { circleOfDirections, sinCos } from '../src/rules/trig.js';
import { near } from './helpers.js';

test('sine and cosine agree with the real ones up to a quarter turn', () => {
  for (let angle = -1.6; angle <= 1.6; angle += 0.1) {
    const { sin, cos } = sinCos(angle);
    near(assert, sin, Math.sin(angle), 1e-10, `sin ${angle}`);
    near(assert, cos, Math.cos(angle), 1e-10, `cos ${angle}`);
  }
});

test('directions go once around the circle, from straight down', () => {
  const directions = circleOfDirections(28);
  assert.equal(directions.length, 28);
  assert.deepEqual(directions[0], { x: 0, y: -1 });
  for (const { x, y } of directions) near(assert, x * x + y * y, 1, 1e-9);
  near(assert, directions[14].y, 1, 1e-9, 'opposite the first');
});

test('the rules use nothing that differs from browser to browser', () => {
  const folder = new URL('../src/rules/', import.meta.url);
  const allowed = new Set(['sqrt', 'min', 'max', 'abs', 'floor', 'sign', 'PI']);
  for (const file of readdirSync(folder, { recursive: true }).filter((name) => name.endsWith('.js'))) {
    const code = readFileSync(new URL(file, folder), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '');
    for (const [, name] of code.matchAll(/Math\.(\w+)/g)) assert.ok(allowed.has(name), `Math.${name} in ${file}`);
    assert.doesNotMatch(code, /\b(Date|performance|document|window)\b/, file);
  }
});
