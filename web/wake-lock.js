// Keeps the phone's screen from turning off. Browsers release the lock when the page is hidden, so ask again.
let lock;
let wanted = false;

export async function keepAwake(on) {
  wanted = on;
  if (!on) {
    await lock?.release();
    lock = undefined;
    return true;
  }
  if (document.hidden) return true;
  try {
    lock = await navigator.wakeLock.request("screen");
    return true;
  } catch {
    return false; // not supported here, not allowed on this page, or Low Power Mode is on
  }
}

document.addEventListener("visibilitychange", () => {
  if (wanted && !document.hidden) keepAwake(true);
});
