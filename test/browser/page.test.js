/** The real page in the installed Chrome: npm run test:page */
import assert from 'node:assert/strict';
import test from 'node:test';
import { setTimeout } from 'node:timers/promises';
import { STEP } from '../../src/rules/numbers.js';
import { heldAt } from '../../src/rules/walkthrough.js';
import { seconds, withGame } from '../../tools/browser.js';
import { levels } from '../../tools/levels.js';

const read = (page) => page.evaluate(() => ({
  time: Number.parseFloat(document.querySelector('[data-part="time"]').textContent),
  along: Number(document.querySelector('[data-part="dot"]').style.getPropertyValue('--along')),
  charge: Number(document.documentElement.style.getPropertyValue('--charge')),
  demo: document.documentElement.classList.contains('is-demo'),
  berries: document.querySelector('[data-part="berries"]').textContent,
  here: Number(document.querySelector('[data-part="here"]').textContent),
  home: Number(document.querySelector('[data-part="home"]').textContent),
  level: document.querySelector('[data-part="name"]').textContent,
  card: !document.querySelector('[data-part="card"]').hidden,
}));

/** Real fingers: each is a pad's name; the list is all that touch the glass now. */
async function touch(page, fingers) {
  page.touches ??= await page.context().newCDPSession(page);
  page.fingers ??= [];
  const pointOf = async (name) => {
    const box = await page.locator(`[data-part="${name}"]`).boundingBox();
    return { x: box.x + box.width / 2, y: box.y + box.height / 2, id: PADS.indexOf(name) };
  };
  const send = async (type, names) => {
    await page.touches.send('Input.dispatchTouchEvent', { type, touchPoints: await Promise.all(names.map(pointOf)) });
  };
  const staying = page.fingers.filter((name) => fingers.includes(name));
  if (staying.length < page.fingers.length) {
    // The end of a touch names the fingers that leave; with none named, all do.
    await send('touchEnd', staying.length > 0 ? page.fingers.filter((name) => !staying.includes(name)) : []);
  }
  if (fingers.length > staying.length) {
    await send('touchStart', fingers);
  }
  page.fingers = fingers;
}
const PADS = ['left', 'right', 'gather', 'split'];

/** Milliseconds that the thumbs come later than the recording, one try after the other: a picture takes 16. */
const LATE = [0, 3, 6, 9, 12, 15];

/** Holds what a walkthrough holds, with fingers on the pads; if that goes wrong, starts again, as one does. */
async function playByTouch(page, { walkthrough }) {
  for (const late of LATE) {
    let now = -late;
    for (const [i, [step]] of walkthrough.entries()) {
      const held = heldAt(walkthrough, step);
      await touch(page, PADS.filter((name) => held[name]));
      if (i === walkthrough.length - 1) break;
      const next = Math.round(walkthrough[i + 1][0] * STEP * 1000);
      await seconds(page, (next - now) / 1000);
      now = next;
    }
    for (let waited = 0; waited < 12 && !(await read(page)).card; waited += 1) await seconds(page, 1);
    await touch(page, []);
    if ((await read(page)).card) return;
    await page.tap('nav [data-command="restart"]');
    await seconds(page, 0.1);
  }
}

/** Holds pads until the foremost blob is past x, or the level is finished. */
async function rollPast(page, pads, { start, flag }, x) {
  await touch(page, pads);
  for (let tries = 0; tries < 300; tries += 1) {
    const { along, card } = await read(page);
    if (card || along > (x - start) / (flag - start)) return;
    await seconds(page, 0.05);
  }
  assert.fail(`never came past ${x}: ${JSON.stringify(await read(page))}`);
}

async function bumpByTouch(page) {
  await touch(page, ['right', 'left']);
  await seconds(page, 0.55);
  await touch(page, ['right']);
}

test('the page', { concurrency: true }, async (t) => {
  await withGame((openPage) => {
    /** A test on a page of its own, which is closed after it. */
    const on = (name, [screen, level, kept], run) => t.test(name, async () => {
      const page = await openPage(screen, level, kept);
      try {
        await run(page);
        assert.deepEqual(page.problems, []);
      } finally {
        await page.close();
      }
    });
    return Promise.all([
      on('keys tilt and bump, R starts again, P plays itself to the flag', ['desktop'], async (page) => {
        await page.keyboard.down('ArrowRight');
        await seconds(page, 2);
        const rolled = await read(page);
        assert.ok(rolled.along > 0.04 && Math.abs(rolled.time - 2) < 0.1, JSON.stringify(rolled));
        await page.keyboard.down('a');
        await seconds(page, 0.6);
        assert.equal((await read(page)).charge, 1);
        await page.keyboard.up('a');
        await page.keyboard.up('ArrowRight');
        await seconds(page, 0.1);
        assert.equal((await read(page)).charge, 0);
        await page.keyboard.press('r');
        await seconds(page, 0.1);
        assert.equal((await read(page)).time, 0);
        await page.keyboard.press('p');
        await seconds(page, 2);
        assert.equal((await read(page)).demo, true);
        await seconds(page, 9);
        const end = await read(page);
        assert.deepEqual([end.card, end.berries, end.here, end.home], [true, '5/5', 0, 6]);
        await page.keyboard.press('r');
        await seconds(page, 0.1);
        const again = await read(page);
        assert.ok(!again.card && again.time === 0);
      }),
      on('touch alone finishes the first level, and the second opens', ['small'], async (page) => {
        await playByTouch(page, levels[0]);
        const done = await read(page);
        assert.ok(done.card && done.home >= 5, JSON.stringify(done));
        await page.tap('[data-part="next"]');
        await seconds(page, 0.1);
        assert.equal((await read(page)).level, levels[1].name);
      }),
      on('touch alone finishes the second level: split, squeeze, gather, ledge and pit', ['small', 2], async (page) => {
        await touch(page, ['right']);
        await seconds(page, 6.5);
        const { berries, here } = await read(page);
        assert.deepEqual([berries, here], ['7/7', 8]);
        await touch(page, ['right', 'split']);
        await touch(page, ['right']);
        await seconds(page, 7);
        await touch(page, ['right', 'gather']);
        await seconds(page, 5);
        await rollPast(page, ['right'], levels[1], 45);
        await bumpByTouch(page);
        await rollPast(page, ['right'], levels[1], 52.2);
        await bumpByTouch(page);
        await rollPast(page, ['right'], levels[1], levels[1].flag);
        await seconds(page, 2);
        const end = await read(page);
        assert.ok(end.card && end.home >= 6, JSON.stringify(end));
      }),
      ...levels.slice(2).map((level) => (
        on(`touch alone finishes ${level.name}`, ['small', level.number], async (page) => {
          await playByTouch(page, level);
          const end = await read(page);
          assert.ok(end.card && end.home >= 1, JSON.stringify(end));
        })
      )),
      ...['small', 'sideways', 'desktop'].map((screen) => (
        on(`${screen}: a run is named, stands in the table, and is watched`, [screen], async (page) => {
          const isTouch = screen !== 'desktop';
          const push = (selector) => (isTouch ? page.tap(selector) : page.click(selector));
          const settle = async () => {
            await page.waitForLoadState('networkidle');
            await setTimeout(500);
            await seconds(page, 0.1);
          };
          // All screens play on one server, so each needs a name of its own.
          const name = `<i>${screen.slice(0, 5)}</i>`;
          await playByTouch(page, levels[0]);
          await seconds(page, 3);
          await page.locator('#name').pressSequentially(name);
          await push('.naming [type="submit"]');
          const placed = () => page.locator('[data-part="card-place"]').textContent();
          for (let tries = 0; tries < 60 && !/^Place/.test(await placed()); tries += 1) await setTimeout(250);
          assert.match(await placed(), /^Place \d+ of \d+ in the table$/);
          await push('.card [data-command="board"]');
          await settle();
          const table = await page.evaluate(() => {
            const panel = document.querySelector('.board');
            const box = panel.getBoundingClientRect();
            return {
              own: document.querySelector('.row.is-own .who')?.textContent,
              markup: document.querySelectorAll('.board i').length,
              sideways: panel.scrollWidth > panel.clientWidth,
              inside: box.left >= 0 && box.right <= innerWidth && box.top >= 0 && box.bottom <= innerHeight,
              small: [...panel.querySelectorAll('.row')].filter((row) => row.offsetHeight < 40).length,
            };
          });
          assert.deepEqual(table, { own: name, markup: 0, sideways: false, inside: true, small: 0 });
          await push('.row.is-own');
          await settle();
          await seconds(page, 1);
          const watched = await read(page);
          assert.ok(watched.demo && !watched.card && watched.time > 0.5, JSON.stringify(watched));
          await seconds(page, 11);
          assert.equal((await read(page)).card, true);
        })
      )),
      ...['small', 'phone', 'sideways', 'desktop'].map((screen) => (
        on(`${screen}: the map leads into a level and back, and keeps the stars`, [screen, null, { opened: 3, here: 2, stars: { 1: { home: true } }, best: { 1: 12.5 } }], async (page) => {
          await seconds(page, 0.5);
          const look = () => page.evaluate(() => {
            const top = [...document.querySelectorAll('.map-top > *')].map((part) => part.getBoundingClientRect());
            const places = [...document.querySelectorAll('.place')];
            const here = places[1].getBoundingClientRect();
            return {
              isMap: document.documentElement.classList.contains('is-map'),
              open: places.filter(({ disabled }) => !disabled).length,
              first: places[0].getAttribute('aria-label'),
              scrolls: document.documentElement.scrollHeight > innerHeight || document.documentElement.scrollWidth > innerWidth,
              outside: top.filter((b) => b.left < 0 || b.right > innerWidth).length,
              hereInView: here.left > -20 && here.right < innerWidth + 20 && here.bottom < innerHeight + 20,
            };
          });
          assert.deepEqual(await look(), {
            isMap: true, open: 3, first: `Level 1, ${levels[0].name}: 12.50 s, 1 of 3 stars`, scrolls: false, outside: 0, hereInView: true,
          });
          await page.locator('.place').nth(1).dispatchEvent('click');
          await seconds(page, 1);
          assert.deepEqual([(await look()).isMap, (await read(page)).level], [false, levels[1].name]);
          await page.locator('nav [data-command="map"]').click();
          await seconds(page, 0.5);
          assert.equal((await look()).isMap, true);
        })
      )),
      ...['small', 'phone', 'sideways'].map((screen) => (
        on(`${screen}: thumbs do everything, and all of it is in view`, [screen], async (page) => {
          await touch(page, ['right']);
          await seconds(page, 2);
          assert.ok((await read(page)).along > 0.04);
          await touch(page, ['right', 'left']);
          await seconds(page, 0.6);
          assert.equal((await read(page)).charge, 1);
          await touch(page, []);
          await seconds(page, 0.1);
          assert.equal((await read(page)).charge, 0);
          await page.tap('nav [data-command="demo"]');
          await seconds(page, 1);
          assert.equal((await read(page)).demo, true);
          await touch(page, ['left']);
          await seconds(page, 0.1);
          await touch(page, []);
          assert.equal((await read(page)).demo, false);
          await page.tap('nav [data-command="restart"]');
          await seconds(page, 0.1);
          assert.equal((await read(page)).time, 0);
          await touch(page, ['right']);
          await seconds(page, 0.5);
          await touch(page, []);
          for (const name of ['music', 'sounds', 'pause']) await page.tap(`[data-part="${name}"]`);
          const { time } = await read(page);
          await seconds(page, 2);
          assert.equal((await read(page)).time, time, 'paused');
          assert.deepEqual(await page.evaluate(() => ['music', 'sounds'].map((name) => localStorage.getItem(`lummock.${name}`))), ['false', 'false']);
          await page.tap('.paused .main');
          await seconds(page, 0.5);
          assert.ok(Math.abs((await read(page)).time - time - 0.5) < 0.1, 'and on from the same moment');
          const layout = await page.evaluate(() => {
            const parts = [...document.querySelectorAll('button, [data-part="time"], .way, .counts, .words p')];
            const boxes = parts.map((part) => part.getBoundingClientRect()).filter(({ width }) => width > 0);
            const pads = [...document.querySelectorAll('.pad, .quiet button, nav button')].map((pad) => pad.getBoundingClientRect());
            return {
              scrolls: document.documentElement.scrollHeight > innerHeight || document.documentElement.scrollWidth > innerWidth,
              outside: boxes.filter((b) => b.left < 0 || b.top < 0 || b.right > innerWidth || b.bottom > innerHeight).length,
              overlapping: pads.filter((a, i) => pads.slice(i + 1).some((b) => (
                a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom))).length,
              pads: document.querySelectorAll('.pad').length,
              small: [...document.querySelectorAll('nav button, .pad, .quiet button')].filter((b) => b.offsetWidth < 44 || b.offsetHeight < 44).length,
            };
          });
          assert.deepEqual(layout, { scrolls: false, outside: 0, overlapping: 0, pads: 4, small: 0 });
        })
      )),
    ]);
  });
});
