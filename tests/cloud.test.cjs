const { test } = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const crypto = require("node:crypto");
const { create } = require("../dist/FutureMe.cjs");
const origin = "https://planner.example";
test("cloud rejects ambiguous origins, sandbox and incomplete billing keys", () => {
  for (const config of [
    { origin: "http://planner.example" },
    { origin, sandbox: true },
    { origin: origin + "/path" },
    { stripeKey: "sk_test_demo", stripeSecret: "whsec_mock" },
  ])
    assert.throws(() => create(config));
});
test("HTTPS gateway, signed purchases, duplicate and reversed events", async (t) => {
  let clock = 1700000000000;
  const { server, store } = create({
    origin,
    stripeKey: "sk_test_demo",
    stripeSecret: "whsec_mock",
    now: () => clock,
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  let cookie = "",
    order;
  function call(path, body, extra = {}) {
    return new Promise((resolve, reject) => {
      const req = http.request(
        {
          hostname: "127.0.0.1",
          port: server.address().port,
          path,
          method: body ? "POST" : "GET",
          headers: {
            Host: "planner.example",
            Origin: origin,
            Cookie: cookie,
            "Content-Type": "application/json",
            "X-FutureMe": "1",
            ...extra,
          },
        },
        (res) => {
          let raw = "";
          res.on("data", (chunk) => (raw += chunk));
          res.on("end", () =>
            resolve({
              code: res.statusCode,
              headers: res.headers,
              data: JSON.parse(raw),
            }),
          );
        },
      );
      req.on("error", reject);
      req.end(body);
    });
  }
  assert.equal((await call("/healthz")).code, 200);
  assert.equal(
    (await call("/healthz", null, { Origin: "https://other.example" })).code,
    403,
  );
  const reg = await call(
    "/v1/register",
    JSON.stringify({ name: "cloud-test", password: crypto.randomUUID() }),
  );
  const session = reg.headers["set-cookie"][0];
  assert.match(session, /; Secure/);
  cookie = session.split(";")[0];
  t.mock.method(global, "fetch", async (url, init) => {
    assert.equal(url, "https://api.stripe.com/v1/checkout/sessions");
    const id = init.body.get("payment_intent_data[metadata][futureme_order]");
    assert.equal(
      init.body.get("line_items[0][price_data][unit_amount]"),
      "29900",
    );
    if (order) assert.equal(id, order);
    order = id;
    return Response.json({ url: "https://checkout.stripe.com/c/pay/mock" });
  });
  for (let i = 0; i < 2; i++)
    assert.equal((await call("/v1/checkout", "{}")).code, 200);
  assert.ok(order);
  const send = async (type, obj, age = 0, secret = "whsec_mock") => {
    const timestamp = clock / 1000 - age;
    const raw = JSON.stringify({
      type,
      created: timestamp,
      livemode: false,
      data: { object: obj },
    });
    const sig = crypto
      .createHmac("sha256", secret)
      .update(timestamp + "." + raw)
      .digest("hex");
    return (
      await call("/v1/stripe/webhook", raw, {
        "Stripe-Signature": "t=" + timestamp + ",v1=" + sig,
        "X-FutureMe": "",
        Cookie: "",
      })
    ).code;
  };
  const paid = "payment_intent.succeeded",
    data = {
      id: "pi_one",
      status: "succeeded",
      metadata: { futureme_order: order },
      amount_received: 29900,
      currency: "bdt",
    };
  assert.equal(await send(paid, data, 301), 400);
  assert.equal(await send(paid, data, 0, "wrong"), 400);
  assert.equal(await send(paid, { ...data, currency: "usd" }), 400);
  assert.equal((await call("/v1/me")).data.plus, false);
  for (let i = 0; i < 2; i++) assert.equal(await send(paid, data), 200);
  assert.equal(store.all("SELECT * FROM checkout_payments").length, 1);
  assert.equal((await call("/v1/me")).data.plus, true);
  assert.equal((await call("/v1/checkout", "{}")).code, 409);
  await send("charge.refunded", { payment_intent: data.id });
  await send(paid, data);
  assert.equal((await call("/v1/me")).data.plus, false);
  await send("charge.dispute.created", { payment_intent: "pi_two" });
  await send(paid, { ...data, id: "pi_two" });
  assert.equal((await call("/v1/me")).data.plus, false);
});
test("AI diagnostic validates structured output and rejects an invalid task", () => {
  const { spawnSync } = require("node:child_process");
  const { pathToFileURL } = require("node:url");
  const entry = require.resolve("../dist/FutureMe.cjs");
  for (const minutes of [15, 999]) {
    const stub = `globalThis.fetch=async(url,opts)=>{
 const data=JSON.parse(opts.body);
 if(url!=="https://api.openai.com/v1/responses"||data.store!==false||!data.text.format.strict||opts.headers.Authorization!=="Bearer fake")throw Error("Unexpected request");
 const answer={reflection:1,question:1,task:1,day:3,minutes:${minutes},factIds:["expected"]};
 return Response.json({status:"completed",output:[{content:[{type:"output_text",text:JSON.stringify(answer)}]}]})}`;
    const result = spawnSync(
      process.execPath,
      [
        "--import",
        "data:text/javascript," + encodeURIComponent(stub),
        entry,
        "check-ai",
      ],
      {
        encoding: "utf8",
        env: { ...process.env, OPENAI_API_KEY: "fake", OPENAI_MODEL: "sample" },
      },
    );
    assert.equal(result.status, minutes === 15 ? 0 : 1, result.stderr);
    if (minutes === 15)
      assert.match(result.stdout, /Validated provider response/);
  }
});
