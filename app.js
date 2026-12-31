import { Terminal } from "./vendor/xterm.mjs";
import { FitAddon } from "./vendor/addon-fit.mjs";
import { KEYS, arrowCode, withCtrl } from "./keys.js";
import { HelldiversScreen } from "./helldivers.js";
import { HeroScreen } from "./hero.js";
import { LARGEST_FILE, loadIcons, parseIcons, saveIcons } from "./stratagem-icons.js";
import { renderLaunchers } from "./launchers.js";
import { islandOnRight, keyboardOpen } from "./layout.js";
import { startMachine } from "./machine.js";
import { cssVariables, load, save } from "./settings.js";
import { SettingsPage } from "./settings-page.js";
import { keepAwake } from "./wake-lock.js";
import { SuggestionBar } from "./suggestion-bar.js";

const $ = (id) => document.getElementById(id);
const styles = getComputedStyle(document.documentElement);
const token = (name) => styles.getPropertyValue(name).trim();
let machine;
let ctrlHeld = false;
let suggestions;
let settings = load();
let settingsOpen = false;
let lineRatio; // height of a line of this font for each pixel of text size

const terminal = new Terminal({ scrollback: 1000, fontFamily: token("--terminal-font") });
const fit = new FitAddon();
terminal.loadAddon(fit);

// Applies the current settings to the page and the terminal.
function applySettings() {
  for (const [name, value] of Object.entries(cssVariables(settings))) {
    document.documentElement.style.setProperty(name, value);
  }
  const size = parseFloat(token("--terminal-size"));
  terminal.options.fontSize = size;
  if (lineRatio) terminal.options.lineHeight = Math.max(1, parseFloat(token("--terminal-line")) / (size * lineRatio));
  terminal.options.cursorStyle = settings.cursor.toLowerCase();
  terminal.options.cursorBlink = settings.blink === "On";
  terminal.options.theme = {
    background: token("--ground"),
    foreground: token("--text"),
    extendedAnsi: [token("--bright")], // color 16, used by the Linux prompt
    cursor: token("--bright"),
    cursorAccent: token("--ground"),
    selectionBackground: token("--panel"),
  };
  renderLaunchers($("launchers"), settings, {
    onKeyboard() {
      // The terminal may already have focus with no keyboard showing, and iOS only opens it on a fresh focus.
      terminal.blur();
      terminal.focus();
    },
    onSettings: () => showSettings(true),
  });
  if (suggestions) {
    suggestions.enabled = settings.suggest === "On";
    suggestions.update();
  }
  layout();
  if (lineRatio) fit.fit();
}

let icons = loadIcons();
function setIcons(next) {
  icons = next;
  return saveIcons(icons) ? "" : "These icons last until you close the page";
}

const settingsPage = new SettingsPage({
  page: $("settings"),
  tabs: $("settings-tabs"),
  get: () => settings,
  change(next) {
    const awakeChanged = next.awake !== settings.awake;
    settings = next;
    const saved = save(settings);
    applySettings();
    if (awakeChanged) {
      keepAwake(settings.awake === "On").then((worked) => {
        if (!worked) settingsPage.say("This page isn't allowed to keep the screen on");
      });
    }
    return saved ? "" : "These settings last until you close the page";
  },
  restart: () => location.reload(),
  openHelldivers() {
    showSettings(false);
    helldivers.open();
  },
  openHero() {
    showSettings(false);
    hero.open();
  },
  iconCount: () => Object.keys(icons).length,
  // Resolves to a note for the page, and throws an Error worth showing if the file is no good.
  async loadIcons(file) {
    if (file.size > LARGEST_FILE) throw new Error("That file is too big");
    const next = parseIcons(await file.text());
    return setIcons(next) || `${Object.keys(next).length} icons loaded`;
  },
  removeIcons: () => setIcons({}) || "Icons removed",
  close: () => showSettings(false),
});

function showSettings(open) {
  settingsOpen = open;
  $("settings").hidden = !open;
  if (open) terminal.blur();
  layout();
  if (open) settingsPage.open();
  else $("launchers").lastElementChild.focus();
}

const iconFor = (code) => (settings.icon === "Show" ? icons[code] : undefined);
const helldivers = new HelldiversScreen({
  root: $("helldivers"),
  holdMode: () => settings.holdPad,
  iconFor,
  close() {
    helldivers.shut();
    $("launchers").lastElementChild.focus();
  },
});

const hero = new HeroScreen({
  root: $("hero"),
  iconFor,
  close() {
    hero.shut();
    $("launchers").lastElementChild.focus();
  },
});

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  if (!$("helldivers").hidden) helldivers.close();
  else if (!$("hero").hidden) hero.close();
  else if (settingsOpen) showSettings(false);
});

function setCtrl(held) {
  ctrlHeld = held;
  $("keys").querySelector("[aria-pressed]").setAttribute("aria-pressed", held);
}

function type(text) {
  const wanted = ctrlHeld ? withCtrl(text) : text;
  machine?.send(suggestions?.filter(wanted) ?? wanted);
  if (ctrlHeld) setCtrl(false);
}
terminal.onData(type);

for (const key of KEYS) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = key.label;
  if (key.name) button.ariaLabel = key.name;
  if (key.sticky) button.setAttribute("aria-pressed", "false");
  // Without this the button takes focus and the on-screen keyboard closes.
  button.addEventListener("mousedown", (event) => event.preventDefault());
  button.addEventListener("click", () => {
    if (key.hide) terminal.blur();
    else if (key.sticky) setCtrl(!ctrlHeld);
    else type(key.arrow ? arrowCode(key.arrow, terminal.modes.applicationCursorKeysMode) : key.send);
  });
  $("keys").append(button);
}

// Keep everything inside the part of the screen the on-screen keyboard leaves free.
function layout() {
  const visible = window.visualViewport?.height ?? innerHeight;
  const open = keyboardOpen(innerHeight, visible);
  document.documentElement.style.setProperty("--visible-height", `${visible}px`);
  $("deck").classList.toggle("keyboard-open", open);
  const islandRight = islandOnRight(window.orientation ?? screen.orientation?.angle ?? 0, settings.arm);
  $("deck").classList.toggle("island-right", islandRight);
  for (const pad of [helldivers, hero]) pad.fit(innerWidth, visible, islandRight);
  $("launchers").hidden = open || settingsOpen;
  $("keys").hidden = !open || settingsOpen;
  $("settings-tabs").hidden = !settingsOpen;
  if (!open && ctrlHeld) setCtrl(false);
  window.scrollTo(0, 0);
}
applySettings();
window.visualViewport?.addEventListener("resize", layout);
window.addEventListener("resize", layout);

function showError(error) {
  console.error(error);
  $("status-title").textContent = "Linux didn't start";
  $("status-text").textContent = navigator.onLine
    ? "The download or start-up failed. Close other tabs to free memory, then try again."
    : "You're offline. Connect to the internet, then try again.";
  $("status-text").hidden = false;
  $("status-progress").hidden = true;
  $("retry").hidden = false;
}
$("retry").addEventListener("click", () => location.reload());

async function openTerminal() {
  // The terminal measures its font once, so the font has to be there first.
  await document.fonts.load(`${token("--terminal-size")} ${token("--terminal-font")}`).catch(() => {});
  terminal.open($("terminal"));
  lineRatio = $("terminal").querySelector(".xterm-screen").offsetHeight / terminal.rows / terminal.options.fontSize;
  suggestions = new SuggestionBar(terminal, $("suggestions"), (rest) => machine?.send(rest));
  applySettings();
  new ResizeObserver(() => fit.fit()).observe($("screen"));
  terminal.onResize(({ rows, cols }) => machine?.resize(rows, cols));
}

try {
  await openTerminal();
  machine = await startMachine({
    onProgress(received, total) {
      if (total) $("status-progress").value = received / total;
      else $("status-progress").removeAttribute("value");
    },
    onOutput: (bytes) => terminal.write(bytes),
  });
  machine.begin(terminal.rows, terminal.cols);
  $("status").hidden = true;
  if (!settingsOpen && $("helldivers").hidden && $("hero").hidden) terminal.focus();
} catch (error) {
  showError(error);
}

if (settings.awake === "On") keepAwake(true);

// Phones freeze hidden pages, so the Linux clock falls behind until we set it again.
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) machine?.syncTime();
});
