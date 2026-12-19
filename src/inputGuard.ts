// Swallows "activate" input while a page transition is running.
//
// The toolkit makes the incoming page interactive as soon as navigation
// starts, while it is still invisible (the dark gap between the old page
// fading out and the new one fading in; ~0.5 s in a browser, ~0.9 s on the
// glasses). A tap or pinch meant to "skip" that gap would otherwise land on
// whatever the new page has under the pointer or in focus, e.g. open a game.
//
// Back (Escape, Backspace, BrowserBack) and arrow keys stay untouched, so the
// wearer can always leave or move focus. Listeners sit on window in the
// capture phase and are installed before React renders, so they run before
// both React and the toolkit's focus navigation.

/** Extra quiet time after the new page has settled. */
const GRACE_MS = 150;

const ACTIVATE_KEYS = new Set(['Enter', ' ', 'Spacebar']);

let settledAt = 0;
/** A pointer press began while busy: drop the rest of that gesture too. */
let swallowPointer = false;
/** An activation key went down while busy: drop its keyup too. */
const swallowedKeys = new Set<string>();

function transitionRunning(): boolean {
  return document.querySelector('[data-page-transition-active="true"]') !== null;
}

function busy(): boolean {
  return transitionRunning() || performance.now() - settledAt < GRACE_MS;
}

/** Call when a page transition has finished. */
export function markPageSettled() {
  settledAt = performance.now();
}

function block(e: Event) {
  e.preventDefault();
  e.stopImmediatePropagation();
}

function onPointerStart(e: Event) {
  if (busy()) {
    swallowPointer = true;
    block(e);
  } else {
    swallowPointer = false;
  }
}

function onPointerRest(e: Event) {
  if (swallowPointer || busy()) block(e);
  if (e.type === 'click') swallowPointer = false;
}

function onKeyDown(e: KeyboardEvent) {
  if (!ACTIVATE_KEYS.has(e.key)) return;
  if (busy()) {
    swallowedKeys.add(e.key);
    block(e);
  }
}

function onKeyUp(e: KeyboardEvent) {
  if (swallowedKeys.delete(e.key)) block(e);
}

let installed = false;

export function installInputGuard() {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  const opts = { capture: true } as const;
  window.addEventListener('pointerdown', onPointerStart, opts);
  window.addEventListener('mousedown', onPointerRest, opts);
  window.addEventListener('touchstart', onPointerRest, opts);
  window.addEventListener('pointerup', onPointerRest, opts);
  window.addEventListener('mouseup', onPointerRest, opts);
  window.addEventListener('touchend', onPointerRest, opts);
  window.addEventListener('click', onPointerRest, opts);
  window.addEventListener('keydown', onKeyDown, opts);
  window.addEventListener('keyup', onKeyUp, opts);
}
