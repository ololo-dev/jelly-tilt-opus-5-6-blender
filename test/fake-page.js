/** A page and a canvas without a browser, as far as the game uses them. */
import assert from 'node:assert/strict';

/** A canvas that draws nothing, writes down what it was asked, and refuses what a real one would choke on. */
export function fakeContext() {
  const calls = [];
  const gradient = { addColorStop() {} };
  return new Proxy({ calls, depth: 0, canvas: { width: 1280, height: 720 } }, {
    get(target, name) {
      if (name in target) return target[name];
      return (...values) => {
        for (const value of values) assert.ok(typeof value !== 'number' || Number.isFinite(value), `${name}(${values})`);
        if (name === 'save') target.depth += 1;
        if (name === 'restore') target.depth -= 1;
        calls.push([name, ...values]);
        return String(name).startsWith('create') ? gradient : undefined;
      };
    },
  });
}

/** As much of an element as the page uses. */
export class FakePart extends EventTarget {
  parts = new Map();
  children = [];
  clientWidth = 1280;
  clientHeight = 720;
  scrollWidth = 1280;
  scrollHeight = 720;
  context = fakeContext();
  classes = new Set();
  dataset = {};
  textContent = '';
  hidden = true;
  values = {};
  classList = { toggle: (name, on) => (on ? this.classes.add(name) : this.classes.delete(name)) };
  style = { setProperty: (name, value) => { this.values[name] = value; } };
  setAttribute(name, value) { this.values[name] = value; }
  setPointerCapture() {}
  blur() {}
  append(...parts) { this.children.push(...parts); }
  replaceChildren(...parts) { this.children = parts; }
  focus() { this.isFocused = true; }
  getContext() { return this.context; }
  querySelector(selector) {
    if (!this.parts.has(selector)) this.parts.set(selector, new FakePart());
    return this.parts.get(selector);
  }
  closest() { return this.dataset.command ? this : null; }
}

/** A page whose parts come into being when they are asked for. */
export function fakePage() {
  const whole = new FakePart();
  globalThis.window = Object.assign(new EventTarget(), { devicePixelRatio: 1 });
  globalThis.OffscreenCanvas = class {
    constructor(width, height) { Object.assign(this, { width, height, context: fakeContext() }); }
    getContext() { return this.context; }
  };
  globalThis.document = Object.assign(new EventTarget(), {
    documentElement: new FakePart(),
    querySelector: (selector) => whole.querySelector(selector),
    createElement: () => new FakePart(),
  });
  return { part: (name) => document.querySelector(`[data-part="${name}"]`), root: document.documentElement };
}
