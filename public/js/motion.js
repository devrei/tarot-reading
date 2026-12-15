// Timing helpers shared by the table and the deck picker.
//
// Every delayed step of a draw goes through `later`, so starting a new draw
// can cancel the old one with `cancelPending`. When the device asks for
// reduced motion, delays collapse to zero and animations are skipped.

export const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

let pending = [];

export function later(fn, ms) {
  pending.push(setTimeout(fn, reduceMotion ? 0 : ms));
}

export function cancelPending() {
  pending.forEach(clearTimeout);
  pending = [];
}
