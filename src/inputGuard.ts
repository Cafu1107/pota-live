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
//
// The same applies to the sub-navigation scrim: while the tab pill of a
// SubNavigationPager has focus, the toolkit lays a dark scrim over the page,
// but the scrim lets pointer events through (pointer-events: none). A tap
// meant to dismiss it would press the row underneath, unseen. Such a tap only
// moves focus to what was tapped (which lifts the scrim); the next tap
// activates it.

import { FOCUSABLE_SELECTOR } from '@wearables-ui-toolkit/foundation/base/FocusNavigationEvents';

/** Extra quiet time after the new page has settled. */
const GRACE_MS = 150;

/** The scrim takes 300 ms to fade out; a tap in that time still lands blind. */
const SCRIM_FADE_MS = 350;

const ACTIVATE_KEYS = new Set(['Enter', ' ', 'Spacebar']);

let settledAt = 0;
/** When a tap last lifted a sub-navigation scrim. */
let scrimLiftedAt = -Infinity;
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

/**
 * The page element a tap would reach through a showing sub-navigation scrim,
 * or null when no scrim covers the target.
 */
type Covered = { pager: Element; target: Element; showing: boolean };

function underScrim(target: EventTarget | null): Covered | null {
  if (!(target instanceof Element)) return null;
  // The SubNavigationPager root (the inner Pager carries the same data attributes).
  const pager = target.closest('[class*="subNavigationPager___"][data-current-page]');
  if (!pager) return null;
  if (target.closest('[class*="subNavigationWrapper"]')) return null; // the tab pill itself
  const scrim = pager.querySelector(':scope > [class*="scrimView"]');
  // The inline style is the toolkit's target state: "visible" exactly while
  // the pill has focus, already "hidden" while the fade-out still runs, so
  // the fade is covered by the time since our tap lifted it.
  if (!(scrim instanceof HTMLElement)) return null;
  const showing = scrim.style.visibility === 'visible';
  if (!showing && performance.now() - scrimLiftedAt > SCRIM_FADE_MS) return null;
  return { pager, target, showing };
}

function focusInstead({ pager, target }: Covered) {
  const page = pager.querySelector(`[data-page-index="${pager.getAttribute('data-current-page')}"]`);
  const tapped = target.closest(FOCUSABLE_SELECTOR);
  const next = tapped && page?.contains(tapped) ? tapped : page?.querySelector(FOCUSABLE_SELECTOR);
  if (next instanceof HTMLElement) next.focus({ preventScroll: true });
}

function onPointerStart(e: Event) {
  if (busy()) {
    swallowPointer = true;
    block(e);
    return;
  }
  const covered = underScrim(e.target);
  if (covered) {
    swallowPointer = true;
    block(e);
    if (covered.showing) scrimLiftedAt = performance.now();
    focusInstead(covered);
    return;
  }
  swallowPointer = false;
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
