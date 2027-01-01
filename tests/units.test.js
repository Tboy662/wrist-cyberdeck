import test from "node:test";
import assert from "node:assert/strict";
import { KEYS, arrowCode, withCtrl } from "../web/keys.js";
import { islandOnRight, keyboardOpen } from "../web/layout.js";
import { chipsThatFit, remember, suggest, typedCommand } from "../web/suggest.js";
import { DEFAULTS, SECTIONS, THEMES, clean, cssVariables } from "../web/settings.js";
import { STRATAGEMS } from "../web/stratagems.js";
import { addArrow, stratagemFor, swipeArrow } from "../web/stratagem-input.js";
import { readFile } from "node:fs/promises";
import { iconAddress } from "../web/stratagem-icons.js";
import { HeroGame, codesIn, roundTime, stratagemsIn, topScores } from "../web/hero-game.js";
import { appLinks } from "../web/launchers.js";

test("Ctrl turns letters into control codes", () => {
  assert.equal(withCtrl("c"), "\x03");
  assert.equal(withCtrl("D"), "\x04");
  assert.equal(withCtrl("["), "\x1b");
  assert.equal(withCtrl(" "), "\x00");
});
test("Ctrl leaves text without a control code alone", () => {
  for (const text of ["1", "é", "\x1b[A", "paste me", ""]) assert.equal(withCtrl(text), text);
});
test("arrow keys follow the mode the program asked for", () => {
  assert.equal(arrowCode("A", false), "\x1b[A");
  assert.equal(arrowCode("A", true), "\x1bOA");
});
test("every key does exactly one thing", () => {
  for (const key of KEYS) assert.equal([key.send, key.arrow, key.sticky, key.hide].filter(Boolean).length, 1, key.label);
});
test("app buttons follow the settings and only use safe link types", () => {
  assert.deepEqual(appLinks(DEFAULTS).map((link) => link.name), ["Phone", "Maps", "Messages"]);
  assert.deepEqual(appLinks({ phone: "Hide", maps: "Hide", messages: "Hide" }), []);
  for (const maps of ["Apple", "Google"]) for (const messages of ["Messages", "WhatsApp"]) {
    for (const { url } of appLinks({ phone: "Show", maps, messages })) assert.match(url, /^(https:\/\/|sms:$|tel:$|whatsapp:\/\/$)/);
  }
});
test("a Bluetooth keyboard's thin bar does not count as the on-screen keyboard", () => {
  assert.equal(keyboardOpen(393, 393), false);
  assert.equal(keyboardOpen(393, 393 - 55), false);
  assert.equal(keyboardOpen(393, 193), true);
});
test("the Dynamic Island side follows how the phone is turned", () => {
  assert.deepEqual([0, 90, -90, 270].map((angle) => islandOnRight(angle)), [false, false, true, true]);
  assert.equal(islandOnRight(270, "Left arm"), false);
  assert.equal(islandOnRight(90, "Right arm"), true);
});
test("only our shell prompt counts as typing a command", () => {
  assert.equal(typedCommand("~ # ca"), "ca");
  assert.equal(typedCommand("/etc/init.d # ls -l"), "ls -l");
  assert.equal(typedCommand("~ # "), "");
  for (const line of ["", "hello", "Password: ca", " ~ # ca", "~ $ ca"]) assert.equal(typedCommand(line), null, line);
});
test("suggestions put used commands first, then common ones, without repeats", () => {
  assert.deepEqual(suggest("ca", []), ["cat", "cal"]);
  assert.deepEqual(suggest("ca", ["cal", "cat notes.txt"]), ["cal", "cat notes.txt", "cat"]);
  assert.deepEqual(suggest("cat n", ["cat notes.txt"]), ["cat notes.txt"]);
});
test("nothing is suggested for an empty, finished or unknown command", () => {
  for (const typed of ["", " ", "zzz", "whoami"]) assert.deepEqual(suggest(typed, ["ls"]), [], typed);
});
test("history keeps the newest first, once each, and stays short", () => {
  assert.deepEqual(remember(["ls", "cal"], " cal "), ["cal", "ls"]);
  assert.deepEqual(remember(["ls"], "  "), ["ls"]);
  let history = [];
  for (let i = 0; i < 80; i++) history = remember(history, `echo ${i}`);
  assert.equal(history.length, 50);
});
test("fewer chips fit as the line gets longer", () => {
  assert.deepEqual([600, 200, 90, 80, -50].map((free) => Math.min(3, chipsThatFit(free, 84, 6))), [3, 2, 1, 0, 0]);
});
test("a damaged or old save falls back to defaults, one setting at a time", () => {
  for (const bad of [null, "x", 5, [], { theme: "<b>", hue: 900, size: 16 }, { hue: "1" }]) assert.deepEqual(clean(bad), DEFAULTS);
  assert.deepEqual(clean({ theme: "Green", hue: 12, size: "9", extra: 1 }), { ...DEFAULTS, theme: "Green", hue: 12 });
});
// Contrast ratio from WCAG 2: 4.5 is the minimum for normal text.
function contrast(a, b) {
  const light = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
  const [low, high] = [light(a), light(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}
test("every color is readable with every side button style", () => {
  for (const theme of Object.keys(THEMES)) for (const panels of SECTIONS.Colors[0].options) {
    const v = cssVariables({ ...DEFAULTS, theme, panels });
    for (const [text, ground] of [["--text", null], ["--bright", null], ["--bright", "--panel"], ["--on-bright", "--bright"],
      ["--rail-ink", "--rail-panel"], ["--rail-on-ink", "--rail-on"]]) {
      const ratio = contrast(v[text], ground ? v[ground] : "#000000");
      assert.ok(ratio >= 4.5, `${theme} ${panels} ${text} on ${ground}: ${ratio.toFixed(1)}`);
    }
  }
});
const enter = (arrows) => [...arrows].reduce(addArrow, "");
test("every stratagem code can be entered and names its stratagem", () => {
  for (const [code, name] of Object.entries(STRATAGEMS)) {
    assert.match(code, /^[udlr]{3,}$/);
    assert.equal(stratagemFor(enter(code)), name);
  }
});
test("a wrong arrow clears the code, and a finished code starts over", () => {
  assert.equal(enter("ud"), "ud");
  assert.equal(enter("udd"), "");
  assert.equal(enter("urddd" + "u"), "u");
});
test("a swipe counts after 30 pixels, in its main direction", () => {
  assert.deepEqual([[29, 0], [31, 5], [-40, 39], [3, 90], [-3, -30]].map(([x, y]) => swipeArrow(x, y)), [null, "r", "l", "d", "u"]);
});

test("every icon belongs to a stratagem and is a plain drawing", async () => {
  const icons = JSON.parse(await readFile(new URL("../web/stratagem-icons.json", import.meta.url), "utf8"));
  assert.equal(Object.keys(icons).length, 110);
  for (const [code, svg] of Object.entries(icons)) {
    assert.ok(STRATAGEMS[code], code);
    assert.match(svg, /^<svg[\s\S]*<\/svg>$/, code);
    assert.doesNotMatch(svg, /<script|<foreignObject|<image|\son\w+=|href=|url\((?!#)/i, code);
  }
  assert.equal(iconAddress("<svg a='#%'/>"), "data:image/svg+xml,%3Csvg%20a%3D'%23%25'%2F%3E");
});

// Every pick is the first code of round 1, SOS Beacon: up down right up.
function heroRound() {
  const game = new HeroGame(() => 0);
  game.arrow("u");
  game.tick(1_500);
  return game;
}
const enterAll = (game, code) => [...code].map((arrow) => game.arrow(arrow));
test("Stratagem Hero rounds grow from 6 to 16 stratagems", () => {
  assert.deepEqual([1, 2, 10, 11, 12, 40].map(stratagemsIn), [6, 7, 15, 16, 16, 16]);
});
test("Stratagem Hero never gets easier: codes get longer, then time gets shorter", () => {
  const average = (round) => codesIn(round).reduce((sum, code) => sum + code.length, 0) / codesIn(round).length;
  for (let round = 1; round < 30; round += 1) {
    assert.ok(codesIn(round).length >= 20, `enough variety in round ${round}`);
    assert.ok(average(round + 1) >= average(round), `codes in round ${round + 1}`);
    assert.ok(roundTime(round + 1) <= roundTime(round), `time in round ${round + 1}`);
  }
  assert.ok(codesIn(1).every((code) => code.length <= 4));
  assert.ok(codesIn(9).every((code) => code.length >= 6));
  assert.deepEqual([1, 9, 10, 19, 40].map(roundTime), [10_000, 10_000, 9_500, 5_000, 5_000]);
});
test("a later Stratagem Hero round uses its own codes and time", () => {
  const game = new HeroGame(() => 0.999);
  game.startRound(12);
  assert.deepEqual([game.queue.length, game.timeLeft], [16, 8_500]);
  assert.ok(game.queue.every((code) => codesIn(12).includes(code)));
  game.score = 0;
  game.tick(1_500);
  game.tick(500);
  enterAll(game, game.queue[0]);
  assert.equal(game.timeLeft, 8_500, "time back never goes past the round's own time");
});
test("Stratagem Hero scores arrows and round, time and perfect bonuses", () => {
  const game = heroRound();
  assert.equal(game.phase, "play");
  assert.deepEqual(enterAll(game, "udru"), ["hit", "hit", "hit", "done"]);
  assert.equal(game.score, 20);
  for (let left = 5; left > 0; left -= 1) enterAll(game, "udru");
  assert.deepEqual(game.bonus, { round: 75, time: 100, perfect: 100 });
  assert.equal(game.score, 6 * 20 + 275);
  assert.equal(game.arrow("u"), "", "arrows don't count between rounds");
  game.tick(3_000);
  assert.deepEqual([game.phase, game.round, game.queue.length, game.timeLeft], ["ready", 2, 7, 10_000]);
});
test("in Stratagem Hero a wrong arrow starts the code over and loses the perfect bonus", () => {
  const game = heroRound();
  enterAll(game, "ud");
  assert.equal(game.arrow("u"), "miss");
  assert.equal(game.entered, 0);
  for (let left = 6; left > 0; left -= 1) enterAll(game, "udru");
  assert.equal(game.bonus.perfect, 0);
});
test("Stratagem Hero gives time back, ends at zero, and waits before a new game", () => {
  const game = heroRound();
  game.tick(4_000);
  enterAll(game, "udru");
  assert.equal(game.timeLeft, 7_000);
  assert.equal(game.tick(7_000), true);
  assert.equal(game.phase, "over");
  assert.equal(game.arrow("u"), "");
  assert.equal(game.tick(1_000), false, "a game ends only once");
  assert.equal(game.arrow("u"), "start");
  assert.deepEqual([game.round, game.score], [1, 0]);
});
test("only the three best real scores are kept", () => {
  assert.deepEqual(topScores([5, 900, "<b>", -1, 40, 1.5, 300]), [900, 300, 40]);
  assert.deepEqual(topScores([900, 900, 300, 40, 40]), [900, 300, 40], "scores saved twice by an old bug");
  for (const bad of [null, "9", {}, 7]) assert.deepEqual(topScores(bad), []);
});
