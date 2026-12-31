import test from "node:test";
import assert from "node:assert/strict";
import { KEYS, arrowCode, withCtrl } from "../web/keys.js";
import { islandOnRight, keyboardOpen } from "../web/layout.js";
import { chipsThatFit, remember, suggest, typedCommand } from "../web/suggest.js";
import { DEFAULTS, SECTIONS, THEMES, clean, cssVariables } from "../web/settings.js";
import { STRATAGEMS } from "../web/stratagems.js";
import { addArrow, stratagemFor, swipeArrow } from "../web/stratagem-input.js";
import { LARGEST_FILE, iconAddress, parseIcons } from "../web/stratagem-icons.js";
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

test("an icon file gives icons for known codes only", () => {
  const file = (icons, type = "cyberdeck-icons") => JSON.stringify({ type, icons });
  const svg = "<svg xmlns='http://www.w3.org/2000/svg'/>";
  assert.deepEqual(parseIcons(file({ udrlu: svg, uuuuuuuu: svg, constructor: svg, udru: "<img src=x>", ddur: 5 })), { udrlu: svg });
  for (const bad of ["", "hello", "null", "[]", file({ udrlu: svg }, "other")]) {
    assert.throws(() => parseIcons(bad), /isn't an icon file/, bad);
  }
  assert.throws(() => parseIcons(file({})), /no icons/);
  assert.throws(() => parseIcons(file({ udrlu: svg + " ".repeat(60_000) })), /no icons/);
  assert.throws(() => parseIcons(" ".repeat(LARGEST_FILE + 1)), /too big/);
  assert.equal(iconAddress("<svg a='#%'/>"), "data:image/svg+xml,%3Csvg%20a%3D'%23%25'%2F%3E");
});
