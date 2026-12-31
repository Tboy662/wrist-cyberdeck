// Turns arrows into stratagem codes. No page access, so it is easy to test.
import { STRATAGEMS } from "./stratagems.js";

const CODES = Object.keys(STRATAGEMS);

// The name of the stratagem this code calls, or "" while it is not complete.
export const stratagemFor = (code) => STRATAGEMS[code] ?? "";

// The code after one more arrow. A finished code starts over, and a wrong arrow clears it, as in the game.
export function addArrow(code, arrow) {
  const next = STRATAGEMS[code] ? arrow : code + arrow;
  return CODES.some((known) => known.startsWith(next)) ? next : "";
}

const SWIPE = 30;
// The arrow for a finger that moved this far, or null if it has not moved enough to be a swipe.
export function swipeArrow(dx, dy) {
  if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE) return null;
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? "r" : "l";
  return dy > 0 ? "d" : "u";
}
