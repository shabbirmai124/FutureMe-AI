// Local isolated service only. Never connects to a remote target.
const {
  create,
  Engine: { sample },
} = require("../dist/FutureMe.cjs");
const { setTimeout: sleep } = require("node:timers/promises");
async function test(seconds = 30) {
  const service = create(),
    server = service.server;
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const path = "http://127.0.0.1:" + server.address().port + "/v1/";
    const headers = { "Content-Type": "application/json", "X-FutureMe": "1" };
    const auth = await fetch(path + "register", {
      method: "POST",
      headers,
      body: JSON.stringify({
        name: "benchmark",
        password: crypto.randomUUID(),
      }),
    });
    if (!auth.ok) throw Error("test setup");
    headers.Cookie = auth.headers.get("set-cookie").split(";")[0];
    const store = service.store;
    store.run(
      "INSERT INTO subscriptions SELECT id,?,'paid',? FROM users",
      Date.now() + 3600000,
      Date.now(),
    );
    const results = [],
      start = performance.now();
    let errors = 0,
      failures = 0;
    const payload = JSON.stringify(sample());
    async function post() {
      const t = performance.now();
      try {
        const r = await fetch(path + "runs", {
          method: "POST",
          headers: { ...headers, "Idempotency-Key": crypto.randomUUID() },
          body: payload,
        });
        const data = await r.json();
        if (r.status >= 500) errors++;
        if (r.status !== 201 || data.result.expected[1].cash !== 182000)
          failures++;
      } catch {
        errors++;
        failures++;
      }
      results.push(performance.now() - t);
    }
    const pending = [];
    for (let i = 0; i < seconds * 20; i++) {
      await sleep(Math.max(0, start + i * 50 - performance.now()));
      pending.push(post());
    }
    await Promise.all(pending);
    results.sort((a, b) => a - b);
    const stats = {
      database: "sqlite in memory",
      seconds: (performance.now() - start) / 1000,
      requests: results.length,
      p95: results[Math.ceil(results.length * 0.95) - 1],
      errors,
      failures,
    };
    console.log(JSON.stringify(stats));
    if (failures || stats.p95 >= 800) process.exitCode = 1;
  } finally {
    server.close();
  }
}
test(Math.min(600, Math.max(1, Number(process.argv[2] || 30))));
