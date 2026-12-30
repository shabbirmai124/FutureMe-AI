# FutureMe AI

**A bilingual career and financial planning tool for comparing cash-flow scenarios, testing downside risk and building evidence-based 90-day plans.**

[![License: Apache 2.0](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](LICENSE) [![Node.js 24+](https://img.shields.io/badge/Node.js-24%2B-339933)](https://nodejs.org) [![Verify](https://github.com/shabbirmai124/FutureMe-AI/actions/workflows/verify.yml/badge.svg)](https://github.com/shabbirmai124/FutureMe-AI/actions/workflows/verify.yml)

- **Compare before committing:** model the current path, a course and freelancing on a shared budget over 1–60 months.
- **Understand risk:** inspect cash shortfalls, break-even timing, extra-income sensitivity and weekly effort.
- **Act on evidence:** create a 90-day plan, record reviews and export a portable workspace in English or Bangla.
- **Run locally:** open the standalone HTML without an account, or run the Node/SQLite service for saved decisions. Optional AI guidance and payment integration are staged features, not required for planning.

[Quick start](#quick-start) · [Worked example](#worked-example) · [90-day plan](#90-day-plan) · [Development](#development) · [Privacy](#privacy) · [Operations guide](docs/operations.md)

![Compare paths with the same monthly budget. After twelve months, the sample shows BDT 170,000 on the current path, 182,000 after a course and 191,000 from freelancing.](docs/images/dashboard.png)

## Project purpose

A course fee is due today. A pay rise might come six months later. Freelance work may bring in more money, but it can also consume the hours someone needs for study or family. Comparing potential salaries alone hides those trade-offs.

FutureMe AI helps students, working professionals and first-time freelancers in Bangladesh translate a choice into assumptions they can inspect. A user starts with the same budget for three alternatives, estimates when each cost and payment would occur, then compares the results in Bangladeshi taka (BDT). English and Bangla are available throughout the app.

The project helps answer four practical questions.

- **Can I afford the transition?** Identify the first month with a negative closing balance.
- **What must happen for it to pay off?** Find when the new path catches up with the current one.
- **What if the extra income never arrives?** Keep the costs, remove positive extra income and compare the result.
- **What can I learn before committing?** Pick a time-limited task, record evidence and reconsider the decision.

The engine calculates outcomes from user-supplied assumptions. It assigns no probabilities to a raise, a client payment or a job offer. It cannot predict a person's future. The optional AI feature selects guided prompts and tasks. It has no authority to change a balance or commit a task.

**Release status** · Local pilot with a single-host staging configuration. [Cloud staging and launch checks](docs/operations.md#cloud-staging) covers Docker Compose, Caddy HTTPS, a persistent SQLite volume, Stripe Checkout and OpenAI. No public instance or live credentials are included. The Windows launcher retains test billing.

### Deployment files

| File | Purpose |
| --- | --- |
| [Dockerfile](Dockerfile) and [.dockerignore](.dockerignore) | Compile the server and run it as a non-root user |
| [compose.yaml](compose.yaml) and [Caddyfile](Caddyfile) | Configure the HTTPS proxy, persistent storage and readiness checks |
| [checkout.ts](src/server/checkout.ts) | Create single-payment sessions and process verified Stripe events |
| [provider.ts](src/server/provider.ts) | Request a constrained OpenAI response and enforce the task budget |
| [verify.yml](.github/workflows/verify.yml) | Run Linux and Windows checks in GitHub Actions |
| [cloud.test.cjs](tests/cloud.test.cjs) | Exercise origin policy, checkout, signed events and model diagnostics with synthetic fixtures |

The proposed Plus pass costs ৳299 for 30 days without automatic renewal. Stripe is disabled by default. A real merchant, domain and server-side configuration are required. Keep live secrets out of the repository.

## Quick start

Choose the mode that fits your goal.

| Goal | Files | How to run |
| --- | --- | --- |
| Explore privately in a browser | [FutureMe-Workspace.html](dist/FutureMe-Workspace.html) | Open the HTML file in a modern browser. Use Save decision to download a portable workspace. |
| Save decisions and reviews on Windows | [Start-FutureMe.cmd](Start-FutureMe.cmd) and [FutureMe.cjs](dist/FutureMe.cjs) | Install Node.js 24. Put the two files together in a writable folder and double-click the launcher. It also works with the supplied folder layout. |
| Run the local service from a terminal | [FutureMe.cjs](dist/FutureMe.cjs) | Run `node dist/FutureMe.cjs` from the project root, or `node FutureMe.cjs` beside the downloaded file. |
| Develop and test | TypeScript project files | Preserve the folder layout and follow [Development](#development). |

The individual compiled downloads are in `dist`. If you opened a source checkout, run `node scripts/build.mjs --offline` from the project root first with Node.js 24.

The Windows launcher opens the browser and enables test billing. The terminal command leaves billing disabled by default. Open [127.0.0.1:8765](http://127.0.0.1:8765/) or the address shown in the terminal. Keep the terminal open while working. Stop the server with **Ctrl+C**. The compiled service requires no package installation.

### Try the example in two minutes

1. Open **FutureMe-Workspace.html** in your browser. Leave the sample in place. At 12 months the freelance path finishes BDT 21,000 ahead.
2. Switch on **No extra income**. The same path now finishes BDT 24,000 behind because its costs continue. Switch it off again.
3. Under **Income stress test**, move the slider to 50%. Check how the course and freelance outcomes change when only half the expected extra income arrives.
4. Open **90-day plan** on Freelance. Check a task, then record the first review under **Reviews**. Download a workspace before closing the tab.

All ten screenshots use fictional data from a fresh offline session. **README.html** contains the same guide with the images embedded for reading as a single file. The Markdown version uses the project’s relative paths.

### বাংলায় শুরু করুন

ইন্টারনেট ছাড়াই ব্যবহার করতে `dist/FutureMe-Workspace.html` খুলে **বাংলা** চাপুন। **ভিত্তি বদলান** থেকে মাসিক আয়, খরচ ও সময় লিখুন। **সিদ্ধান্ত রাখুন** বা **পরিকল্পনা রাখুন** দিয়ে JSON ফাইল ডাউনলোড করুন। পরে **ফাইল খুলুন** দিয়ে আবার শুরু করতে পারবেন। ফাইলটিতে আপনার টাকার অঙ্ক ও পর্যালোচনার নোট সরাসরি পড়া যায়। ব্যক্তিগত অ্যাকাউন্ট ব্যবহার করতে Node.js ২৪ ইনস্টল করে `Start-FutureMe.cmd` চালান।

![বাংলায় একই নমুনার মাসিক বাজেট, সময়সীমা ও তিনটি পেশার তুলনা।](docs/images/bangla.png)

## Keep a portable workspace

1. In the standalone app, choose **Save decision** or **Save plan**, then **Download JSON**. On the server, **Save file** is below the chart. Store the file privately.
2. Choose **Open file** and select the downloaded JSON. You can also use [example.json](examples/example.json) to try a new draft. Opening a valid file replaces the current tab's work. If a file is invalid, the current workspace remains intact.
3. A workspace keeps your inputs, any longer schedule behind a short view, the selected path, language, downside switch, tasks and recorded reviews. Submit a review before exporting it. Unsubmitted forms, conversation history, account identifiers, passwords and permissions are excluded.
4. Files are limited to 1 MiB. Imports recompute projections and open as a draft, without changing a saved decision. Account exports from **My decisions** are separate archives for inspection. The workspace importer accepts only the workspace and example formats.

![The Save workspace dialog explains what the JSON contains and warns that anyone with the file can read the amounts and notes.](docs/images/workspace.png)

A file download is a point-in-time copy. Save a fresh copy after changing it. File contents and the local SQLite database are unencrypted. Use sample figures on shared computers.

## Worked example

The [example inputs](examples/example.json) describe a fictional worker with BDT 50,000 in cash, monthly take-home pay of BDT 30,000, spending of BDT 20,000 and six free hours per week. Select **Edit baseline** to change these values. Amounts use whole taka. Enter English or Bangla digits without comma separators.

The line under **Compare paths** subtracts monthly spending from take-home pay. It also flags a monthly deficit or an exact balance. This is the starting budget, before annual increases and path-specific payments. In the example, BDT 50,000 plus BDT 10,000 left over gives BDT 60,000 at the end of month one on the current path.

![Edit baseline with 50,000 opening cash, 30,000 monthly pay, 20,000 spending and 360 free minutes per week.](docs/images/baseline.png)

### 1. Set the timing

Choose **Edit** on a path. A change is an amount added to the baseline during the selected months. First and last months are inclusive. Give a one-time fee the same start and end month. Overlapping changes add together. A shorter view hides later events while you explore. Account saves keep the displayed horizon. Expand the horizon first to include hidden events in an account save. Portable files keep the longer schedule as well.

| Path | Cost assumption | Income assumption | Weekly effort |
| --- | --- | --- | ---: |
| Current path | No extra cost | Current pay continues | 0 h |
| Take a course | BDT 12,000 in month 1 | BDT 4,000 more each month from month 7 | 6 h |
| Freelance | BDT 2,000 every month | BDT 5,000 more each month from month 4 | 3 h |

![Course schedule showing a one-month fee of BDT 12,000 and a monthly pay increase of BDT 4,000 in months 7 through 12.](docs/images/schedule.png)

### 2. Compare the upside and the risk

Choose **12 mo**, then turn on **No extra income**. This removes positive income changes and keeps expenses and income reductions. The example assumes no annual growth.

| Measurement | Current path | Course | Freelance |
| --- | ---: | ---: | ---: |
| Month 3 cash | 80,000 | 68,000 | 74,000 |
| Month 12 cash | 170,000 | 182,000 | 191,000 |
| Month 12 with no extra income | 170,000 | 158,000 | 146,000 |
| Expected difference from current | 0 | +12,000 | +21,000 |
| First catch-up after falling behind | — | Month 9 | Month 5 |

Freelancing produces the highest closing balance in the example and the lowest balance if the extra income fails to arrive. A useful first experiment would be to ask potential clients for a paid trial before committing to recurring costs.

### 3. Inspect the crossing point

Use **Cash flow comparison → Difference vs current** and drag across the chart or move the month slider with the arrow keys. The course starts BDT 12,000 behind. Three monthly increases of BDT 4,000 erase the gap in month 9. Move the raise to month 11 and the course ends at BDT 166,000, below the current path. The monthly comparison table gives the exact figures.

![Difference from the current path at month nine. The course has caught up and freelance work is BDT 12,000 ahead.](docs/images/comparison.png)

The engine supports 1–60 months. Annual changes are entered in basis points, where 100 means 1%. Each complete year triggers a rounded adjustment to baseline pay and spending, starting in month 13. A negative opening balance is reported separately. A shortfall means a month closed below zero. A path can catch up and later fall behind again.

### 4. Check available time

The weekly time budget is separate from the cash calculation. Reducing estimated effort does not reduce modeled income automatically. Review both assumptions when making a change.

The course uses all six free hours, leaving no weekly margin. Freelancing uses three. For a busy week, try lowering **Free minutes per week** to 240. Check the course warning, then restore 360 before following the rest of the example.

## Income stress test

Below the comparison chart, drag **How much of the extra income arrives?** from 0% to 100%. This table has its own slider. The **No extra income** switch above the cards only controls the main comparison. A new comparison starts at 50%. Saving a workspace preserves the assumptions and recorded reviews. It does not store the slider position.

![At 50 percent of expected extra income the course matches the current path and freelancing ends BDT 1,500 below it.](docs/images/stress.png)

| Share received | Current | Course | Freelance |
| ---: | ---: | ---: | ---: |
| 0% | 170,000 | 158,000 | 146,000 |
| 50% | 170,000 | 170,000 | 168,500 |
| 100% | 170,000 | 182,000 | 191,000 |

With half of the additional income, the sample course just recovers its cost by month 12. Freelancing ends BDT 1,500 behind the current path. **Lowest cash** shows the first occurrence of the minimum balance, including opening cash. **Extra cash needed** is the amount that would lift the lowest balance to zero. The model checks month-end balances and cannot detect a bill falling due before a payday within the same month.

The app totals positive income changes for each month, multiplies by the selected percentage and rounds half up to whole taka. It keeps costs and negative income changes intact. A percentage represents a share of income received, not the probability of receiving it.

### Batch analysis with Python and Rust

The website runs independently of the analysis tools. With Node.js 24, Python 3.8+ and Rust 2021 edition support, you can generate a local sensitivity report from the example or an exported workspace.

```sh
node scripts/build.mjs --offline
python analysis/report.py --output example-results.csv
python analysis/report.py my-workspace.json --output my-results.csv
```

Use a new output filename for each run. The [sample CSV](analysis/sample.csv) contains 303 rows, one for each of three paths at 101 percentages. Month 0 means the opening balance. The report analyzes the current visible horizon. Keep reports private because they contain cash amounts.

1. The [TypeScript engine](src/shared/engine.ts) validates inputs and computes monthly cash flows. The [bridge](analysis/bridge.cjs) sends only numeric flows and scenario results to Python.
2. [Rust](analysis/src/main.rs) independently recomputes the balance, minimum, first minimum month and required top-up for every percentage using those flows.
3. [Python](analysis/report.py) compares each row against the [web model](src/shared/stress.ts). A mismatch stops the report before the output file is opened.

Both implementations share the same input flows. This check tests the scenario arithmetic. It cannot establish that a salary assumption will come true.

## 90-day plan

Select **90-day plan** on a path and choose a start date. Edit each task’s day, duration and completion rule. A useful rule is observable, such as “Show one work sample to two potential clients and record their responses.” The plan checks weekly task totals against the available minutes. If a budget reduction puts a week over its limit, shorten or move tasks before saving the plan to your account.

![Freelance plan with a start date, weekly availability, editable tasks and one task checked off.](docs/images/plan.png)

### Record a review

In **Reviews**, enter closing cash, minutes spent and optional evidence. Choose **Continue**, **Switch paths** or **Stop**. Reviews compare actual cash against the original expected case. A second submission for the same day updates that entry. Short forecasts only support reviews within their horizon.

**Cash at each review** puts the expected and recorded balances beside each other. A dash means that a value is unavailable. A zero means the value was actually zero. In this example, the first projected balance is BDT 58,000 and the recorded balance is BDT 57,000. The BDT 1,000 gap is a reason to check costs and payment dates before changing the plan.

![Day 30 review with cash BDT 1,000 below the estimate, three hours worked and a note about a possible paid trial. Days 60 and 90 remain open.](docs/images/review.png)

In the standalone app, choose **Record in this tab**, then **Save plan → Download JSON** to keep a copy. For a local account, launch the Node service, choose **Save decision**, create a local account with a unique passphrase of at least 12 characters, review the inputs and confirm. Save the plan too. Use **My decisions** to reopen it. Saved comparisons retain their original inputs and results. Editing one creates a separate draft.

## Future self

![The Future self screen answers a question about risk using the freelance schedule and offers a task to review.](docs/images/future-self.png)

The offline conversation uses keyword matching and a bilingual catalog of fictional reflections. Try “What if it fails?” or ask about time. Free-form chat stays in the tab.

An optional server adapter can select approved phrases for an eligible saved decision. It requires explicit consent and a preview of the information to send. Missing configuration, invalid responses or a timeout trigger guided fallback. No live provider was tested for this release. See [billing and coaching](docs/operations.md#billing-and-coaching) before configuring the service.

## Development

The TypeScript client shares the calculation engine with the Node service. The standalone build runs the comparison in the browser. In account mode, the service validates inputs independently and stores decisions and reviews in SQLite. Rust and Python are optional tools for checking scenario results in bulk. [View the system diagram](docs/images/09-system.svg).

Use Node.js 24. The following commands need no installation or registry access. Run them in the project root.

```sh
node scripts/build.mjs --offline
node --test tests/*.test.cjs
node dist/FutureMe.cjs
```

The offline build uses Node’s built-in TypeScript stripping and a small bundler for this project. A warning about type stripping is expected. It does not type-check the sources. For the locked TypeScript and esbuild toolchain, run the following commands with npm access.

```sh
npm ci
npm test
npm start
```

| Command | Result |
| --- | --- |
| `npm run typecheck` | Checks the client, server and shared modules with strict TypeScript. |
| `npm run build` | Checks types and builds the server and standalone calculator. |
| `npm test` | Rebuilds and runs the application, editor and operations suites. |
| `npm run test:offline` | Rebuilds and runs the same tests with Node alone. |
| `node tests/browser.cjs` | Optional Playwright checks for both modes, both languages and responsive layouts. |
| `npm run sandbox` | Starts the compiled server with simulated billing. |
| `node scripts/load.cjs 30` | Exercises an isolated in-memory instance for 30 seconds. |
| `node docs/screenshots.cjs` | Captures the ten README screenshots with Playwright and the built standalone file. |
| `node docs/figures.mjs` | Rebuilds the ten diagrams and the landscape preview from the compiled engine and example inputs. |

### Project layout

| Location | Responsibility |
| --- | --- |
| [analysis](analysis) | Rust scenario calculations, Python reporting, integration tests and example CSV |
| [src/client](src/client) | Interface, illustrated landscapes, portable files, navigation and charts |
| [src/shared](src/shared) | Domain types, cash calculations, validation and bilingual prompts |
| [src/server](src/server) | Local HTTP service, organization administration, provider adapter and startup |
| [public](public) | HTML template, styles and brand mark |
| [db](db) | SQLite schema and constraints |
| [examples](examples) | Reproducible sample input |
| [scripts](scripts) | Build and load-test tooling |
| [tests](tests) | Automated checks with fictional accounts and temporary databases |
| [docs](docs) | Operations and design guides, screenshot and figure scripts, ten PNG screenshots and eleven SVG illustrations |
| `dist/` | Checked-in generated downloads for offline use; rebuild after source changes |
| `private/` | Local account database, excluded from Git and uploads |

### Verification

The test suite contains 36 Node tests, four Rust tests and three Python integration tests. They exercise calculation timing, income rounding, negative balances, bilingual input, shortened forecasts, inconsistent imports, review drafts, account separation, backup restoration, provider fallback and HTTP request size limits. The browser suite checks four screens at eight widths in both languages, for 64 layout combinations. It also checks surplus, deficit and break-even budgets, the independent stress slider at 0%, 50% and 100%, workspace imports, review history after a reload and sign-out.

The maintenance update was verified on Linux with Node.js 24 and Rust 1.101: strict TypeScript checking, all 36 Node tests in both standard and dependency-free builds, all four Rust tests, and all three Python integration tests passed. The [Verify workflow](.github/workflows/verify.yml) repeats these checks on Linux and Windows. It verifies the exact triggering commit and handles SHA-1 and SHA-256 Git object formats. Linux CI also runs the pinned Chromium browser suite, a short synthetic load test, and an isolated container readiness check. Windows CI checks the downloadable launcher in headless mode with a temporary database. Check the latest workflow status for the revision you intend to release; interactive Windows desktop browser launch, public HTTPS and live provider calls remain separate verification gates.

```sh
npm test
cargo test --offline --manifest-path analysis/Cargo.toml
python analysis/test_report.py
```

The Python tests use the built server module and compare the sample report, a 60-month deficit scenario and an invalid import. The Rust package uses only the standard library.

The browser test uses a disposable in-memory service. Playwright is pinned in the development lockfile. Run `npm ci`, `npx playwright install chromium`, `npm run build`, then `npm run test:browser`. On Linux CI, install system dependencies using `npx playwright install --with-deps chromium`. `PLAYWRIGHT_PACKAGE` and `CHROME_PATH` can still override the default installation for an existing local Chromium.

See [the interface guide](docs/design.md) for the visual language, interaction rules and responsive checks.

### Reproduce the screenshots

After building, run `node docs/screenshots.cjs` with the same Playwright settings. The script opens an isolated browser with network access disabled, loads the compiled HTML, fixes the example date to 1 January 2027 and writes ten PNG files to `docs/images`. It uses no account or personal workspace. The separate command `node docs/figures.mjs` rebuilds the supporting diagrams from the example.

### Reference diagrams

| Topic | Supporting figures |
| --- | --- |
| Budget | [Cash comparison](docs/images/01-comparison.svg) · [First month](docs/images/02-baseline.svg) · [Event calendar](docs/images/03-events.svg) |
| Risk and time | [Downside](docs/images/04-downside.svg) · [Catch-up](docs/images/05-recovery.svg) · [Weekly effort](docs/images/06-effort.svg) |
| Follow-up | [Review schedule](docs/images/07-reviews.svg) · [Guided reflection](docs/images/08-coaching.svg) |
| Implementation | [System](docs/images/09-system.svg) · [Privacy controls](docs/images/10-privacy.svg) · [Path illustrations](docs/images/paths.svg) |

## Privacy

Guest drafts clear when the tab reloads. Save a file first. An account session can expire after an hour, so save regularly. The local server stores account data in `private/pilot.sqlite` by default. Planning records are unencrypted on disk. Use fictional information while evaluating this pilot. Keep local databases, credentials and exports out of Git and shared folders.

**My decisions** provides consent controls, JSON export and account deletion. Deletion ends sessions immediately. Leave the service running for the next worker cycle to remove the records. Copies you exported or backed up must be managed separately.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| Sign-in is unavailable | Open the server address. The standalone HTML is guest-only. |
| The server cannot start | Confirm `node --version` reports version 24 or later. Check that the folder is writable and the port is free. |
| Saved decisions appear missing | Check the account and database location. To reuse an earlier pilot, stop the old server, back up its database and set `FUTUREME_DB` to its absolute path before starting. |
| A save reports an edit conflict | Preserve your draft notes, reopen the latest plan in My decisions and reapply the intended changes. |
| Images are missing from the README | Keep `docs/images` beside the root README in the project layout. Run the screenshot script after building, or open the self-contained README.html. |

For environment variables, API routes, organization seats and deployment prerequisites, see [Operations](docs/operations.md).

### Release verification

Before deploying a new revision, run the following from the repository root with Node.js 24+, Python 3 and stable Rust installed:

```sh
npm ci
npm run test:all
npm run test:offline
```

Check the [GitHub Actions results](https://github.com/shabbirmai124/FutureMe-AI/actions) for the exact revision being released. A failed checkout is an infrastructure failure, not a passing application test. Do not deploy until the required checks pass. Linux CI exercises responsive browser flows, a short synthetic load and a Docker readiness check. To run the container smoke test locally, use `bash scripts/container-smoke.sh` with Docker and Compose installed. It builds an isolated test container without exposing ports or using live credentials. Live payments, AI provider calls and public HTTPS still require separate verification; see the [operations guide](docs/operations.md).

## License

[Apache License 2.0](LICENSE)
