// The game's icons, by stratagem code. The art belongs to the makers of Helldivers 2; see the README.
const ADDRESS = new URL("stratagem-icons.json", import.meta.url);

// Shown through <img>, where a browser never runs scripts or loads anything an SVG asks for.
export const iconAddress = (svg) => `data:image/svg+xml,${encodeURIComponent(svg)}`;

// Resolves to {code: svg}. Without them the screens show names only, so a failed download is not an error.
export async function loadIcons() {
  try {
    const response = await fetch(ADDRESS);
    return response.ok ? await response.json() : {};
  } catch {
    return {};
  }
}
