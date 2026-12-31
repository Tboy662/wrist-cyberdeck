import { ARROW_KEYS, EJECT, NAMES, arrowIcon, fitPad, listenToArrows } from "./arrow-pad.js";
import { addArrow, stratagemFor } from "./stratagem-input.js";
import { iconAddress } from "./stratagem-icons.js";

const MARKUP = `
  <div class="pad">
    <div class="card">
      <img class="icon" alt="" draggable="false" hidden>
      <p class="name" role="status"></p>
      <div class="entered"></div>
    </div>
    <span class="step hold-step" aria-hidden="true">1. HOLD</span>
    <button type="button" class="hold" aria-pressed="false" aria-label="Hold stratagem menu open"></button>
    ${ARROW_KEYS}
    <span class="step enter-step" aria-hidden="true">2. ENTER</span>
    <span class="link">PC NOT FOUND</span>
    <div class="base">
      <span>TAP OR SWIPE</span>
      ${EJECT}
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

    this.find(".eject").addEventListener("click", () => this.close());
    this.listenToHold();
    listenToArrows(root, (arrow) => this.enter(arrow));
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
    this.root.hidden = true;
  }

  fit(...size) {
    fitPad(this.root, ...size);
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

  enter(arrow) {
    this.press(arrow);
    this.setCode(addArrow(this.code, arrow));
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
