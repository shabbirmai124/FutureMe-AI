// Rebuild the ten reference diagrams from the same inputs and engine as the application.
import fs from "node:fs";
import assert from "node:assert/strict";
import service from "../dist/FutureMe.cjs";
import { landscape } from "../src/client/landscapes.ts";
const { Engine } = service;
import { vignette } from "../src/client/icons.ts";
const input = JSON.parse(fs.readFileSync("examples/example.json", "utf8"));
assert.deepEqual(input, Engine.sample());
const { expected, downside } = Engine.compare(input);
const inks = ["#3C6B92", "#AB531E", "#006C62"],
  tints = ["#E4EEF6", "#FFF1E4", "#E4F7F2"];
const names = ["Current path", "Take a course", "Freelance"],
  dark = "#152A2B",
  muted = "#526561",
  line = "#DBE1DC",
  green = inks[2],
  white = "#ffffff";
const num = (n) => n.toLocaleString("en-US");
const sum = (fn) =>
  names.map((name, i) => fn(i, name, inks[i], tints[i])).join("");
const text = (
  x,
  y,
  s,
  size = 21,
  color = dark,
  weight = 500,
  anchor = "start",
) =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" font-weight="${weight}" text-anchor="${anchor}">${s}</text>`;
const box = (x, y, w, h, fill = white, r = 12, stroke = "none") =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" rx="${r}" stroke="${stroke}"/>`;
const rule = (x, y, X, Y, color = line, width = 1.5, dash = "") =>
  `<path d="M${x} ${y}L${X} ${Y}" stroke="${color}" stroke-width="${width}" stroke-dasharray="${dash || "none"}" fill="none"/>`;
const dot = (x, y, r, fill) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const label = (x, y, title, color = muted) => text(x, y, title, 17, color, 700);
const art = (i, x, y, w = 106) =>
  vignette(i)
    .replace(
      "<svg ",
      `<svg x="${x}" y="${y}" width="${w}" height="${(w * 86) / 122}" stroke="${inks[i]}" fill="none" `,
    )
    .replaceAll('class="shade"', `fill="${tints[i]}"`)
    .replaceAll('class="tint"', `fill="${tints[i]}"`)
    .replaceAll(
      'class="shadow"',
      `stroke="none" fill="${inks[i]}" opacity=".09"`,
    )
    .replaceAll('class="paper"', 'fill="white"')
    .replaceAll('class="solid"', `fill="${inks[i]}"`);
const folder = "docs/images";
fs.mkdirSync(folder, { recursive: true });
function figure(file, title, caption, height, body) {
  const id = file.slice(0, 2);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="${height}" viewBox="0 0 1200 ${height}" role="img" aria-labelledby="title desc">
<title id="title">${title}</title><desc id="desc">${caption}</desc>
<g font-family="Segoe UI, Arial, sans-serif">
${box(1, 1, 1198, height - 2, "#F8FAFB", 20, line)}
${box(42, 32, 7, 37, green, 3)}
${text(65, 60, title, 32, dark, 700)}
${text(1156, 56, "FUTUREME   /   " + id, 16, green, 700, "end")}
${text(43, 100, caption, 21, muted)}
${body}
</g></svg>`;
  fs.writeFileSync(folder + "/" + file + ".svg", svg);
}
function plot(difference) {
  const x = (m) => 108 + 62 * m,
    y = (v) => (difference ? 305 - v / 160 : 457 - (v - 30000) / 550);
  const ticks = difference
    ? [-20000, -10000, 0, 10000, 20000]
    : [50000, 100000, 150000, 200000];
  let shape = ticks
    .map(
      (v) =>
        rule(
          108,
          y(v),
          852,
          y(v),
          v === 0 ? "#A3B5C1" : line,
          1.5,
          v === 0 ? "4 6" : "",
        ) + text(92, y(v) + 6, num(v / 1000) + "k", 17, muted, 500, "end"),
    )
    .join("");
  for (let m = 0; m <= 12; m++)
    shape += text(x(m), 482, m ? m : "Start", 17, muted, 500, "middle");
  return (
    shape +
    sum((i, name, c, bg) => {
      const series = [
        difference ? 0 : input.opening,
        ...expected[i].rows.map((r) => (difference ? r.delta : r.cash)),
      ];
      const pts = series.map((v, m) => x(m) + "," + y(v)).join(" ");
      const last = series.at(-1);
      return (
        `<polyline points="${pts}" stroke="${c}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round" fill="none"/>` +
        dot(x(12), y(last), 6, c) +
        box(894, 137 + 108 * i, 260, 95, bg) +
        text(914, 169 + 108 * i, name, 19, c, 650) +
        text(
          914,
          209 + 108 * i,
          (difference && last > 0 ? "+" : "") + num(last),
          29,
          c,
          700,
        ) +
        (difference && i
          ? dot(x(expected[i].recovered), y(0), 9, c) +
            text(
              x(expected[i].recovered),
              y(0) + 32,
              "M" + expected[i].recovered,
              17,
              c,
              700,
              "middle",
            )
          : "")
      );
    })
  );
}
figure(
  "01-comparison",
  "Three career paths over twelve months",
  "Closing cash in BDT. All three paths start with the same balance and monthly budget.",
  512,
  plot(false),
);
const baseline = [
  ["Opening cash", input.opening],
  ["Income", input.income],
  ["Spending", input.spending],
  ["Month 1 cash", expected[0].rows[0].cash],
];
figure(
  "02-baseline",
  "How the monthly balance works",
  "The next month starts with the previous closing balance. Amounts shown in BDT.",
  310,
  baseline
    .map(([k, v], i) => {
      const x = 44 + i * 287;
      return (
        box(x, 140, 245, 124, i === 3 ? tints[2] : white, 12, line) +
        text(x + 23, 181, k, 20, muted) +
        text(x + 23, 233, num(v), 36, i === 3 ? green : dark, 700) +
        (i < 3
          ? text(x + 266, 211, ["+", "−", "="][i], 28, dark, 650, "middle")
          : "")
      );
    })
    .join(""),
);
let timeline = "";
for (let m = 0; m < 12; m++)
  timeline += text(317 + 71 * m, 154, "M" + (m + 1), 17, muted, 600, "middle");
let j = 0;
for (const [p, path] of input.paths.entries())
  for (const event of path.events) {
    const y = 172 + j++ * 60,
      c = inks[p],
      bg = tints[p];
    timeline += text(
      44,
      y + 30,
      (p === 1 ? "Course" : "Freelance") + (event.cost ? " cost" : " income"),
      20,
      dark,
      600,
    );
    for (let m = 1; m <= 12; m++) {
      const x = 284 + 71 * (m - 1),
        on = m >= event.from && m <= event.to;
      timeline += box(x, y, 66, 45, on ? bg : "#EDF1F4", 6);
      if (on)
        timeline += text(
          x + 33,
          y + 29,
          (event.cost ? "−" : "+") +
            Math.abs(event.income - event.cost) / 1000 +
            "k",
          17,
          c,
          700,
          "middle",
        );
    }
  }
figure(
  "03-events",
  "When costs and income begin",
  "Each cell shows a change to the baseline for that month. One thousand taka is shown as 1k.",
  436,
  timeline,
);
figure(
  "04-downside",
  "What if the extra income never arrives?",
  "Closing cash at month 12 in BDT. Costs continue in both cases.",
  425,
  sum((i, n, c, bg) => {
    const x = 44 + 377 * i;
    return (
      box(x, 133, 357, 251, white, 14, line) +
      text(x + 22, 180, n, 24, c, 700) +
      art(i, x + 253, 142, 84) +
      [expected, downside]
        .map((data, j) => {
          const v = data[i].cash,
            y = 235 + j * 78;
          return (
            text(x + 22, y, j ? "No extra pay" : "Expected", 19, muted) +
            text(x + 334, y, num(v), 22, dark, 700, "end") +
            box(x + 22, y + 15, 312, 14, "#EAF0F2", 6) +
            box(x + 22, y + 15, (312 * v) / 200000, 14, j ? "#768A96" : c, 6)
          );
        })
        .join("")
    );
  }),
);
figure(
  "05-recovery",
  "When each option catches up",
  "Difference from the current path in BDT. Each marker shows the first return to zero after a deficit.",
  512,
  plot(true),
);
figure(
  "06-effort",
  "Can the work fit into a week?",
  "The example leaves six hours free each week. The shaded portion shows the time a path requires.",
  406,
  sum((i, n, c, bg) => {
    const y = 141 + i * 78;
    let result = text(44, y + 35, n, 22, c, 650);
    for (let j = 0; j < 6; j++)
      result += box(
        275 + j * 111,
        y,
        102,
        52,
        j < input.paths[i].minutes / 60 ? c : "#E4EBEF",
        8,
      );
    return (
      result +
      text(
        1152,
        y + 35,
        input.paths[i].minutes / 60 + " of " + input.weekly / 60 + " hours",
        22,
        dark,
        600,
        "end",
      )
    );
  }),
);
function steps(file, title, caption, items) {
  figure(
    file,
    title,
    caption,
    352,
    items
      .map(([heading, bold, detail, sub], i) => {
        const x = 44 + 380 * i;
        return (
          box(x, 140, 348, 173, white, 12, line) +
          box(x, 140, 348, 6, inks[i], 3) +
          label(x + 20, 180, heading, inks[i]) +
          text(x + 20, 220, bold, 24, dark, 700) +
          text(x + 20, 259, detail, 19, muted) +
          text(x + 20, 284, sub, 19, muted) +
          (i < 2 ? text(x + 364, 231, "›", 31, muted, 600, "middle") : "")
        );
      })
      .join(""),
  );
}
steps(
  "07-reviews",
  "A 90-day freelance experiment",
  "Record the cash and time you actually spent. Compare each review with its original projection.",
  [30, 60, 90].map((d, i) => [
    "DAY " + d,
    num(expected[2].rows[i].cash) + " BDT projected",
    ["Log setup expenses.", "Check customer interest.", "Review paid work."][i],
    [
      "How long did it take?",
      "Did anyone commit?",
      "Continue, switch or stop?",
    ][i],
  ]),
);
steps(
  "08-coaching",
  "What a guided reflection uses",
  "The calculation engine supplies the figures. The user chooses whether a suggested task enters the plan.",
  [
    [
      "01   /   INPUT",
      "Select a path",
      "Choose a question about",
      "risk, evidence or starting.",
    ],
    [
      "02   /   REFLECTION",
      "Read the suggestion",
      "Local guidance uses the",
      "English or Bangla catalog.",
    ],
    [
      "03   /   DECISION",
      "Review a task",
      "Set a day, a time limit and",
      "a clear completion rule.",
    ],
  ],
);
steps(
  "09-system",
  "How the local app is organized",
  "The browser and server use the same TypeScript calculation engine.",
  [
    [
      "BROWSER",
      "Compare and edit",
      "Drafts stay in the tab until",
      "the user confirms a save.",
    ],
    [
      "NODE.JS 24",
      "Validate and compute",
      "Check the session, inputs",
      "and ownership on save.",
    ],
    [
      "SQLITE",
      "Keep the record",
      "Store decisions, plans and",
      "reviews on this computer.",
    ],
  ],
);
steps(
  "10-privacy",
  "How to manage saved data",
  "Each account controls its saved records. A downloaded export stays outside the app.",
  [
    [
      "PERMISSIONS",
      "Choose what to enable",
      "Review reminders, activity",
      "counts and AI separately.",
    ],
    [
      "EXPORT",
      "Download a copy",
      "Save your records as JSON",
      "from My decisions.",
    ],
    [
      "DELETION",
      "Confirm removal",
      "Sessions end immediately.",
      "The worker removes records.",
    ],
  ],
);

const paths = sum((i, name) => {
  const x = i * 404;
  const scene = landscape(i).replace(
    "<svg ",
    `<svg x="${x}" y="0" width="392" height="140" `,
  );
  return (
    scene +
    text(x + 20, 34, "PATH " + "ABC"[i], 13, inks[i], 700) +
    text(x + 20, 61, name, 22, dark, 700)
  );
});
fs.writeFileSync(
  folder + "/paths.svg",
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 140" width="1200" height="140" role="img">
<title>Three career paths</title><g font-family="Segoe UI, Arial, sans-serif">${paths}</g></svg>`,
);
