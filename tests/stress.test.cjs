const { test } = require("node:test");
const assert = require("node:assert/strict");
const { Engine } = require("../dist/FutureMe.cjs");
const { stressTest } = require("../src/shared/stress.ts");
const { workspaceCodec } = require("../src/client/workspace.ts");

test("partial payments preserve costs, catch-up gaps and the input snapshot", () => {
  const data = Engine.sample(),
    result = Engine.compare(data);
  const middle = stressTest(result, data.opening, 50);
  assert.deepEqual(
    middle.map((p) => p.cash),
    [170000, 170000, 168500],
  );
  assert.deepEqual(
    middle.map((p) => p.delta),
    [0, 0, -1500],
  );
  for (const [pct, key] of [
    [0, "downside"],
    [100, "expected"],
  ]) {
    assert.deepEqual(
      stressTest(result, data.opening, pct).map((r) => r.cash),
      result[key].map((r) => r.cash),
    );
  }
  assert.deepEqual(data, Engine.sample());
  for (const n of [-1, 101, NaN, 2.5])
    assert.throws(() => stressTest(result, 0, n));
});
test("the reserve includes negative opening cash and monthly rounding", () => {
  const input = Engine.sample();
  input.opening = -200;
  input.spending = input.income;
  input.paths[1].events = [{ from: 1, to: 2, income: 1, cost: 2 }];
  const out = stressTest(Engine.compare(input), -200, 50);
  assert.equal(out[0].buffer, 200);
  assert.equal(out[1].buffer, 202);
  assert.equal(out[1].lowestMonth, 2);
  assert.equal(out[1].shortfall, 1);
});
test("hidden schedules cannot silently change the budget on horizon switch", () => {
  const doc = {
    format: "futureme/1",
    inputs: Engine.sample(),
    full: Engine.sample(),
    chosen: 1,
    down: false,
    locale: "en",
    plans: [],
  };
  const codec = workspaceCodec(Engine);
  doc.full.income++;
  assert.throws(() => codec.decode(JSON.stringify(doc)));
  doc.full.income--;
  doc.full.paths[1].events[0].cost++;
  assert.throws(() => codec.decode(JSON.stringify(doc)));
});
test("exact fields cannot be combined using a comma", () => {
  assert.equal(Engine.exact({ "day,minutes": 5 }, "day minutes"), false);
});
