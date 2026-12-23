/** Something the player turns on or off: as `usual` until it is chosen, then as chosen, on every visit. */
export class Choice {
  constructor(key, usual, storage = globalThis.localStorage) {
    Object.assign(this, { key, usual, storage });
    try {
      this.chosen = JSON.parse(storage.getItem(key));
    } catch {
      this.chosen = null;
    }
  }

  get on() {
    return this.chosen ?? this.usual();
  }

  toggle() {
    this.chosen = !this.on;
    try {
      this.storage.setItem(this.key, JSON.stringify(this.chosen));
    } catch {
      // Then the choice lasts as long as the page.
    }
  }
}
