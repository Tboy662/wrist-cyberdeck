// Works out the screen layout from what the browser reports. No page access, so it is easy to test.

// A Bluetooth keyboard leaves at most a thin bar on screen, which must not count as a keyboard.
const KEYBOARD_MIN = 110;

export function keyboardOpen(fullHeight, visibleHeight) {
  return fullHeight - visibleHeight > KEYBOARD_MIN;
}

// Quarter turns put the top of the phone, and so the Dynamic Island, on the left (90) or right (270 or -90).
// Choosing an arm in the settings overrides that.
export function islandOnRight(angle, arm = "Automatic") {
  if (arm !== "Automatic") return arm === "Right arm";
  return (angle + 360) % 360 === 270;
}
