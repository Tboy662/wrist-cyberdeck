// Decides which commands to suggest. No page access, so it is easy to test.

// Best first. tests/browser.test.js checks that each one exists in our Linux.
export const COMMANDS = `ls cd cat cal vi top echo date clear pwd mkdir rm cp mv touch grep find head tail less
  ps kill df du free uname uptime history exit which whoami hostname id env export alias sleep watch wc sort uniq
  cut tr sed awk tee xargs seq shuf factor bc hexdump strings base64 md5sum sha256sum tar gzip gunzip unzip
  chmod chown ln stat tree diff time dmesg mount umount pstree killall lsof reset more nl rev tac
  printf test true yes expr sh ash rmdir basename dirname realpath readlink`.split(/\s+/);

const HISTORY_SIZE = 50;

// The command typed so far, or null if the line is not our shell prompt ("~ # " or "/etc # ").
export function typedCommand(line) {
  return line.match(/^(?:~|\/)\S* # (.*)$/)?.[1] ?? null;
}

// Newest first, without repeats.
export function remember(history, command) {
  const text = command.trim();
  if (!text) return history;
  return [text, ...history.filter((old) => old !== text)].slice(0, HISTORY_SIZE);
}

// Up to `limit` ways to finish `typed`: commands used before, then the common ones.
export function suggest(typed, history, limit = 3) {
  if (!typed.trim()) return [];
  const matches = [...history, ...COMMANDS].filter((text) => text.startsWith(typed) && text !== typed);
  return [...new Set(matches)].slice(0, limit);
}

// How many chips fit on the prompt line to the right of what is written there.
export function chipsThatFit(freeWidth, chipWidth, gap) {
  return Math.max(0, Math.floor((freeWidth + gap) / (chipWidth + gap)));
}
