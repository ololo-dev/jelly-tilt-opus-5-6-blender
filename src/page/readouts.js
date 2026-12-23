import { motionOf } from '../rules/body.js';
import { sizeOf } from '../rules/crowd.js';
import { STARS, starsOf } from '../rules/stars.js';
import { chargeOf } from '../rules/world.js';

/** Seconds that a piece of news stays on the screen. */
const NEWS_TIME = 2.6;

export const showTime = (seconds) => `${seconds.toFixed(2)} s`;

/** How far the foremost blob is along the way from start to flag, from 0 to 1. */
export function progressOf({ level, blobs }) {
  if (blobs.length === 0) return 1;
  const front = Math.max(...blobs.map(({ body }) => motionOf(body).x));
  return Math.min(1, Math.max(0, (front - level.start) / (level.flag - level.start)));
}

/** What the finish card says; `best` is the player's best time before this run, or null; `runner` whose run was watched. */
export function finishWords({ time, lost }, { isOwn, runner = null, best = null }) {
  if (runner) return { title: `That was the run of ${runner}`, detail: 'Now you.' };
  if (!isOwn) return { title: 'That is one way to do it', detail: 'Watched stars are not kept. Now you.' };
  const title = lost === 0 ? 'Lummock is home' : 'Most of Lummock is home';
  if (best === null) return { title, detail: 'Your first time here.' };
  if (time < best) return { title: 'Your fastest yet', detail: `${showTime(best - time)} faster than before.` };
  return { title, detail: `Your best is ${showTime(best)}.` };
}

/** What is worth telling of the things that happened, or null. */
export function newsOf(events) {
  if (events.some(({ type }) => type === 'over')) return 'All lost. The level starts over.';
  const losses = events.filter(({ type }) => type === 'lost' || type === 'prick');
  if (losses.length === 0) return null;
  // Thorns take one; a pit takes all there is of a blob.
  const lost = losses.reduce((sum, { type, blob }) => sum + (type === 'prick' ? 1 : blob.body.size), 0);
  return `${lost} lost, ${losses.at(-1).left} left`;
}

const find = (name) => document.querySelector(`[data-part="${name}"]`);

/** The words, buttons and pads over the picture. */
export class Readouts {
  constructor() {
    this.root = document.documentElement;
    this.parts = Object.fromEntries(
      ['name', 'time', 'berries', 'here', 'home', 'dot', 'demo', 'card', 'news', 'next', 'ask', 'playing', 'paused'].map((name) => [name, find(name)]),
    );
    this.pads = { left: find('left'), right: find('right'), gather: find('gather') };
    this.split = find('split');
    this.newsLeft = 0;
  }

  showLevel({ name }) {
    this.parts.name.textContent = name;
  }

  show(world, held, demo, lesson, runner = null) {
    const { time, berries, here, home, dot, demo: demoButton } = this.parts;
    time.textContent = showTime(world.time);
    berries.textContent = `${world.eaten}/${world.berries.length}`;
    here.textContent = String(sizeOf(world.blobs));
    home.textContent = String(world.arrived);
    dot.style.setProperty('--along', progressOf(world));
    this.root.style.setProperty('--charge', chargeOf(world));
    const playing = demo && !world.finished;
    this.root.classList.toggle('is-demo', playing);
    this.root.classList.toggle('is-finished', world.finished);
    this.root.dataset.lesson = playing || world.finished ? '' : lesson ?? '';
    this.parts.playing.textContent = runner ? `This is ${runner}.` : 'It plays itself.';
    demoButton.setAttribute('aria-pressed', String(playing));
    for (const [name, pad] of Object.entries(this.pads)) pad.classList.toggle('is-held', held[name]);
    this.split.classList.toggle('is-held', held.split);
  }

  /** Shows a piece of news for a while; without one, lets the last run out. */
  tell(news, dt) {
    this.newsLeft = news ? NEWS_TIME : this.newsLeft - dt;
    if (news) this.parts.news.textContent = news;
    this.parts.news.hidden = this.newsLeft <= 0;
  }

  showCard(world, run, next) {
    const { title, detail } = finishWords(world, run);
    find('card-title').textContent = title;
    find('card-home').textContent = `${world.arrived} home`;
    find('card-berries').textContent = `${world.eaten} of ${world.berries.length} berries`;
    find('card-time').textContent = showTime(world.time);
    find('card-par').textContent = `par ${world.level.par} s`;
    const stars = starsOf(world);
    for (const name of STARS) find(`star-${name}`).classList.toggle('is-won', stars[name]);
    find('card-detail').textContent = detail;
    this.parts.next.hidden = !next;
    if (next) find('next-name').textContent = next.name;
    this.parts.card.hidden = false;
  }

  hideCard() {
    this.parts.card.hidden = true;
  }

  /** Says whether there is less motion, on its button and to the styles. */
  showCalm(isCalm) {
    this.root.classList.toggle('is-calm', isCalm);
    find('calm').setAttribute('aria-pressed', String(isCalm));
  }

  /** Says whether music and sounds are on: {music, sounds}, each with `on`. */
  showSound(choices) {
    for (const [name, { on }] of Object.entries(choices)) {
      find(name).setAttribute('aria-pressed', String(on));
      find(name).setAttribute('title', `${name === 'music' ? 'Music' : 'Sounds'}: ${on ? 'on' : 'off'}`);
    }
  }

  showPause(isPaused) {
    this.root.classList.toggle('is-paused', isPaused);
    this.parts.paused.hidden = !isPaused;
    find('pause').setAttribute('aria-pressed', String(isPaused));
  }

  /** Asks whether all that is kept shall be forgotten, or stops asking. */
  ask(isAsking) {
    this.parts.ask.hidden = !isAsking;
  }
}
