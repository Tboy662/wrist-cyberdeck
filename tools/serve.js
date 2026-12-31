// Small local server for development. Only reachable from this computer.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = new URL("../web/", import.meta.url);
const TYPES = {
  ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".json": "application/json",
  ".mjs": "text/javascript", ".wasm": "application/wasm", ".txt": "text/plain",
  ".woff2": "font/woff2",
};

export function serve(port) {
  const server = createServer(async (request, response) => {
    const path = new URL(request.url, "http://localhost").pathname;
    const file = new URL("." + (path.endsWith("/") ? `${path}index.html` : path), ROOT);
    try {
      if (!file.href.startsWith(ROOT.href)) throw new Error("outside web folder");
      const body = await readFile(file);
      response.writeHead(200, {
        "content-type": TYPES[extname(file.pathname)] ?? "application/octet-stream",
        "content-length": body.length,
      });
      response.end(body);
    } catch {
      response.writeHead(404).end("Not found");
    }
  });
  return new Promise((done) => server.listen(port, "127.0.0.1", () => done(server)));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await serve(8080);
  console.log("Open http://localhost:8080");
}
