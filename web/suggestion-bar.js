import { chipsThatFit, remember, suggest, typedCommand } from "./suggest.js";

const CHIP_WIDTH = 84;
const CHIP_HEIGHT = 44;
const GAP = 6;

// Draws the suggestions over the terminal's prompt line. `send` types text into Linux.
export class SuggestionBar {
  constructor(terminal, layer, send) {
    this.terminal = terminal;
    this.send = send;
    this.history = []; // this visit only: commands can hold private things, so they are never saved
    this.best = "";
    this.enabled = true;

    this.ghost = document.createElement("span");
    this.ghost.className = "ghost";
    this.ghost.ariaHidden = "true";
    this.chips = document.createElement("div");
    this.chips.className = "chips";
    this.chips.role = "group";
    this.chips.ariaLabel = "Command suggestions";
    this.chips.style.gap = `${GAP}px`;
    layer.append(this.ghost, this.chips);
    this.layer = layer;

    terminal.onLineFeed(() => this.learn());
    terminal.onWriteParsed(() => this.update());
    terminal.onScroll(() => this.update());
    terminal.onResize(() => this.update());
  }

  // What is on the prompt line, or null when no command is being typed there.
  typed() {
    const buffer = this.terminal.buffer.active;
    if (buffer.type !== "normal" || buffer.viewportY !== buffer.baseY) return null;
    const line = buffer.getLine(buffer.baseY + buffer.cursorY);
    if (!line || line.isWrapped) return null;
    if (line.translateToString(true, buffer.cursorX).trim()) return null; // cursor is not at the end
    return typedCommand(line.translateToString(false, 0, buffer.cursorX));
  }

  update() {
    const typed = this.typed();
    const matches = typed === null || !this.enabled ? [] : suggest(typed, this.history);
    const screen = this.terminal.element.querySelector(".xterm-screen").getBoundingClientRect();
    const area = this.layer.getBoundingClientRect();
    const cell = { width: screen.width / this.terminal.cols, height: screen.height / this.terminal.rows };
    const { cursorX, cursorY } = this.terminal.buffer.active;
    const left = screen.left - area.left + cursorX * cell.width;
    const top = screen.top - area.top + cursorY * cell.height;

    const rest = matches[0]?.slice(typed.length) ?? "";
    const fits = cursorX + rest.length <= this.terminal.cols;
    this.best = fits ? rest : "";
    this.ghost.textContent = this.best;
    this.ghost.style.cssText = `left:${left}px;top:${top}px;line-height:${cell.height}px`;

    const free = area.width - left - (this.best.length + 1) * cell.width;
    const shown = matches.slice(0, chipsThatFit(free, CHIP_WIDTH, GAP));
    this.chips.style.top = `${Math.max(0, top + cell.height - CHIP_HEIGHT)}px`;
    this.chips.replaceChildren(...shown.map((text) => this.chip(text, text.slice(typed.length))));
  }

  chip(text, rest) {
    const button = document.createElement("button");
    button.type = "button";
    button.tabIndex = -1; // the Tab key belongs to the terminal
    button.textContent = text;
    button.style.width = `${CHIP_WIDTH}px`;
    button.style.height = `${CHIP_HEIGHT}px`;
    // Without this the button takes focus and the on-screen keyboard closes.
    button.addEventListener("mousedown", (event) => event.preventDefault());
    button.addEventListener("click", () => this.send(rest));
    return button;
  }

  // Runs as each line ends. Reading the screen here, not when Enter is pressed, also catches fast typing.
  learn() {
    const buffer = this.terminal.buffer.active;
    let row = buffer.baseY + buffer.cursorY - 1;
    let text = buffer.getLine(row)?.translateToString(true) ?? "";
    while (buffer.getLine(row)?.isWrapped) text = buffer.getLine(--row).translateToString(false) + text;
    const command = typedCommand(text);
    if (command && !command.endsWith("^C")) this.history = remember(this.history, command);
  }

  // What Linux should get for this typed text: Tab becomes the rest of the best suggestion.
  filter(text) {
    return text === "\t" && this.best ? this.best : text;
  }
}
