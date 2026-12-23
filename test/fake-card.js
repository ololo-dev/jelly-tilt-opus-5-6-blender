/** A sound card that makes no sound and writes down what it is asked; `card.go(seconds)` lets its time pass. */
import assert from 'node:assert/strict';

class FakeParam {
  value = 0;

  /** All that was asked: [what, value, time]. */
  asked = [];

  #ask(what, value, time) {
    assert.ok(Number.isFinite(value) && Number.isFinite(time) && time >= 0, `${what}(${value}, ${time})`);
    if (what === 'exponentialRampToValueAtTime') assert.ok(value > 0, 'a real card refuses to glide to nothing');
    this.asked.push([what, value, time]);
    this.value = value;
  }

  setValueAtTime(value, time) { this.#ask('setValueAtTime', value, time); }
  linearRampToValueAtTime(value, time) { this.#ask('linearRampToValueAtTime', value, time); }
  exponentialRampToValueAtTime(value, time) { this.#ask('exponentialRampToValueAtTime', value, time); }
  setTargetAtTime(value, time, constant) {
    assert.ok(constant > 0);
    this.#ask('setTargetAtTime', value, time);
  }
}

class FakeNode extends EventTarget {
  constructor(kind) {
    super();
    this.kind = kind;
    this.outputs = [];
    for (const name of ['gain', 'frequency', 'detune', 'Q', 'delayTime']) this[name] = new FakeParam();
  }

  connect(node) { this.outputs.push(node); return node; }
  disconnect() { this.outputs = []; }
  setPeriodicWave() {}
  start(at = 0) { this.startsAt = at; }
  stop(at) {
    assert.ok(at > this.startsAt, 'a sound ends after it began');
    this.stopsAt = at;
  }
}

export class FakeCard {
  currentTime = 0;
  sampleRate = 8000;
  state = 'suspended';
  destination = new FakeNode('destination');
  nodes = [];

  #make(kind) {
    const node = new FakeNode(kind);
    this.nodes.push(node);
    return node;
  }

  createGain() { return this.#make('gain'); }
  createOscillator() { return this.#make('oscillator'); }
  createBiquadFilter() { return this.#make('filter'); }
  createBufferSource() { return this.#make('noise'); }
  createDelay() { return this.#make('delay'); }
  createDynamicsCompressor() { return this.#make('compressor'); }
  createPeriodicWave() { return {}; }
  createBuffer(channels, length) {
    const samples = new Float32Array(length);
    return { getChannelData: () => samples };
  }

  resume() { this.state = 'running'; }
  suspend() { this.state = 'suspended'; }

  go(seconds) {
    if (this.state !== 'running') return;
    this.currentTime += seconds;
    for (const node of this.nodes) {
      if (node.stopsAt > this.currentTime) continue;
      if (node.stopsAt) {
        node.onended?.();
        node.dispatchEvent(new Event('ended'));
      }
    }
    this.nodes = this.nodes.filter(({ stopsAt }) => !(stopsAt <= this.currentTime));
  }
}
