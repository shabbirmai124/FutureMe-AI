import type { Comparison } from "./types";

// Scale the positive income component only. Round once per month, in whole BDT.
export function stressTest(
  result: Comparison,
  opening: number,
  percent: number,
) {
  if (!Number.isInteger(percent) || percent < 0 || percent > 100)
    throw new RangeError("Invalid income percentage");
  return result.downside.map((path, i) => {
    const expected = result.expected[i];
    let cash = opening,
      low = opening,
      lowestMonth = 0,
      shortfall: number | null = null;
    for (const [j, row] of path.rows.entries()) {
      const gain = expected.rows[j].income - row.income;
      cash += row.income - row.cost + Math.floor((gain * percent + 50) / 100);
      if (cash < low) {
        low = cash;
        lowestMonth = row.m;
      }
      if (cash < 0 && shortfall === null) shortfall = row.m;
    }
    return {
      cash,
      low,
      lowestMonth,
      shortfall,
      buffer: Math.max(0, -low),
      delta: cash - result.expected[0].cash,
    };
  });
}
