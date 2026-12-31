// Runs the real page, with the real Linux, at iPhone 16 size.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { chromium } from "playwright-core";
import { COMMANDS } from "../web/suggest.js";
import { serve } from "../tools/serve.js";

const LANDSCAPE = { width: 852, height: 393 };
const executablePath = [process.env.CHROME_PATH, "/usr/bin/google-chrome"].find((p) => p && existsSync(p));
let server, browser, page, url;
const problems = [];

const screenText = () => page.locator(".xterm-rows").innerText().then((t) => t.replaceAll("\u00a0", " "));
async function waitForText(pattern, timeout = 20_000) {
  const end = Date.now() + timeout;
  let text;
  do {
    text = await screenText();
    if (pattern.test(text)) return text;
    await page.waitForTimeout(100);
  } while (Date.now() < end);
  assert.fail(`never saw ${pattern} in:\n${text}`);
}
// Chrome on a desktop has no on-screen keyboard, so shrink the visible area the way a phone does.
async function keyboard(height) {
  await page.evaluate((height) => {
    Object.defineProperty(window.visualViewport, "height", { configurable: true, value: innerHeight - height });
    window.visualViewport.dispatchEvent(new Event("resize"));
  }, height);
  await page.waitForTimeout(400);
}
async function run(command) {
  await page.keyboard.type(command);
  await page.keyboard.press("Enter");
}

before(async () => {
  server = await serve(0);
  url = `http://localhost:${server.address().port}/`;
  browser = await chromium.launch({ executablePath });
  const context = await browser.newContext({
    viewport: LANDSCAPE, hasTouch: true, isMobile: true, deviceScaleFactor: 3, timezoneId: "America/New_York",
  });
  page = await context.newPage();
  page.on("pageerror", (error) => problems.push(String(error)));
  await page.goto(url);
  await waitForText(/~ # /, 60_000);
});
after(async () => {
  await browser?.close();
  server?.close();
});

test("Linux runs commands", async () => {
  await run("echo $((6*7))-ok; uname -sm");
  await waitForText(/42-ok[\s\S]*Linux i686/);
});
test("Linux knows the phone's time and zone", async () => {
  await run("echo t=$(date +%s) z=$(date +%z)");
  const text = await waitForText(/t=\d+ z=[-+]\d+/);
  const [, seconds, zone] = text.match(/t=(\d+) z=([-+]\d+)/);
  assert.ok(Math.abs(seconds - Date.now() / 1000) < 10, `clock off: ${seconds}`);
  assert.match(zone, /^-0[45]00$/);
});
test("Linux learns the new size when the screen turns", async () => {
  await page.setViewportSize({ width: 393, height: 852 });
  await page.waitForTimeout(800);
  await run("clear; echo size=$(stty size)");
  const text = await waitForText(/size=\d+ \d+/);
  const [, rows, cols] = text.match(/size=(\d+) (\d+)/).map(Number);
  assert.ok(rows > 30 && cols < 60, `${rows}x${cols}`);
  await page.setViewportSize(LANDSCAPE);
  await page.waitForTimeout(800);
});
test("sticky Ctrl stops a running program", async () => {
  await keyboard(200);
  await run("clear; sleep 999; echo stopped=$?");
  await page.waitForTimeout(500);
  await page.getByRole("button", { name: "Ctrl" }).tap();
  assert.equal(await page.getByRole("button", { name: "Ctrl" }).getAttribute("aria-pressed"), "true");
  await page.keyboard.type("c");
  await waitForText(/\^C\s+~ # /);
  assert.equal(await page.getByRole("button", { name: "Ctrl" }).getAttribute("aria-pressed"), "false");
});
test("arrow, Tab and Esc keys work", async () => {
  await run("clear; echo again");
  await waitForText(/again/);
  await page.getByRole("button", { name: "Up" }).tap();
  await page.keyboard.press("Enter");
  await page.waitForTimeout(300);
  await page.keyboard.type("cat /etc/hostn");
  await page.getByRole("button", { name: "Tab" }).tap();
  await page.keyboard.press("Enter");
  await waitForText(/\ncyberdeck/);
  await run("clear; vi /tmp/a");
  await page.waitForTimeout(700);
  await page.keyboard.type("ihello");
  await page.getByRole("button", { name: "Esc" }).tap();
  await page.waitForTimeout(700);
  await run(":wq");
  await page.waitForTimeout(500);
  await run("clear; cat /tmp/a | tr a-z A-Z");
  await waitForText(/HELLO/);
});
const chips = () => page.locator(".chips button").allTextContents();
test("every suggested command exists in our Linux", async () => {
  await run(`clear; for c in ${COMMANDS.join(" ")}; do command -v $c >/dev/null || echo "missing=$c"; done; echo checked`);
  const text = await waitForText(/^checked/m);
  assert.doesNotMatch(text, /missing=\w/);
});
test("tapping a suggestion fills it in without running it", async () => {
  await run("clear");
  await page.waitForTimeout(400);
  assert.deepEqual(await chips(), []);
  await page.keyboard.type("una");
  await page.waitForTimeout(300);
  assert.deepEqual(await chips(), ["uname"]);
  const chip = page.locator(".chips button").first();
  const box = await chip.boundingBox();
  assert.ok(box.width >= 84 && box.height >= 44);
  await chip.tap();
  await waitForText(/# uname/);
  assert.doesNotMatch(await screenText(), /Linux/);
  assert.equal(await page.evaluate(() => document.activeElement.className), "xterm-helper-textarea");
  await page.keyboard.press("Enter");
  await waitForText(/\nLinux/);
});
test("Tab accepts the best suggestion, and one used before wins", async () => {
  await run("clear; echo x >> /tmp/runs; wc -l < /tmp/runs");
  await waitForText(/^1\n/);
  await page.keyboard.type("clear; e");
  await page.waitForTimeout(300);
  await page.getByRole("button", { name: "Tab" }).tap();
  await page.keyboard.press("Enter");
  await waitForText(/^2\n/);
});
test("suggestions stay away while a program is running and while scrolled back", async () => {
  await run("clear; cat");
  await page.waitForTimeout(300);
  await page.keyboard.type("ca");
  await page.waitForTimeout(300);
  assert.deepEqual(await chips(), []);
  await page.keyboard.press("Control+c");
  await run("seq 100");
  await page.waitForTimeout(500);
  await page.keyboard.type("ca");
  await page.waitForTimeout(300);
  assert.equal((await chips()).length > 0, true);
  await page.locator("#screen").hover();
  await page.mouse.wheel(0, -400);
  await page.waitForTimeout(400);
  assert.deepEqual(await chips(), []);
  await page.keyboard.press("Control+c");
});
test("tapping a key keeps the keyboard open", async () => {
  await page.getByRole("button", { name: "Down" }).tap();
  assert.equal(await page.evaluate(() => document.activeElement.className), "xterm-helper-textarea");
});
test("closing the shell starts a new one", async () => {
  await run("clear; exit");
  await waitForText(/starting a new one[\s\S]*~ # /);
});
test("Hide closes the keyboard and the app buttons come back", async () => {
  await page.getByRole("button", { name: "Hide keyboard" }).tap();
  assert.notEqual(await page.evaluate(() => document.activeElement.className), "xterm-helper-textarea");
  await keyboard(0);
  assert.equal(await page.locator("#keys").isVisible(), false);
  await page.getByRole("button", { name: "Keyboard" }).tap();
  assert.equal(await page.evaluate(() => document.activeElement.className), "xterm-helper-textarea");
});
test("Phone, Maps and Messages buttons are there and big enough to tap", async () => {
  for (const [name, href] of [["Phone", "tel:"], ["Maps", "https://maps.apple.com/"], ["Messages", "sms:"]]) {
    const link = page.getByRole("link", { name });
    assert.equal(await link.getAttribute("href"), href);
    assert.ok((await link.boundingBox()).height >= 70);
  }
});
test("whole lines only and nothing cut off, with or without the on-screen keyboard", async () => {
  for (const covered of [0, 200]) {
    await keyboard(covered);
    const visible = LANDSCAPE.height - covered;
    const rail = await page.locator(".rail:visible").boundingBox();
    assert.ok(rail.y >= 0 && rail.y + rail.height <= visible + 0.5, `rail ends at ${rail.y + rail.height} of ${visible}`);
    const lines = await page.locator(".xterm-screen").boundingBox();
    const area = await page.locator("#screen").boundingBox();
    assert.ok(lines.y >= area.y - 0.5, "top line is cut off");
    assert.ok(Math.abs(lines.y + lines.height - (area.y + area.height)) < 1, "last line is not at the bottom");
    assert.ok((await page.locator(".xterm-rows > div").count()) >= 6, "too few lines");
  }
  await keyboard(0);
});
const inSettings = (name) => page.locator("#settings").getByRole("button", { name, exact: true });
const tab = (name) => page.locator("#settings-tabs").getByRole("button", { name, exact: true }).tap();
const openSettings = () => page.getByRole("button", { name: "Settings" }).tap();
const cssOf = (selector, property) => page.locator(selector).first().evaluate((e, p) => getComputedStyle(e)[p], property);
test("the app text uses American spelling", async () => {
  await openSettings();
  for (const name of await page.locator("#settings-tabs button").allTextContents()) {
    if (name === "Done") continue;
    await tab(name);
    assert.doesNotMatch(await page.locator("body").innerText(), /colour|grey|centre|licence/i);
  }
  await tab("Done");
});
test("a color applies at once, keeps black black, and survives a reload", async () => {
  await openSettings();
  await tab("Colors");
  await inSettings("Green").tap();
  assert.equal(await cssOf("#settings h1", "color"), "rgb(92, 240, 138)");
  assert.equal(await cssOf("#settings", "backgroundColor"), "rgb(0, 0, 0)");
  await page.reload();
  await waitForText(/~ # /);
  assert.equal(await cssOf("#launchers a", "color"), "rgb(92, 240, 138)");
  assert.equal(await cssOf(".xterm-rows", "color"), "rgb(85, 197, 122)");
});
test("the color slider sets your own color", async () => {
  await openSettings();
  await page.getByLabel("Your own color").fill("0");
  assert.equal(await cssOf("#settings h1", "color"), "rgb(255, 128, 128)");
  assert.equal(await page.locator(".swatches [aria-pressed=true]").count(), 0);
});
test("text settings change the terminal and Linux is told the new size", async () => {
  await tab("Text");
  await inSettings("24").tap();
  await inSettings("Loose").tap();
  await inSettings("Bar").tap();
  await tab("Done");
  await page.getByRole("button", { name: "Keyboard" }).tap();
  await page.waitForTimeout(400);
  await run("clear; echo size=$(stty size)");
  const [, rows, cols] = (await waitForText(/size=\d+ \d+/)).match(/size=(\d+) (\d+)/).map(Number);
  assert.ok(rows <= 10 && cols <= 46, `${rows}x${cols}`);
  assert.equal(await cssOf(".xterm-rows", "fontSize"), "24px");
  assert.equal(await page.locator(".xterm-cursor-bar").count(), 1);
});
test("layout settings move, narrow and simplify the side buttons", async () => {
  await openSettings();
  await tab("Layout");
  for (const name of ["Right arm", "Slim", "Icon only", "Off"]) await inSettings(name).tap();
  await tab("Done");
  const rail = await page.locator("#launchers").boundingBox();
  assert.deepEqual([rail.x, rail.width], [0, 120]);
  assert.ok((await page.locator("#launchers span").first().boundingBox()).width <= 1);
  assert.ok(await page.getByRole("link", { name: "Maps" }).isVisible());
});
test("button settings change and hide the app buttons", async () => {
  await openSettings();
  await tab("Buttons");
  await inSettings("Google").tap();
  await inSettings("WhatsApp").tap();
  await inSettings("Hide").first().tap();
  await tab("Done");
  assert.equal(await page.getByRole("link", { name: "Phone" }).count(), 0);
  assert.equal(await page.getByRole("link", { name: "Maps" }).getAttribute("href"), "https://www.google.com/maps");
  assert.equal(await page.getByRole("link", { name: "Messages" }).getAttribute("href"), "whatsapp://");
});
test("suggestions can be turned off, and reset needs a second tap", async () => {
  await openSettings();
  await tab("Terminal");
  await inSettings("Off").tap();
  await tab("Done");
  await page.getByRole("button", { name: "Keyboard" }).tap();
  await page.keyboard.type("ca");
  await page.waitForTimeout(300);
  assert.deepEqual(await chips(), []);
  await openSettings();
  await tab("Terminal");
  await inSettings("Reset").tap();
  assert.equal(await cssOf(".xterm-rows", "fontSize"), "24px");
  await inSettings("Tap again to reset").tap();
  assert.equal(await cssOf(".xterm-rows", "fontSize"), "16px");
  assert.ok(await page.getByText("Settings reset").isVisible());
});
test("restart erases files", async () => {
  await tab("Done");
  await page.getByRole("button", { name: "Keyboard" }).tap();
  await page.keyboard.press("Control+c");
  await run("clear; echo x > /root/kept; ls /root");
  await waitForText(/kept\n~ # /);
  await openSettings();
  await tab("Terminal");
  await inSettings("Restart and erase files").tap();
  await inSettings("Tap again to restart").tap();
  await waitForText(/Cyberdeck Linux/);
  await run("clear; ls /root; echo end");
  assert.doesNotMatch(await waitForText(/^end/m), /kept/);
});
test("settings fit the screen, scroll when they do not, and Escape closes them", async () => {
  for (const size of [LANDSCAPE, { width: 393, height: 852 }]) {
    await page.setViewportSize(size);
    await page.waitForTimeout(300);
    await openSettings();
    for (const name of ["Colors", "Text", "Layout", "Buttons", "Terminal"]) {
      await tab(name);
      const { wide, tall } = await page.locator("#settings").evaluate((e) => (
        { wide: e.scrollWidth > e.clientWidth, tall: e.scrollHeight > e.clientHeight }));
      assert.deepEqual({ wide, tall }, { wide: false, tall: false }, `${name} at ${size.width}`);
    }
    await page.keyboard.press("Escape");
    assert.equal(await page.locator("#settings").isVisible(), false);
  }
  await page.setViewportSize(LANDSCAPE);
});
test("the page had no script errors", () => assert.deepEqual(problems, []));
test("a failed download shows an error with a retry", async () => {
  const broken = await browser.newPage();
  let fail;
  const held = new Promise((done) => { fail = done; });
  await broken.route("**/linux.txt", async (route) => { await held; await route.fulfill({ status: 503 }); });
  await broken.goto(url);
  await broken.getByText("Starting Linux").waitFor();
  assert.equal((await broken.locator("#status").innerText()).trim(), "Starting Linux");
  fail();
  await broken.getByText("Linux didn't start").waitFor();
  assert.ok(await broken.getByText("then try again").isVisible());
  assert.ok(await broken.getByRole("button", { name: "Try again" }).isVisible());
  await broken.close();
});
