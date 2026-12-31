// The game's own icons are not part of this app. They come from a file the user picks once, and stay on the phone.
// File format: {"type": "cyberdeck-icons", "icons": {"udrlu": "<svg ...>", ...}}, by stratagem code.
import { STRATAGEMS } from "./stratagems.js";

export const LARGEST_FILE = 2_000_000; // characters
const LARGEST_ICON = 50_000;
const STORAGE_KEY = "cyberdeck-icons";

// The icons in the text of an icon file. Throws an Error worth showing if it is not one.
export function parseIcons(text) {
  if (text.length > LARGEST_FILE) throw new Error("That file is too big");
  let file;
  try {
    file = JSON.parse(text);
  } catch {
    throw new Error("That isn't an icon file");
  }
  if (file?.type !== "cyberdeck-icons") throw new Error("That isn't an icon file");
  const icons = Object.entries(file.icons ?? {}).filter(([code, svg]) =>
    Object.hasOwn(STRATAGEMS, code) && typeof svg === "string" && svg.startsWith("<svg") && svg.length <= LARGEST_ICON);
  if (!icons.length) throw new Error("That file has no icons in it");
  return Object.fromEntries(icons);
}

// Shown through <img>, where a browser never runs scripts or loads anything an SVG asks for.
export const iconAddress = (svg) => `data:image/svg+xml,${encodeURIComponent(svg)}`;

export function loadIcons() {
  try {
    return parseIcons(localStorage.getItem(STORAGE_KEY) ?? "");
  } catch {
    return {};
  }
}
// False if the phone would not keep them. They still work until the page closes.
export function saveIcons(icons) {
  try {
    if (Object.keys(icons).length) localStorage.setItem(STORAGE_KEY, JSON.stringify({ type: "cyberdeck-icons", icons }));
    else localStorage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
