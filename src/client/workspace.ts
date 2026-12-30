import type { Engine } from "../shared/engine";
import type { Inputs, Plan } from "../shared/types";

type LocalPlan = Pick<Plan, "path" | "start" | "tasks" | "checks">;
type Workspace = {
  inputs: Inputs;
  full: Inputs | null;
  chosen: number;
  down: boolean;
  locale: string;
  plans: Record<string, Plan>;
};
type Document = Omit<Workspace, "plans"> & {
  format: "futureme/1";
  plans: LocalPlan[];
};

export const byteLimit = 1024 * 1024;

// Keep the file format independent of account/session and database records.
// Recompute every projection and plan state, even for files we exported.
export function workspaceCodec(engine: typeof Engine) {
  const { valid, integer, exact } = engine;
  const validate = (doc: Document): Workspace => {
    valid(exact(doc, "format inputs full chosen down locale plans"));
    valid(doc.format === "futureme/1");
    valid(doc.locale === "en" || doc.locale === "bn");
    integer(doc.chosen, 0, 2, "path");
    valid(typeof doc.down === "boolean");
    const visible = engine.compare(doc.inputs);
    if (doc.full !== null) {
      const full = engine.compare(doc.full);
      const overlap = Math.min(doc.inputs.months, doc.full.months);
      for (const k of [
        "opening",
        "income",
        "spending",
        "weekly",
        "incomeBps",
        "spendingBps",
      ] as const)
        valid(doc.inputs[k] === doc.full[k]);
      doc.inputs.paths.forEach((p, i) => {
        valid(p.minutes === doc.full!.paths[i].minutes);
        for (const key of ["expected", "downside"] as const) {
          const a = visible[key][i].rows,
            b = full[key][i].rows;
          for (let j = 0; j < overlap; j++)
            valid(a[j].income === b[j].income && a[j].cost === b[j].cost);
        }
      });
    }
    valid(Array.isArray(doc.plans) && doc.plans.length <= 3);
    const plans: Workspace["plans"] = {};
    for (const plan of doc.plans) {
      valid(exact(plan, "path start tasks checks"));
      const { path, start, tasks, checks } = plan;
      integer(path, 0, 2, "path");
      valid(!plans[path]);
      valid(
        typeof start === "string" &&
          /^\d{4}-\d{2}-\d{2}$/.test(start) &&
          Number.isFinite(Date.parse(start)) &&
          new Date(start).toISOString().slice(0, 10) === start,
        "start",
      );
      valid(Array.isArray(tasks));
      // A draft may have no tasks or exceed a newly reduced weekly budget.
      // Server commits still enforce the current weekly allowance.
      if (tasks.length) engine.validateTasks(tasks, 10080);
      valid(Array.isArray(checks) && checks.length <= 3);
      const seen = new Set<number>();
      for (const c of checks) {
        valid(exact(c, "day cash minutes note choice"));
        valid([30, 60, 90].includes(c.day) && !seen.has(c.day));
        seen.add(c.day);
        integer(c.cash, -1e11, 1e11, "cash");
        integer(c.minutes, 0, c.day * 1440, "minutes");
        valid(typeof c.note === "string" && c.note.length <= 800);
        valid(
          typeof c.choice === "string" &&
            ["continue", "switch", "stop"].includes(c.choice),
        );
      }
      const ordered = [...checks].sort((a, b) => a.day - b.day);
      const last = ordered.at(-1);
      const state =
        last && last.choice !== "continue"
          ? last.choice
          : last?.day === 90
            ? "complete"
            : "active";
      plans[path] = {
        path,
        start,
        tasks,
        checks: ordered,
        revision: 0,
        state,
        dirty: true,
      };
    }
    return {
      inputs: doc.inputs,
      full: doc.full,
      chosen: doc.chosen,
      locale: doc.locale,
      down: doc.down,
      plans,
    };
  };
  return {
    encode({ inputs, full, chosen, down, locale, plans }: Workspace) {
      const doc: Document = {
        format: "futureme/1",
        inputs,
        full,
        chosen,
        down,
        locale,
        plans: Object.values(plans).map(({ path, start, tasks, checks }) => ({
          path,
          start,
          tasks,
          checks,
        })),
      };
      validate(doc);
      return JSON.stringify(doc, null, 2);
    },
    decode(raw: string) {
      valid(new TextEncoder().encode(raw).length <= byteLimit);
      const value = JSON.parse(raw.replace(/^\uFEFF/, ""));
      // Let people start from the example file or a compatible input-only file.
      if (
        exact(
          value,
          "opening income spending weekly months incomeBps spendingBps paths",
        )
      ) {
        return validate({
          format: "futureme/1",
          inputs: value,
          full: null,
          chosen: 2,
          down: false,
          locale: "en",
          plans: [],
        });
      }
      return validate(value);
    },
  };
}
