import { HeldKeys, meaningOf } from './keys.js';

/** Connects the keyboard to what is held and to the commands. */
function listenToKeyboard(keys, commands) {
  window.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    // A name is typed with the letters that play the game; only Escape still leaves.
    if (event.target?.closest?.('input') && event.code !== 'Escape') return;
    // A button reached with Tab is pressed with Enter or the space bar, as everywhere.
    if (['Enter', 'Space'].includes(event.code) && event.target?.closest?.('button')) return;
    const meaning = meaningOf(event.code);
    if (!meaning) return;
    event.preventDefault();
    if (meaning.hold) keys.press(meaning.hold, event.code);
    else if (!event.repeat) commands[meaning.command]();
  });
  window.addEventListener('keyup', (event) => keys.release(event.code));
}

/** Whatever a browser takes for a touch of the page: some count the finger going down, some only its going up. */
const TOUCHES = ['pointerdown', 'pointerup', 'click', 'keydown'];

/** Calls `wake` at every touch and key: nothing may sound before the first. */
export function listenForTouch(wake) {
  for (const touch of TOUCHES) window.addEventListener(touch, wake, { capture: true });
}

/** A pad on the screen holds its thing for as long as a finger stays on it. */
function listenToPad(pad, name, keys) {
  pad.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    pad.setPointerCapture(event.pointerId);
    keys.press(name, event.pointerId);
  });
  for (const end of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    pad.addEventListener(end, (event) => keys.release(event.pointerId));
  }
  pad.addEventListener('contextmenu', (event) => event.preventDefault());
}

/**
 * Listens to keys, thumbs and buttons; returns what is held, always up to date.
 * `pads` are the parts that hold ({left, right, gather}); `tap` is the pad that
 * splits: at once when touched, for a second finger makes no click.
 */
export function listen(pads, tap, commands) {
  const keys = new HeldKeys();
  listenToKeyboard(keys, commands);
  for (const [name, pad] of Object.entries(pads)) listenToPad(pad, name, keys);
  tap.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    commands.split();
  });
  document.addEventListener('click', ({ target }) => {
    const button = target.closest('[data-command]');
    if (!button) return;
    commands[button.dataset.command](button.dataset);
    button.blur();
  });
  document.addEventListener('submit', (event) => {
    event.preventDefault();
    commands[event.target.dataset.submit]();
  });
  const letGo = () => keys.releaseAll();
  window.addEventListener('blur', letGo);
  document.addEventListener('visibilitychange', letGo);
  return keys;
}
