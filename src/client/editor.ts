import type { Inputs } from "../shared/types";
export function resizeHorizon(data: Inputs, n: number) {
  const previous = data.months;
  data.months = n;
  for (const path of data.paths) {
    path.events = path.events
      .filter((e) => e.from <= n)
      .map((e) => ({
        ...e,
        to: e.to === previous && e.from !== e.to ? n : Math.min(n, e.to),
      }));
  }
  return data;
}

export function hasReviewEdits(
  values: Record<string, string>,
  saved?: { cash: number; minutes: number; choice: string; note: string },
) {
  return (
    values.actual !== String(saved?.cash ?? "") ||
    values.worked !== String(saved?.minutes ?? "") ||
    values.note !== (saved?.note ?? "") ||
    values.choice !== (saved?.choice ?? "continue")
  );
}

// Keep the unconstrained schedule when editing the budget on a shorter view.
// Editing an individual path replaces only that path's schedule.
export function retainForecast(
  history: Inputs | null,
  previous: Inputs,
  current: Inputs,
  path: number,
  origins?: number[],
): Inputs | null {
  const original = history ?? previous;
  if (current.months >= original.months) return null;
  const full = structuredClone(original);
  if (path === 0) return { ...current, months: full.months, paths: full.paths };

  const visible = full.paths[path].events.filter(
    (e) => e.from <= current.months,
  );
  const hidden = full.paths[path].events.filter((e) => e.from > current.months);
  const edited = structuredClone(current.paths[path]);
  if (edited.events.length + hidden.length > 24) throw { code: "event_limit" };

  // A clipped range can look like a one-time fee. Carry its actual end
  // forward when only the amount or weekly minutes changed. Origins track
  // the corresponding original row even after a deletion or insertion.
  edited.events.forEach((event, i) => {
    const before = visible[origins?.[i] ?? i];
    if (before && before.to > current.months && event.to === current.months)
      event.to = before.to;
  });
  edited.events.push(...hidden);
  full.paths[path] = edited;
  return full;
}
export function taskBudget(inputs: Inputs, path: number) {
  const effort = path === 0 ? 60 : (inputs.paths[path].minutes ?? 60);
  return Math.min(inputs.weekly, effort, 180);
}

// Favor round money labels while retaining an exact zero line for losses.
export function chartScale(values: number[]) {
  const low = Math.min(0, ...values);
  const high = Math.max(0, ...values);
  const target = Math.max(1, (high - low) / 4);
  const base = 10 ** Math.floor(Math.log10(target));
  const step = Math.ceil(
    base * ([1, 2, 2.5, 5, 10].find((n) => n * base >= target) ?? 10),
  );
  const lo = Math.floor(low / step) * step;
  const hi = (high === low ? 1 : Math.ceil(high / step)) * step;
  return {
    lo,
    hi,
    ticks: Array.from(
      { length: (hi - lo) / step + 1 },
      (_, i) => lo + i * step,
    ),
  };
}
