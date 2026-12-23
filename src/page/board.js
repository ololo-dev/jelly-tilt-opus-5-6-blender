import { HOUSE, LONGEST_NAME } from '../rules/ranking.js';
import { LONGEST_RUN } from '../rules/recording.js';
import { STEP } from '../rules/numbers.js';
import { countStars, starsOf } from '../rules/stars.js';
import { showTime } from './readouts.js';

/** Seconds between two looks at the server while a table is open: others are playing too. */
const LOOKS_AGAIN = 4;
/** Seconds the stars of a finish have to themselves before the name is asked for. */
const STARS_FIRST = 2.4;
const AWAY = 'The tables are out of reach. Your stars and times are kept here.';

const find = (name) => document.querySelector(`[data-part="${name}"]`);

function element(tag, className, text = '') {
  const made = document.createElement(tag);
  made.className = className;
  // Always as text: a name may look like markup and must not become any.
  made.textContent = text;
  return made;
}

/** One line of a table: place, name, stars and time. A run can be watched, so its line is a button. */
function makeRow({ place, name, stars, time }, own, number) {
  const line = document.createElement('li');
  const row = element(number ? 'button' : 'div', 'row');
  if (number) {
    row.type = 'button';
    Object.assign(row.dataset, { command: 'watch', level: number, name });
    row.setAttribute('aria-label', `${place}. ${name}, ${stars} stars, ${showTime(time)}. Watch this run`);
  }
  row.classList.toggle('is-own', name === own);
  row.classList.toggle('is-house', name === HOUSE);
  row.style.setProperty('--place', place);
  const won = element('span', 'won', number ? '★'.repeat(stars) : `★ ${stars}`);
  row.append(element('b', 'rank', String(place)), element('bdi', 'who', name), won, element('span', 'took', showTime(time)));
  if (number) row.append(element('span', 'play', '▶'));
  line.append(row);
  return line;
}

/** What is said of a run that was sent. */
export function wordsOfPlace(answer) {
  if (answer === null) return AWAY;
  if (!answer.ok) return 'This run is not in the table.';
  const place = `Place ${answer.place} of ${answer.count}`;
  return answer.isBest ? `${place} in the table` : `Your best run stands: place ${answer.place} of ${answer.count}`;
}

/** The leaderboard: asks for the name, sends the runs, shows the tables. */
export class Board {
  constructor(levels, tables) {
    Object.assign(this, { levels, tables, number: 1, isWorld: false, isOpen: false, isNaming: false, untilLook: 0, untilNaming: null });
    this.panel = find('board');
    this.naming = find('naming');
    this.input = find('name-input');
    this.place = find('card-place');
    /** Counts the questions, so that a late answer to an old one is not shown. */
    this.asked = 0;
    /** The level whose finish is on the page, or null. */
    this.finished = null;
  }

  get isInFront() {
    return this.isOpen || this.isNaming;
  }

  get commands() {
    return {
      'board-level': () => this.#show(this.number, false),
      'board-world': () => this.#show(this.number, true),
      'board-back': () => this.#show(Math.max(1, this.number - 1), false),
      'board-on': () => this.#show(Math.min(this.levels.length, this.number + 1), false),
      'board-close': () => this.close(),
      rename: () => this.askName(),
      'name-later': () => this.#stopNaming(),
      name: () => this.#takeName(),
    };
  }

  /** A run of the player's own has come home. */
  finish(world, recording) {
    this.finished = world.level.number;
    this.place.textContent = '';
    if (world.step >= LONGEST_RUN) {
      this.place.textContent = `Runs over ${Math.round((LONGEST_RUN * STEP) / 60)} minutes are not sent.`;
      return Promise.resolve();
    }
    this.tables.add({ level: world.level.number, recording, time: world.time, stars: countStars(starsOf(world)) });
    if (this.tables.name) return this.#send();
    this.untilNaming = this.tables.wasAsked ? null : STARS_FIRST;
    if (this.tables.wasAsked) this.place.textContent = 'Your run waits for a name: open the table.';
    return Promise.resolve();
  }

  /** The level is left, and with it what was to be said there. */
  leave() {
    this.untilNaming = null;
    this.finished = null;
    this.place.textContent = '';
    this.close();
  }

  async #send() {
    if (this.tables.unsent[this.finished]) this.place.textContent = 'The server plays your run…';
    const answers = await this.tables.send();
    // By now another level may be open, or another sending have had this run.
    if (this.finished in answers) this.place.textContent = wordsOfPlace(answers[this.finished]);
    if (this.isOpen) await this.#look();
  }

  askName() {
    this.tables.noteAsked();
    this.untilNaming = null;
    this.isNaming = true;
    this.naming.hidden = false;
    find('name-problem').textContent = '';
    this.input.value = this.tables.name;
    this.input.focus();
  }

  #stopNaming() {
    this.isNaming = false;
    this.naming.hidden = true;
  }

  async #takeName() {
    const isFree = this.input.value !== HOUSE;
    if (!isFree || !this.tables.rename(this.input.value)) {
      find('name-problem').textContent = isFree ? `A name has 1 to ${LONGEST_NAME} letters.` : `${HOUSE} is the valley's own name.`;
      return;
    }
    this.#stopNaming();
    await this.#send();
  }

  /** Opens at the table of a level. */
  open(number) {
    this.isOpen = true;
    this.panel.hidden = false;
    this.#show(number, false);
    // What found no server before may find it now.
    if (this.tables.name && Object.keys(this.tables.unsent).length > 0) this.#send();
  }

  close() {
    this.isOpen = false;
    this.panel.hidden = true;
    this.#stopNaming();
  }

  #show(number, isWorld) {
    Object.assign(this, { number, isWorld });
    find('board-title').textContent = isWorld ? 'The whole world' : `${number} ${this.levels[number - 1].name}`;
    find('board-back').disabled = isWorld || number === 1;
    find('board-on').disabled = isWorld || number === this.levels.length;
    find('board-level').setAttribute('aria-pressed', String(!isWorld));
    find('board-world').setAttribute('aria-pressed', String(isWorld));
    find('board-name').textContent = this.tables.name || 'no name yet';
    find('board-rows').replaceChildren();
    find('board-own').replaceChildren();
    find('board-note').textContent = 'Asking the server…';
    return this.#look();
  }

  async #look() {
    this.untilLook = LOOKS_AGAIN;
    this.asked += 1;
    const { asked, number, isWorld } = this;
    const table = await (isWorld ? this.tables.world() : this.tables.level(number));
    if (asked !== this.asked || !this.isOpen) return;
    const isThere = Boolean(table?.ok);
    find('board-note').textContent = isThere ? this.#noteFor(table) : AWAY;
    if (!isThere) return;
    const watched = isWorld ? null : number;
    const { name } = this.tables;
    find('board-name').textContent = name || 'no name yet';
    find('board-rows').replaceChildren(...table.rows.map((row) => makeRow(row, name, watched)));
    const isOutside = table.own && !table.rows.some((row) => row.name === name);
    find('board-own').replaceChildren(...(isOutside ? [makeRow(table.own, name, watched)] : []));
  }

  #noteFor({ own }) {
    if (this.isWorld) return 'More stars first, then the shorter sum of best times.';
    return own ? 'Pick a run to watch it.' : 'Pick a run to watch it. Yours is not here yet.';
  }

  advance(seconds) {
    if (this.untilNaming !== null) {
      this.untilNaming -= seconds;
      if (this.untilNaming <= 0) this.askName();
    }
    if (!this.isOpen) return;
    this.untilLook -= seconds;
    if (this.untilLook <= 0) this.#look();
  }

  /** The recording of a run in the table, or null when it cannot be had. */
  async recordingOf(number, name) {
    const run = await this.tables.run(number, name);
    if (!run?.ok) find('board-note').textContent = AWAY;
    return run?.ok ? run.recording : null;
  }
}
