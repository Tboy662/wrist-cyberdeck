import { ARROW_KEYS, EJECT, NAMES, arrowIcon, fitPad, listenToArrows } from "./arrow-pad.js";
import { HeroGame, ROUND_TIME, loadScores, saveScores, topScores } from "./hero-game.js";
import { iconAddress } from "./stratagem-icons.js";
import { STRATAGEMS } from "./stratagems.js";

const SHOWN = 6; // stratagems of the queue that fit
const LONGEST_FRAME = 100; // milliseconds: pauses the clock while the page is hidden

const MARKUP = `
  <div class="pad">
    <div class="view"></div>
    ${ARROW_KEYS}
    ${EJECT}
  </div>`;

const line = (label, value) => `<p class="line"><span>${label}</span><span>${value}</span></p>`;

// Stratagem Hero. `iconFor` gives the SVG for a code, or nothing. Without `close` there is no EJECT. The rules are in hero-game.js.
export class HeroScreen {
  constructor({ root, iconFor, close, game = new HeroGame() }) {
    Object.assign(this, { root, iconFor, close, game });
    root.innerHTML = MARKUP;
    this.view = root.querySelector(".view");
    this.scores = loadScores();
    root.querySelector(".eject").hidden = !close;
    root.querySelector(".eject").addEventListener("click", () => this.close());
    listenToArrows(root, (arrow) => this.enter(arrow));
  }

  open() {
    this.game = new HeroGame(this.game.random);
    this.root.hidden = false;
    this.draw();
    this.root.focus(); // for keyboards with arrow keys
    this.last = performance.now();
    this.frame = requestAnimationFrame((now) => this.step(now));
  }

  shut() {
    cancelAnimationFrame(this.frame);
    this.root.hidden = true;
  }

  fit(...size) {
    fitPad(this.root, ...size, true);
  }

  step(now) {
    const passed = Math.min(Math.max(now - this.last, 0), LONGEST_FRAME);
    this.last = now;
    if (this.game.tick(passed)) {
      if (this.game.phase === "over") this.keepScore();
      this.draw();
    }
    this.drawTime();
    this.frame = requestAnimationFrame((next) => this.step(next));
  }

  enter(arrow) {
    const result = this.game.arrow(arrow);
    if (!result) return;
    this.draw();
    if (result === "miss") this.view.querySelector(".code").classList.add("miss");
  }

  keepScore() {
    this.scores = topScores([...this.scores, this.game.score]);
    saveScores(this.scores);
  }

  draw() {
    const { phase, round, score, bonus } = this.game;
    this.view.dataset.phase = phase;
    this.view.innerHTML = {
      start: () => `<h2>STRATAGEM HERO</h2><p role="status">Enter any arrow to start</p>${this.highScores()}`,
      ready: () => `<h2 role="status">GET READY</h2><p>Round</p><p class="big">${round}</p>`,
      play: () => this.round(),
      score: () => `<h2 role="status">ROUND ${round} CLEAR</h2>${line("Round bonus", bonus.round)}${line("Time bonus", bonus.time)}${
        line("Perfect bonus", bonus.perfect)}${line("Total score", score)}`,
      over: () => `<h2 role="status">GAME OVER</h2>${line("Your score", score)}${this.highScores()}<p>Enter any arrow to play again</p>`,
    }[phase]();
  }

  highScores() {
    if (!this.scores.length) return "";
    return `<h3>HIGH SCORES</h3>${this.scores.map((score, place) => line(`${place + 1}.`, score)).join("")}`;
  }

  round() {
    const { queue, entered, round, score } = this.game;
    const icons = queue.slice(0, SHOWN).map((code) => {
      const svg = this.iconFor(code);
      return svg ? `<img alt="" draggable="false" src="${iconAddress(svg)}">` : "";
    });
    const arrows = [...queue[0]].map((arrow, place) =>
      `<span class="${place < entered ? "done" : ""}">${arrowIcon(arrow, NAMES[arrow])}</span>`);
    return `<p class="line"><span>ROUND ${round}</span><span>${queue.length} LEFT</span><span>${score}</span></p>
      <div class="queue">${icons.join("")}</div>
      <p class="name">${STRATAGEMS[queue[0]].replaceAll('"', "&quot;")}</p>
      <div class="code">${arrows.join("")}</div>
      <div class="time"><i></i></div>`;
  }

  drawTime() {
    const bar = this.view.querySelector(".time");
    if (!bar) return;
    const left = this.game.timeLeft / ROUND_TIME;
    bar.firstChild.style.transform = `scaleX(${left})`;
    bar.classList.toggle("low", left < 0.25);
  }
}
