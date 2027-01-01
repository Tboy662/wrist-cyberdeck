// The rules of Stratagem Hero, after the minigame on the ship. No page access, so it is easy to test.
// From the game: 6 stratagems in round 1, one more each round up to 16, a little time back for each one,
// a wrong arrow starts the code over, and three high scores. The exact times and points are not published;
// the numbers below are our best guess. Codes that get longer, and then less time, are our own addition.
import { STRATAGEMS } from "./stratagems.js";

const FULL_TIME = 10_000; // milliseconds, like every time here
const SHORTEST_TIME = 5_000;
const TIME_CUT = 500; // less for each round once the codes can't get longer
const TIME_BACK = 1_000;
const READY_TIME = 1_500;
const SCORE_TIME = 3_000;
const OVER_TIME = 1_000; // ignore arrows this long after losing, so frantic taps don't start a new game
const POINTS_PER_ARROW = 5;
const PERFECT_BONUS = 100;
const CODES = Object.keys(STRATAGEMS);

// Shortest and longest code in rounds 1, 2, 3 and so on. Later rounds are like the last one.
const LENGTHS = [[3, 4], [3, 5], [4, 5], [4, 6], [5, 6], [5, 7], [5, 8], [5, 9], [6, 9]];

export const stratagemsIn = (round) => Math.min(5 + round, 16);
export const roundTime = (round) => Math.max(SHORTEST_TIME, FULL_TIME - TIME_CUT * Math.max(0, round - LENGTHS.length));
export function codesIn(round) {
  const [shortest, longest] = LENGTHS[Math.min(round, LENGTHS.length) - 1];
  return CODES.filter((code) => code.length >= shortest && code.length <= longest);
}
const roundBonus = (round) => 50 + 25 * round;

export class HeroGame {
  // phase: start -> ready -> play -> score -> ready ... -> over -> ready
  constructor(random = Math.random) {
    this.random = random;
    this.phase = "start";
    this.wait = 0;
  }

  startRound(round) {
    this.round = round;
    const codes = codesIn(round);
    this.queue = Array.from({ length: stratagemsIn(round) }, () => codes[Math.floor(this.random() * codes.length)]);
    this.entered = 0; // arrows of queue[0] that are done
    this.fullTime = roundTime(round);
    this.timeLeft = this.fullTime;
    this.perfect = true;
    this.phase = "ready";
    this.wait = READY_TIME;
  }

  // What the arrow did: "start", "hit", "done", "miss" or "" when arrows don't count right now.
  arrow(arrow) {
    if (this.phase === "start" || (this.phase === "over" && this.wait <= 0)) {
      this.score = 0;
      this.startRound(1);
      return "start";
    }
    if (this.phase !== "play") return "";
    if (arrow !== this.queue[0][this.entered]) {
      this.entered = 0;
      this.perfect = false;
      return "miss";
    }
    this.entered += 1;
    if (this.entered < this.queue[0].length) return "hit";
    this.score += this.queue[0].length * POINTS_PER_ARROW;
    this.queue.shift();
    this.entered = 0;
    this.timeLeft = Math.min(this.timeLeft + TIME_BACK, this.fullTime);
    if (!this.queue.length) this.finishRound();
    return "done";
  }

  finishRound() {
    this.bonus = {
      round: roundBonus(this.round),
      time: Math.round((100 * this.timeLeft) / this.fullTime),
      perfect: this.perfect ? PERFECT_BONUS : 0,
    };
    this.score += this.bonus.round + this.bonus.time + this.bonus.perfect;
    this.phase = "score";
    this.wait = SCORE_TIME;
  }

  // Call often with the time that passed. True when the phase changed.
  tick(passed) {
    if (this.phase === "play") {
      this.timeLeft = Math.max(0, this.timeLeft - passed);
      if (this.timeLeft > 0) return false;
      this.phase = "over";
      this.wait = OVER_TIME;
      return true;
    }
    if (this.wait <= 0) return false;
    this.wait -= passed;
    if (this.wait > 0 || this.phase === "over") return false;
    if (this.phase === "ready") this.phase = "play";
    else if (this.phase === "score") this.startRound(this.round + 1);
    return true;
  }
}

const STORAGE_KEY = "cyberdeck-hero-scores";
const KEPT = 3;
// The best scores first, each listed once. Anything that is not a score is dropped.
export function topScores(scores) {
  const real = (Array.isArray(scores) ? scores : []).filter((score) => Number.isSafeInteger(score) && score > 0);
  return [...new Set(real)].sort((a, b) => b - a).slice(0, KEPT);
}
export function loadScores() {
  try {
    return topScores(JSON.parse(localStorage.getItem(STORAGE_KEY)));
  } catch {
    return [];
  }
}
export function saveScores(scores) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(scores));
  } catch {
    // Private browsing or a full phone: the scores last until the page closes.
  }
}
