/** The instruments, made of nothing but waves: each turns a note into sound on a bus of the sound card. */
import { frequencyOf } from '../../music/notes.js';
import { chanceAt } from '../chance.js';

/**
 * waves: loudness of the overtones, the ground tone first; attack, fade and
 * release in seconds; stays: the share that a held note fades to; ring: another
 * wave over it, [times the frequency, loudness], as in a bell.
 */
const INSTRUMENTS = {
  whistle: { waves: [1, 0.12, 0.05], attack: 0.03, fade: 0.2, stays: 0.7, release: 0.06, gain: 0.23, vibrato: 7 },
  reed: { waves: [1, 0.1, 0.42, 0.06, 0.2, 0.03, 0.08], attack: 0.04, fade: 0.25, stays: 0.65, release: 0.07, gain: 0.22, vibrato: 4 },
  squeeze: { waves: [1, 0.5, 0.33, 0.22, 0.12, 0.08], attack: 0.045, fade: 0.3, stays: 0.8, release: 0.06, gain: 0.21, vibrato: 9 },
  bell: { waves: [1, 0, 0.06], attack: 0.004, fade: 0.55, stays: 0, release: 0.35, gain: 0.26, ring: [2.76, 0.22] },
  harp: { waves: [1, 0.42, 0.2, 0.1, 0.05], attack: 0.005, fade: 0.28, stays: 0, release: 0.12, gain: 0.24 },
  bass: { waves: [1, 0.45, 0.16, 0.06], attack: 0.012, fade: 0.5, stays: 0.45, release: 0.07, gain: 0.42 },
};
const NOISE_SECONDS = 1.5;
const VIBRATO_SPEED = 5.2;

export class Instruments {
  constructor(ctx) {
    this.ctx = ctx;
    this.waves = Object.fromEntries(Object.entries(INSTRUMENTS).map(([name, { waves }]) => (
      [name, ctx.createPeriodicWave(new Float32Array(waves.length + 1), Float32Array.from([0, ...waves]))]
    )));
    this.noise = ctx.createBuffer(1, Math.round(NOISE_SECONDS * ctx.sampleRate), ctx.sampleRate);
    this.noise.getChannelData(0).forEach((_, i, samples) => { samples[i] = 2 * chanceAt(7, i) - 1; });
    this.vibrato = ctx.createOscillator();
    this.vibrato.frequency.value = VIBRATO_SPEED;
    this.vibrato.start();
  }

  /** A gain that rises to `peak`, fades to `rest` and is let go after `seconds`. */
  #shape(bus, { at, seconds, peak, rest = 0, attack, fade, release }) {
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(peak, at + attack);
    gain.gain.setTargetAtTime(rest, at + attack, fade);
    gain.gain.setTargetAtTime(0, at + Math.max(attack, seconds), release);
    gain.connect(bus);
    return { gain, end: at + Math.max(attack, seconds) + release * 7 };
  }

  /** Runs a source from `at` until its shape is silent. */
  #run(source, { gain, end }, at) {
    source.connect(gain);
    source.start(at);
    source.stop(end);
    source.onended = () => gain.disconnect();
  }

  note(bus, { instrument, at, seconds, pitch, loudness }) {
    const { attack, fade, stays, release, gain: loud, ring, vibrato } = INSTRUMENTS[instrument];
    const peak = loud * loudness;
    const voice = (times, share) => {
      const shape = this.#shape(bus, { at, seconds, peak: peak * share, rest: peak * share * stays, attack, fade: fade / times, release: release / times });
      const source = this.ctx.createOscillator();
      source.setPeriodicWave(this.waves[instrument]);
      source.frequency.value = frequencyOf(pitch) * times;
      if (vibrato) this.#sway(source, vibrato);
      this.#run(source, shape, at);
    };
    voice(1, 1);
    if (ring) voice(...ring);
  }

  #sway(source, cents) {
    const depth = this.ctx.createGain();
    depth.gain.value = cents;
    this.vibrato.connect(depth).connect(source.detune);
    source.addEventListener('ended', () => this.vibrato.disconnect(depth));
  }

  /** A tone that glides from one frequency to another: knocks, drops and boings. */
  glide(bus, { at, from, to, seconds, loudness, wave = 'sine' }) {
    const source = this.ctx.createOscillator();
    source.type = wave;
    source.frequency.setValueAtTime(from, at);
    source.frequency.exponentialRampToValueAtTime(to, at + seconds);
    this.#run(source, this.#shape(bus, { at, seconds, peak: loudness, attack: 0.004, fade: seconds / 2, release: 0.03 }), at);
  }

  /** A breath of noise about a frequency. */
  hiss(bus, { at, frequency, to = frequency, width = 1, seconds, loudness, attack = 0.004 }) {
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = width;
    filter.frequency.setValueAtTime(frequency, at);
    filter.frequency.exponentialRampToValueAtTime(to, at + seconds);
    const shape = this.#shape(bus, { at, seconds, peak: loudness, attack, fade: seconds / 2, release: 0.03 });
    const source = this.ctx.createBufferSource();
    source.buffer = this.noise;
    source.loop = true;
    filter.connect(shape.gain);
    this.#run(source, { gain: filter, end: shape.end }, at);
    source.addEventListener('ended', () => shape.gain.disconnect());
  }

  drum(bus, { drum, at, loudness }) {
    if (drum === 'thump') this.glide(bus, { at, from: 130, to: 48, seconds: 0.16, loudness: 0.55 * loudness });
    if (drum === 'wood') this.glide(bus, { at, from: 900, to: 720, seconds: 0.035, loudness: 0.16 * loudness, wave: 'triangle' });
    if (drum === 'brush') this.hiss(bus, { at, frequency: 5200, width: 0.7, seconds: 0.07, loudness: 0.16 * loudness });
  }
}
