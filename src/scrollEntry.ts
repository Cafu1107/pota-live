// D-pad entry into scrollable pages that hold tappable items.
//
// A focused ScrollView turns Up/Down into 60 px scroll steps and never hands
// focus to what it contains. Once an item inside has focus, the toolkit moves
// between items and scrolls the text in between on its own, so only the first
// step in is missing. This adds it: with the scroll view focused, Down focuses
// the topmost item fully on screen. With nothing tappable in view the key falls
// through and the page scrolls as before. Up is left alone: it scrolls back, or
// at the top hands focus to the tab pill, as the toolkit intends.

import { FOCUSABLE_SELECTOR, SCROLL_VIEW_SELECTOR } from '@wearables-ui-toolkit/foundation/base/FocusNavigationEvents';

let installed = false;

/** Items of this scroll view (not of a nested one) wholly inside its viewport. */
function itemsInView(view: HTMLElement): HTMLElement[] {
  const box = view.getBoundingClientRect();
  const inset = Number.parseFloat(getComputedStyle(view).scrollPaddingTop) || 0;
  return [...view.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)].filter((el) => {
    if (el === view || el.matches(SCROLL_VIEW_SELECTOR) || el.closest(SCROLL_VIEW_SELECTOR) !== view) return false;
    const r = el.getBoundingClientRect();
    return r.height > 0 && r.top >= box.top + inset - 1 && r.bottom <= box.bottom + 1;
  });
}

function onKeyDown(e: KeyboardEvent) {
  if (e.key !== 'ArrowDown' || e.defaultPrevented) return;
  const view = document.activeElement;
  if (!(view instanceof HTMLElement) || !view.matches(SCROLL_VIEW_SELECTOR)) return;
  if (view.closest('[inert]') || document.querySelector('[data-page-transition-active="true"]')) return;
  const [first] = itemsInView(view);
  if (!first) return;
  e.preventDefault();
  e.stopPropagation();
  first.focus({ preventScroll: true });
}

export function installScrollEntry() {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  // Capture: ahead of the scroll view's own handler, which would scroll.
  window.addEventListener('keydown', onKeyDown, true);
}
