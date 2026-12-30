import type { Inputs, Month, Outcome, Task } from "./types";
export const Engine = (() => {
  const version = "1.0.0",
    money = 1e9;
  const exact = (obj: unknown, keys: string) =>
    obj &&
    typeof obj === "object" &&
    !Array.isArray(obj) &&
    Object.keys(obj).length === keys.split(" ").length &&
    keys.split(" ").every((key) => Object.hasOwn(obj, key));
  function valid(ok: unknown, field = "inputs") {
    if (!ok)
      throw Object.assign(new Error("invalid"), {
        status: 422,
        code: "invalid",
        field,
      });
  }
  function integer(n: unknown, min: number, max: number, k: string) {
    valid(
      typeof n === "number" && Number.isSafeInteger(n) && n >= min && n <= max,
      k,
    );
    return n as number;
  }
  function parse(raw: unknown) {
    const text = String(raw ?? "")
      .trim()
      .replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d)));
    return /^-?[0-9]+$/.test(text) ? Number(text) : null;
  }
  const sample = (): Inputs => ({
    opening: 50000,
    income: 30000,
    spending: 20000,
    weekly: 360,
    months: 12,
    incomeBps: 0,
    spendingBps: 0,
    paths: [
      { minutes: 0, events: [] },
      {
        minutes: 360,
        events: [
          { from: 1, to: 1, income: 0, cost: 12000 },
          { from: 7, to: 12, income: 4000, cost: 0 },
        ],
      },
      {
        minutes: 180,
        events: [
          { from: 1, to: 12, income: 0, cost: 2000 },
          { from: 4, to: 12, income: 5000, cost: 0 },
        ],
      },
    ],
  });
  const bump = (base: number, bps: number) =>
    Number((BigInt(base) * BigInt(10000 + bps) + 5000n) / 10000n);
  function calculate(input: Inputs, downside = false) {
    valid(
      exact(
        input,
        "opening income spending weekly months incomeBps spendingBps paths",
      ),
    );
    const { opening, weekly, months, paths, incomeBps, spendingBps } = input;
    integer(opening, -money, money, "opening");
    for (const key of ["income", "spending"] as const)
      integer(input[key], 0, money, key);
    for (const key of ["incomeBps", "spendingBps"] as const)
      integer(input[key], -10000, 10000, key);
    integer(weekly, 0, 10080, "weekly");
    integer(months, 1, 60, "months");
    valid(Array.isArray(paths) && paths.length === 3);
    const series: Outcome[] = [];
    paths.forEach((path, i) => {
      valid(
        exact(path, "events minutes") &&
          Array.isArray(path.events) &&
          path.events.length <= 24,
      );
      valid(i !== 0 || (!path.events.length && path.minutes === 0));
      if (path.minutes !== null) integer(path.minutes, 0, 10080, "minutes");
      path.events.forEach((e, j) => {
        const key = "e" + j + ".";
        valid(exact(e, "from to income cost"));
        integer(e.from, 1, months, key + "from");
        integer(e.to, e.from, months, key + "to");
        for (const k of ["income", "cost"] as const)
          integer(e[k], -money, money, key + k);
      });
      let cash = opening,
        pay = input.income,
        bills = input.spending,
        shortfall = null,
        behind = null,
        recovered = null,
        relapse = null;
      const rows: Month[] = [];
      for (let m = 1; m <= months; m++) {
        if (m > 1 && (m - 1) % 12 === 0) {
          pay = bump(pay, incomeBps);
          bills = bump(bills, spendingBps);
        }
        let income = pay,
          cost = bills;
        for (const e of path.events)
          if (m >= e.from && m <= e.to) {
            income += downside ? Math.min(0, e.income) : e.income;
            cost += e.cost;
          }
        valid(income >= 0 && cost >= 0, "flows");
        cash += income - cost;
        const delta = i ? cash - series[0].rows[m - 1].cash : 0;
        if (cash < 0) shortfall ??= m;
        if (delta < 0) {
          behind ??= m;
          if (recovered) relapse ??= m;
        } else if (behind) recovered ??= m;
        rows.push({ m, income, cost, cash, delta });
      }
      series.push({
        rows,
        shortfall,
        behind,
        recovered,
        relapse,
        effort:
          path.minutes === null
            ? "unknown"
            : path.minutes > weekly
              ? "over"
              : "ok",
        ...rows.at(-1)!,
      });
    });
    return series;
  }
  function compare(input: Inputs) {
    return {
      version,
      negativeOpening: input?.opening < 0,
      expected: calculate(input),
      downside: calculate(input, true),
    };
  }
  function validateTasks(tasks: Task[], weekly: number) {
    valid(
      Array.isArray(tasks) && tasks.length > 0 && tasks.length <= 90,
      "tasks",
    );
    const totals = Array<number>(13).fill(0);
    for (const task of tasks) {
      valid(
        exact(task, "day minutes rule done") &&
          typeof task.rule === "string" &&
          task.rule.trim() &&
          task.rule.length <= 240 &&
          typeof task.done === "boolean",
        "tasks",
      );
      integer(task.day, 1, 90, "day");
      integer(task.minutes, 1, 10080, "minutes");
      totals[Math.floor((task.day - 1) / 7)] += task.minutes;
    }
    valid(
      totals.every((n) => n <= weekly),
      "capacity",
    );
    return totals;
  }
  return {
    version,
    sample,
    parse,
    compare,
    calculate,
    integer,
    valid,
    exact,
    validateTasks,
  };
})();
