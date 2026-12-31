// Stratagem Hero on its own page. Scores and settings are shared with the terminal app.
import { HeroScreen } from "../hero.js";
import { islandOnRight } from "../layout.js";
import { load } from "../settings.js";
import { loadIcons } from "../stratagem-icons.js";

const settings = load();
let icons = {};
if (settings.icon === "Show") loadIcons().then((loaded) => { icons = loaded; });
const hero = new HeroScreen({ root: document.getElementById("hero"), iconFor: (code) => icons[code] });

function layout() {
  hero.fit(innerWidth, innerHeight, islandOnRight(window.orientation ?? screen.orientation?.angle ?? 0, settings.arm));
}
layout();
addEventListener("resize", layout);
hero.open();
