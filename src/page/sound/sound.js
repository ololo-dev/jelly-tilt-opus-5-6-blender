import { phraseFor, voicesFor } from '../../music/answers.js';
import { Conductor } from '../../music/conductor.js';
import { motionOf } from '../../rules/body.js';
import { isHeldUp } from '../../rules/crowd.js';
import { STARS, starsOf } from '../../rules/stars.js';
import { Choice } from '../choice.js';
import { Instruments } from './instruments.js';
import { Noises } from './noises.js';

/** A hop shorter than this does not thin the tune out; a loss is felt so long: seconds. */
const FLIGHT = 0.3;
const ALARM = 5;
const LOUDNESS = { music: 0.62, sounds: 0.8 };
/** How fast a bus is opened or shut without a click, and how long the pause waits for it: seconds. */
const FADE = 0.012;
const FADED = 0.06;
const ECHO = { seconds: 0.29, again: 0.28, share: 0.2 };

const makeCard = () => new (window.AudioContext ?? window.webkitAudioContext)({ latencyHint: 'interactive' });

/** All that is heard: the music that follows the play, and the sounds. Silent until `wake` is called by a touch or a key. */
export class Sound {
  constructor(storage = undefined, openCard = makeCard) {
    this.choices = {
      music: new Choice('lummock.music', () => true, storage),
      sounds: new Choice('lummock.sounds', () => true, storage),
    };
    this.openCard = openCard;
    this.card = null;
    this.isResting = false;
    this.conductor = new Conductor((note) => this.#play(note));
    this.air = 0;
    this.alarm = 0;
  }

  /** The first touch opens the sound card; later ones wake it if the device has put it to sleep. */
  wake() {
    if (!this.card) this.#open();
    if (this.card && !this.isResting && this.card.state !== 'running') this.card.resume();
  }

  #open() {
    try {
      this.card = this.openCard();
    } catch {
      return; // Without a sound card the game is played in silence.
    }
    const { card } = this;
    this.master = card.createGain();
    this.master.connect(card.createDynamicsCompressor()).connect(card.destination);
    this.instruments = new Instruments(card);
    this.buses = Object.fromEntries(Object.entries(this.choices).map(([name, { on }]) => {
      const bus = card.createGain();
      bus.gain.value = on ? LOUDNESS[name] : 0;
      bus.connect(this.master);
      return [name, bus];
    }));
    this.#addEcho(this.buses.music);
    this.noises = new Noises(this.instruments, this.buses.sounds, (time, tone) => this.conductor.toneAt(time, tone));
  }

  /** The music stands in a valley: it comes back softly from the other side. */
  #addEcho(bus) {
    const [delay, again, share] = [this.card.createDelay(1), this.card.createGain(), this.card.createGain()];
    delay.delayTime.value = ECHO.seconds;
    again.gain.value = ECHO.again;
    share.gain.value = ECHO.share;
    bus.connect(delay).connect(again).connect(delay);
    delay.connect(share).connect(this.master);
  }

  #play(note) {
    if (!this.choices.music.on) return;
    if (note.drum) this.instruments.drum(this.buses.music, note);
    else this.instruments.note(this.buses.music, note);
  }

  /** Turns 'music' or 'sounds' on or off. */
  toggle(name) {
    this.choices[name].toggle();
    if (this.card) this.#fade(this.buses[name], this.choices[name].on ? LOUDNESS[name] : 0);
  }

  #fade(bus, loudness) {
    bus.gain.setTargetAtTime(loudness, this.card.currentTime, FADE);
  }

  /** Stops the time of the sound card and all that sounds, or lets it go on from the same moment. `atOnce` when no time is left to fade. */
  rest(isResting, atOnce = false) {
    if (isResting === this.isResting) return;
    this.isResting = isResting;
    clearTimeout(this.falling);
    if (!this.card) return;
    this.#fade(this.master, isResting ? 0 : 1);
    if (!isResting) this.card.resume();
    else if (atOnce) this.card.suspend();
    else this.falling = setTimeout(() => this.card.suspend(), FADED * 1000);
  }

  get #isHeard() {
    return this.card !== null && !this.isResting;
  }

  /** One picture of the map. */
  onMap() {
    if (!this.#isHeard) return;
    this.#lead('map', null);
    this.noises.roll(0, this.card.currentTime);
  }

  #lead(place, play) {
    this.conductor.changeTo(place);
    this.conductor.follow(voicesFor(play));
    this.conductor.advance(this.card.currentTime);
  }

  /** One picture of a level: what has happened in it, and how the blobs are. */
  inLevel(world, events, dt) {
    const { blobs, berries, eaten, finished, level } = world;
    const isUp = blobs.length > 0 && !blobs.some(isHeldUp);
    this.air = isUp ? this.air + dt : 0;
    this.alarm = events.some(({ type }) => type === 'lost' || type === 'prick') ? ALARM : this.alarm - dt;
    if (!this.#isHeard) return;
    const now = this.card.currentTime;
    this.#lead(level.region, {
      size: Math.max(1, ...blobs.map(({ body }) => body.size)),
      blobs: blobs.length,
      inAir: this.air > FLIGHT,
      isComplete: eaten === berries.length,
      isAlarmed: this.alarm > 0,
      finished,
    });
    const phrase = phraseFor(events, berries.length - eaten);
    if (phrase) this.conductor.answer(phrase);
    this.noises.hear(events, now);
    const rolling = blobs.filter(isHeldUp).map(({ body }) => motionOf(body)).map(({ vx, vy }) => Math.hypot(vx, vy));
    this.noises.roll(finished ? 0 : Math.max(0, ...rolling), now);
    if (events.some(({ type }) => type === 'finish')) this.noises.stars(STARS.map((name) => starsOf(world)[name]), now);
  }
}
