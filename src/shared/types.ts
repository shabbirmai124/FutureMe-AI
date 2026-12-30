export interface Adjustment {
  from: number;
  to: number;
  income: number;
  cost: number;
}
export interface Path {
  minutes: number | null;
  events: Adjustment[];
}
export interface Inputs {
  opening: number;
  income: number;
  spending: number;
  weekly: number;
  months: number;
  incomeBps: number;
  spendingBps: number;
  paths: Path[];
}
export interface Month {
  m: number;
  income: number;
  cost: number;
  cash: number;
  delta: number;
}
export interface Outcome extends Month {
  rows: Month[];
  shortfall: number | null;
  behind: number | null;
  recovered: number | null;
  relapse: number | null;
  effort: "unknown" | "over" | "ok";
}
export interface Comparison {
  version: string;
  negativeOpening: boolean;
  expected: Outcome[];
  downside: Outcome[];
}
export interface Snapshot {
  inputs: Inputs;
  result: Comparison;
}
export interface Decision extends Snapshot {
  id: string;
  source: string;
  created: number;
  locale: string;
  version: string;
  parent: string | null;
}
export interface Task {
  day: number;
  minutes: number;
  rule: string;
  done: boolean;
}
export interface Review {
  day: number;
  cash: number;
  minutes: number;
  note: string;
  choice: string;
}
export interface Plan {
  id?: string | null;
  path: number;
  start: string;
  revision: number;
  tasks: Task[];
  checks: Review[];
  state: string;
  dirty?: boolean;
  formData?: Record<number, Record<string, string>>;
}
export interface Account {
  name: string;
  locale: string;
  plus: boolean;
  ai: boolean;
  reminders: boolean;
  analytics: boolean;
  used: number;
  sandbox: boolean;
  checkout?: "test" | "live";
  available: boolean;
  subscription?: { kind: string; until: number };
  receipts: {
    id: string;
    at: number;
    kind: string;
    amount: number;
    currency: string;
  }[];
  runs: Omit<Decision, "inputs" | "result">[];
  plans: {
    id: string;
    run: string;
    path: number;
    start: string;
    revision: number;
    state: string;
  }[];
  alerts: { day: number; plan: string }[];
}
export type Intent = "start" | "risk" | "evidence";
export interface Answer {
  day: number;
  minutes: number;
  task: number;
  reflection: number;
  question: number;
  factIds: string[];
}
export interface Problem {
  status?: number;
  field?: string;
  code?: string;
}
