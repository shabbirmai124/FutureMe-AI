const { test } = require("node:test");
const assert = require("node:assert/strict");
const { hasReviewEdits, resizeHorizon } = require("../src/client/editor.ts");
const { Engine } = require("../dist/FutureMe.cjs");
test("clearing a draft or restoring saved review fields clears the dirty flag", () => {
  const clean = { actual: "", worked: "", choice: "continue", note: "" };
  assert.equal(hasReviewEdits(clean), false);
  for (const key of Object.keys(clean))
    assert.equal(hasReviewEdits({ ...clean, [key]: "changed" }), true);
  const saved = { cash: 0, minutes: 0, note: "receipt", choice: "stop" };
  assert.equal(
    hasReviewEdits(
      { actual: "0", worked: "0", note: "receipt", choice: "stop" },
      saved,
    ),
    false,
  );
  assert.equal(hasReviewEdits(clean, saved), true);
});
test("short and long forecasts preserve one-time fees and the original inputs", () => {
  const base = Engine.sample();
  for (const months of [1, 3, 12, 36, 60]) {
    const v = resizeHorizon(structuredClone(base), months);
    const comparison = Engine.compare(v);
    assert.equal(v.paths[1].events[0].to, 1);
    assert.equal(
      comparison.expected[1].delta,
      -12000 + Math.max(0, months - 6) * 4000,
    );
    assert.equal(comparison.downside[2].delta, -2000 * months);
  }
  assert.deepEqual(base, Engine.sample());
});
test("the browser bundle does not include the provider adapter", () => {
  const html = require("node:fs").readFileSync(
    require("node:path").join(__dirname, "../dist/FutureMe-Workspace.html"),
    "utf8",
  );
  assert.doesNotMatch(html, /api\.openai\.com|OPENAI_API_KEY|<script\s+src=/);
  assert.match(html, /বাংলা/);
});

const { retainForecast, taskBudget } = require("../src/client/editor.ts");
test("budget edits in a short view preserve delayed income when the horizon expands", () => {
  const original = Engine.sample();
  const small = resizeHorizon(structuredClone(original), 3);
  const edited = { ...small, income: 32000 };
  const restored = retainForecast(original, small, edited, 0);
  assert.deepEqual(restored, { ...original, income: 32000 });
  assert.equal(Engine.compare(restored).expected[1].cash, 206000);
  assert.deepEqual(original, Engine.sample());
});
test("editing one path preserves the other schedule and respects explicit zero hours", () => {
  const original = Engine.sample();
  const small = resizeHorizon(structuredClone(original), 3);
  const changed = structuredClone(small);
  changed.paths[2].minutes = 0;
  changed.paths[2].events[0].cost = 900;
  const restored = retainForecast(original, small, changed, 2);
  assert.deepEqual(restored.paths[1], original.paths[1]);
  assert.equal(restored.paths[2].events[0].cost, 900);
  assert.equal(restored.paths[2].events[1].from, 4);
  assert.equal(taskBudget(restored, 2), 0);
  assert.equal(taskBudget(restored, 0), 60);
});
