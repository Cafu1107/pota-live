// Desktop only: a mouse resting on a card moves focus to it, so the focus
// highlight follows the pointer as it would follow the wristband on the
// glasses. The glasses have no mouse, so nothing changes there; touch and pen
// are ignored too.
//
// Scroll views and the tab pill are skipped: focusing a scroll view would
// drop the highlight from the cards, and focusing the pill would dim the page.

import { FOCUSABLE_SELECTOR, SCROLL_VIEW_SELECTOR } from '@wearables-ui-toolkit/foundation/base/FocusNavigationEvents';

let installed = false;

function target(e: PointerEvent): HTMLElement | null {
  if (e.pointerType !== 'mouse' || !(e.target instanceof Element)) return null;
  if (e.target.closest('[class*="subNavigationWrapper"]')) return null;
  const el = e.target.closest(FOCUSABLE_SELECTOR);
  if (!(el instanceof HTMLElement) || el.matches(SCROLL_VIEW_SELECTOR)) return null;
  // Pages leaving or entering are inert or invisible; leave them alone.
  if (el.closest('[inert]') || document.querySelector('[data-page-transition-active="true"]')) return null;
  return el;
}

function onPointerOver(e: PointerEvent) {
  const el = target(e);
  if (el && el !== document.activeElement) el.focus({ preventScroll: true });
}

export function installHoverFocus() {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  window.addEventListener('pointerover', onPointerOver, { passive: true });
}
