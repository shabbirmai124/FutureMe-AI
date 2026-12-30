// No-install fallback for this project's small, acyclic set of modules.
// Supports named local imports and Node built-ins. Use npm run build for
// strict TypeScript checks and the full esbuild pipeline.
import { stripTypeScriptTypes } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, join, normalize } from "node:path";

function bundle(entry) {
  const modules = new Map();
  const output = [];
  function visit(file) {
    if (modules.has(file)) return modules.get(file);
    const id = "unit" + modules.size;
    modules.set(file, id);
    const names = [];
    const source = stripTypeScriptTypes(readFileSync(file, "utf8"))
      .replace(
        /^import\s+([\w]+|\{[^}]*\})\s+from\s+"([^"]+)";/gm,
        (_, binding, ref) => {
          const name = binding.replace(/\s+as\s+/g, ": ");
          if (ref.startsWith("node:"))
            return "const " + name + ' = require("' + ref + '");';
          if (!ref.startsWith(".")) throw Error("Unsupported module " + ref);
          return (
            "const " +
            name +
            " = " +
            visit(normalize(join(dirname(file), ref + ".ts"))) +
            ";"
          );
        },
      )
      .replace(/^export \{([^}]+)\}(?: from "([^"]+)")?;/gm, (_, list, ref) => {
        names.push(...list.split(",").map((x) => x.trim()));
        if (!ref) return "";
        return (
          "const {" +
          list +
          "} = " +
          visit(join(dirname(file), ref + ".ts")) +
          ";"
        );
      })
      .replace(
        /^export ((?:async )?(?:const|function) (\w+))/gm,
        (_, decl, name) => {
          names.push(name);
          return decl;
        },
      );
    if (/^(import|export)\b/m.test(source))
      throw Error("Unsupported syntax in " + file);
    output.push(
      "const " +
        id +
        " = (() => {\n" +
        source +
        "\nreturn {" +
        names.join(",") +
        "};\n})();",
    );
    return id;
  }
  const unit = visit(entry);
  return { unit, source: output.join("\n") };
}

export function localBuild(entry, globals) {
  const { unit, source } = bundle(entry);
  const defs = Object.entries(globals || {})
    .map(([name, value]) => "const " + name + " = " + value + ";")
    .join("\n");
  const code =
    '"use strict";\n(() => {\n' +
    defs +
    "\n" +
    source +
    (globals ? "\nmodule.exports = " + unit + ";" : "") +
    "\n})();\n";
  new Function(code);
  return code;
}
