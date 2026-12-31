// What can be set, what is allowed, and what it means for the look. No page access except storage.

// fg: text, icons, selected. dim: Linux output. panel: buttons. on: text on a solid color.
export const THEMES = {
  Blue: { fg: "#6fc3ff", dim: "#66a9db", panel: "#08213a", on: "#00121f" },
  Amber: { fg: "#ffb52e", dim: "#d9a04a", panel: "#2b1d05", on: "#1a1000" },
  Green: { fg: "#5cf08a", dim: "#55c57a", panel: "#08260f", on: "#031507" },
  Red: { fg: "#ff7e6b", dim: "#db7868", panel: "#330e08", on: "#1c0502" },
  White: { fg: "#f2f2f2", dim: "#b8b8b8", panel: "#262626", on: "#0a0a0a" },
  Purple: { fg: "#c9a6ff", dim: "#b093e0", panel: "#1f1038", on: "#0e0520" },
};
const LINE_SPACING = { Tight: 1.2, Normal: 1.375, Loose: 1.6 };

// Each section of the settings page, and the choices in it.
export const SECTIONS = {
  Colors: [
    { key: "panels", label: "Side buttons", options: ["Tinted", "Black", "Solid"], default: "Tinted" },
  ],
  Text: [
    { key: "size", label: "Text size", options: ["14", "16", "18", "20", "24"], default: "16" },
    { key: "spacing", label: "Line spacing", options: Object.keys(LINE_SPACING), default: "Normal" },
    { key: "cursor", label: "Cursor", options: ["Block", "Bar", "Underline"], default: "Block" },
    { key: "blink", label: "Blinking cursor", options: ["On", "Off"], default: "On" },
  ],
  Layout: [
    { key: "arm", label: "Worn on", options: ["Automatic", "Left arm", "Right arm"], default: "Automatic" },
    { key: "width", label: "Side buttons", options: ["Slim", "Wide"], default: "Wide" },
    { key: "labels", label: "Button style", options: ["Icon and name", "Icon only"], default: "Icon and name" },
    { key: "awake", label: "Keep screen on", options: ["On", "Off"], default: "On" },
  ],
  Buttons: [
    { key: "phone", label: "Phone", options: ["Show", "Hide"], default: "Show" },
    { key: "maps", label: "Maps opens", options: ["Apple", "Google", "Hide"], default: "Apple" },
    { key: "messages", label: "Messages opens", options: ["Messages", "WhatsApp", "Hide"], default: "Messages" },
  ],
  Terminal: [
    { key: "suggest", label: "Command suggestions", options: ["On", "Off"], default: "On" },
  ],
  Helldivers: [
    { key: "holdPad", label: "HOLD pad", options: ["Tap to lock", "Press and hold"], default: "Tap to lock" },
    { key: "icon", label: "Stratagem icon", options: ["Show", "Hide"], default: "Show" },
  ],
};

const RULES = [
  ...Object.values(SECTIONS).flat(),
  { key: "theme", options: [...Object.keys(THEMES), "Own"], default: "Blue" },
];
export const DEFAULTS = { hue: 280, ...Object.fromEntries(RULES.map((rule) => [rule.key, rule.default])) };

// Keeps what is valid and uses the default for the rest, so an old or damaged save cannot break the app.
export function clean(saved) {
  const settings = { ...DEFAULTS };
  for (const { key, options } of RULES) {
    if (options.includes(saved?.[key])) settings[key] = saved[key];
  }
  if (Number.isInteger(saved?.hue) && saved.hue >= 0 && saved.hue <= 359) settings.hue = saved.hue;
  return settings;
}

const STORAGE_KEY = "cyberdeck-settings";
export function load() {
  try {
    return clean(JSON.parse(localStorage.getItem(STORAGE_KEY)));
  } catch {
    return clean(null);
  }
}
export function save(settings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    return true;
  } catch {
    return false; // private browsing or a full phone: settings still work until the page closes
  }
}

export function palette({ theme, hue }) {
  if (theme !== "Own") return THEMES[theme];
  return { fg: `hsl(${hue}, 100%, 75%)`, dim: `hsl(${hue}, 60%, 68%)`, panel: `hsl(${hue}, 70%, 9%)`, on: "#0a0a0a" };
}

// The CSS variables for these settings. The background is always pure black.
export function cssVariables(settings) {
  const { fg, dim, panel, on } = palette(settings);
  const rail = {
    Tinted: { "--rail-panel": panel, "--rail-ink": fg, "--rail-line": "#000000", "--rail-on": fg, "--rail-on-ink": on },
    Black: { "--rail-panel": "#000000", "--rail-ink": fg, "--rail-line": dim, "--rail-on": fg, "--rail-on-ink": on },
    Solid: { "--rail-panel": fg, "--rail-ink": on, "--rail-line": "#000000", "--rail-on": panel, "--rail-on-ink": fg },
  }[settings.panels];
  const size = Number(settings.size);
  return {
    "--bright": fg,
    "--text": dim,
    "--panel": panel,
    "--on-bright": on,
    ...rail,
    "--rail": settings.width === "Slim" ? "120px" : "172px",
    "--terminal-size": `${size}px`,
    "--terminal-line": `${Math.round(size * LINE_SPACING[settings.spacing])}px`,
  };
}
