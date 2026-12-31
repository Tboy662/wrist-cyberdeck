// Copies the pinned libraries out of node_modules so the web folder works on its own.
import { cpSync, mkdirSync } from "node:fs";
const root = new URL("../", import.meta.url);
const files = {
  "@xterm/xterm/lib/xterm.mjs": "xterm.mjs",
  "@xterm/xterm/css/xterm.css": "xterm.css",
  "@xterm/xterm/LICENSE": "xterm-LICENSE.txt",
  "@xterm/addon-fit/lib/addon-fit.mjs": "addon-fit.mjs",
  "@fontsource/b612/files/b612-latin-400-normal.woff2": "b612-400.woff2",
  "@fontsource/b612/files/b612-latin-700-normal.woff2": "b612-700.woff2",
  "@fontsource/b612/LICENSE": "b612-LICENSE.txt",
  "@fontsource/b612-mono/files/b612-mono-latin-400-normal.woff2": "b612-mono-400.woff2",
  "@fontsource/oxanium/files/oxanium-latin-800-normal.woff2": "oxanium-800.woff2",
  "@fontsource/oxanium/LICENSE": "oxanium-LICENSE.txt",
  "v86/build/libv86.mjs": "libv86.mjs",
  "v86/build/v86.wasm": "v86.wasm",
  "v86/LICENSE": "v86-LICENSE.txt",
};
mkdirSync(new URL("web/vendor/", root), { recursive: true });
for (const [from, to] of Object.entries(files)) {
  cpSync(new URL(`node_modules/${from}`, root), new URL(`web/vendor/${to}`, root));
}
