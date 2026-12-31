import { addArrow, stratagemFor, swipeArrow } from "./stratagem-input.js";
import { iconAddress } from "./stratagem-icons.js";

const NAMES = { u: "Up", l: "Left", d: "Down", r: "Right" };
const TURN = { u: 0, r: 90, d: 180, l: 270 };
// The size everything is drawn at (iPhone 16, sideways). The whole pad is scaled to fit other sizes.
const WIDTH = 852;
const HEIGHT = 393;
// How far to move the pad so the Dynamic Island covers nothing when it is on the right.
const ISLAND_SHIFT = -48;

const arrowIcon = (arrow, label = "") => `<svg viewBox="0 0 24 24" fill="currentColor" style="transform:rotate(${TURN[arrow]}deg)"
  ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}><path d="M12 1.5L21.5 11.5H15.7V22.5H8.3V11.5H2.5z"/></svg>`;

const MARKUP = `
  <div class="pad">
    <div class="card">
      <img class="icon" alt="" draggable="false" hidden>
      <p class="name" role="status"></p>
      <div class="entered"></div>
    </div>
    <span class="step hold-step" aria-hidden="true">1. HOLD</span>
    <button type="button" class="hold" aria-pressed="false" aria-label="Hold stratagem menu open"></button>
    ${Object.entries(NAMES).map(([arrow, name]) =>
      `<button type="button" class="arrow ${name.toLowerCase()}" data-arrow="${arrow}" aria-label="${name}">${arrowIcon(arrow)}</button>`).join("")}
    <span class="step enter-step" aria-hidden="true">2. ENTER</span>
    <span class="link">PC NOT FOUND</span>
    <div class="base">
      <span>TAP OR SWIPE</span>
      <button type="button" class="eject">EJECT <svg viewBox="0 0 66 16" fill="currentColor" aria-hidden="true"><path d="M0 6h9V1l9 7-9 7v-5H0zM24 6h9V1l9 7-9 7v-5h-9zM48 6h9V1l9 7-9 7v-5h-9z"/></svg></button>
    </div>
  </div>`;

// The stratagem pad. `iconFor` gives the SVG for a code, or nothing. It does not reach a PC yet: `press` and `hold` are where that link will plug in.
export class HelldiversScreen {
  constructor({ root, holdMode, iconFor, close, press = () => {}, hold = () => {} }) {
    Object.assign(this, { root, holdMode, iconFor, close, press, hold });
    root.innerHTML = MARKUP;
    this.find = (selector) => root.querySelector(selector);
    this.code = "";
    this.held = false;
    this.fingers = new Map(); // finger id -> where it started, and on which key

    this.find(".eject").addEventListener("click", () => this.close());
    this.listenToHold();
    this.listenToArrows();
    // Never leave the key held on the PC when this page goes away.
    addEventListener("pagehide", () => this.setHeld(false));
    document.addEventListener("visibilitychange", () => document.hidden && this.setHeld(false));
  }

  open() {
    this.root.hidden = false;
    this.setCode("");
    this.find(".arrow").focus();
  }

  shut() {
    this.setHeld(false);
    this.fingers.clear();
    this.root.hidden = true;
  }

  fit(width, height, islandRight) {
    const scale = Math.min(width / WIDTH, height / HEIGHT);
    this.root.style.setProperty("--scale", scale);
    this.root.style.setProperty("--shift", `${islandRight ? ISLAND_SHIFT : 0}px`);
  }

  listenToHold() {
    const pad = this.find(".hold");
    const pressing = () => this.holdMode() === "Press and hold";
    pad.addEventListener("pointerdown", (event) => {
      if (!pressing()) return;
      pad.setPointerCapture(event.pointerId);
      this.setHeld(true);
    });
    for (const type of ["pointerup", "pointercancel"]) {
      pad.addEventListener(type, () => pressing() && this.setHeld(false));
    }
    pad.addEventListener("click", () => pressing() || this.setHeld(!this.held));
  }

  // Works per finger, not with clicks: phones send no click for a second finger while the first is on HOLD.
  listenToArrows() {
    this.root.addEventListener("pointerdown", (event) => {
      if (event.target.closest(".hold")) return;
      this.fingers.set(event.pointerId, {
        x: event.clientX, y: event.clientY, arrow: event.target.closest(".arrow")?.dataset.arrow,
      });
    });
    this.root.addEventListener("pointermove", (event) => {
      const finger = this.fingers.get(event.pointerId);
      const arrow = finger && swipeArrow(event.clientX - finger.x, event.clientY - finger.y);
      if (!arrow) return;
      this.fingers.delete(event.pointerId); // one arrow per swipe, however long
      this.enter(arrow);
    });
    this.root.addEventListener("pointerup", (event) => {
      const finger = this.fingers.get(event.pointerId);
      this.fingers.delete(event.pointerId);
      if (finger?.arrow) this.enter(finger.arrow);
    });
    this.root.addEventListener("pointercancel", (event) => this.fingers.delete(event.pointerId));
    this.root.addEventListener("click", (event) => {
      const arrow = event.target.closest(".arrow")?.dataset.arrow;
      if (arrow && event.detail === 0) this.enter(arrow); // from a keyboard: no finger was involved
    });
  }

  enter(arrow) {
    this.press(arrow);
    this.setCode(addArrow(this.code, arrow));
    const key = this.find(`[data-arrow=${arrow}]`);
    key.classList.add("lit");
    clearTimeout(key.timer);
    key.timer = setTimeout(() => key.classList.remove("lit"), 160);
  }

  setCode(code) {
    this.code = code;
    this.find(".name").textContent = stratagemFor(code);
    // The icon takes the name's place in the card, and the name moves beside it.
    const svg = this.iconFor(code);
    const icon = this.find(".icon");
    icon.hidden = !svg;
    if (svg) icon.src = iconAddress(svg);
    else icon.removeAttribute("src");
    this.find(".entered").innerHTML = [...code].map((arrow) => arrowIcon(arrow, NAMES[arrow])).join("");
  }

  setHeld(held) {
    if (held === this.held) return;
    this.held = held;
    this.hold(held);
    this.setCode("");
    const pad = this.find(".hold");
    pad.setAttribute("aria-pressed", held);
    pad.textContent = held ? "HELD" : "";
  }
}
