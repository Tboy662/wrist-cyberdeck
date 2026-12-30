// Shown at the side while the on-screen keyboard is open: what that keyboard lacks.
export const KEYS = [
  { label: "Esc", send: "\x1b" },
  { label: "Tab", send: "\t" },
  { label: "Ctrl", sticky: "ctrl" },
  { label: "Hide", name: "Hide keyboard", hide: true },
  { label: "↑", name: "Up", arrow: "A" },
  { label: "↓", name: "Down", arrow: "B" },
];

// Full-screen programs such as vi ask for a different arrow code.
export function arrowCode(letter, applicationMode) {
  return (applicationMode ? "\x1bO" : "\x1b[") + letter;
}

// What the terminal receives for Ctrl plus a character. Anything without a Ctrl code is unchanged.
export function withCtrl(text) {
  if (text.length !== 1) return text;
  if (text === " ") return "\x00";
  if (text === "?") return "\x7f";
  const code = text.toUpperCase().charCodeAt(0);
  return code >= 64 && code <= 95 ? String.fromCharCode(code - 64) : text;
}
