# FutureMe AI interface guide

![The three illustrated paths share a common horizon. From left to right, a city bridge, a college and a coastal cabin.](images/paths.svg)

## Compare paths

Start with one budget. The four values above the cards belong to every path, so **Edit baseline** changes all three outcomes. The pencil on an alternative changes its scheduled costs, extra income and weekly minutes. Dates and changes are editable in the dialog, which previews the result before applying it.

Each illustration has a stable association with its path. The heading, letter, chart line pattern and table label keep the comparison understandable without the colors.

| Path | Illustration | Accent | Line | Question |
| --- | --- | --- | --- | --- |
| A · Current path | City bridge | `#3C6B92` | Short dashes | What happens if the current routine continues? |
| B · Take a course | College | `#C56127` | Solid | Does the delayed income cover the course fee? |
| C · Freelance | Coastal cabin | `#0C806B` | Long dashes | How much cash and time does the side work take? |

A card's miniature graph shows the shape of that path on its own scale. Use the large chart to compare magnitudes. Drag across the plot or move the month slider using the arrow keys. The legend follows the selected month. The table gives exact amounts. Turn on **No extra income** to keep the costs and suppress positive income changes.

## From comparison to action

- **Future self** gives a guided reflection for the selected path. The optional provider can select a question and task. A suggestion still requires review before it becomes a task.
- **90-day plan** groups tasks by month. The illustration and progress bar identify the current path. Edit a task through its minutes button. A reduced time budget can put a saved week over capacity. Shorten or reschedule its tasks before committing the changes.
- **Reviews** compares cash on days 30, 60 and 90 against the original expected case. Choose a next step and record the review before exporting.
- **Open file** validates a local workspace before replacing the editor. **Save decision** downloads a workspace in the standalone version. In server mode the same action creates a local account snapshot and **Save file** is available under the chart.

## Implementation

| File | Responsibility |
| --- | --- |
| [style.css](../public/style.css) | Typography, base controls, navigation, path colors, data cards and chart |
| [pilot.css](../public/pilot.css) | Forms, planner, reviews, conversation and responsive layouts |
| [landscapes.ts](../src/client/landscapes.ts) | Three decorative SVG scenes generated with local geometry |
| [icons.ts](../src/client/icons.ts) | Interface icons and small task illustrations |
| [app.ts](../src/client/app.ts) | Screen rendering, localization, interaction handlers, chart and dialogs |
| [editor.ts](../src/client/editor.ts) | Forecast resizing, chart scale, time budget and draft checks |
| [workspace.ts](../src/client/workspace.ts) | Portable JSON validation and serialization |

The app uses system fonts, inline vectors and local code. The standalone build embeds its stylesheet, script and brand mark. Bengali input accepts Bangla and Latin digits. Task text and review notes stay in the language the user entered.

## Layout checks

The comparison uses a three-column grid on wide screens. At smaller widths the header separates navigation from account controls, the budget wraps, and cards stack. The chart exposes a range input, a live legend and a scrollable data table. Keyboard focus, reduced motion preferences, native modal dialogs and a skip link are supported.

Run the [browser checks](../tests/browser.cjs) against both built modes after changing the interface. The checks exercise widths of 320, 375, 430, 768, 970, 1024, 1280 and 1440 pixels. For visual review, inspect long currency values and Bengali headings at tablet widths as well as desktop and phone sizes.
