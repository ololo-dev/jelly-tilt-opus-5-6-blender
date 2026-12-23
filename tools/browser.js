/** The real page in the installed Chrome, with a clock the caller moves by hand. */
import { chromium } from 'playwright-core';
import { serve } from './serve.js';

export const SCREENS = {
  desktop: { viewport: { width: 1280, height: 720 } },
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  small: { viewport: { width: 375, height: 667 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  sideways: { viewport: { width: 812, height: 375 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
};

/** More pages than this at once only make each other slow. */
const PAGES_AT_ONCE = 5;

/** Lets so many through at a time: `enter()` waits for a free place, `leave()` gives one back. */
function doorFor(places) {
  let free = places;
  const waiting = [];
  return {
    enter: () => new Promise((go) => {
      if (free > 0) {
        free -= 1;
        go();
      } else waiting.push(go);
    }),
    leave() {
      if (waiting.length > 0) waiting.shift()();
      else free += 1;
    },
  };
}

/** Opens the game on each asked screen and gives `use(open)`; closes all after. A page has to be closed when it is done with. */
export async function withGame(use) {
  const door = doorFor(PAGES_AT_ONCE);
  const server = await serve(0);
  const origin = `http://localhost:${server.address().port}`;
  const browser = await chromium.launch({ channel: 'chrome' });
  /** Opens a level by its number, or the map without one; `kept` is what earlier visits have left. */
  const open = async (screen, level = 1, kept = null) => {
    await door.enter();
    const page = await browser.newPage(SCREENS[screen]);
    page.once('close', door.leave);
    page.problems = [];
    page.on('pageerror', (error) => page.problems.push(error.message));
    await page.clock.install({ time: 0 });
    if (kept) await page.addInitScript((progress) => localStorage.setItem('lummock.progress', progress), JSON.stringify(kept));
    await page.goto(`${origin}/${level ? `#${level}` : ''}`, { waitUntil: 'networkidle' });
    await page.clock.pauseAt(60_000);
    return page;
  };
  try {
    return await use(open, origin);
  } finally {
    await browser.close();
    server.close();
  }
}

export const seconds = (page, count) => page.clock.runFor(Math.round(count * 1000));
