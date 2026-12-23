/**
 * What the player holds down. A thing may be held by several at once - an arrow,
 * a letter, a thumb - and is free when the last lets go.
 */
export class HeldKeys {
  #holders = { left: new Set(), right: new Set(), gather: new Set() };

  press(name, holder) {
    this.#holders[name].add(holder);
  }

  release(holder) {
    for (const holders of Object.values(this.#holders)) holders.delete(holder);
  }

  releaseAll() {
    for (const holders of Object.values(this.#holders)) holders.clear();
  }

  get now() {
    const { left, right, gather } = this.#holders;
    return { left: left.size > 0, right: right.size > 0, gather: gather.size > 0, split: false };
  }
}

const HOLDS = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'gather', KeyW: 'gather',
};
const COMMANDS = {
  ArrowDown: 'split', KeyS: 'split', KeyR: 'restart', KeyP: 'demo', KeyN: 'next', Enter: 'next', KeyM: 'map', Escape: 'map', KeyT: 'board', KeyL: 'calm',
  Space: 'pause', KeyU: 'music', KeyO: 'sounds',
};

/** What a key on the keyboard means: {hold}, {command} or nothing. */
export function meaningOf(code) {
  if (HOLDS[code]) return { hold: HOLDS[code] };
  if (COMMANDS[code]) return { command: COMMANDS[code] };
  return null;
}
