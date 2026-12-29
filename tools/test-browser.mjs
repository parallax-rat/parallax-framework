import { chromium } from "playwright-core";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const errors = [];
  page.on("pageerror", (e) => {
    errors.push(e);
    console.error(e);
  });
  await page.goto(pathToFileURL(resolve("dist/standalone.html")).href);
  await page.waitForSelector("#relay", { timeout: 8000 });
  const status = page.locator("#relay");
  const press = (key) => page.keyboard.press(key);
  const wait = async (text) =>
    page
      .getByText(text, { exact: false })
      .first()
      .waitFor({ state: "visible", timeout: 6000 });
  await page.screenshot({ path: "dist/start.png" });
  async function drive(key, text) {
    await page.keyboard.down(key);
    try {
      await wait(text);
    } finally {
      await page.keyboard.up(key);
    }
  }
  await drive("w", "Use hatch");
  await press("e");
  await wait("Locked");
  // Sample persisted coordinates instead of assuming a frame rate on CI.
  async function untilPosition(key, reached) {
    await page.keyboard.down(key);
    try {
      const end = Date.now() + 7000;
      while (Date.now() < end) {
        await press("f");
        const state = await page.evaluate(() =>
          JSON.parse(
            localStorage.getItem(
              Object.keys(localStorage).find((k) =>
                k.startsWith("parallax/v1/"),
              ),
            ),
          ),
        );
        if (reached(state)) return;
        await page.waitForTimeout(32);
      }
      throw Error("Movement timed out: " + key);
    } finally {
      await page.keyboard.up(key);
    }
  }
  await untilPosition("s", (s) => s.z >= 0.85);
  await drive("a", "Collect badge");
  await press("e");
  await wait("Unlock the hatch");
  await press("f");
  await wait("Checkpoint saved");
  await page.reload();
  await wait("Find the gold badge");
  await press("r");
  await wait("Unlock the hatch");
  await untilPosition("d", (s) => s.x >= -0.12);
  await drive("w", "Use hatch");
  await press("e");
  await wait("Cross the mint threshold");
  await drive("w", "Route complete");
  await page.screenshot({ path: "dist/finish.png" });
  assert.equal(errors.length, 0);
  console.log("Standalone browser route passed", await status.innerText());
} finally {
  await browser.close();
}
