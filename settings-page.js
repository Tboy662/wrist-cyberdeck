import { DEFAULTS, SECTIONS, THEMES, palette } from "./settings.js";

function button(label, onClick, pressed) {
  const element = document.createElement("button");
  element.type = "button";
  element.textContent = label;
  if (pressed !== undefined) element.setAttribute("aria-pressed", pressed);
  element.addEventListener("click", onClick);
  return element;
}

// Draws the settings page. `change` gets the new settings; `restart` restarts Linux;
// `openHelldivers` shows the stratagem pad and `openHero` the minigame; `loadIcons` takes a file; `close` leaves.
export class SettingsPage {
  constructor({ page, tabs, get, change, restart, openHelldivers, openHero, iconCount, loadIcons, removeIcons, close }) {
    Object.assign(this, { page, tabs, get, change, restart, openHelldivers, openHero, iconCount, loadIcons, removeIcons, close });
    this.section = Object.keys(SECTIONS)[0];
    this.confirming = "";
    this.note = "";
  }

  open() {
    this.confirming = "";
    this.note = "";
    this.draw();
    this.tabs.querySelector("[aria-pressed=true]").focus();
  }

  say(note) {
    this.note = note;
    this.draw();
  }

  // Redraws everything, then puts focus back on the button that was pressed.
  draw() {
    const focused = document.activeElement?.dataset?.id;
    this.drawTabs();
    this.drawPage();
    if (focused) document.querySelector(`[data-id="${CSS.escape(focused)}"]`)?.focus();
  }

  drawTabs() {
    const tabs = Object.keys(SECTIONS).map((name) => {
      const tab = button(name, () => {
        this.section = name;
        this.confirming = this.note = "";
        this.draw();
        this.page.scrollTop = 0;
      }, name === this.section);
      tab.dataset.id = `tab-${name}`;
      return tab;
    });
    const done = button("Done", this.close);
    done.className = "done";
    this.tabs.replaceChildren(...tabs, done);
  }

  drawPage() {
    const head = document.createElement("header");
    const title = document.createElement("h1");
    title.textContent = this.section;
    const note = document.createElement("p");
    note.role = "status";
    note.textContent = this.note;
    head.append(title, note);
    if (this.section === "Text" && !this.note) head.append(this.sample());

    const rows = SECTIONS[this.section].map((rule) => this.row(rule.label, rule.options.map((option) => {
      const choice = button(option, () => this.set({ [rule.key]: option }), this.get()[rule.key] === option);
      choice.dataset.id = `${rule.key}-${option}`;
      return choice;
    })));
    if (this.section === "Colors") rows.unshift(this.swatches(), this.ownColor());
    if (this.section === "Terminal") {
      rows.push(
        this.row("Linux", [this.confirmed("Restart and erase files", "Tap again to restart", this.restart)]),
        this.row("All settings", [this.confirmed("Reset", "Tap again to reset", () => this.set(DEFAULTS, "Settings reset"))]),
      );
    }
    if (this.section === "Helldivers") {
      rows.unshift(this.row("Open", [button("Stratagem pad", this.openHelldivers), button("Stratagem Hero", this.openHero)]));
      rows.push(this.row("Icon file", this.iconButtons()));
    }
    this.page.replaceChildren(head, ...rows);
  }

  set(patch, note = "") {
    this.confirming = "";
    this.note = note;
    const problem = this.change({ ...this.get(), ...patch });
    if (problem) this.note = problem;
    this.draw();
  }

  row(label, controls) {
    const row = document.createElement("div");
    row.className = "setting";
    row.role = "group";
    row.ariaLabel = label;
    const name = document.createElement("span");
    name.textContent = label;
    const options = document.createElement("div");
    options.append(...controls);
    row.append(name, options);
    return row;
  }

  // A button that only acts on its second tap.
  confirmed(label, question, act) {
    const asking = this.confirming === label;
    const element = button(asking ? question : label, () => {
      if (asking) {
        this.confirming = "";
        act();
      } else {
        this.confirming = label;
        this.note = "";
        this.draw();
      }
    });
    element.classList.toggle("asking", asking);
    element.dataset.id = `act-${label}`;
    return element;
  }

  iconButtons() {
    const picker = document.createElement("input");
    picker.type = "file";
    picker.accept = ".json,application/json";
    picker.hidden = true;
    picker.addEventListener("change", async () => {
      if (!picker.files.length) return;
      try {
        this.say(await this.loadIcons(picker.files[0]));
      } catch (problem) {
        this.say(problem.message);
      }
    });
    const load = button("Load icon file", () => picker.click());
    load.dataset.id = "act-Load icon file";
    const buttons = [load, picker];
    if (this.iconCount()) buttons.push(this.confirmed("Remove icons", "Tap again to remove", () => this.say(this.removeIcons())));
    return buttons;
  }

  swatches() {
    const grid = document.createElement("div");
    grid.className = "swatches";
    grid.role = "group";
    grid.ariaLabel = "Color";
    for (const [name, colors] of Object.entries(THEMES)) {
      const chosen = this.get().theme === name;
      const swatch = button(name, () => this.set({ theme: name }), chosen);
      swatch.dataset.id = `theme-${name}`;
      swatch.style.cssText = chosen
        ? `background:${colors.fg};color:${colors.on}`
        : `background:${colors.panel};color:${colors.fg}`;
      grid.append(swatch);
    }
    return grid;
  }

  ownColor() {
    const slider = document.createElement("input");
    slider.type = "range";
    slider.id = "hue";
    slider.min = 0;
    slider.max = 359;
    slider.value = this.get().hue;
    // Only the swatches need to change while sliding; a full redraw would drop the slider mid-drag.
    slider.addEventListener("input", () => {
      this.change({ ...this.get(), theme: "Own", hue: Number(slider.value) });
      this.page.querySelector(".swatches").replaceWith(this.swatches());
    });
    const row = document.createElement("div");
    row.className = "setting";
    const label = document.createElement("label");
    label.htmlFor = "hue";
    label.textContent = "Your own color";
    const holder = document.createElement("div");
    holder.append(slider);
    row.append(label, holder);
    return row;
  }

  sample() {
    const { cursor } = this.get();
    const sample = document.createElement("div");
    sample.className = "sample";
    sample.ariaHidden = "true";
    sample.append("~ # ls ");
    const mark = document.createElement("i");
    mark.className = cursor.toLowerCase();
    mark.style.background = palette(this.get()).fg;
    sample.append(mark);
    return sample;
  }
}
