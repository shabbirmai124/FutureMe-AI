import { stressTest } from "../shared/stress";
import {
  resizeHorizon,
  hasReviewEdits,
  retainForecast,
  taskBudget,
  chartScale,
} from "./editor";
import { Engine } from "../shared/engine";
import { Coach } from "../shared/coach";
import type {
  Inputs,
  Adjustment,
  Decision,
  Plan,
  Task,
  Answer,
  Intent,
  Account,
  Outcome,
  Problem,
} from "../shared/types";
import { byteLimit, workspaceCodec } from "./workspace";
import { landscape } from "./landscapes";
import { ic, btn, vignette } from "./icons";
type Screen = "compare" | "plan" | "reviews" | "saves" | "coach";
type Field = Exclude<keyof Inputs, "paths">;
type Draft = Record<Field, number | string> & {
  blank?: boolean;
  paths: {
    minutes: string | number | null;
    events: Record<keyof Adjustment, string | number>[];
  }[];
};
function $(q: "dialog"): HTMLDialogElement;
function $(q: "#review" | "#editor"): HTMLFormElement;
function $(q: "#cursor"): HTMLInputElement;
function $(q: string): HTMLElement;
function $(q: string) {
  return document.querySelector<HTMLElement>(q)!;
}
const main = $("main"),
  modal = $("dialog");
const fieldsOf = (form: HTMLFormElement) =>
  Object.fromEntries(new FormData(form)) as Record<string, string>;
function numberOf(raw: unknown, field: string) {
  const n = Engine.parse(raw);
  if (n === null) throw { code: "invalid", field };
  return n;
}
let workspaceOwner: string | undefined;
let lang = "en",
  page: Screen = "compare",
  inputs = Engine.sample(),
  source = "example",
  run: Decision | null = null,
  parent: string | null = null,
  account: Account | null = null,
  offline = false,
  down = false,
  metric: "cash" | "delta" = "cash",
  cursor = 12,
  chosen = 2;
let editOrigins: number[] = [];
let draft: Draft,
  editor: number,
  saveKey: string | null,
  plans: Record<string, Plan> = {},
  question: Intent = "start",
  answer: Answer | null = null,
  goal = "",
  busy = false,
  reviewDay = 30,
  loginNext = "",
  chat: { q: string; a: string }[] = [],
  pendingTask: Task | null = null;
const tn = <T>(a: T, b: T) => (lang === "en" ? a : b),
  t = tn,
  num = (n: number) =>
    n.toLocaleString(t("en-US", "bn-BD"), { maximumFractionDigits: 2 });
const taka = (n: number) => (n < 0 ? "−" : "") + "৳" + num(Math.abs(n)),
  delta = (n: number) => (n > 0 ? "+" : "") + taka(n);
const esc = (x: unknown) =>
  String(x ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
const labels = () =>
  t(
    ["Current path", "Take a course", "Freelance"],
    ["বর্তমান পথ", "কোর্স করুন", "ফ্রিল্যান্সিং"],
  );
const text = (k: string) =>
  (
    ({
      compare: t("Compare", "তুলনা"),
      plan: t("90-day plan", "৯০ দিনের পরিকল্পনা"),
      reviews: t("Reviews", "পর্যালোচনা"),
      coach: t("Future self", "ভবিষ্যতের আমি"),
      saves: t("My decisions", "আমার সিদ্ধান্ত"),
      income: t("Monthly take-home pay", "মাসিক হাতে পাওয়া আয়"),
      spending: t("Monthly spending", "মাসিক খরচ"),
      opening: t("Opening cash", "শুরুর টাকা"),
      weekly: t("Free minutes per week", "সপ্তাহে অবসর (মিনিট)"),
      months: t("Months", "মাস"),
      incomeBps: t(
        "Annual pay change (bps)",
        "বার্ষিক আয় পরিবর্তন (বেসিস পয়েন্ট)",
      ),
      spendingBps: t(
        "Annual cost change (bps)",
        "বার্ষিক ব্যয় পরিবর্তন (বেসিস পয়েন্ট)",
      ),
      minutes: t("Weekly effort in minutes", "সাপ্তাহিক সময় (মিনিট)"),
      from: t("First month", "প্রথম মাস"),
      to: t("Last month", "শেষ মাস"),
      extra: t("Monthly income change", "মাসিক আয়ের পরিবর্তন"),
      cost: t("Monthly cost change", "মাসিক ব্যয়ের পরিবর্তন"),
      cash: t("Closing cash", "শেষের টাকা"),
      delta: t("Difference vs current", "বর্তমান পথের তুলনায়"),
      short: t("First shortfall", "প্রথম ঘাটতি"),
      recover: t("Catches up", "সমতা ফেরে"),
      effort: t("Weekly effort", "সাপ্তাহিক সময়"),
      baseline: t("Edit baseline", "ভিত্তি বদলান"),
      edit: t("Edit assumptions", "অনুমান বদলান"),
      save: t("Save decision", "সিদ্ধান্ত রাখুন"),
      login: t("Sign in", "সাইন ইন"),
      register: t("Create account", "অ্যাকাউন্ট খুলুন"),
      cancel: t("Cancel", "বাতিল"),
      example: t("Example", "নমুনা"),
      sample: t("Example", "নমুনা"),
      user: t("Your inputs", "আপনার তথ্য"),
      apply: t("Apply changes", "পরিবর্তন করুন"),
      plus: t("Plus", "প্লাস"),
      review: t("Record review", "পর্যালোচনা রাখুন"),
      actual: t("Actual closing cash", "প্রকৃত অবশিষ্ট টাকা"),
      worked: t("Actual minutes spent", "মোট সময় (মিনিট)"),
      note: t("Evidence or notes (optional)", "প্রমাণ বা নোট (ঐচ্ছিক)"),
      start: t("Start date", "শুরুর তারিখ"),
      task: t("Completion rule", "কাজ শেষ হওয়ার শর্ত"),
      day: t("Day", "দিন"),
      duration: t("Minutes", "মিনিট"),
      continue: t("Continue", "চালিয়ে যান"),
      switch: t("Switch paths", "পথ বদলান"),
      stop: t("Stop", "থামুন"),
      complete: t("Completed", "সম্পন্ন"),
      active: t("Active", "চলছে"),
      ai: t("AI reflections", "এআই পরামর্শ"),
      analytics: t("Opt-in activity counts", "কার্যকলাপের সংখ্যা"),
      reminders: t(
        "In-app review reminders",
        "অ্যাপের ভেতরে পর্যালোচনার স্মারক",
      ),
    }) as Record<string, string>
  )[k];
const showMonth = (m: number | null) =>
  m ? t("Month ", "মাস ") + num(m) : t("None", "নেই");
const hours = (m: number | null) =>
  m == null ? t("Not set", "দেওয়া হয়নি") : num(m / 60) + t(" hrs", " ঘণ্টা");
const initial = () =>
  new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Dhaka" });
const selected = () => (down ? "downside" : "expected"),
  calc = () => run?.result || Engine.compare(inputs);
const tabs = () =>
  '<div class="tabs paths">' +
  labels()
    .map((l, i) => btn("choose:" + i, l, i === chosen ? "on" : ""))
    .join("") +
  "</div>";
const actions = (...items: string[]) =>
  '<div class="actions">' + items.join("") + "</div>";
const hero = (title: string, description: string, buttons = "") =>
  `<div class="hero"><div><h1>${title}</h1><p>${description}</p></div>${buttons}</div>`;
const submit = (label: string) =>
  `<button class="primary full" type="submit">${label}</button>`;
const input = (
  key: string,
  label: string,
  v: unknown = "",
  type = "text",
  opts = "",
) =>
  `<label>${label}<input type="${type}" name="${key}" value="${esc(v)}" ${opts}></label>`;
const numeric = (k: string, v: unknown, label = text(k)) =>
  input(k, label, v, "text", 'inputmode="numeric" autocomplete="off"');
const summary = (k: string, v: string, icon: string) =>
  `<div class="row"><span>${ic(icon)}${text(k)}</span><strong>${v}</strong></div>`;
const errorBox = '<p class="error" role="alert"></p>';
const form = (id: string, body: string, button: string) =>
  `<form id="${id}" novalidate>${body}${errorBox}${submit(button)}</form>`;
function dialog(title: string, body: string) {
  modal.innerHTML = `<div class="dialoghead"><h2 id="dlg">${title}</h2><button data-act="close" aria-label="${t("Close", "বন্ধ")}" class="iconbtn">${ic("close")}</button></div>${body}`;
  modal.setAttribute("aria-labelledby", "dlg");
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
}
let toastTimer: number | undefined;
function toast(s: string) {
  clearTimeout(toastTimer);
  $("#toast").textContent = s;
  toastTimer = window.setTimeout(() => ($("#toast").textContent = ""), 4400);
}
function error(cause: unknown) {
  const e = cause as Problem & { requestId?: string };
  const messages: Record<string, string> = {
    event_limit: t(
      "This path already has 24 changes including hidden months. Extend the horizon to review them.",
      "লুকানো মাসসহ এই পথে ২৪টি পরিবর্তন আছে। সময়সীমা বাড়িয়ে সেগুলো দেখুন।",
    ),
    file: t(
      "Choose a valid FutureMe JSON file up to 1 MB. The current draft is unchanged.",
      "১ এমবি পর্যন্ত সঠিক FutureMe JSON ফাইল বেছে নিন। বর্তমান খসড়া অপরিবর্তিত আছে।",
    ),
    horizon: t(
      "Increase the forecast length to include existing reviews.",
      "সব পর্যালোচনার জন্য মেয়াদ বাড়ান।",
    ),
    start: t("Choose a valid start date.", "শুরুর তারিখ বাছুন।"),
    plan_exists: t(
      "A plan already exists. Reopen it in My decisions.",
      "পরিকল্পনা আছে। আমার সিদ্ধান্ত থেকে খুলুন।",
    ),
    consent: t("Enable AI reflections first.", "আগে এআই অনুমতি দিন।"),
    signin: t("Sign in again to continue.", "আবার সাইন ইন করুন।"),
    credentials: t(
      "Check your username and passphrase.",
      "ইউজারনেম ও পাসফ্রেজ পরীক্ষা করুন।",
    ),
    taken: t("Username unavailable.", "ইউজারনেমটি নেওয়া হয়েছে।"),
    revision: t(
      "This plan changed elsewhere. Reopen it from My decisions.",
      "পরিকল্পনা অন্যত্র বদলেছে। আবার খুলুন।",
    ),
    capacity: t(
      "Over your weekly limit. Shorten a task or move it to another week.",
      "সাপ্তাহিক সময়ের বেশি। কাজের সময় কমান বা অন্য সপ্তাহে নিন।",
    ),
    plus: t(
      "The free plan saves one decision. Plus allows more.",
      "ফ্রি প্ল্যানে একটি সিদ্ধান্ত রাখা যায়। প্লাসে আরও রাখা যায়।",
    ),
    slow_down: t(
      "Please wait a minute before retrying.",
      "এক মিনিট অপেক্ষা করে আবার চেষ্টা করুন।",
    ),
    flows: t(
      "A month has negative income or costs. Check the events.",
      "কোনো মাসে আয় বা ব্যয় ঋণাত্মক। পরিবর্তন দেখুন।",
    ),
    tasks: t(
      "Add a rule and positive minutes for each task.",
      "প্রতি কাজের শর্ত ও সময় দিন।",
    ),
    offline: t(
      "Start the local server for account features.",
      "অ্যাকাউন্টের জন্য স্থানীয় সার্ভার চালু করুন।",
    ),
    invalid: t(
      "Check every value and date. Use whole numbers.",
      "সব মান ও তারিখ দেখুন। পূর্ণ সংখ্যা ব্যবহার করুন।",
    ),
  };
  let msg =
    messages[e.field || ""] ||
    messages[e.code || ""] ||
    t(
      "Unable to complete that action. Try again.",
      "কাজটি করা যায়নি। আবার চেষ্টা করুন।",
    );
  if (e.requestId) msg += " · " + e.requestId.slice(0, 8);
  const el = modal.open
    ? modal.querySelector(".error")
    : main.querySelector(".error");
  if (el) {
    el.textContent = msg;
    el.scrollIntoView({ block: "nearest" });
  } else if (modal.open)
    modal.insertAdjacentHTML(
      "beforeend",
      '<p role="alert" class="error">' + esc(msg) + "</p>",
    );
  else toast(msg);
}
async function api<T = unknown>(
  path: string,
  body?: unknown,
  method = body ? "POST" : "GET",
  extra: Record<string, string> = {},
): Promise<T> {
  if (
    location.protocol === "file:" ||
    document.documentElement.hasAttribute("data-offline")
  )
    throw { code: "offline" };
  const response = await fetch("/v1/" + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      "X-FutureMe": "1",
      ...(account ? { "X-Active-Account": account.name } : {}),
      ...extra,
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(13000),
  });
  if (!response.headers.get("content-type")?.includes("application/json"))
    throw { code: "offline" };
  const value = await response.json();
  if (!response.ok) {
    if (value.code === "account_changed") {
      reset();
      throw { code: "signin" };
    }
    if (response.status === 401 && value.code === "signin") {
      if (workspaceOwner) reset();
      else {
        account = null;
        modal.close();
        header();
      }
    }
    throw value;
  }
  return value;
}
async function refresh() {
  try {
    const data = await api<Account & { guest?: boolean }>("me");
    if (data.guest && workspaceOwner) reset();
    if (!data.guest) {
      if (workspaceOwner && workspaceOwner !== data.name) reset();
      workspaceOwner = data.name;
    }
    account = data.guest ? null : data;
    offline = false;
  } catch {
    offline = true;
    account = null;
  }
}
const standalone =
  location.protocol === "file:" ||
  document.documentElement.hasAttribute("data-offline");
const files = workspaceCodec(Engine);
const snapshot = () =>
  files.encode({
    inputs,
    full: historyBase,
    chosen,
    down,
    locale: lang,
    plans,
  });
let savedFile = "";

function filePreview() {
  const hasForms = Object.values(plans).some(
    (p) => Object.keys(p.formData ?? {}).length,
  );
  return dialog(
    t("Save workspace", "কাজ ফাইলে রাখুন"),
    `<p>${t("Download your comparison, full schedule, tasks and recorded reviews as a JSON file. Open it later with Open file. Your chat and account details stay out of the file.", "তুলনা, পুরো সময়সূচি, কাজ ও নথিভুক্ত পর্যালোচনা JSON ফাইলে রাখুন। পরে ফাইল খুলুন দিয়ে আবার শুরু করুন। আলাপ ও অ্যাকাউন্টের তথ্য এতে থাকবে না।")}</p>
    ${hasForms ? '<p class="notice loss">' + t("Unsubmitted review fields are excluded. Record the review first if you need those details.", "অসম্পূর্ণ পর্যালোচনা রাখা হবে না। প্রয়োজনে আগে পর্যালোচনা নথিভুক্ত করুন।") + "</p>" : ""}
    <p class="notice">${t("This file includes cash amounts and review notes in plain text. Keep it private.", "টাকার অঙ্ক ও পর্যালোচনার নোট এই ফাইলে সরাসরি পড়া যায়। ফাইলটি ব্যক্তিগত রাখুন।")}</p>
    ${errorBox}${btn("download", t("Download JSON", "JSON ডাউনলোড করুন"), "primary full", "download")}`,
  );
}

function downloadFile() {
  const data = snapshot();
  const url = URL.createObjectURL(
    new Blob([data], { type: "application/json" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = "FutureMe-" + initial() + ".json";
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
  savedFile = data;
  modal.close();
  toast(
    t(
      "Download started. Keep the file to reopen this workspace.",
      "ডাউনলোড শুরু হয়েছে। পরে খুলতে ফাইলটি রেখে দিন।",
    ),
  );
}

function openFile() {
  return dialog(
    t("Open file", "ফাইল খুলুন"),
    `<p>${t("Choose a FutureMe workspace or example JSON file up to 1 MB. It opens as a draft in this tab. Your saved decisions stay unchanged.", "১ এমবি পর্যন্ত একটি FutureMe JSON ফাইল বেছে নিন। এটি এই ট্যাবে খসড়া হিসেবে খুলবে। সংরক্ষিত সিদ্ধান্ত বদলাবে না।")}</p>
    ${hasPending() ? '<p class="notice loss">' + t("Opening a file replaces unsaved work in this tab.", "ফাইল খুললে এই ট্যাবের অসংরক্ষিত কাজ বদলে যাবে।") + "</p>" : ""}
    ${form("import", "<label>" + t("Workspace file", "কাজের ফাইল") + '<input name="file" type="file" accept=".json,application/json" required></label>', t("Open as draft", "খসড়া হিসেবে খুলুন"))}`,
  );
}

async function readFile(f: HTMLFormElement) {
  const file = new FormData(f).get("file");
  if (!(file instanceof File) || !file.size || file.size > byteLimit)
    throw { code: "file" };
  let workspace;
  try {
    workspace = files.decode(await file.text());
  } catch {
    throw { code: "file" };
  }
  fresh(workspace.inputs, "user", null);
  historyBase = workspace.full;
  chosen = workspace.chosen;
  lang = workspace.locale;
  down = workspace.down;
  metric = "cash";
  plans = workspace.plans;
  savedFile = snapshot();
  navigate("compare");
  toast(t("File opened as a draft.", "ফাইলটি খসড়া হিসেবে খুলেছে।"));
}

function header() {
  document.documentElement.lang = lang;
  $(".skip").textContent = t("Skip to content", "মূল অংশে যান");
  $("header").innerHTML =
    `<div class="wrap top">${btn("go:compare", '<img src="mark.svg" alt="">FutureMe <span>AI</span>', "brand")}<nav>${["compare", "coach", "plan", "reviews"].map((k, i) => btn("go:" + k, text(k), page === k ? "active" : "", ["sim", "sparkles", "plan", "checkpoints"][i])).join("")}</nav>${actions(btn("lang", t("বাংলা", "EN"), "language", "globe"), standalone ? btn("import", t("Open file", "ফাইল খুলুন"), "secondary", "folder") : btn(account ? "go:saves" : "login", account ? text("saves") : text("login"), page === "saves" ? "primary" : "secondary", account ? "folder" : "user"))}</div>`;
}
function render() {
  header();
  document.querySelector("nav .active")?.setAttribute("aria-current", "page");
  main.innerHTML =
    { compare, coach, plan, reviews, saves }[page]() +
    `<footer>${ic("info")}${t("Illustrative cash flows in whole BDT. Engine ", "পূর্ণ টাকায় উদাহরণভিত্তিক হিসাব। সংস্করণ ")}${Engine.version} ${btn("method", t("How it works", "হিসাবের নিয়ম"), "link")}</footer>`;
  if (page === "compare") {
    chart();
    document.querySelectorAll(".card").forEach((card, i) => {
      card
        .querySelectorAll("button")
        .forEach((b) =>
          b.setAttribute("aria-label", b.textContent + " · " + labels()[i]),
        );
    });
  }
  if (page === "reviews" && $("#review")) {
    const cache = ensurePlan().formData?.[reviewDay];
    if (cache)
      for (const [k, v] of Object.entries(cache))
        ($("#review").elements.namedItem(k) as HTMLInputElement).value = v;
  }
  document
    .querySelectorAll(".tabs button")
    .forEach((b) =>
      b.setAttribute("aria-pressed", String(b.classList.contains("on"))),
    );
}
function navigate(target: Screen) {
  page = target;
  modal.close();
  render();
  main.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}
function fresh(data: Inputs, tag = "user", origin = run?.id || parent) {
  savedFile = "";
  realized = 50;
  inputs = data;
  source = tag;
  parent = origin;
  run = null;
  plans = {};
  cursor = data.months;
  reviewDay = 30;
  saveKey = null;
  answer = null;
  chat = [];
  pendingTask = null;
  goal = "";
}
function comparisonRow(r: Outcome, i: number) {
  const status = !r.behind
    ? t("Never behind", "পিছিয়ে নেই")
    : r.recovered
      ? showMonth(r.recovered)
      : t("Still behind", "এখনও পিছিয়ে");
  const label = t("Path ", "পথ ") + t("ABC", "কখগ")[i],
    effort =
      r.effort === "over"
        ? t("Over capacity", "সময় বেশি")
        : r.effort === "unknown"
          ? t("Time missing", "সময় দিন")
          : "";
  const rate = inputs.paths[i].minutes;
  const tag =
    i === 0
      ? t("Baseline", "মূল হিসাব")
      : r.delta === 0
        ? t("Same as baseline", "মূলের সমান")
        : delta(r.delta);
  const series = [inputs.opening, ...r.rows.map((a) => a.cash)];
  const spread = Math.max(...series) - Math.min(...series) || 1;
  const points = series.map((v, k) => [
    3 + (k * 108) / inputs.months,
    44 - (37 * (v - Math.min(...series))) / spread,
  ]);
  const curve = points
    .map(([x, y], j) => (j ? "L" : "M") + x + " " + y)
    .join(" ");
  const long = taka(r.cash).length > 11;
  const graphic = `<svg aria-hidden="true" class="spark" viewBox="0 0 116 54"><defs><linearGradient id="shade${i}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".23"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs><path d="${curve} L111 50 H3 Z" fill="url(#shade${i})"/><path d="${curve}" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="2.6" fill="none"/><circle cx="111" cy="${points[points.length - 1][1]}" r="3.5" fill="currentColor"/></svg>`;
  return `<article class="card p${i}" aria-labelledby="path${i}">
 <div class="cardhead">${landscape(i)}<div><small><i></i>${label}</small><h2 id="path${i}">${labels()[i]}</h2></div></div>
 <div class="stats"><div class="topline">
 <div class="amount"><small>${text("cash")} · ${showMonth(inputs.months)}</small>
 <strong class="${long ? "long " : ""}${r.cash < 0 ? "loss" : ""}">${taka(r.cash)}</strong>
 <div class="change"><span class="badge ${r.delta < 0 ? "loss" : r.delta > 0 ? "gain" : ""}">${r.delta ? ic("trend") : ""}${tag}</span>${r.delta ? t(" vs baseline", " মূলের তুলনায়") : ""}</div></div>
 ${graphic}</div>
 ${summary("recover", i ? status : "—", "chart")}
 ${summary("short", r.shortfall ? '<span class="loss">' + showMonth(r.shortfall) + "</span>" : showMonth(null), "short")}
 ${summary("effort", hours(rate), "hours")}
 ${r.relapse ? '<p class="notice loss">' + t("Falls behind again in ", "আবার পিছিয়ে যায় ") + showMonth(r.relapse) + "</p>" : ""}
 ${effort ? '<p class="notice loss">' + effort + " · " + t("Adjust weekly effort", "সাপ্তাহিক সময় বদলান") + "</p>" : ""}
 <div class="cardActions">${btn("edit:" + i, t("Edit", "বদলান"), "secondary", "edit")}${btn("try:" + i, plans[i]?.id ? t("View plan", "পরিকল্পনা দেখুন") : t("90-day plan", "৯০ দিনের পরিকল্পনা"), "secondary planBtn", "plan")}</div></div></article>`;
}
function baseline() {
  const values = [
    ["balance", text("opening"), taka(inputs.opening)],
    ["income", t("Monthly income", "মাসিক আয়"), taka(inputs.income)],
    ["spending", text("spending"), taka(inputs.spending)],
    ["hours", t("Free time / week", "সপ্তাহে অবসর"), hours(inputs.weekly)],
  ];
  return `<section class="baseline" aria-label="${text("baseline")}">${values.map(([icon, label, value]) => `<div class="baseItem"><div class="miniIcon">${ic(icon)}</div><div><small>${label}</small><b>${value}</b></div></div>`).join("")}${btn("edit:0", text("baseline"), "secondary", "edit")}</section>`;
}
function horizon() {
  const list = [...new Set([3, 12, 36, 60, inputs.months])].sort(
    (a, b) => a - b,
  );
  return `<div class="toolbar">
 <div class="period"><span>${t("Time horizon", "সময়সীমা")}</span><div class="tabs horizon">${list.map((m) => btn("period:" + m, num(m) + t(" mo", " মাস"), inputs.months === m ? "on" : "")).join("")}</div></div>
 <label class="switch"><input type="checkbox" id="down" ${down ? "checked" : ""}>${t("No extra income", "বাড়তি আয় নেই")}</label></div>`;
}
let realized = 50;
function stressRows() {
  return stressTest(calc(), inputs.opening, realized)
    .map(
      (row, i) =>
        `<tr><th scope="row">${labels()[i]}</th><td>${taka(row.cash)}</td><td class="${row.delta < 0 ? "loss" : ""}">${delta(row.delta)}</td><td>${taka(row.low)}<small>${row.lowestMonth ? showMonth(row.lowestMonth) : text("opening")}</small></td><td class="${row.buffer ? "loss" : ""}">${taka(row.buffer)}</td></tr>`,
    )
    .join("");
}
function stressPanel() {
  return `<section class="panel stress" aria-labelledby="stressHeading">
 <div class="between"><h2 id="stressHeading">${t("Income stress test", "বাড়তি আয়ের পরীক্ষা")}</h2><output id="earned" for="realized">${num(realized)}%</output></div>
 <label for="realized">${t("How much of the extra income arrives?", "প্রত্যাশিত বাড়তি আয়ের কতটা পাবেন?")}</label>
 <input type="range" id="realized" min="0" max="100" aria-valuetext="${num(realized)}%" value="${realized}">
 <div class="ends"><span>${t("None", "কিছুই নয়")}</span><span>${t("All expected income", "পুরো প্রত্যাশিত আয়")}</span></div>
 <div class="scroll" tabindex="0"><table><caption>${t("Separate scenario · all costs and income reductions still apply", "আলাদা হিসাব · সব খরচ ও আয় হ্রাস অপরিবর্তিত")}</caption>
 <thead><tr>${[t("Path", "পথ"), text("cash"), t("vs current", "বর্তমানের তুলনায়"), t("Lowest cash", "সর্বনিম্ন টাকা"), t("Extra cash needed", "অতিরিক্ত প্রয়োজন")].map((k) => '<th scope="col">' + k + "</th>").join("")}</tr></thead>
 <tbody id="stressRows">${stressRows()}</tbody></table></div>
 <p>${t("Extra cash needed shows how much to add today to avoid a negative balance at the start or at any month end. The slider changes only this table.", "শুরুতে ও প্রতি মাস শেষে ঘাটতি এড়াতে এখন যত টাকা যোগ করতে হবে তা দেখানো হয়েছে। স্লাইডারটি শুধু এই সারণির হিসাব বদলায়।")}</p>
 </section>`;
}
function monthlySummary() {
  const net = inputs.income - inputs.spending;
  const amount = "<strong>" + taka(Math.abs(net)) + "</strong>";
  if (net < 0)
    return t(
      "Your monthly spending exceeds your income by " + amount + ".",
      "প্রতি মাসে আয়ের চেয়ে খরচ " + amount + " বেশি।",
    );
  if (net === 0)
    return t(
      "Your monthly income covers your expenses exactly.",
      "আপনার মাসিক আয় ও খরচ সমান।",
    );
  return t(
    "You have " + amount + " left each month after expenses.",
    "খরচের পর প্রতি মাসে আপনার হাতে থাকে " + amount + "।",
  );
}
function compare() {
  const series = calc()[selected()];
  const hint = run
    ? t("Saved decision", "সংরক্ষিত হিসাব")
    : source === "example"
      ? t("Sample data", "নমুনা তথ্য")
      : t("Draft", "খসড়া");
  const intro = `<span class="headline">${t("Compare paths", "পথের তুলনা")}<span class="state">${hint}</span></span>`;
  const controls = actions(
    btn("blank", t("Start blank", "নতুন হিসাব"), "secondary", "plus"),
    btn(
      run ? "copy" : standalone ? "export" : "save",
      run ? t("Make a copy", "কপি করুন") : text("save"),
      "primary",
      run ? "copy" : standalone ? "download" : "save",
    ),
  );
  return (
    hero(intro, monthlySummary(), controls) +
    baseline() +
    horizon() +
    `${down ? '<p class="notice">' + t("Positive extra income is excluded. All scheduled costs still apply.", "বাড়তি আয় বাদ দেওয়া হয়েছে। নির্ধারিত খরচ অপরিবর্তিত আছে।") + "</p>" : ""}
 ${inputs.opening < 0 ? '<p class="notice loss">' + t("Opening cash is negative. Shortfall tracking starts at month one.", "শুরুতেই ঘাটতি আছে। প্রথম মাস থেকে ঘাটতি দেখানো হয়।") + "</p>" : ""}
 <section class="cards">${series.map(comparisonRow).join("")}</section>
 <section class="panel chart"><div class="between"><h2>${t("Cash flow comparison", "টাকার তুলনা")}</h2>
 <select id="metric" aria-label="${t("Chart measure", "সূচক")}">${["cash", "delta"].map((k) => `<option ${metric === k ? "selected" : ""} value="${k}">${text(k)}</option>`).join("")}</select></div>
 <div class="chartInfo"><div id="legend" aria-live="polite"></div><b id="mark"></b></div><div id="graph"></div>
 <label class="slider">${t("Inspect month", "মাস দেখুন")}<input id="cursor" type="range" min="1" max="${inputs.months}" value="${cursor}"></label>
 <details><summary>${t("Monthly comparison table", "মাসিক তুলনার সারণি")}</summary><div class="scroll" tabindex="0"><table><caption>${t("Closing cash and difference from the baseline in BDT", "শেষের টাকা ও মূল হিসাবের তুলনায় পার্থক্য")}</caption><thead><tr><th scope="col">${text("months")}</th>${labels()
   .map((l) => '<th scope="col">' + l + "</th>")
   .join(
     "",
   )}</tr></thead><tbody>${series[0].rows.map((r, j) => '<tr><th scope="row">' + num(j + 1) + "</th>" + series.map((a) => "<td>" + taka(a.rows[j].cash) + "<br><small>" + delta(a.rows[j].delta) + "</small></td>").join("") + "</tr>").join("")}</tbody></table></div></details></section>
 ${stressPanel()}
 <div class="privacy">${ic("lock")}<span>${run ? t("This decision is saved. Changes create a separate draft.", "সংরক্ষিত হিসাব। বদলালে আলাদা খসড়া তৈরি হবে।") : t("Unsaved inputs stay in this tab and clear on refresh.", "সংরক্ষণের আগে তথ্য এই ট্যাবে থাকে। রিফ্রেশ করলে খসড়া মুছে যায়।")}</span>${!standalone ? actions(btn("import", t("Open file", "ফাইল খুলুন"), "link", "folder"), btn("export", t("Save file", "ফাইল রাখুন"), "link", "download")) : ""}${source !== "example" || run || historyBase || hasPending() ? btn("example", t("Load sample", "নমুনা দেখুন"), "link", "clock") : ""}</div>`
  );
}
function chart() {
  const root = $("#graph");
  if (!root) return;
  const data = calc()[selected()].map((a) => [
    metric === "delta" ? 0 : inputs.opening,
    ...a.rows.map((r) => r[metric]),
  ]);
  const w = root.clientWidth || 800,
    h = 232,
    left = w < 500 ? 63 : 78,
    right = w - 20,
    colors = data.map((_, i) =>
      getComputedStyle($(".card.p" + i))
        .getPropertyValue("--path")
        .trim(),
    );
  const { lo, hi, ticks } = chartScale(data.flat());
  const x = (i: number) => left + (i * (right - left)) / inputs.months,
    y = (v: number) => 13 + ((hi - v) * 178) / (hi - lo);
  let body = "";
  for (const v of ticks) {
    body += `<text y="${y(v) + 4}" x="1">${Intl.NumberFormat(t("en", "bn"), { notation: "compact", maximumFractionDigits: 1 }).format(v)}</text><path d="M${left} ${y(v)} H${right}" stroke="${v === 0 ? "#a4b6ae" : "#dce5e0"}" stroke-dasharray="${v === 0 ? "none" : "4 3"}"/>`;
  }
  const step = Math.ceil(inputs.months / (w < 500 ? 4 : 12));
  for (let n = 0; n <= inputs.months; n++) {
    if (n === inputs.months || (n % step === 0 && inputs.months - n >= step))
      body += `<text x="${x(n)}" y="220" text-anchor="middle">${num(n)}</text>`;
  }
  body += `<path d="M${x(cursor)} 8 V196" stroke="#879799" stroke-dasharray="4 3"/>`;
  $("#legend").innerHTML = data
    .map((a, i) => {
      body += `<path d="${a.map((v, n) => (n ? "L" : "M") + x(n) + " " + y(v)).join(" ")}" fill="none" stroke="${colors[i]}" stroke-width="2.7" stroke-linejoin="round" stroke-dasharray="${["6 4", "none", "12 3"][i]}"/><circle cx="${x(cursor)}" cy="${y(a[cursor])}" r="4.5" fill="${colors[i]}" stroke="white" stroke-width="1.5"/>`;
      return `<span class="p${i}"><i></i>${labels()[i]} <b>${(metric === "delta" ? delta : taka)(a[cursor])}</b></span>`;
    })
    .join("");
  root.innerHTML = `<svg aria-hidden="true" width="100%" height="${h}">${body}</svg>`;
  $("#mark").textContent = showMonth(cursor);
  $("#cursor").setAttribute("aria-valuetext", showMonth(cursor));
  const inspect = (e: PointerEvent) => {
    const next = Math.min(
      inputs.months,
      Math.max(
        1,
        Math.round(
          ((e.clientX - root.getBoundingClientRect().left - left) /
            (right - left)) *
            inputs.months,
        ),
      ),
    );
    if (next === cursor) return;
    cursor = next;
    $("#cursor").value = String(cursor);
    chart();
  };
  root.onpointerdown = (e) => {
    root.setPointerCapture(e.pointerId);
    inspect(e);
  };
  root.onpointermove = (e) => {
    if (root.hasPointerCapture(e.pointerId)) inspect(e);
  };
}
function changeDraft(next: Inputs, tag: string) {
  const keepPercent = realized;
  const prev = plans;
  fresh(next, tag);
  realized = keepPercent;
  for (const [key, p] of Object.entries(prev)) {
    // Keep user changes and reviews when exploring a different forecast.
    if (
      !p.id &&
      !p.dirty &&
      !p.checks.length &&
      !Object.keys(p.formData || {}).length
    )
      continue;
    plans[key] = {
      ...p,
      id: null,
      revision: 0,
      dirty: true,
      checks: p.checks.slice(),
    };
  }
}
function editorView() {
  const i = editor;
  const body =
    i === 0
      ? `<div class="fields">${["opening", "income", "spending", "weekly", "months", "incomeBps", "spendingBps"].map((k) => numeric(k, draft[k as Field])).join("")}</div><p>${t("Use whole taka. 100 bps = 1%. Enter 0 for no change. A shorter view hides later changes. A saved decision includes only the months shown.", "পূর্ণ টাকা দিন। ১০০ বেসিস পয়েন্ট = ১%। পরিবর্তন না হলে ০ দিন। মেয়াদ কমালে পরের মাসের পরিবর্তনগুলো লুকানো থাকবে। শুধু দেখানো মাসগুলোর হিসাব সংরক্ষিত হবে।")}</p>`
      : `${numeric("minutes", draft.paths[i].minutes)}<p>${t("Enter monthly changes, not totals. Use the same month twice for a one-time fee. Overlapping changes add up.", "মোট নয়, পরিবর্তনের অঙ্ক লিখুন। একবারের খরচ হলে দুই ঘরেই একই মাস দিন। একই সময়ের পরিবর্তন যোগ হবে।")}</p>${draft.paths[i].events.map((e, j) => `<fieldset><legend>${t("Change ", "পরিবর্তন ")}${num(j + 1)}</legend><div class="fields">${["from", "to", "income", "cost"].map((k) => numeric("e" + j + "." + k, e[k as keyof Adjustment], text(k === "income" ? "extra" : k))).join("")}</div>${btn("remove:" + j, t("Remove", "সরান"), "link loss")}</fieldset>`).join("")}${btn("add", t("Add a change", "পরিবর্তন যোগ করুন"), "secondary", "plus")}`;
  dialog(
    i
      ? labels()[i]
      : draft.blank
        ? t("Start blank", "নতুন হিসাব")
        : text("baseline"),
    form(
      "editor",
      `<div class="between hint"><small>${text(draft.blank ? "user" : source)} · BDT · ${num(Engine.parse(draft.months) || inputs.months)} ${text("months")}</small>${btn("lang", t("বাংলা", "EN"), "link", "globe")}</div>` +
        body +
        '<div class="preview" id="live" aria-live="polite"></div>',
      text("apply"),
    ),
  );
  preview();
}
function collect() {
  const f = $("#editor");
  if (!f) return;
  const fields = new FormData(f);
  for (const [key, value] of fields) {
    if (key.startsWith("e") && key.includes(".")) {
      let [j, k] = key.slice(1).split(".");
      draft.paths[editor].events[+j][k as keyof Adjustment] = String(value);
    } else if (key === "minutes") draft.paths[editor].minutes = String(value);
    else draft[key as Field] = String(value);
  }
}
function normalize(): Inputs {
  collect();
  const v = structuredClone(inputs);
  if (editor) {
    const p = draft.paths[editor];
    v.paths[editor] = {
      minutes:
        String(p.minutes ?? "").trim() === ""
          ? null
          : numberOf(p.minutes, "minutes"),
      events: p.events.map((e, j) => ({
        from: numberOf(e.from, "e" + j + ".from"),
        to: numberOf(e.to, "e" + j + ".to"),
        income: numberOf(e.income, "e" + j + ".income"),
        cost: numberOf(e.cost, "e" + j + ".cost"),
      })),
    };
  } else {
    for (const k of [
      "opening",
      "income",
      "spending",
      "weekly",
      "incomeBps",
      "spendingBps",
    ] as const)
      v[k] = numberOf(draft[k as Field], k);
    const n = numberOf(draft.months, "months");
    if (draft.blank)
      v.paths = Engine.sample().paths.map((p, i) =>
        i ? { events: [], minutes: null } : p,
      );
    else if (historyBase && n !== inputs.months) {
      v.paths = structuredClone(historyBase.paths);
      v.months = historyBase.months;
    }
    resizeHorizon(v, n);
  }
  return v;
}
function preview(submitting = false) {
  const f = $("#editor"),
    output = $("#live");
  f.querySelectorAll("input").forEach((el) =>
    el.removeAttribute("aria-invalid"),
  );
  try {
    const data = normalize(),
      out = Engine.compare(data)[selected()][editor];
    output.innerHTML = `<b>${text("cash")} · ${taka(out.cash)}</b><br>${text("delta")} ${delta(out.delta)} · ${text("short")} ${showMonth(out.shortfall)}`;
    f.querySelector(".error")!.textContent = "";
    return data;
  } catch (cause) {
    const e = cause as Problem;
    output.innerHTML = "";
    const el = f.elements.namedItem(e.field || "");
    if (
      !submitting &&
      draft.blank &&
      el instanceof HTMLInputElement &&
      !el.value.trim()
    ) {
      f.querySelector(".error")!.textContent = "";
      return null;
    }
    if (el instanceof HTMLElement) el.setAttribute("aria-invalid", "true");
    f.querySelector(".error")!.textContent =
      e.field === "flows"
        ? t(
            "Income and costs must stay nonnegative every month.",
            "কোনো মাসের আয় বা ব্যয় ঋণাত্মক হতে পারবে না।",
          )
        : e.field?.includes(".to") || e.field?.includes(".from")
          ? t(
              "Use months within the horizon. The last month cannot precede the first.",
              "মেয়াদের মধ্যে মাস দিন। শেষ মাস প্রথম মাসের আগে হতে পারে না।",
            )
          : t(
              "Enter whole numbers. Use 1–60 months, 0–10,080 minutes, rates within ±10,000 bps and amounts within ±1 billion. Base pay and spending cannot be negative.",
              "পূর্ণ সংখ্যা দিন। মেয়াদ ১–৬০ মাস, সময় ০–১০০৮০ মিনিট, হার ±১০০০০ বেসিস পয়েন্ট ও টাকা ±১০০ কোটির মধ্যে রাখুন। মূল আয় ও খরচ ঋণাত্মক হবে না।",
            );
    return null;
  }
}

function auth(register = false) {
  if (
    offline &&
    (location.protocol === "file:" ||
      document.documentElement.hasAttribute("data-offline"))
  )
    return dialog(
      text("login"),
      "<p>" +
        t(
          "Use the included local server to enable accounts. Your comparison works offline.",
          "অ্যাকাউন্টের জন্য স্থানীয় সার্ভার চালু করুন। তুলনা অফলাইনেও চলবে।",
        ) +
        "</p>",
    );
  const mode = register ? "register" : "login";
  dialog(
    text(mode),
    `<p>${t("Local account on this computer. Choose a unique passphrase. No email or password reset.", "এই কম্পিউটারে স্থানীয় অ্যাকাউন্ট। আলাদা পাসফ্রেজ রাখুন। ইমেইল বা পাসফ্রেজ রিসেট নেই।")}</p>` +
      form(
        mode,
        input(
          "name",
          t(
            "Username · 3–40 letters, digits, dots, _ or -",
            "ইউজারনেম · ৩–৪০ ইংরেজি অক্ষর, সংখ্যা, ডট, _ বা -",
          ),
          "",
          "text",
          'autocomplete="username" maxlength="40"',
        ) +
          input(
            "password",
            t("Passphrase · 12–128 characters", "পাসফ্রেজ · ১২–১২৮ অক্ষর"),
            "",
            "password",
            'autocomplete="' +
              (register ? "new" : "current") +
              '-password" maxlength="128"',
          ),
        text(mode),
      ) +
      btn(
        register ? "login" : "register",
        text(register ? "login" : "register"),
        "link full",
      ),
  );
}
function savePreview(next = "") {
  loginNext = next || "save";
  if (!account) return auth();
  if (!account.plus && account.runs.length) return pricing();
  saveKey ??= crypto.randomUUID();
  dialog(
    text("save"),
    `<p>${t("This saves both cases, the assumptions below, language, version, date and parent decision if any. No chat or review notes.", "দুই হিসাব, অনুমান, ভাষা, সংস্করণ, তারিখ ও আগের সিদ্ধান্তের পরিচয় রাখা হবে। চ্যাট বা নোট নয়।")}</p>
 ${labels()
   .map((l, i) =>
     summary("cash", l + " · " + taka(calc().expected[i].cash), "balance"),
   )
   .join("")}
 <details><summary>${t("Preview exact inputs", "সব তথ্য দেখুন")}</summary><pre>${esc(JSON.stringify(inputs, null, 2))}</pre></details>${errorBox}${btn("commit", t("Confirm private save", "ব্যক্তিগতভাবে রাখুন"), "primary full")}`,
  );
}
function pricing() {
  const sub = account?.subscription,
    live = sub && sub.until > Date.now();
  dialog(
    t("FutureMe Plus · ৳299 for 30 days", "ফিউচারমি প্লাস · ৩০ দিনে ৳২৯৯"),
    `<p>${t("Free includes one saved decision, plans, reviews, data export and deletion. Plus adds multiple decisions, copies, CSV downloads and up to 20 AI requests per calendar month when configured.", "ফ্রি সংস্করণে একটি সিদ্ধান্ত, পরিকল্পনা, পর্যালোচনা, তথ্য ডাউনলোড ও মোছা যায়। প্লাসে একাধিক সিদ্ধান্ত, কপি, CSV ও সংযোগ থাকলে প্রতি মাসে ২০টি এআই অনুরোধ।")}</p>
 <div class="box">${account?.sandbox ? t("Test checkout only. No money moves. Test access lasts 30 days with no automatic renewal.", "শুধু পরীক্ষামূলক চেকআউট। টাকা কাটা হবে না। ৩০ দিন পর মেয়াদ শেষ হবে।") : account?.checkout ? t("One payment, no automatic renewal. Refresh after payment to check access.", "একবার পেমেন্ট করুন। স্বয়ংক্রিয় নবায়ন নেই। পেমেন্টের পরে রিফ্রেশ করুন।") : t("Live checkout is disabled. Contact the pilot operator for help.", "লাইভ পেমেন্ট বন্ধ। সহায়তার জন্য পাইলট পরিচালকের সাথে যোগাযোগ করুন।")}</div>
 ${account?.checkout && !account.plus ? btn("checkout", account.checkout === "test" ? t("Stripe test checkout", "স্ট্রাইপ পরীক্ষা") : t("Pay ৳299 with Stripe", "স্ট্রাইপে ৳২৯৯ দিন"), "primary full") : ""}
 ${live ? "<p>" + t("Access ends ", "মেয়াদ শেষ ") + new Date(sub.until).toLocaleDateString(lang) + "</p>" : ""}
 ${account?.sandbox ? (!live ? btn("bill:paid", t("Simulate payment · ৳299", "পরীক্ষামূলক পেমেন্ট · ৳২৯৯"), "primary full") : actions(sub.kind !== "cancel" ? btn("bill:cancel", t("Test cancellation", "বাতিল পরীক্ষা"), "secondary") : "", btn("bill:refund", t("Test refund", "ফেরত পরীক্ষা"), "secondary"))) : ""}
 ${(account?.receipts || []).map((r) => `<p>${t("Test receipt", "পরীক্ষার রসিদ")} · ${t(r.kind, { paid: "পরিশোধ", cancel: "বাতিল", refund: "ফেরত" }[r.kind])} · ${taka(r.amount)}<br>${new Date(r.at).toLocaleDateString(lang)} · ${r.id}</p>`).join("")}${errorBox}`,
  );
}
function consent(scope: string) {
  return `<label class="switch"><input type="checkbox" data-consent="${scope}" ${account?.[scope as keyof Account] ? "checked" : ""}>${text(scope)}</label>`;
}
function saves() {
  const currentAccount = account;
  if (!currentAccount)
    return hero(
      text("saves"),
      t(
        "Sign in to view saved decisions on this computer.",
        "সিদ্ধান্ত দেখতে সাইন ইন করুন।",
      ),
      btn("login", text("login"), "primary"),
    );
  return (
    hero(
      text("saves"),
      esc(currentAccount.name) +
        " · " +
        (currentAccount.plus ? text("plus") : t("Free", "ফ্রি")) +
        " · " +
        num(currentAccount.used) +
        "/" +
        num(20) +
        " " +
        t("AI requests", "এআই অনুরোধ"),
      actions(
        btn("pricing", text("plus"), "secondary"),
        btn("logout", t("Sign out", "সাইন আউট"), "secondary"),
      ),
    ) +
    `<section class="panel"><h2>${t("Saved comparisons", "সংরক্ষিত তুলনা")}</h2>
 ${currentAccount.runs.length ? currentAccount.runs.map((r, i) => `<div class="saved"><div><b>${t("Decision ", "সিদ্ধান্ত ")}${num(currentAccount.runs.length - i)} · ${text(r.source)}</b><br><small>${new Date(r.created).toLocaleString(lang)} ${r.parent ? " · " + t("Copy of ", "কপি ") + esc(r.parent.slice(0, 8)) : ""} · ${r.id.slice(0, 8)}</small></div>${actions(btn("open:" + r.id, t("Open", "খুলুন"), "secondary"), btn("fork:" + r.id, t("Duplicate", "কপি"), "secondary"), currentAccount.plus ? `<a href="/v1/runs/${r.id}/download" download>CSV</a>` : "")}</div>`).join("") : "<p>" + t("No saved decisions yet.", "কোনো সিদ্ধান্ত রাখা হয়নি।") + "</p>"}
 ${currentAccount.plans.map((p) => `<div class="saved"><span>${labels()[p.path]} · ${p.start} · ${text(p.state)} ${currentAccount.alerts.some((a) => a.plan === p.id) ? t("· Review due", "· পর্যালোচনার সময়") : ""}</span>${btn("resume:" + p.id, t("View plan", "পরিকল্পনা দেখুন"), "secondary")}</div>`).join("")}</section>
 <section class="panel"><h2>${t("Permissions and data", "অনুমতি ও তথ্য")}</h2><p>${t("Choose each permission separately. Reminders appear here. Activity counts cover saved comparisons, plans and reviews. Turning counts off clears yours.", "আলাদা অনুমতি বাছুন। স্মারক এখানে দেখা যাবে। গণনায় সংরক্ষিত সিদ্ধান্ত, পরিকল্পনা ও পর্যালোচনা থাকে। বন্ধ করলে আপনার গণনা মুছে যাবে।")}</p>${actions(consent("reminders"), consent("analytics"), consent("ai"))}<p>${t("AI requires a separate preview and confirmation every time. No transcript is stored.", "প্রতিবার এআই ব্যবহারের আগে তথ্য দেখে অনুমতি দিতে হবে। কথোপকথন রাখা হয় না।")}</p>${actions('<a href="/v1/export" download>' + t("Export my data", "আমার তথ্য ডাউনলোড") + "</a>", btn("delete", t("Delete account", "অ্যাকাউন্ট মুছুন"), "link loss"))}${errorBox}</section>`
  );
}
function goalList() {
  return t(
    [
      [
        "Track the time and cash your routine leaves free.",
        "Try one change to your weekly routine.",
        "Review the evidence and decide whether to stay.",
      ],
      [
        "Check course requirements and try a sample lesson.",
        "Build a work sample using the new skill.",
        "Ask about a pay review and verify the expected date.",
      ],
      [
        "Build one portfolio sample in four weeks.",
        "Show it to five potential clients. Track replies separately from payments.",
        "Offer a small paid pilot. If nobody pays, revise the start month.",
      ],
    ],
    [
      [
        "সপ্তাহে অবসর ও অবশিষ্ট টাকা লিখুন।",
        "সাপ্তাহিক রুটিনে একটি পরিবর্তন চেষ্টা করুন।",
        "প্রমাণ দেখে এই পথ রাখবেন কি না ঠিক করুন।",
      ],
      [
        "কোর্সের শর্ত দেখুন ও নমুনা পাঠ নিন।",
        "নতুন দক্ষতা দিয়ে একটি কাজ তৈরি করুন।",
        "বেতন পর্যালোচনার সময় যাচাই করুন।",
      ],
      [
        "চার সপ্তাহে কাজের একটি নমুনা বানান।",
        "পাঁচজন সম্ভাব্য ক্রেতাকে দেখান। উত্তর ও পেমেন্ট আলাদা রাখুন।",
        "ছোট একটি সশুল্ক কাজ প্রস্তাব করুন। টাকা না এলে শুরুর মাস বদলান।",
      ],
    ],
  )[chosen];
}
function defaultRule(path: number, w: number, second: boolean, locale = lang) {
  const milestones = [
    [
      ["List a typical week of spending.", "এক সপ্তাহের নিয়মিত খরচ লিখুন।"],
      [
        "Record the hours you have outside work.",
        "কাজের বাইরে কত সময় পান লিখুন।",
      ],
      [
        "Identify a cost you can pause.",
        "সাময়িক বন্ধ করা যায় এমন খরচ চিহ্নিত করুন।",
      ],
      [
        "Compare your actual balance with your estimate.",
        "প্রকৃত টাকা ও অনুমান তুলনা করুন।",
      ],
      [
        "Choose one small change to your routine.",
        "রুটিনে ছোট একটি পরিবর্তন বাছুন।",
      ],
      [
        "Try a new use of one free hour.",
        "অবসর সময়ের এক ঘণ্টা নতুন কাজে দিন।",
      ],
      [
        "Ask a colleague how they developed a useful skill.",
        "সহকর্মীর কাছে দক্ষতা শেখার পদ্ধতি জানুন।",
      ],
      [
        "Check whether the change saved any time.",
        "পরিবর্তনে সময় বেঁচেছে কি না দেখুন।",
      ],
      [
        "List one advantage of staying in your role.",
        "বর্তমান কাজে থাকার একটি সুবিধা লিখুন।",
      ],
      [
        "Find one gap in your current work.",
        "বর্তমান কাজের একটি ঘাটতি খুঁজুন।",
      ],
      [
        "Compare a course fee with available cash.",
        "কোর্সের ফি ও হাতে থাকা টাকা তুলনা করুন।",
      ],
      ["Review your three monthly balances.", "তিন মাসের হিসাব দেখুন।"],
      [
        "Choose whether to keep the current routine.",
        "বর্তমান রুটিন রাখবেন কি না ঠিক করুন।",
      ],
    ],
    [
      [
        "List the skills required for a target role.",
        "কাঙ্ক্ষিত পদের দক্ষতার তালিকা করুন।",
      ],
      [
        "Compare two syllabuses and total fees.",
        "দুটি পাঠ্যসূচি ও মোট ফি তুলনা করুন।",
      ],
      [
        "Complete a free sample lesson.",
        "একটি বিনামূল্যের নমুনা পাঠ শেষ করুন।",
      ],
      [
        "Confirm study time and refund terms before enrolling.",
        "ভর্তির আগে সময় ও টাকা ফেরতের শর্ত জানুন।",
      ],
      [
        "Define a small project using the new skill.",
        "নতুন দক্ষতায় ছোট প্রকল্প ঠিক করুন।",
      ],
      ["Make the first working draft.", "প্রথম কার্যকর খসড়া বানান।"],
      ["Ask a peer to review the work.", "একজন সহকর্মীর মতামত নিন।"],
      [
        "Revise the sample and record the changes.",
        "নমুনা সংশোধন করে পরিবর্তন লিখুন।",
      ],
      ["Find the criteria for a pay review.", "বেতন পর্যালোচনার শর্ত জানুন।"],
      [
        "Show your work to someone in the target role.",
        "কাঙ্ক্ষিত পদে থাকা কাউকে কাজ দেখান।",
      ],
      [
        "Ask about the earliest realistic pay date.",
        "কবে থেকে নতুন বেতন সম্ভব তা জানুন।",
      ],
      [
        "Recalculate with a later raise.",
        "দেরিতে বেতন বাড়লে হিসাব আবার করুন।",
      ],
      [
        "Decide if the course is worth continuing.",
        "কোর্স চালানো ঠিক হবে কি না ঠিক করুন।",
      ],
    ],
    [
      [
        "Choose a service and a potential customer.",
        "সেবা ও সম্ভাব্য ক্রেতা বাছুন।",
      ],
      [
        "Sketch the deliverable and set a time limit.",
        "কাজের খসড়া ও সময়সীমা ঠিক করুন।",
      ],
      ["Finish one portfolio sample.", "পোর্টফোলিওর একটি নমুনা শেষ করুন।"],
      [
        "Improve the sample after a peer review.",
        "মতামত নিয়ে নমুনা উন্নত করুন।",
      ],
      ["List five possible customers.", "পাঁচজন সম্ভাব্য ক্রেতার তালিকা করুন।"],
      [
        "Show the sample to two potential clients.",
        "দুজন সম্ভাব্য ক্রেতাকে নমুনা দেখান।",
      ],
      [
        "Show it to three more and record their replies.",
        "আরও তিনজনকে দেখিয়ে উত্তর লিখুন।",
      ],
      [
        "Separate signs of interest from offers to pay.",
        "আগ্রহ ও টাকা দেওয়ার প্রস্তাব আলাদা করুন।",
      ],
      [
        "Write a fixed scope and price for a small pilot.",
        "ছোট কাজের পরিধি ও দাম লিখুন।",
      ],
      [
        "Offer the pilot to one interested client.",
        "আগ্রহী একজনকে ছোট কাজের প্রস্তাব দিন।",
      ],
      [
        "Confirm the deliverable and payment terms.",
        "কী দেবেন ও পেমেন্টের শর্ত ঠিক করুন।",
      ],
      [
        "Record payments received and outstanding.",
        "আদায় ও বকেয়া টাকা লিখুন।",
      ],
      [
        "Revise your income start date if nobody has paid.",
        "টাকা না পেলে আয় শুরুর মাস বদলান।",
      ],
    ],
  ];
  const review = [
    ["Record time and actual out-of-pocket costs.", "সময় ও আসল খরচ লিখুন।"],
    [
      "Keep one piece of evidence and record what changed.",
      "একটি প্রমাণ রাখুন ও কী বদলেছে লিখুন।",
    ],
    [
      "Write what you would do differently next week.",
      "পরের সপ্তাহে কী বদলাবেন লিখুন।",
    ],
    [
      "Check the next milestone against your available hours.",
      "অবসর সময়ের সাথে পরের লক্ষ্য মিলিয়ে দেখুন।",
    ],
  ];
  return (second ? review[w % 4] : milestones[path][w])[
    locale === "en" ? 0 : 1
  ];
}
function displayRule(a: Pick<Task, "rule" | "day">) {
  const w = Math.floor((a.day - 1) / 7),
    second = (a.day - 1) % 7 === 3;
  if (
    [0, 3].includes((a.day - 1) % 7) &&
    ["en", "bn"].some((l) => a.rule === defaultRule(chosen, w, second, l))
  )
    return defaultRule(chosen, w, second);
  return a.rule;
}
function ensurePlan() {
  if (!plans[chosen]) {
    const minutes = taskBudget(inputs, chosen),
      tasks = [];
    for (let w = 0; w < 13; w++) {
      const rule = defaultRule(chosen, w, false);
      if (minutes > 0)
        tasks.push({
          day: w * 7 + 1,
          minutes: Math.ceil(minutes / 2),
          rule,
          done: false,
        });
      if (minutes > 1)
        tasks.push({
          day: w * 7 + 4,
          minutes: Math.floor(minutes / 2),
          rule: defaultRule(chosen, w, true),
          done: false,
        });
    }
    plans[chosen] = {
      path: chosen,
      start: initial(),
      tasks,
      checks: [],
      state: "active",
      revision: 0,
    };
  }
  return plans[chosen];
}
function planHeading(p: Plan, done: number) {
  const total = p.tasks.length;
  return `<div class="planHead p${chosen}">
    <div class="planInfo">
      <h2>${labels()[chosen]}</h2>
      <div class="between"><strong>${num(done)}/${num(total)} ${t("tasks done", "কাজ সম্পন্ন")}</strong><span>${ic("hours")}${hours(inputs.weekly)} ${t("available each week", "প্রতি সপ্তাহে সময়")}</span></div>
      <progress aria-label="${text("plan")}" max="${total || 1}" value="${done}"></progress>
    </div>
    <div class="planScene">${landscape(chosen)}</div>
  </div>`;
}
function plan() {
  const p = ensurePlan(),
    done = p.tasks.filter((a) => a.done).length;
  const over = calc().expected[chosen].effort === "over";
  const load = Array<number>(13).fill(0);
  for (const task of p.tasks)
    load[Math.floor((task.day - 1) / 7)] += task.minutes;
  const excessWeek = load.findIndex((minutes) => minutes > inputs.weekly);
  const button = btn(
    "saveplan",
    p.id
      ? t("Save edits", "সম্পাদনা রাখুন")
      : t("Save plan", "পরিকল্পনা রাখুন"),
    "primary",
    "save",
  );
  return (
    hero(
      text("plan"),
      t(
        "Choose a path, set a start date and adjust the tasks to fit your week.",
        "পথ ও শুরুর তারিখ বেছে নিন। সাপ্তাহিক সময় অনুযায়ী কাজ সাজান।",
      ),
      actions(btn("go:reviews", text("reviews"), "secondary"), button),
    ) +
    tabs() +
    `<section class="panel planSheet">${planHeading(p, done)}
 ${p.dirty && hasPending() ? '<p class="notice">' + t("Unsaved task changes. Save this plan to keep them.", "পরিবর্তন রাখা হয়নি। পরিকল্পনা সংরক্ষণ করুন।") + "</p>" : ""}
 <div class="between planTools"><div>${p.id ? text("start") + " · " + p.start + " · " + text(p.state) : input("start", text("start"), p.start, "date", 'id="startdate"')}</div>${btn("task:new", t("Add task", "কাজ যোগ করুন"), "secondary", "plus")}</div>
 ${over ? '<p class="loss">' + t("This path needs more time than you have available each week.", "পথে অবসরের চেয়ে বেশি সময় লাগবে। খসড়া ছোট করা হয়েছে।") + "</p>" : ""}
 ${excessWeek >= 0 ? `<p class="notice loss">${t("Week ", "সপ্তাহ ")}${num(excessWeek + 1)} · ${hours(load[excessWeek])} · ${t("Over budget. Shorten or move tasks before saving to an account.", "সময় বেশি লাগছে। অ্যাকাউন্টে রাখার আগে কাজের সময় কমান বা সপ্তাহ বদলান।")}</p>` : ""}
 ${inputs.weekly === 0 ? '<p class="loss">' + t("Add weekly availability before creating tasks.", "কাজের আগে সাপ্তাহিক অবসর যোগ করুন।") + "</p>" : ""}
 ${pendingTask ? `<div class="box">${esc(pendingTask.rule)} · ${num(pendingTask.minutes)} ${text("duration")} ${btn("accept", t("Review suggested task", "প্রস্তাবিত কাজ দেখুন"), "secondary")}</div>` : ""}
 ${errorBox}${goalList()
   .map(
     (
       g,
       i,
     ) => `<div class="phase"><small>${text("day")} ${num(i * 30 + 1)}–${num(i * 30 + 30)}</small><h3>${g}</h3>
 ${p.tasks.map((a, j) => (a.day <= i * 30 || a.day > i * 30 + 30 ? "" : `<div class="mission"><label><input type="checkbox" data-done="${j}" ${a.done ? "checked" : ""}><span>${text("day")} ${num(a.day)}</span>${esc(displayRule(a))}</label>${btn("task:" + j, num(a.minutes) + " " + t("min", "মিনিট"), "link", "edit")}</div>`)).join("")}</div>`,
   )
   .join("")}
 ${actions(btn("task:new", t("Add task", "কাজ যোগ করুন"), "secondary", "plus"), button)}</section>`
  );
}
function editTask(j: string, a?: Task | null) {
  const task = a || ensurePlan().tasks[+j] || { day: 1, minutes: 15, rule: "" };
  dialog(
    text("plan"),
    form(
      "task",
      input(
        "rule",
        text("task"),
        task.day && task.rule ? displayRule(task) : "",
        "text",
        'maxlength="240"',
      ) +
        '<div class="fields">' +
        numeric("day", task.day) +
        numeric("duration", task.minutes) +
        '</div><input type="hidden" name="index" value="' +
        j +
        '">',
      text("apply"),
    ) +
      (ensurePlan().tasks[+j]
        ? btn("drop:" + j, t("Remove task", "কাজ সরান"), "link loss full")
        : ""),
  );
}
function reviewTimeline(plan: Plan) {
  const forecast = calc().expected[chosen].rows;
  const checkpoints = [30, 60, 90].map((day) => {
    const record = plan.checks.find((c) => c.day === day);
    const row = forecast[day / 30 - 1];
    const gap = record && row ? record.cash - row.cash : undefined;
    return `<li>
      <h3>${text("day")} ${num(day)}</h3>
      <div><span>${t("Expected", "প্রত্যাশিত")}</span><b>${row ? taka(row.cash) : "—"}</b></div>
      <div><span>${t("Recorded", "নথিভুক্ত")}</span><b>${record ? taka(record.cash) : "—"}</b></div>
      ${gap === undefined ? "" : "<div><span>" + t("Difference", "পার্থক্য") + '</span><b class="' + (gap < 0 ? "loss" : "") + '">' + delta(gap) + "</b></div>"}
      ${record ? "<small>" + hours(record.minutes) + " · " + text(record.choice) + "</small>" : ""}
      ${record?.note ? "<p>" + esc(record.note) + "</p>" : ""}
    </li>`;
  });
  return `<aside class="panel timeline p${chosen}" aria-labelledby="historyHeading">
    <h2 id="historyHeading">${t("Cash at each review", "প্রতি পর্যালোচনায় অবশিষ্ট টাকা")}</h2>
    <ol>${checkpoints.join("")}</ol>
  </aside>`;
}
function reviews() {
  const p = ensurePlan(),
    point = p.checks.find((c) => c.day === reviewDay),
    out = calc().expected[chosen].rows[reviewDay / 30 - 1];
  return (
    hero(
      t("Monthly <em>reviews</em>", "মাসিক <em>পর্যালোচনা</em>"),
      t(
        "Compare real results with your original estimate.",
        "প্রথম অনুমানের সাথে প্রকৃত ফল তুলনা করুন।",
      ),
      btn("go:plan", text("plan"), "secondary"),
    ) +
    tabs() +
    `<div class="reviewLayout"><section class="panel reviewSheet p${chosen}"><div class="between"><h2>${labels()[chosen]}</h2><div class="tabs horizon">${[30, 60, 90].map((d) => btn("review:" + d, text("day") + " " + num(d), reviewDay === d ? "on" : "")).join("")}</div></div>
 ${
   out
     ? `<div class="box reviewBox"><div><b>${t("Projected closing cash", "সম্ভাব্য অবশিষ্ট টাকা")} · ${taka(out.cash)}</b><p>${point ? t("Actual difference ", "প্রকৃত পার্থক্য ") + delta(point.cash - out.cash) : t("Record the cash you actually have.", "আসল অবশিষ্ট টাকার অঙ্ক দিন।")}</p></div>${vignette(chosen)}</div>
 ${form("review", '<div class="fields">' + numeric("actual", point?.cash) + numeric("worked", point?.minutes) + "</div>" + input("note", text("note"), point?.note, "text", 'maxlength="800"') + "<label>" + t("Next decision", "পরের সিদ্ধান্ত") + '<select name="choice">' + ["continue", "switch", "stop"].map((k) => '<option value="' + k + '" ' + (point?.choice === k ? "selected" : "") + ">" + text(k) + "</option>").join("") + "</select></label>", p.id ? text("review") : t("Record in this tab", "এই ট্যাবে রাখুন"))}`
     : "<p>" +
       t(
         "Choose a longer horizon to compare this date.",
         "এই তারিখের জন্য মেয়াদ বাড়ান।",
       ) +
       "</p>"
 }
 ${!p.id ? `<div class="between reviewSave"><p>${t("Save the plan to keep recorded reviews.", "নথিভুক্ত পর্যালোচনা রাখতে পরিকল্পনাটি সংরক্ষণ করুন।")}</p>${btn("saveplan", t("Save plan", "পরিকল্পনা রাখুন"), "secondary", "save")}</div>` : ""}
 ${btn("copy", t("Revise in a new decision", "নতুন হিসাবে বদলান"), "link full")}</section>${reviewTimeline(p)}</div>`
  );
}
function context() {
  return Coach.context(
    run || { inputs, result: calc() },
    chosen,
    goal,
    lang,
    question,
  );
}
function localReply(msg: string) {
  const r = calc()[selected()][chosen],
    noPay = calc().downside[chosen];
  if (
    /cost|earn|income|money|cash|saving|pay|salary|টাকা|সঞ্চয়|আয়|খরচ|বেতন/i.test(
      msg,
    )
  ) {
    return (
      t("This case ends with ", "এই হিসাবে শেষে থাকবে ") +
      taka(r.cash) +
      t(
        ". If extra pay never arrives, the balance is ",
        "। বাড়তি আয় না এলে থাকবে ",
      ) +
      taka(noPay.cash) +
      t(
        ". Check the timing of each payment before committing.",
        "। সিদ্ধান্তের আগে পেমেন্টের সময় যাচাই করুন।",
      )
    );
  }
  if (/time|hours|minute|সময়|ঘণ্টা|মিনিট/i.test(msg)) {
    return (
      text("effort") +
      " · " +
      hours(inputs.paths[chosen].minutes) +
      t(". You have ", "। হাতে আছে ") +
      hours(inputs.weekly) +
      t(
        " available. Keep a buffer for unexpected work.",
        "। জরুরি কাজের জন্য কিছু সময় রাখুন।",
      )
    );
  }
  const mode = /fail|risk|lose|regret|wrong|ঝুঁকি|ক্ষতি|ভুল/i.test(msg)
    ? "risk"
    : /evidence|verify|proof|প্রমাণ|যাচাই/i.test(msg)
      ? "evidence"
      : "start";
  const a = Coach.fallback({ ...context(), intent: mode }),
    s = (k: keyof typeof Coach.catalog) =>
      Coach.catalog[k][a[k]][lang === "en" ? 0 : 1];
  return s("reflection") + " " + s("question") + " " + s("task");
}
function coach() {
  const data = context(),
    a = answer || Coach.fallback(data),
    phrase = (k: keyof typeof Coach.catalog) =>
      Coach.catalog[k][a[k]][lang === "en" ? 0 : 1];
  const facts = inputs.paths[chosen].events
    .map(
      (e) =>
        `<div class="row"><span>${showMonth(e.from)}–${num(e.to)}</span><strong>${e.income ? t("Pay ", "আয় ") + delta(e.income) : ""} ${e.cost ? t("Cost ", "ব্যয় ") + delta(e.cost) : ""}</strong></div>`,
    )
    .join("");
  return (
    hero(
      t("Meet your <em>future self</em>", "<em>ভবিষ্যতের আমি</em>"),
      t(
        "A fictional reflection. You choose what to try.",
        "কল্পিত প্রতিফলন। কী করবেন আপনিই বাছুন।",
      ),
    ) +
    tabs() +
    `<section class="panel chat"><div class="art mini p${chosen}"><h2>${labels()[chosen]}</h2>${vignette(chosen)}</div><div class="split"><div><h3>${t("Based on your inputs", "আপনার তথ্য অনুযায়ী")}</h3>${facts}${summary("delta", delta(data.facts.expected), "chart")}<p>${t("Without extra pay", "বাড়তি আয় ছাড়া")} · ${delta(data.facts.downside)}</p></div>
 <div><div class="quick">${["start", "risk", "evidence"].map((q, i) => btn("ask:" + q, t(["Where do I start?", "What if it fails?", "What should I verify?"], ["শুরু কীভাবে?", "ব্যর্থ হলে কী হবে?", "কী যাচাই করব?"])[i], question === q ? "primary" : "secondary")).join("")}</div>
 <small>${answer ? t("AI-selected reflection", "এআই বাছাই করা পরামর্শ") : t("Guided reflection · local", "নির্দেশিত পরামর্শ · স্থানীয়")}</small>
 <div class="bubble">${phrase("reflection")}<br>${phrase("question")}</div>
 <div class="thread" role="log">${chat.map((m) => '<div class="bubble you">' + esc(m.q) + '</div><div class="bubble">' + esc(m.a) + "</div>").join("")}</div>
 <form id="send"><input name="q" maxlength="350" required placeholder="${t("Ask about money, risk or time…", "আয়, ঝুঁকি বা সময় নিয়ে প্রশ্ন করুন…")}" aria-label="${t("Question", "প্রশ্ন")}"><button class="primary">${t("Ask", "জিজ্ঞেস করুন")}</button></form>
 <small>${t("Keyword-based replies in this tab. Questions stay on your device.", "এই ট্যাবে শব্দভিত্তিক উত্তর। প্রশ্ন ডিভাইসেই থাকে।")}</small>
 <p>${phrase("task")}</p>${actions(btn("suggest", t("Review task", "কাজ দেখুন"), "secondary"), standalone ? btn("go:plan", text("plan"), "primary", "plan") : btn("aipreview", text("ai"), "primary", "chat"))}</div></div></section>`
  );
}
function aiPreview() {
  const eligible =
    run && account?.plus && account.available && account.used < 20;
  dialog(
    text("ai"),
    `<p>${eligible ? t("Only the preview below will be shared with OpenAI to select a reflection and task. Keep personal details out of the optional goal.", "পরামর্শ ও কাজ বাছতে শুধু নিচের তথ্য OpenAI-কে দেওয়া হবে। ব্যক্তিগত তথ্য লিখবেন না।") : t("AI selection requires a saved decision, Plus, available quota and a server model connection. Guided reflections work without these.", "এআইয়ের জন্য সংরক্ষিত সিদ্ধান্ত, প্লাস, অবশিষ্ট কোটা ও সার্ভারের সংযোগ দরকার। নির্দেশিত পরামর্শ সবসময় চালু।")}</p>
 ${input("goal", t("Optional goal", "ঐচ্ছিক লক্ষ্য"), goal, "text", 'id="goal" maxlength="100"')}<pre id="payload">${esc(JSON.stringify(context(), null, 2))}</pre>
 ${eligible ? consent("ai") + btn("generate", t("Send preview and generate", "তথ্য পাঠিয়ে তৈরি করুন"), "primary full") : btn("close", t("Keep guided reflection", "নির্দেশিত পরামর্শ রাখুন"), "secondary full")}${errorBox}`,
  );
}

async function openRun(id: string, copy = false) {
  const value = await api<Decision>("runs/" + id);
  const restored: Record<string, Plan> = {};
  if (!copy) {
    const saved = account!.plans.filter((p) => p.run === id);
    for (const plan of saved)
      restored[plan.path] = await api<Plan>("plans/" + plan.id);
  }
  fresh(value.inputs, value.source, id);
  run = copy ? null : value;
  plans = restored;
  historyBase = null;
  down = false;
  navigate("compare");
}
function reset() {
  workspaceOwner = undefined;
  discardAction = "";
  question = "start";
  chosen = 2;
  metric = "cash";
  account = null;
  fresh(Engine.sample(), "example", null);
  down = false;
  historyBase = null;
  loginNext = "";
  navigate("compare");
}
let historyBase: Inputs | null = null;
function success() {
  modal.close();
  render();
  toast(t("Saved privately", "ব্যক্তিগতভাবে সংরক্ষিত হয়েছে"));
}
let discardAction = "",
  allowDiscard = false;
function hasPending() {
  if (
    savedFile &&
    !Object.values(plans).some((p) => Object.keys(p.formData ?? {}).length)
  ) {
    try {
      if (savedFile === snapshot()) return false;
    } catch {
      // An incomplete date or other edit should still trigger a warning.
    }
  }
  return (
    (!run && (source === "user" || !!parent)) ||
    Object.values(plans).some(
      (p) =>
        p.dirty ||
        (!p.id && p.checks.length) ||
        Object.keys(p.formData || {}).length,
    )
  );
}
async function click(action: string): Promise<void> {
  const [op, k] = action.split(":"),
    n = Number(k);
  if (
    ["example", "open", "resume", "fork", "blank", "logout"].includes(op) &&
    hasPending() &&
    !allowDiscard
  ) {
    discardAction = action;
    return dialog(
      t("Leave this draft?", "খসড়া ছেড়ে যাবেন?"),
      "<p>" +
        t(
          "This will replace unsaved changes in this tab. Saved decisions stay available.",
          "এই ট্যাবের অসংরক্ষিত পরিবর্তন হারাবে। সংরক্ষিত সিদ্ধান্ত থাকবে।",
        ) +
        "</p>" +
        actions(
          btn("close", t("Keep editing", "কাজ চালিয়ে যান"), "secondary"),
          btn("discard", t("Continue", "এগিয়ে যান"), "primary"),
        ),
    );
  }
  switch (op) {
    case "import":
      return openFile();
    case "export":
      return filePreview();
    case "download":
      return downloadFile();
    case "discard": {
      allowDiscard = true;
      modal.close();
      try {
        await click(discardAction);
      } finally {
        allowDiscard = false;
        discardAction = "";
      }
      return;
    }
    case "go":
      if (k === "saves") await refresh();
      return navigate(k as Screen);
    case "close":
      modal.close();
      loginNext = "";
      return;
    case "lang": {
      const editing = modal.open && $("#editor");
      if (editing) collect();
      const review =
        page === "reviews" && $("#review") ? fieldsOf($("#review")) : null;
      lang = t("bn", "en");
      render();
      if (editing) editorView();
      if (review)
        for (const [k, v] of Object.entries(review))
          ($("#review").elements.namedItem(k) as HTMLInputElement).value = v;
      return;
    }
    case "example":
      fresh(Engine.sample(), "example", null);
      historyBase = null;
      down = false;
      return navigate("compare");
    case "blank":
      editor = 0;
      draft = Engine.sample();
      for (const name of ["income", "spending", "opening", "weekly"])
        draft[name as Field] = "";
      draft.paths.slice(1).forEach((p) => {
        p.events = [];
        p.minutes = null;
      });
      draft.blank = true;
      return editorView();
    case "edit":
      editor = n;
      draft = structuredClone(inputs);
      editOrigins = draft.paths[n].events.map((_, i) => i);
      return editorView();
    case "add":
      collect();
      if (
        draft.paths[editor].events.length +
          (historyBase?.paths[editor].events.filter(
            (e) => e.from > inputs.months,
          ).length ?? 0) >=
        24
      )
        throw { code: "event_limit" };
      editOrigins.push(-1);
      draft.paths[editor].events.push({
        from: 1,
        to: inputs.months,
        income: 0,
        cost: 0,
      });
      editorView();
      modal.scrollTop = modal.scrollHeight;
      return;
    case "remove":
      collect();
      editOrigins.splice(n, 1);
      draft.paths[editor].events.splice(n, 1);
      return editorView();
    case "period": {
      if (n === inputs.months) return;
      historyBase ??= structuredClone(inputs);
      const resized = resizeHorizon(structuredClone(historyBase), n);
      Engine.compare(resized);
      changeDraft(resized, source);
      render();
      $('[data-act="period:' + n + '"]')?.focus({ preventScroll: true });
      return;
    }
    case "method":
      return dialog(
        t("Calculation rules", "হিসাবের নিয়ম"),
        "<p>" +
          t(
            "Closing cash is opening cash plus take-home pay minus spending, month by month. Changes add together and include both endpoints. Annual changes apply first in month 13 and every year after, rounded half up. No interest, taxes, investment returns or debt charges are modeled.",
            "প্রতি মাসে আগের টাকার সাথে আয় যোগ ও খরচ বিয়োগ হয়। প্রথম ও শেষ মাসসহ পরিবর্তন যোগ হয়। ১৩তম মাস থেকে বছরে একবার হার প্রয়োগ হয়। অর্ধেক হলে ওপরে পূর্ণ করা হয়। সুদ, কর, বিনিয়োগ বা ঋণের চার্জ নেই।",
          ) +
          "</p><p>" +
          t(
            "Catching up means reaching the current path after falling behind. A shortfall means cash below zero. The downside removes positive extra income and keeps costs. These examples carry no probability estimate.",
            "পিছিয়ে পড়ার পর বর্তমান পথের সমান হলে সমতা ফেরে। টাকা শূন্যের নিচে গেলে ঘাটতি। খারাপ পরিস্থিতিতে বাড়তি আয় বাদ যায় ও খরচ থাকে। এগুলো সম্ভাবনার পরিমাপ নয়।",
          ) +
          "</p>",
      );
    case "copy":
      changeDraft(structuredClone(inputs), source);
      return navigate("compare");
    case "save":
      return standalone ? filePreview() : savePreview();
    case "register":
    case "login":
      return auth(op === "register");
    case "commit": {
      run = await api<Decision>("runs", inputs, "POST", {
        "Idempotency-Key": saveKey!,
        "X-Source": source,
        "X-Locale": lang,
        ...(parent ? { "X-Parent": parent } : {}),
      });
      parent = run.id;
      await refresh();
      const next = loginNext;
      loginNext = "";
      success();
      if (next === "plan") return click("saveplan");
      return;
    }
    case "open":
    case "fork":
      return openRun(k, op === "fork");
    case "resume": {
      const p = account!.plans.find((a) => a.id === k)!;
      await openRun(p.run);
      chosen = p.path;
      return navigate("plan");
    }
    case "logout":
      await api("logout", {});
      return reset();
    case "delete":
      return dialog(
        t("Delete your account?", "অ্যাকাউন্ট মুছবেন?"),
        "<p>" +
          t(
            "This signs you out everywhere and queues permanent removal of all local records, plans and test receipts. Export first if needed.",
            "সব সেশন বন্ধ হবে এবং হিসাব, পরিকল্পনা ও পরীক্ষার রসিদ স্থায়ীভাবে মুছে যাবে। প্রয়োজনে আগে ডাউনলোড করুন।",
          ) +
          "</p>" +
          form(
            "delete",
            input(
              "password",
              t("Confirm passphrase", "পাসফ্রেজ নিশ্চিত করুন"),
              "",
              "password",
            ),
            t("Permanently delete", "স্থায়ীভাবে মুছুন"),
          ),
      );
    case "pricing":
      return pricing();
    case "checkout": {
      const { url } = await api<{ url: string }>("checkout", {});
      if (new URL(url).origin === "https://checkout.stripe.com")
        location.assign(url);
      return;
    }
    case "bill":
      account = await api<Account>("billing", { kind: k });
      render();
      return pricing();
    case "try":
    case "choose":
      if (n !== chosen) chat = [];
      chosen = n;
      answer = null;
      pendingTask = null;
      goal = "";
      return navigate(op === "try" ? "plan" : page);
    case "ask":
      question = k as Intent;
      answer = null;
      return render();
    case "suggest": {
      const a = answer || Coach.fallback(context());
      const plan = ensurePlan();
      const remaining = Array<number>(13).fill(inputs.weekly);
      for (const task of plan.tasks)
        remaining[Math.floor((task.day - 1) / 7)] -= task.minutes;
      const preferred = Math.floor((a.day - 1) / 7);
      const week =
        remaining[preferred] > 0
          ? preferred
          : remaining.findIndex((n) => n > 0);
      if (week < 0) {
        navigate("plan");
        return error({ code: "capacity" });
      }
      pendingTask = {
        rule: Coach.catalog.task[a.task][lang === "en" ? 0 : 1],
        day: week === preferred ? a.day : 7 * week + 1,
        minutes: Math.min(a.minutes, remaining[week]),
        done: false,
      };
      navigate("plan");
      return editTask("new", pendingTask);
    }
    case "accept":
      return editTask("new", pendingTask);
    case "aipreview":
      return aiPreview();
    case "generate": {
      if (!account?.ai || !run) throw { code: "consent" };
      const response = await api<{ answer?: Answer }>(
        "runs/" + run.id + "/reflections",
        { goal, locale: lang, intent: question, path: chosen },
      );
      answer = response.answer || null;
      await refresh();
      modal.close();
      render();
      if (!answer)
        toast(
          t("Using the guided fallback.", "নির্দেশিত পরামর্শ চালু হয়েছে।"),
        );
      return;
    }
    case "task":
      return editTask(k);
    case "drop":
      ensurePlan().tasks.splice(n, 1);
      ensurePlan().dirty = true;
      modal.close();
      return render();
    case "saveplan": {
      if (standalone) return filePreview();
      const p = ensurePlan();
      Engine.validateTasks(p.tasks, inputs.weekly);
      Engine.valid(p.start && Number.isFinite(Date.parse(p.start)), "start");
      if (p.checks.some((c) => c.day > inputs.months * 30))
        throw { code: "horizon" };
      if (!run) return savePreview("plan");
      {
        return dialog(
          t("Review your plan", "পরিকল্পনা যাচাই করুন"),
          `<p>${labels()[chosen]} · ${p.start} · ${num(p.tasks.length)} ${t("tasks", "কাজ")}</p><details><summary>${t("Preview tasks and local reviews", "কাজ ও পর্যালোচনা দেখুন")}</summary><pre>${esc(JSON.stringify({ tasks: p.tasks, checks: p.checks }, null, 2))}</pre></details>${errorBox}${btn("commitPlan", t("Confirm plan", "পরিকল্পনা সংরক্ষণ"), "primary full")}`,
        );
      }
    }
    case "commitPlan": {
      const p = ensurePlan();
      const saved = p.id
        ? await api<Plan>(
            "plans/" + p.id,
            { tasks: p.tasks, revision: p.revision },
            "PATCH",
          )
        : await api<Plan>("runs/" + run!.id + "/plans", {
            tasks: p.tasks,
            path: chosen,
            start: p.start,
            checks: p.checks,
          });
      plans[chosen] = { ...saved, formData: p.formData };
      await refresh();
      success();
      return;
    }
    case "review":
      reviewDay = n;
      return render();
  }
}
async function submitData(f: HTMLFormElement) {
  const data = fieldsOf(f);
  switch (f.id) {
    case "import":
      return readFile(f);
    case "send": {
      if (!data.q.trim()) return;
      chat = chat.slice(-9).concat({ q: data.q, a: localReply(data.q) });
      render();
      $(".thread").scrollTop = $(".thread").scrollHeight;
      $("#send input").focus({ preventScroll: true });
      return;
    }
    case "editor": {
      const blank = draft.blank;
      const value = preview(true);
      if (!value) {
        f.querySelector<HTMLElement>("[aria-invalid]")?.focus();
        return;
      }
      if (blank) {
        fresh(value, "user", null);
        down = false;
        historyBase = null;
      } else if (JSON.stringify(value) !== JSON.stringify(inputs)) {
        const full = retainForecast(
          historyBase,
          inputs,
          value,
          editor,
          editOrigins,
        );
        if (full) Engine.compare(full);
        historyBase = full;
        changeDraft(value, "user");
      }
      modal.close();
      return render();
    }
    case "login":
    case "register": {
      await api(f.id, { ...data, locale: lang });
      await refresh();
      modal.close();
      render();
      if (loginNext) return savePreview(loginNext === "save" ? "" : loginNext);
      return;
    }
    case "delete":
      await api("me", data, "DELETE");
      reset();
      return toast(t("Deletion queued.", "মোছার অনুরোধ গৃহীত হয়েছে।"));
    case "task": {
      const p = ensurePlan(),
        rows = structuredClone(p.tasks),
        index = data.index === "new" ? rows.length : +data.index;
      rows[index] = {
        rule: data.rule.trim(),
        day: numberOf(data.day, "day"),
        minutes: numberOf(data.duration, "minutes"),
        done: rows[index]?.done || false,
      };
      // Permit gradual fixes to an existing plan when the budget was reduced.
      const previous = ensurePlan().tasks;
      const week = (task: Task) => Math.floor((task.day - 1) / 7);
      const total = (list: Task[], w: number) =>
        list.reduce(
          (sum, task) => sum + (week(task) === w ? task.minutes : 0),
          0,
        );
      Engine.validateTasks(rows, 10080);
      const w = week(rows[index]);
      Engine.valid(
        total(rows, w) <= Math.max(inputs.weekly, total(previous, w)),
        "capacity",
      );
      p.tasks = rows.sort((a, b) => a.day - b.day);
      p.dirty = true;
      pendingTask = null;
      modal.close();
      return render();
    }
    case "review": {
      const p = ensurePlan(),
        c = {
          day: reviewDay,
          cash: numberOf(data.actual, "actual"),
          minutes: numberOf(data.worked, "worked"),
          note: data.note,
          choice: data.choice,
        };
      Engine.integer(c.cash, -1e11, 1e11, "actual");
      Engine.integer(c.minutes, 0, reviewDay * 1440, "worked");
      if (p.id) {
        const updated = await api<Plan>("plans/" + p.id + "/checkpoints", {
          ...c,
          revision: p.revision,
        });
        plans[chosen] = {
          ...updated,
          tasks: p.tasks,
          dirty: p.dirty,
          formData: p.formData,
        };
        await refresh();
      } else {
        p.checks = p.checks
          .filter((a) => a.day !== reviewDay)
          .concat(c)
          .sort((a, b) => a.day - b.day);
        const last = p.checks.at(-1)!;
        p.state =
          last.choice === "continue"
            ? last.day === 90
              ? "complete"
              : "active"
            : last.choice;
      }
      if (p.formData) delete p.formData[reviewDay];
      render();
      toast(
        p.id
          ? t("Review saved", "পর্যালোচনা রাখা হয়েছে")
          : t("Kept in this tab", "এই ট্যাবে রাখা হয়েছে"),
      );
      return;
    }
  }
}
async function handle(fn: () => Promise<void>) {
  if (busy) return;
  busy = true;
  document.body.setAttribute("aria-busy", "true");
  const lock = window.setTimeout(() => {
    main.inert = true;
    modal.inert = true;
  }, 150);
  try {
    await fn();
  } catch (e) {
    error(e);
  } finally {
    clearTimeout(lock);
    main.inert = false;
    modal.inert = false;
    busy = false;
    document.body.removeAttribute("aria-busy");
  }
}
modal.addEventListener("cancel", (e) => {
  if (busy) e.preventDefault();
  else loginNext = "";
});
document.addEventListener("click", (e) => {
  const b =
    e.target instanceof Element && e.target.closest<HTMLElement>("[data-act]");
  if (b) handle(() => click(b.dataset.act!));
});
document.addEventListener("submit", (e) => {
  e.preventDefault();
  handle(() => submitData(e.target as HTMLFormElement));
});
document.addEventListener("input", (e) => {
  const el = e.target as HTMLInputElement;
  if (el.closest("#editor")) preview();
  if (el.closest("#review")) {
    const p = ensurePlan(),
      fields = fieldsOf($("#review"));
    if (
      hasReviewEdits(
        fields,
        p.checks.find((c) => c.day === reviewDay),
      )
    ) {
      p.formData ??= {};
      p.formData[reviewDay] = fields;
    } else if (p.formData) delete p.formData[reviewDay];
  }
  if (el.id === "realized") {
    realized = Number(el.value);
    el.setAttribute("aria-valuetext", num(realized) + "%");
    $("#earned").textContent = num(realized) + "%";
    $("#stressRows").innerHTML = stressRows();
  }
  if (el.id === "cursor") {
    cursor = +el.value;
    chart();
  }
  if (el.id === "startdate") {
    ensurePlan().start = el.value;
    ensurePlan().dirty = true;
  }
  if (el.id === "goal") {
    goal = el.value;
    $("#payload").textContent = JSON.stringify(context(), null, 2);
  }
});
document.addEventListener("change", (e) => {
  const el = e.target as HTMLInputElement;
  if (el.id === "down") {
    down = el.checked;
    render();
    $("#down").focus({ preventScroll: true });
  }
  if (el.id === "metric") {
    metric = el.value === "delta" ? "delta" : "cash";
    chart();
  }
  if (el.hasAttribute("data-done")) {
    ensurePlan().tasks[+el.dataset.done!].done = el.checked;
    ensurePlan().dirty = true;
    const y = window.scrollY;
    render();
    $('[data-done="' + el.dataset.done + '"]').focus({ preventScroll: true });
    scrollTo(0, y);
  }
  if (el.dataset.consent)
    handle(async () => {
      try {
        account = await api<Account>("consent", {
          scope: el.dataset.consent,
          grant: el.checked,
        });
        if (!modal.open) render();
      } catch (e) {
        el.checked = !el.checked;
        throw e;
      }
    });
});
window.addEventListener("beforeunload", (e) => {
  if (hasPending()) {
    e.preventDefault();
    e.returnValue = true;
  }
});
window.addEventListener("resize", chart);
render();
refresh().then(header);
document.addEventListener("visibilitychange", async () => {
  if (document.hidden || !account || busy) return;
  const previous = account.name;
  await refresh();
  if (!account || account.name !== previous) {
    modal.close();
    render();
  } else if (page === "saves" && !modal.open) render();
});
