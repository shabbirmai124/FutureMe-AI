// Capture only the built-in example in a fresh offline browser context.
const { chromium } = require(process.env.PLAYWRIGHT_PACKAGE || "playwright");
const { join } = require("node:path");
const { pathToFileURL } = require("node:url");
const assert = require("node:assert/strict");
const { mkdirSync } = require("node:fs");

async function capture() {
  const folder = join(__dirname, "images");
  mkdirSync(folder, { recursive: true });
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || undefined,
  });
  try {
    const width = 1360;
    const page = await browser.newPage({
      viewport: { width, height: 1250 },
      locale: "en-GB",
      timezoneId: "Asia/Dhaka",
      reducedMotion: "reduce",
      offline: true,
    });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.setDefaultTimeout(5000);
    await page.clock.setFixedTime(new Date("2027-01-01T08:00:00+06:00"));
    await page.goto(
      pathToFileURL(join(__dirname, "../dist/FutureMe-Workspace.html")).href,
    );
    const click = (action) =>
      page
        .locator('[data-act="' + action + '"]')
        .first()
        .click();
    async function shot(name, selector, fromTop = false) {
      await page.mouse.move(1, 1);
      await page.evaluate(() => document.fonts.ready);
      const element = page.locator(selector).first();
      const opts = {
        path: join(folder, name + ".png"),
        animations: "disabled",
      };
      if (fromTop) {
        await page.evaluate(() => window.scrollTo(0, 0));
        const { y, height } = await element.boundingBox();
        await page.screenshot({
          ...opts,
          clip: { x: 0, y: 0, width, height: Math.ceil(y + height) + 16 },
        });
      } else await element.screenshot(opts);
    }
    assert.equal(
      await page.locator(".p2 .amount strong").innerText(),
      "৳191,000",
    );
    await shot("dashboard", ".cards", true);
    await click("lang");
    await shot("bangla", ".cards", true);
    await click("lang");
    for (const [action, name] of [
      ["export", "workspace"],
      ["edit:0", "baseline"],
      ["edit:1", "schedule"],
    ]) {
      await click(action);
      await shot(name, "dialog[open]");
      await click("close");
    }
    await page.locator("#metric").selectOption("delta");
    await page.locator("#cursor").fill("9");
    await shot("comparison", ".chart");
    await shot("stress", ".stress");
    await click("try:2");
    await page.locator('[data-done="0"]').check();
    await shot("plan", ".phase", true);
    await click("go:reviews");
    await page.locator('[name="actual"]').fill("57000");
    await page.locator('[name="worked"]').fill("180");
    await page
      .locator('[name="note"]')
      .fill("Two clients replied. One asked for a paid trial.");
    await page.locator('#review button[type="submit"]').click();
    await page.locator(".timeline p").waitFor();
    await page
      .locator('[role="status"]')
      .filter({ hasText: "Kept in this tab" })
      .waitFor({ state: "hidden" });
    await shot("review", ".reviewLayout", true);
    await click("go:coach");
    await page.locator('[name="q"]').fill("What if it fails?");
    await page.locator("#send button").click();
    await page.locator(".thread .bubble").nth(1).waitFor();
    await shot("future-self", ".chat", true);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}
capture().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
