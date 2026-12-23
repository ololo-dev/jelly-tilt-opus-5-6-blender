import { NOTHING_HELD } from '../rules/world.js';
import { Game } from './game.js';
import { lessonFor } from './lesson.js';
import { newsOf } from './readouts.js';

/** What the player has to have done to know how. */
const LESSONS = new Set(['bump', 'split', 'join']);

/** Leads from the map into the levels and back: ties the game to the stage, the readouts and what is kept. */
export class Session {
  /** Starts on the map, or in the level `first`. */
  constructor(levels, first, { stage, readouts, art, map, progress, board, calm, sound }) {
    Object.assign(this, { levels, stage, readouts, art, map, progress, board, calm, sound, learned: new Set() });
    /** Whose run is being watched, when it is one from the tables. */
    this.runner = null;
    /** The player has stopped the world; the page is out of sight. */
    this.isPaused = false;
    this.isHidden = false;
    readouts.showCalm(calm.on);
    readouts.showSound(sound.choices);
    this.game = new Game(first ?? levels[progress.here - 1]);
    if (first) this.#setUp();
    else this.#showMap();
  }

  /** What buttons and keys can ask for. What lies in front, a table or a question, has the keys to itself. */
  get commands() {
    const behind = (command) => (asked) => { if (!this.board.isInFront) command(asked); };
    const inLevel = (command) => behind(() => { if (!this.map.isShown) command(); });
    return {
      ...this.board.commands,
      split: inLevel(() => { if (!this.isPaused) this.game.split(); }),
      restart: inLevel(() => this.#restart()),
      demo: behind(() => this.#toggleDemo()),
      pause: inLevel(() => this.#pause(!this.isPaused && !this.game.world.finished)),
      music: () => this.#toggleSound('music'),
      sounds: () => this.#toggleSound('sounds'),
      next: behind(() => this.#goOn()),
      open: behind(({ level }) => this.map.goTo(Number(level), () => this.#open(this.levels[level - 1]))),
      map: () => (this.board.isInFront ? this.board.close() : this.#toggleMap()),
      board: () => this.#toggleBoard(),
      watch: ({ level, name }) => this.#watch(this.levels[level - 1], name),
      calm: () => {
        this.calm.toggle();
        this.readouts.showCalm(this.calm.on);
      },
      ask: () => this.readouts.ask(true),
      keep: () => this.readouts.ask(false),
      forget: () => this.#forget(),
    };
  }

  /** The level after this one, once this one is finished and that one open; else null. */
  get next() {
    const { world, level } = this.game;
    return world.finished && this.progress.isOpen(level.number + 1) ? this.levels[level.number] ?? null : null;
  }

  /** The level Lummock is at on the map. */
  get #there() {
    return this.levels[Math.round(this.map.goal) - 1];
  }

  #toggleSound(name) {
    this.sound.toggle(name);
    this.readouts.showSound(this.sound.choices);
  }

  /** Stops the world, its clock and the music, or lets them go on from the same moment. */
  #pause(isPaused) {
    this.isPaused = isPaused;
    this.readouts.showPause(isPaused);
    this.sound.rest(isPaused || this.isHidden);
  }

  /** The page goes out of sight, or comes back: nothing moves meanwhile, paused or not. */
  hide(isHidden) {
    this.isHidden = isHidden;
    this.sound.rest(isHidden || this.isPaused, true);
  }

  #begin(change) {
    const before = this.game.world;
    change();
    if (this.game.world !== before) this.#setUp();
  }

  #open(level, demo = false, recording = undefined) {
    this.runner = null;
    this.map.hide();
    this.game.open(level, demo, recording);
    this.#setUp();
  }

  #restart() {
    this.runner = null;
    this.#begin(() => this.game.restart());
  }

  #toggleDemo() {
    this.runner = null;
    this.#pause(false);
    if (this.map.isShown) this.#open(this.#there, true);
    else this.#begin(() => this.game.toggleDemo());
  }

  /** The tables open from the map, for the level Lummock is at, and after a finish. */
  #toggleBoard() {
    if (this.board.isOpen) this.board.close();
    else if (this.map.isShown) this.board.open(this.#there.number);
    else if (this.game.world.finished) this.board.open(this.game.level.number);
  }

  /** Plays someone's run in its level, the way demo mode plays the walkthrough. */
  async #watch(level, name) {
    const recording = await this.board.recordingOf(level.number, name);
    if (!recording) return;
    this.#open(level, true, recording);
    this.runner = name;
  }

  /** On the map into the level Lummock is at; after a finish to the next one, or to the map if there is none. */
  #goOn() {
    if (this.isPaused) this.#pause(false);
    else if (this.map.isShown) this.#open(this.#there);
    else if (this.next) this.#open(this.next, this.game.demo);
    else if (this.game.world.finished) this.#showMap();
  }

  /** After a finish Lummock rolls on to the level that has opened. */
  #showMap() {
    const { number } = this.game.level;
    if (this.next) this.progress.visit(number + 1);
    this.#pause(false);
    this.board.leave();
    this.readouts.hideCard();
    this.map.show(Math.min(number, this.progress.opened));
  }

  /** From the map back into the level that was left, as it was. */
  #toggleMap() {
    if (!this.map.isShown) this.#showMap();
    else if (!this.game.world.finished && this.#there === this.game.level) this.map.hide();
    else this.#open(this.#there);
  }

  #forget() {
    this.progress.forget();
    this.readouts.ask(false);
    this.game.open(this.levels[0]);
    this.map.show();
  }

  #setUp() {
    const { level, world } = this.game;
    if (this.progress.isOpen(level.number)) this.progress.visit(level.number);
    this.#pause(false);
    this.board.leave();
    this.art.prepare(level);
    this.stage.reset(world);
    this.readouts.hideCard();
    this.readouts.showLevel(level);
  }

  #finish() {
    const { world, isOwn, level, recorder } = this.game;
    const best = this.progress.bestOf(level.number);
    // Someone else's run opens nothing; the walkthrough and the player's own do.
    if (!this.runner) this.progress.finish(world, isOwn);
    this.readouts.showCard(world, { isOwn, runner: this.runner, best }, this.next);
    if (isOwn) this.board.finish(world, recorder.entries);
  }

  /** One picture: `seconds` since the last, `held` what the player holds down. */
  advance(seconds, playerHeld) {
    if (this.isHidden) return;
    this.board.advance(seconds);
    const held = this.board.isInFront ? NOTHING_HELD : playerHeld;
    if (this.map.isShown) {
      this.map.advance(Math.min(seconds, 0.1), held);
      if (this.map.isShown) this.map.paint();
      this.sound.onMap();
      return;
    }
    const { game, stage, readouts, learned } = this;
    if (this.isPaused) {
      // Still painted: the window may have changed its size.
      stage.paint(game.world, game.held.gather);
      return;
    }
    const events = game.advance(seconds, held);
    if (!game.demo) events.filter(({ type }) => LESSONS.has(type)).forEach(({ type }) => learned.add(type));
    stage.advance(game.world, events, Math.min(seconds, 0.1));
    stage.paint(game.world, game.held.gather);
    readouts.show(game.world, game.held, game.demo, lessonFor(game.world, learned), this.runner);
    readouts.tell(newsOf(events), seconds);
    this.sound.inLevel(game.world, events, seconds);
    if (events.some(({ type }) => type === 'finish')) this.#finish();
  }
}
