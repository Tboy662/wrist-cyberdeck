// Boots the image once in Node and saves the running machine, so the web page
// resumes in a second or two instead of booting from scratch.
import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { V86 } from "v86";
import { MACHINE } from "../web/machine-config.js";

const here = new URL(".", import.meta.url);
const file = (path) => new Uint8Array(readFileSync(new URL(path, here))).buffer;

const emulator = new V86({
  ...MACHINE,
  wasm_path: new URL("../node_modules/v86/build/v86.wasm", here).pathname,
  bios: { buffer: file("bios/seabios.bin") },
  vga_bios: { buffer: file("bios/vgabios.bin") },
  bzimage: { buffer: file("out/bzImage") },
  initrd: { buffer: file("out/initrd.gz") },
  cmdline: "console=ttyS0 rdinit=/init tsc=reliable mitigations=off random.trust_cpu=on",
  autostart: true,
});

const timeout = setTimeout(() => {
  console.error("Boot timed out. Last output:\n" + output.slice(-2000));
  process.exit(1);
}, 120_000);

let output = "";
let saving = false;
emulator.add_listener("serial0-output-byte", async (byte) => {
  output += String.fromCharCode(byte);
  if (saving || !output.includes("CYBERDECK-WAITING\r\n")) return;
  saving = true;
  clearTimeout(timeout);
  await new Promise((done) => setTimeout(done, 1000));
  const raw = new URL("out/linux.state", here).pathname;
  const packed = raw + ".zst";
  await emulator.stop();
  writeFileSync(raw, new Uint8Array(await emulator.save_state()));
  execFileSync("zstd", ["-19", "-q", "-f", raw, "-o", packed]);
  // Base64 text, because some hosts (Claude artifacts for one) refuse to serve unknown binary files.
  writeFileSync(new URL("../web/linux.txt", here), readFileSync(packed).toString("base64"));
  console.log("Saved web/linux.txt");
  process.exit(0);
});
