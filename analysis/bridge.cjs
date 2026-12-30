// Emit only normalized cash flows and expected results. Workspace notes and
// credentials are never passed to the independent calculation process.
const { readFileSync } = require("node:fs");
const { Engine } = require("../dist/FutureMe.cjs");
const { workspaceCodec, byteLimit } = require("../src/client/workspace.ts");
const { stressTest } = require("../src/shared/stress.ts");
const { statSync } = require("node:fs");
const path = process.argv[2];
if (!statSync(path).isFile() || statSync(path).size > byteLimit)
  throw Error("Expected a workspace file up to 1 MiB");
const { inputs } = workspaceCodec(Engine).decode(readFileSync(path, "utf8"));
const result = Engine.compare(inputs);
const flows = result.downside.map((p, i) => [
  inputs.opening,
  ...p.rows.flatMap((row, j) => [
    row.income - row.cost,
    result.expected[i].rows[j].income - row.income,
  ]),
]);
const checks = Array.from({ length: 101 }, (_, percent) =>
  stressTest(result, inputs.opening, percent),
);
process.stdout.write(JSON.stringify({ flows, checks }));
