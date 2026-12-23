# Lummock

A browser game in which the player never touches the hero. **Lummock** is a lump
of persimmon jelly with a dark pip adrift inside. The player tilts the whole
valley to make it roll and bumps the valley to make it jump. Berries make it
grow; it bursts into singles to pass a squeeze and gathers again behind it. Twelve
levels lie on a map; levels 3 to 6 each bring in one new thing, 7 to 12 combine them.

    run: npm start
    test: npm test
    coverage: npm run coverage
    play: npm run --silent play
    music: npm run --silent music

- `run:` serves the game at http://localhost:4173 (`PORT=5000 npm start` for another port)
  and keeps the leaderboard in `data/board.json` (`BOARD=/some/file.json` for another place).
- `test:` runs the rules, the page's logic and the asset checks; no browser, no install.
- `coverage:` runs the same suite with coverage, and writes `coverage/lcov.info`.
- `play:` plays the walkthrough of every level without a browser and prints one line of JSON for each.
- `music:` prints one line of JSON for each tune, read from the score the page plays.

Nothing has to be installed to run, test or play: Node 22 or newer is enough.
`npm install` is needed only for the tools that drive a real Chrome.

## Commands for the pictures and the page

Run `npm install` once for the first two; they use the installed Chrome.

- `npm run capture -- --to /some/dir` takes every still in demo mode;
  `npm run capture -- --to docs/split film-2 stopped` only those named. The names
  are in `tools/capture.js`; `film-1` to `film-12` are the levels in demo
  mode, `world` is played with keys from the map on. The `map` pictures load a
  sample of kept progress (`HALFWAY`), so that some places are open and some closed.
- `npm run test:page` plays the real page with keys, and finishes every level with fingers.
- `npm run art` makes all of `assets/` with Blender (some minutes);
  `npm run art -- ground --level 2 --only 5` makes one tile. Run one at a time: two
  renders on one graphics card are slower than one after the other.
- `npm run record` plays the tactics in `tools/tactics.js` and writes them into the
  levels as their walkthroughs; `npm run record -- 2 --try` only shows level 2.

## Playing

| Do            | Keys            | Touch                        |
|---------------|-----------------|------------------------------|
| Tilt          | hold ← → or A D | hold a pad in a lower corner |
| Bump          | hold both, let go | hold both, let go          |
| Split         | ↓ or S          | tap Split                    |
| Gather        | hold ↑ or W     | hold Gather                  |
| Start again   | R               | the round arrow at the top   |
| Demo mode     | P               | the triangle at the top      |
| Next level    | Enter or N      | the button after the finish  |
| Pause         | Space           | the two bars at the top right |
| Music, sounds | U and O         | the note and the loudspeaker beside it |
| Map           | M or Esc        | the map at the top           |
| Leaderboard   | T on the map or after a finish | Table         |
| Less motion   | L               | the button at the foot of the map |
| On the map    | ← → roll along the trail, Enter goes in | tap a place |

The game opens on the map (at `/#7` in a level, to look at it). Demo mode plays
whichever level is open; tilt, split or gather takes the world back. A level opens
when the one before it is finished. Watched stars and times are not kept.

## Stack

- Plain JavaScript modules, no bundler and no runtime dependency. The browser
  and Node load the very same files from `src/rules`.
- Canvas 2D for the picture, HTML and CSS for the readouts and buttons.
- `node:test` for the tests, and Node's own coverage.
- Blender 5.3, headless, for the pictures of the world (`art/`). The results are
  committed in `assets/`, so Blender is needed only to change them.
- `playwright-core` with the installed Chrome, for captures and the page check.

## Layout

| Path          | What lives there                                                        |
|---------------|-------------------------------------------------------------------------|
| `src/rules/`  | The rules of the world. No DOM, no drawing, no clock, no randomness. `things/` has a file for each kind of thing. |
| `src/levels/` | A JSON file for each level, and `index.json`, the order they are played in. |
| `src/music/`  | The tunes as data, the score made of them, what the play changes, and the conductor. No sound card, so Node runs it too. |
| `src/page/`   | The page: input, camera, painters, readouts. It reads the world and never writes to it, except by handing over which keys are held. `things/` has the look of each kind, `living/` the plants and creatures, `sound/` all that is heard. |
| `server/`     | The leaderboard: `board.js` keeps the tables, `api.js` answers for them. |
| `tools/`      | The server of the files, the `play:` command, the recorder, the captures.             |
| `art/`        | Blender scripts that make every file in `assets/`.                       |
| `test/`       | The suite of `npm test`; `test/browser/` needs Chrome and runs by itself. |
| `docs/`       | Recordings and stills: `demo/` of level 1, `split/` of level 2, `things/` of levels 3 to 6, `world/` of the map, `board/` of the leaderboard, `living/` of the plants and creatures, `music/` the notes on the tunes and the controls. |

## A level

A new level is a new JSON file, its name in `index.json`, its tactics in
`tools/tactics.js`, then `npm run record` and `npm run art -- ground --level 13`.

- `ground` is a list of lands, each a line of `[x, y]` from left to right; the gap
  between two lands is a pit. `rocks` hang in the air, their corners clockwise.
- `doors` have a `shape` like a rock, and a `plate` `[from, to]`: a weigh-stone that
  opens the door when one single blob of at least `needs` stands on it.
- `par` is the time in seconds for the third star; the walkthrough must keep to it.
- `region` is `meadow`, `banks`, `heath` or `ridge`: soil and light in `art/regions.py`,
  sun, plants and creatures in `src/page/regions.js`.
- `place` is where the level stands on the map, in per cent of the picture. After a
  change run `npm run art -- map`: trail, ponds and landmarks follow the levels.
- `berries` are `[x, y]`; `walkthrough` is `[step, "right+gather"]`: these keys from
  that step on. `picture`, `sky`, `region` and `scenery` are only for the eye.

## Things

`things` in a level's file is a list of entries, each with its `kind`, its place
and its numbers:

| kind     | entry                          | what it does                                   |
|----------|--------------------------------|------------------------------------------------|
| `bounce` | `from`, `to`                   | a skin on the ground: throws a blob back faster than it came, up to a limit |
| `wind`   | `box` [left, bottom, right, top], `speed` [x, y] | presses on the outline that faces it: lifts singles, not grown blobs |
| `thorns` | `from`, `to`, `height`, and `hangs` if it hangs down from there | each prick costs one single and throws the blob away |
| `water`  | `from`, `to` (its banks), `level` | carries blobs; its surface stays level on the screen, so tilting lifts it at one bank |

A new kind is a file in `src/rules/things/`, one in `src/page/things/`, and a
line in the `index.js` of each. A new place for an old kind needs no code.

## The living world

Only for the eye: nothing in `src/rules` knows of it, and a test guards that.

- `living/plants.js` grows plants from the level by a rule, `chance.js` in the place of
  chance: the same on every visit. `living/room.js` keeps them off things, doors and flag.
- Each plant is a spring: gravity, breeze and blobs move its rest, a bump gives it speed.
- `living/creatures/` has a file for each kind. `Creature` has what they share (blink,
  gaze, slide, being thrown up); a kind says in `live` what it does. Every region has
  one that flees (Snib, Flit), one that watches or follows (Peerpod, Dawdle) and one
  that minds its own business (Plod, Stilter).
- The bodies are pictures from `art/creatures.py`, the heads of flowers from
  `art/plants.py`; stems, legs, necks and eyes are drawn, for they move. The boxes in
  `parts.js` and `plants.js` must stay those the scripts return.
- `Face` has a temper from its blob's number, so singles do not react as one.
- `Calm` is less motion: as the device asks until the player chooses. The level is drawn
  upright, plants and creatures keep still, and `paint-pull.js` shows the pull.

## Music and sound

`docs/music/notes.md` has the tunes, their melodies and what the play does to them.

- `src/music/tunes.js` has a tune for the map and for each region. A bar that is not full
  is refused; tests keep every note in its key and every strong one in its chord. A new
  region needs a tune: an entry there, with its name in `for`, and its lines in the notes.
- `answers.js` says which voices are heard for what is seen of a level (`voicesFor`), and
  which phrase answers an event (`PHRASES`, `phraseFor`).
- `Conductor` hands out notes a quarter of a second ahead by the sound card's clock. Every
  change counts from the next beat not handed out yet, so nothing is cut or begun anew.
- `src/page/sound/sound.js` opens the sound card at the first touch or key and has a bus
  each for music and sounds. `instruments.js` makes the notes, `noises.js` a sound for each
  event, in the chord of the moment; `STAR_DROPS` there and the delays in `style.css` go together.
- A pause stops the world, its clock and the sound card's time (`Session.#pause`); a page
  out of sight does the same (`Session.hide`). `Choice` keeps what is turned on or off.

## The leaderboard

A run is its recording: `[[step, "right+gather"], ...]`, an entry for each change of
the keys, as in a walkthrough. `Recorder` writes it down, `judge` plays it, both in
`src/rules/recording.js`, so page, server and `play:` use the same rules.

- The server believes nothing but the recording. It checks its form and length
  (`isRecording`), plays it, and enters the time and the stars that come out.
- The first key begins the world anew, so a recording begins at step 0 without waiting.
- A run counts as the player's own only if no demo was in it (`Game.isOwn`).
- The walkthroughs stand in the tables as `Old Valley`; nobody else can take that name.
- `data/board.json` keeps a mark of each level with its runs. When a level or its
  walkthrough changes, the server plays that level's runs again at its next start;
  so `npm run record` after a change to the rules sees to the tables as well.
- `src/page/tables.js` talks to the server and keeps runs that could not be sent;
  `src/page/board.js` shows it. Names are only ever set as `textContent`.
- Other names in the pictures of `docs/board/` are sample players that
  `tools/capture.js` sends to a server of its own.

## Rules worth knowing before a change

- **Units**: metres, seconds, radians; x right, y up. Everything in `src/rules`
  is in the level's own frame, and it is *gravity* that turns. The page turns
  the picture by the same angle, so down on the screen is where gravity pulls.
- **Tilt is positive when the right side goes down.**
- **Fixed steps**: the world moves only through `stepWorld(world, held)`, 1/120 s
  at a time. `FixedClock` turns real time into whole steps.
- **The same everywhere**: a walkthrough must end the same way in every browser,
  so the rules use only arithmetic and `Math.sqrt`, which are exact by
  standard. No `Math.sin`, `Math.hypot`, `Math.random` or `Date` in `src/rules`;
  `trig.js` has the sine and cosine. A test guards this.
- **A softness that is real**: the blob is a ring of points with springs between
  neighbours and pressure inside. Ground, friction and gravity act on points.
  Two blobs push each other apart point by point as well.
- **The bump** fires when the first of the two keys is let go. While both are
  held they cancel out and the world swings level.
- **Size**: a blob of size n has n times the body, and as many springs and points as
  its rim needs. From size 3 on it has a heart: points across from each other stay
  1.46 m apart, which is why no tilt can press it through a 1.3 m squeeze.
- **Gather** joins one touching pair at a time; **split** answers to the key going
  down, not to its being held.
- **The flag** is a pole: a blob whose centre is within 1 m of it, at any height up
  to its top, has come home. With no blob left the level is finished; if none
  came home it starts over.
- **Stars** (`stars.js`): one for the finish, one for every berry, one for the par time.
- **The time** starts with the first key, not with the page.
- After any change to the numbers in `src/rules`, run `npm run record` to record
  the walkthrough anew; the tests say when it no longer reaches the flag.
- A picture never decides what happens. If `assets/` is missing, the game still
  plays, drawn in plain shapes.
