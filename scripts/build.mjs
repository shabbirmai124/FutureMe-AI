import { localBuild } from "./offline-build.mjs";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import assert from "node:assert/strict";
const build = process.argv.includes("--offline")
  ? async ({ entryPoints, define, outfile }) => {
      const text = localBuild(entryPoints[0], define);
      if (outfile) writeFileSync(outfile, text);
      return { outputFiles: [{ text }] };
    }
  : (await import("esbuild")).build;
const read = (name) => readFileSync(name, "utf8");
mkdirSync("dist", { recursive: true });
const client = await build({
  entryPoints: ["src/client/app.ts"],
  platform: "browser",
  target: "es2022",
  bundle: true,
  write: false,
  charset: "utf8",
});
const assets = Object.fromEntries(
  ["index.html", "style.css", "pilot.css", "mark.svg"].map((k) => [
    k,
    read("public/" + k),
  ]),
);
assets["app.js"] = client.outputFiles[0].text;
await build({
  entryPoints: ["src/server/main.ts"],
  outfile: "dist/FutureMe.cjs",
  bundle: true,
  platform: "node",
  target: "node24",
  format: "cjs",
  charset: "utf8",
  define: {
    __SCHEMA__: JSON.stringify(read("db/schema.sql")),
    __ASSETS__: JSON.stringify(assets),
  },
});
const styles = assets["style.css"] + "\n" + assets["pilot.css"];
const script = assets["app.js"];
const html = assets["index.html"]
  .replace('<html lang="en">', '<html lang="en" data-offline>')
  .replace(/<script defer .*?<\/script>/g, "")
  .replace(/<link rel=.?(stylesheet).*?>/g, "")
  .replace("</head>", () => "<style>" + styles + "</style></head>")
  .replace("</body>", () => "<script>" + script + "</script></body>")
  .replaceAll(
    "mark.svg",
    "data:image/svg+xml;base64," +
      Buffer.from(assets["mark.svg"]).toString("base64"),
  );
assert.ok(
  !/<script [^>]*src=|href="(?!#main|data:|\/v1)|url\((?!["']?data:|#)/.test(
    html,
  ),
);
assert.ok(
  html.includes("বাংলা") && html.includes("data:image/svg+xml;base64,"),
);
new Function(html.split("<script>")[1].split("</script>")[0]);
writeFileSync("dist/FutureMe-Workspace.html", html);
console.log("Built FutureMe.cjs and FutureMe-Workspace.html");
