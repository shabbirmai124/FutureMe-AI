import { generate } from "./provider";
import { Coach } from "../shared/coach";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { create, init } from "./server";
import { admin } from "./organization";
export { create, init, admin };
export { Engine } from "../shared/engine";
export { Coach };

function main() {
  if (process.argv[2] === "check-ai") {
    if (!process.env.OPENAI_MODEL || !process.env.OPENAI_API_KEY)
      throw Error("Configure OPENAI_MODEL and OPENAI_API_KEY");
    const data = {
      path: "course",
      locale: "en",
      goal: "Test a sample course",
      intent: "risk" as const,
      weeklyMinutes: 120,
      facts: { expected: 100, downside: -100 },
    };
    generate(data)
      .then((a) => {
        Coach.validate(a, data);
        console.log("Validated provider response");
      })
      .catch(() => {
        console.error("Provider check failed");
        process.exitCode = 1;
      });
    return;
  }
  const root =
    path.basename(__dirname) === "dist" ? path.dirname(__dirname) : __dirname;
  const file =
    process.env.FUTUREME_DB || path.join(root, "private", "pilot.sqlite");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const args = process.argv.slice(2);
  if (args[0] === "org") {
    const [, cmd, name, param] = args;
    const db = init(file);
    try {
      const api = admin(db);
      if (!name) throw Error("Provide the organization name.");
      switch (cmd) {
        case "createOrg":
          return console.log(api.createOrg(name, Number(param)));
        case "grant":
        case "revoke":
          if (!param) throw Error("Provide the account handle.");
          return console.log(api[cmd](name, param.toLowerCase()));
        case "report":
          return console.log(api.report(name));
        default:
          throw Error("Choose createOrg, grant, revoke or report.");
      }
    } finally {
      db.db.close();
    }
  }
  const sandbox = args.includes("--sandbox");
  const origin = process.env.FUTUREME_ORIGIN || "";
  if (
    process.env.NODE_ENV === "production" &&
    (!origin || !path.isAbsolute(process.env.FUTUREME_DB || ""))
  )
    throw Error("Production requires FUTUREME_ORIGIN and absolute FUTUREME_DB");
  if (sandbox && process.env.OPENAI_API_KEY)
    throw Error("Disable simulated payments before using AI credentials");
  const { server } = create({
    file,
    sandbox,
    origin,
    stripeKey: process.env.STRIPE_SECRET_KEY,
    stripeSecret: process.env.STRIPE_WEBHOOK_SECRET,
  });
  for (const sig of ["SIGTERM", "SIGINT"])
    process.once(sig, () => server.close());
  const open = args.includes("--open");
  server.on("error", (e: NodeJS.ErrnoException) => {
    if (e.code === "EADDRINUSE" && open) server.listen(0, "127.0.0.1");
    else {
      console.error("Cannot start server.", e.code);
      process.exitCode = 1;
    }
  });
  server.once("listening", () => {
    const address = server.address();
    if (!address || typeof address === "string") return;
    const url = origin || "http://127.0.0.1:" + address.port + "/";
    console.log(
      "FutureMe AI  " +
        url +
        "\n" +
        (sandbox
          ? "Test billing only. No money is collected."
          : process.env.STRIPE_SECRET_KEY
            ? "Stripe configured."
            : "Payments disabled.") +
        "\nKeep this window open while using the app. Press Ctrl+C to stop.",
    );
    if (open && process.platform === "win32")
      spawn("explorer.exe", [url], {
        detached: true,
        stdio: "ignore",
        windowsHide: true,
      }).unref();
  });
  server.listen(
    Number(process.env.PORT || 8765),
    origin ? "0.0.0.0" : "127.0.0.1",
  );
}
if (require.main === module) main();
