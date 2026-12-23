import { isName } from '../rules/ranking.js';

const NAME = 'lummock.name';
const UNSENT = 'lummock.unsent';
const ASKED = 'lummock.asked';
/** Milliseconds after which the server counts as out of reach. */
const PATIENCE = 15000;

/** What the server knows and the page wants: the tables, the runs in them, and the player's own runs on their way there. */
export class Tables {
  constructor(storage = globalThis.localStorage, ask = (...request) => globalThis.fetch(...request)) {
    this.storage = storage;
    this.ask = ask;
    this.name = this.#read(NAME) ?? '';
    /** Runs that wait for a name or for the server, one for each level. */
    this.unsent = this.#read(UNSENT) ?? {};
    this.wasAsked = this.#read(ASKED) ?? false;
    this.sending = Promise.resolve();
  }

  #read(key) {
    try {
      return JSON.parse(this.storage.getItem(key));
    } catch {
      return null;
    }
  }

  #keep(key, value) {
    try {
      this.storage.setItem(key, JSON.stringify(value));
    } catch {
      // Then it is forgotten with the page.
    }
  }

  /** Takes a name as it was typed, or says no. */
  rename(name) {
    if (!isName(name)) return false;
    this.name = name;
    this.#keep(NAME, name);
    return true;
  }

  /** The name is asked for once on a device, whatever the answer. */
  noteAsked() {
    this.wasAsked = true;
    this.#keep(ASKED, true);
  }

  /** The answer as {ok, status, ...what it says}; null when the server is out of reach. */
  async #get(path, options = {}) {
    try {
      const answer = await this.ask(`api/${path}`, { ...options, signal: AbortSignal.timeout(PATIENCE) });
      return { ok: answer.ok, status: answer.status, ...(await answer.json()) };
    } catch {
      return null;
    }
  }

  level(number) {
    return this.#get(`level?${new URLSearchParams({ number, name: this.name })}`);
  }

  world() {
    return this.#get(`world?${new URLSearchParams({ name: this.name })}`);
  }

  run(number, name) {
    return this.#get(`run?${new URLSearchParams({ number, name })}`);
  }

  /** Puts a run on its way; a second one of the same level waits only if it is better. */
  add(run) {
    const waiting = this.unsent[run.level];
    if (waiting && (waiting.stars > run.stars || (waiting.stars === run.stars && waiting.time <= run.time))) return;
    this.unsent[run.level] = run;
    this.#keep(UNSENT, this.unsent);
  }

  /**
   * Sends all that waits, and gives what became of it, by level: the answer, or null if
   * out of reach. One sending waits for the other, so that no run goes twice.
   */
  send() {
    this.sending = this.sending.then(() => this.#sendAll());
    return this.sending;
  }

  async #sendAll() {
    const results = {};
    if (!this.name) return results;
    for (const run of Object.values(this.unsent)) {
      const answer = await this.#get('run', {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...run, name: this.name }),
      });
      results[run.level] = answer;
      // What was refused will be refused again; what found no server, or a broken one, may wait.
      if (answer && answer.status < 500 && this.unsent[run.level] === run) delete this.unsent[run.level];
    }
    this.#keep(UNSENT, this.unsent);
    return results;
  }
}
