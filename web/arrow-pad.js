// The four arrow keys and how fingers use them, shared by the stratagem pad and Stratagem Hero.
import { swipeArrow } from "./stratagem-input.js";

export const NAMES = { u: "Up", l: "Left", d: "Down", r: "Right" };
const TURN = { u: 0, r: 90, d: 180, l: 270 };
const KEYBOARD = { ArrowUp: "u", ArrowLeft: "l", ArrowDown: "d", ArrowRight: "r" };
// The size everything is drawn at (iPhone 16). The whole pad is scaled to fit other sizes.
const SIDEWAYS = { width: 852, height: 393 };
const UPRIGHT = { width: 393, height: 700 };
// How far to move the pad so the Dynamic Island covers nothing when it is on the right.
const ISLAND_SHIFT = -48;

export const arrowIcon = (arrow, label = "") => `<svg viewBox="0 0 24 24" fill="currentColor" style="transform:rotate(${TURN[arrow]}deg)"
  ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}><path d="M12 1.5L21.5 11.5H15.7V22.5H8.3V11.5H2.5z"/></svg>`;

export const ARROW_KEYS = Object.entries(NAMES).map(([arrow, name]) =>
  `<button type="button" class="arrow ${name.toLowerCase()}" data-arrow="${arrow}" aria-label="${name}">${arrowIcon(arrow)}</button>`).join("");

export const EJECT = `<button type="button" class="eject">EJECT <svg viewBox="0 0 66 16" fill="currentColor" aria-hidden="true"><path d="M0 6h9V1l9 7-9 7v-5H0zM24 6h9V1l9 7-9 7v-5h-9zM48 6h9V1l9 7-9 7v-5h-9z"/></svg></button>`;

// `canStand` is for screens that have a second layout, for a phone held upright.
export function fitPad(root, width, height, islandRight, canStand = false) {
  const upright = canStand && height > width;
  const drawn = upright ? UPRIGHT : SIDEWAYS;
  root.classList.toggle("upright", upright);
  root.style.setProperty("--scale", Math.min(width / drawn.width, height / drawn.height));
  root.style.setProperty("--shift", `${islandRight && !upright ? ISLAND_SHIFT : 0}px`);
}

// Calls `enter` once per tap, swipe or arrow key, and lights the matching key.
// Works per finger, not with clicks: phones send no click for a second finger while the first is on HOLD.
export function listenToArrows(root, enter) {
  const fingers = new Map(); // finger id -> where it started, and on which key
  const use = (arrow) => {
    enter(arrow);
    const key = root.querySelector(`[data-arrow=${arrow}]`);
    key.classList.add("lit");
    clearTimeout(key.timer);
    key.timer = setTimeout(() => key.classList.remove("lit"), 160);
  };
  root.addEventListener("pointerdown", (event) => {
    if (event.target.closest(".hold")) return;
    fingers.set(event.pointerId, {
      x: event.clientX, y: event.clientY, arrow: event.target.closest(".arrow")?.dataset.arrow,
    });
  });
  root.addEventListener("pointermove", (event) => {
    const finger = fingers.get(event.pointerId);
    const arrow = finger && swipeArrow(event.clientX - finger.x, event.clientY - finger.y);
    if (!arrow) return;
    fingers.delete(event.pointerId); // one arrow per swipe, however long
    use(arrow);
  });
  root.addEventListener("pointerup", (event) => {
    const finger = fingers.get(event.pointerId);
    fingers.delete(event.pointerId);
    if (finger?.arrow) use(finger.arrow);
  });
  root.addEventListener("pointercancel", (event) => fingers.delete(event.pointerId));
  root.addEventListener("click", (event) => {
    const arrow = event.target.closest(".arrow")?.dataset.arrow;
    if (arrow && event.detail === 0) use(arrow); // from a keyboard: no finger was involved
  });
  root.addEventListener("keydown", (event) => {
    const arrow = KEYBOARD[event.key];
    if (!arrow || event.repeat) return;
    event.preventDefault();
    use(arrow);
  });
}
