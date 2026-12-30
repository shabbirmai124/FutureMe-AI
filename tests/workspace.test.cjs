"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { Engine } = require("../dist/FutureMe.cjs");
const { workspaceCodec, byteLimit } = require("../src/client/workspace.ts");
const { retainForecast, resizeHorizon } = require("../src/client/editor.ts");
const files = workspaceCodec(Engine);

function fixture() {
  const full = Engine.sample();
  return {
    inputs: resizeHorizon(structuredClone(full), 3),
    full,
    chosen: 1,
    locale: "bn",
    down: true,
    plans: {
      1: {
        id: "server-only",
        owner: "private-handle",
        revision: 21,
        state: "active",
        path: 1,
        start: "2026-12-29",
        tasks: [{ day: 2, minutes: 30, rule: "লক্ষ্য যাচাই", done: true }],
        checks: [
          {
            day: 30,
            cash: 59000,
            minutes: 120,
            note: "Saved note",
            choice: "stop",
          },
        ],
        formData: { 60: { note: "unfinished" } },
      },
    },
  };
}

test("portable file retains short views, delayed events, language, tasks and recorded reviews", () => {
  const input = fixture(),
    data = files.encode(input);
  assert.doesNotMatch(
    data,
    /server-only|private-handle|unfinished|revision|formData|owner|state/,
  );
  const result = files.decode(data);
  assert.deepEqual(result.full, input.full);
  assert.deepEqual(result.inputs, input.inputs);
  assert.equal(result.locale, "bn");
  assert.equal(result.chosen, 1);
  assert.equal(result.down, true);
  assert.equal(result.plans[1].state, "stop");
  assert.equal(result.plans[1].id, undefined);
  assert.deepEqual(result.plans[1].tasks, input.plans[1].tasks);
  assert.deepEqual(result.plans[1].checks, input.plans[1].checks);
  assert.equal(files.encode(result), data);
});

test("import accepts the supplied example and recalculates projections", () => {
  const raw = require("node:fs").readFileSync(
    require("node:path").join(__dirname, "../examples/example.json"),
    "utf8",
  );
  const result = files.decode(raw);
  assert.deepEqual(result.inputs, Engine.sample());
  assert.equal(Engine.compare(result.inputs).expected[2].cash, 191000);
});

test("invalid or tampered imports fail before a workspace is accepted", () => {
  const data = files.encode(fixture());
  for (const mutate of [
    (v) => (v.format = "futureme/2"),
    (v) => (v.locale = "fr"),
    (v) => (v.chosen = 3),
    (v) => (v.inputs.months = 0),
    (v) => (v.inputs.opening = 1e12),
    (v) => (v.full.paths[0].minutes = 3),
    (v) => (v.result = { expected: [] }),
    (v) => v.plans.push(v.plans[0]),
    (v) => (v.plans[0].id = "remote"),
    (v) => (v.plans[0].tasks[0].minutes = -1),
    (v) => (v.plans[0].tasks[0].rule = " "),
    (v) => v.plans[0].checks.push(v.plans[0].checks[0]),
    (v) => (v.plans[0].checks[0].choice = "unknown"),
    (v) => (v.plans[0].checks[0].note = "a".repeat(801)),
    (v) => (v.plans[0].start = "2026-02-30"),
    (v) => (v.plans[0].start = "<img src=x>"),
    (v) => (v.plans[0].path = "__proto__"),
  ]) {
    const parsed = JSON.parse(data);
    mutate(parsed);
    assert.throws(
      () => files.decode(JSON.stringify(parsed)),
      undefined,
      mutate.toString(),
    );
  }
  assert.throws(() => files.decode(data + " ".repeat(byteLimit)));
  assert.throws(() => files.decode("{"));
  assert.throws(() => files.decode("null"));
});

test("file drafts can contain zero tasks and reviews beyond a temporarily shortened horizon", () => {
  const data = fixture();
  data.inputs = resizeHorizon(structuredClone(data.full), 1);
  data.plans[1].tasks = [];
  data.plans[1].checks.push({
    day: 90,
    choice: "continue",
    cash: 10,
    minutes: 0,
    note: "",
  });
  const p = files.decode(files.encode(data)).plans[1];
  assert.equal(p.state, "complete");
  assert.equal(p.tasks.length, 0);
});

test("clipped recurring changes keep their real end dates after deletion, editing and addition", () => {
  const full = Engine.sample();
  full.paths[1].events.splice(1, 0, { from: 1, to: 8, income: 0, cost: 500 });
  const small = resizeHorizon(structuredClone(full), 1);
  const edited = structuredClone(small);
  edited.paths[1].events.shift();
  edited.paths[1].events[0].cost = 700;
  edited.paths[1].events.push({ from: 1, to: 1, income: 50, cost: 0 });
  const restored = retainForecast(full, small, edited, 1, [1, -1]);
  assert.deepEqual(
    restored.paths[1].events.map((e) => [e.to, e.cost]),
    [
      [8, 700],
      [1, 0],
      [12, 0],
    ],
  );
  assert.equal(small.paths[1].events[1].cost, 500);
});

test("a short-view edit cannot drop hidden changes at the 24-event limit", () => {
  const full = Engine.sample();
  full.paths[1].events = Array.from({ length: 24 }, () => ({
    from: 7,
    to: 9,
    income: 1,
    cost: 0,
  }));
  const small = resizeHorizon(structuredClone(full), 3);
  const edited = structuredClone(small);
  edited.paths[1].events.push({ from: 1, to: 1, income: 0, cost: 100 });
  assert.throws(() => retainForecast(full, small, edited, 1, [-1]), {
    code: "event_limit",
  });
  assert.equal(full.paths[1].events.length, 24);
});

const { chartScale } = require("../src/client/editor.ts");
test("chart uses distinct whole-taka labels and a zero line for all ranges", () => {
  assert.deepEqual(
    chartScale([50000, 191000]).ticks,
    [0, 50000, 100000, 150000, 200000],
  );
  for (const values of [
    [0],
    [1],
    [-9999999, -1],
    [-12000, 21000],
    [2e12, -1e9],
    [-5, 5],
  ]) {
    const { lo, hi, ticks } = chartScale(values);
    assert.ok(
      hi > lo && hi >= Math.max(...values) && lo <= Math.min(...values),
    );
    assert.ok(ticks.includes(0));
    assert.ok(ticks.every(Number.isInteger));
    assert.equal(new Set(ticks).size, ticks.length);
  }
});
