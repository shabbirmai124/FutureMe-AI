// Optional browser checks. Supply an installed Playwright and Chromium.
// Uses only the packaged HTML and an isolated in-memory localhost server.
const assert = require("node:assert/strict");
const { readFile } = require("node:fs/promises");
const { join } = require("node:path");
const { pathToFileURL } = require("node:url");
const { chromium } = require(process.env.PLAYWRIGHT_PACKAGE || "playwright");
const { create } = require("../dist/FutureMe.cjs");

async function smoke() {
  const browser = await chromium.launch({
    headless: true,
    executablePath: process.env.CHROME_PATH || undefined,
  });
  const { server } = create({ sandbox: true });
  const errors = [];
  try {
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const page = await browser.newPage({
      viewport: { width: 1366, height: 900 },
    });
    page.setDefaultTimeout(5000);
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("dialog", (d) => d.accept());
    const click = (action) =>
      page
        .locator('[data-act="' + action + '"]')
        .first()
        .click();
    const input = (name) => page.locator('[name="' + name + '"]');
    const submit = (id) =>
      page.locator("#" + id + ' button[type="submit"]').click();
    const text = (sel) => page.locator(sel).first().innerText();
    const offline = pathToFileURL(
      join(__dirname, "../dist/FutureMe-Workspace.html"),
    ).href;
    const url = "http://127.0.0.1:" + server.address().port + "/";
    await page.goto(offline);
    const layoutProblems = [];
    for (let locale of ["en", "bn"]) {
      if (locale === "bn") await click("lang");
      for (const width of [320, 375, 430, 768, 970, 1024, 1280, 1440]) {
        await page.setViewportSize({ width, height: 850 });
        for (const view of ["compare", "coach", "plan", "reviews"]) {
          await click("go:" + view);
          const overflow = await page.evaluate(
            () => document.documentElement.scrollWidth - innerWidth,
          );
          if (overflow > 1)
            layoutProblems.push({ width, locale, view, overflow });
          assert.ok(!(await text("main")).includes("undefined"));
        }
      }
    }
    console.log(
      "Checked four screens at eight widths in both languages",
      layoutProblems,
    );
    await click("go:compare");
    await click("lang");
    assert.equal(await text(".p2 .amount strong"), "৳191,000");
    assert.match(await text(".hero p"), /৳10,000/);
    assert.equal(await page.locator("nav [aria-current=page]").count(), 1);
    for (const [share, expected] of [
      ["0", "৳146,000"],
      ["100", "৳191,000"],
      ["50", "৳168,500"],
    ]) {
      await page.locator("#realized").fill(share);
      assert.equal(await text("#stressRows tr:last-child td"), expected);
      assert.equal(
        await page.locator("#realized").getAttribute("aria-valuetext"),
        share + "%",
      );
      assert.equal(await text(".p2 .amount strong"), "৳191,000");
    }
    for (const [pay, result] of [
      ["19000", /exceeds.*৳1,000/],
      ["20000", /exactly/],
    ]) {
      await click("edit:0");
      await input("income").fill(pay);
      await submit("editor");
      assert.match(await text(".hero p"), result);
    }
    await page.reload();
    await click("blank");
    assert.equal(await text("#editor .error"), "");
    await submit("editor");
    assert.ok(await text("#editor .error"));
    await click("close");
    await click("edit:0");
    await input("income").fill("৩২০০০");
    await submit("editor");
    assert.equal(await text(".p1 .amount strong"), "৳206,000");
    await click("period:3");
    await page.locator("#down").check();
    await page.locator("#metric").selectOption("delta");
    await page.locator("#cursor").focus();
    await page.keyboard.press("Home");
    assert.equal(await text("#mark"), "Month 1");
    assert.match(await text("#legend .p1"), /-|−/);
    await click("try:1");
    await page.locator('[data-done="0"]').check();
    await click("go:reviews");
    await input("actual").fill("৬০০০০");
    await input("worked").fill("90");
    await input("note").fill("Test <b>literal</b> evidence");
    await submit("review");
    assert.equal(await page.locator(".timeline li").count(), 3);
    assert.equal(await text(".timeline p"), "Test <b>literal</b> evidence");
    assert.match(await text(".timeline li"), /৳60,000/);
    await click("saveplan");
    const downloading = page.waitForEvent("download");
    await click("download");
    const file = await downloading;
    const bytes = await readFile(await file.path());
    const doc = JSON.parse(bytes);
    assert.equal(doc.inputs.income, 32000);
    assert.equal(doc.plans.find((p) => p.path === 1).checks[0].cash, 60000);
    assert.equal(doc.down, true);
    await page.reload();
    await click("import");
    const upload = (buffer) =>
      input("file").setInputFiles({
        name: "decision.json",
        mimeType: "application/json",
        buffer,
      });
    await upload(Buffer.from('{"wrong":1}'));
    await submit("import");
    await page.locator("#import .error:not(:empty)").waitFor();
    assert.equal(await text(".p2 .amount strong"), "৳191,000");
    await upload(bytes);
    await submit("import");
    await page.locator("dialog").waitFor({ state: "hidden" });
    assert.ok(await page.locator("#down").isChecked());
    await page.locator("#down").uncheck();
    await click("period:12");
    assert.equal(await text(".p1 .amount strong"), "৳206,000");
    await click("go:plan");
    assert.ok(await page.locator('[data-done="0"]').isChecked());
    await click("go:reviews");
    assert.equal(
      await input("note").inputValue(),
      "Test <b>literal</b> evidence",
    );
    assert.equal(await page.getByText("literal", { exact: true }).count(), 0);
    await click("go:coach");
    await input("q").fill("What if it fails?");
    await page.locator("#send button").click();
    assert.equal(await page.locator(".thread .bubble").count(), 2);
    await click("suggest");
    await submit("task");
    assert.equal(await page.locator("[data-done]").count(), 27);
    console.log(
      "Offline editing, chart, plan, review, guided task and file round trip passed",
    );
    await page.goto(url);
    await click("save");
    await click("register");
    await input("name").fill("demo-account");
    await input("password").fill(crypto.randomUUID());
    await submit("register");
    await click("commit");
    await page.locator('[data-act="copy"]').waitFor();
    await click("try:2");
    await page.locator('[data-done="0"]').check();
    await click("saveplan");
    await click("commitPlan");
    await page.locator("dialog").waitFor({ state: "hidden" });
    await click("go:reviews");
    await input("actual").fill("57000");
    await input("worked").fill("30");
    await input("note").fill("Test evidence");
    await submit("review");
    await page.getByText("Review saved", { exact: true }).waitFor();
    await page.reload();
    await click("go:saves");
    await page.locator('[data-act^="resume:"]').first().click();
    assert.ok(await page.locator('[data-done="0"]').isChecked());
    await click("go:reviews");
    assert.equal(await input("note").inputValue(), "Test evidence");
    assert.equal(await text(".timeline p"), "Test evidence");
    assert.match(await text(".timeline .loss"), /1,000/);
    await click("go:saves");
    await click("logout");
    await page.locator('[data-act="login"]').waitFor();
    assert.ok(!(await text("body")).includes("Test evidence"));
    assert.deepEqual(errors, []);
    assert.deepEqual(layoutProblems, []);
    console.log(
      "Account save, reload, plan recovery, review and sign-out passed",
    );
  } finally {
    await browser.close();
    await new Promise((resolve) => server.close(resolve));
  }
}
smoke().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
