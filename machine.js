import { V86 } from "./vendor/libv86.mjs";
import { MACHINE } from "./machine-config.js";

const SNAPSHOT = "linux.txt";

// The name Linux uses for a clock this many minutes behind UTC (as Date gives it).
export function posixZone(offsetMinutes) {
  const digits = (n) => String(n).padStart(2, "0");
  const size = Math.abs(offsetMinutes);
  const time = `${digits(Math.floor(size / 60))}${size % 60 ? ":" + digits(size % 60) : ""}`;
  const name = `${offsetMinutes > 0 ? "-" : "+"}${time.replace(":", "")}`;
  return `<${name}>${offsetMinutes < 0 ? "-" : ""}${time}`;
}

async function download(url, onProgress) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not download ${url} (${response.status})`);
  const total = Number(response.headers.get("content-length"));
  const chunks = [];
  let received = 0;
  const reader = response.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    received += value.length;
    onProgress(received, total);
  }
  return new Blob(chunks).text();
}

function decodeBase64(text) {
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

// Loads the saved Linux and resumes it. onOutput gets bytes for the terminal.
export async function startMachine({ onProgress, onOutput }) {
  const snapshot = decodeBase64(await download(SNAPSHOT, onProgress));
  const emulator = new V86({
    ...MACHINE,
    wasm_path: "vendor/v86.wasm",
    initial_state: { buffer: snapshot },
    autostart: false,
  });
  // Wait for "loaded", not "ready": the snapshot is only in place at "loaded".
  await new Promise((resolve, reject) => {
    emulator.add_listener("emulator-loaded", resolve);
    setTimeout(() => reject(new Error("Linux did not load in time")), 60_000);
  });

  // Hand bytes over in batches, one per frame at most, so big outputs stay smooth.
  let pending = [];
  const flush = () => {
    onOutput(new Uint8Array(pending));
    pending = [];
  };
  emulator.add_listener("serial0-output-byte", (byte) => {
    if (pending.push(byte) === 1) setTimeout(flush, 8);
  });

  const encoder = new TextEncoder();
  const control = (line) => emulator.serial_send_bytes(1, encoder.encode(line + "\n"));
  const syncTime = () => control(`time ${Math.floor(Date.now() / 1000)}`);

  await emulator.run();
  return {
    begin(rows, cols) {
      control(`size ${rows} ${cols}`);
      control(`zone ${posixZone(new Date().getTimezoneOffset())}`);
      syncTime();
      control("start");
    },
    send: (text) => emulator.serial_send_bytes(0, encoder.encode(text)),
    resize: (rows, cols) => control(`size ${rows} ${cols}`),
    syncTime,
  };
}
