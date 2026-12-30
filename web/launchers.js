// Side buttons that open other apps.
// "tel:" and "sms:" carry no number, so nobody is called or texted by a tap.
const MAPS = { Apple: "https://maps.apple.com/", Google: "https://www.google.com/maps" };
const MESSAGES = { Messages: "sms:", WhatsApp: "whatsapp://" };
const ICONS = {
  Phone: '<path d="M6 3.5h3l1.6 4.2-2 1.5a12 12 0 0 0 6.2 6.2l1.5-2 4.2 1.6v3a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4 5.7 2 2 0 0 1 6 3.5z"/>',
  Maps: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  Messages: '<path d="M4 5h16v11H11l-5 4v-4H4z"/>',
  Keyboard: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M8 14h8"/>',
  Settings: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.5"/><circle cx="8" cy="17" r="2.5"/>',
};

// The app links to show for these settings, top to bottom.
export function appLinks({ phone, maps, messages }) {
  return [
    { name: "Phone", url: phone === "Show" ? "tel:" : undefined },
    { name: "Maps", url: MAPS[maps] },
    { name: "Messages", url: MESSAGES[messages] },
  ].filter(({ url }) => url);
}
function fill(element, name) {
  element.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;
  const label = document.createElement("span");
  label.textContent = name;
  element.append(label);
  return element;
}

export function renderLaunchers(rail, settings, { onKeyboard, onSettings }) {
  const links = appLinks(settings).map(({ name, url }) => {
    const link = fill(document.createElement("a"), name);
    link.href = url;
    link.rel = "noopener";
    if (url.startsWith("https:")) link.target = "_blank";
    return link;
  });
  const buttons = [["Keyboard", onKeyboard], ["Settings", onSettings]].map(([name, onClick]) => {
    const button = fill(document.createElement("button"), name);
    button.type = "button";
    button.addEventListener("click", onClick);
    return button;
  });
  rail.replaceChildren(...links, ...buttons);
  rail.classList.toggle("icons-only", settings.labels === "Icon only");
}
