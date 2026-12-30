const { test } = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const { create } = require("../dist/FutureMe.cjs");

test("JSON byte cap rejects oversized declared and chunked bodies without resetting the connection", async (t) => {
  const { server } = create();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  const port = server.address().port;
  const url = `http://127.0.0.1:${port}`;
  const headers = { "Content-Type": "application/json", "X-FutureMe": "1" };
  const multiByte = JSON.stringify({ name: "ক".repeat(22000) });
  assert.ok(multiByte.length < 60000 && Buffer.byteLength(multiByte) > 60000);
  const declared = await fetch(`${url}/v1/register`, {
    method: "POST",
    headers,
    body: multiByte,
  });
  assert.equal(declared.status, 413);
  assert.equal((await declared.json()).code, "too_large");
  const chunked = await new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: "127.0.0.1",
        port,
        path: "/v1/register",
        method: "POST",
        headers,
      },
      (res) => {
        const chunks = [];
        res.on("data", (chunk) => chunks.push(chunk));
        res.on("end", () =>
          resolve({
            status: res.statusCode,
            body: JSON.parse(Buffer.concat(chunks)),
          }),
        );
      },
    );
    req.on("error", reject);
    req.write(multiByte.slice(0, 10000));
    req.end(multiByte.slice(10000));
  });
  assert.equal(chunked.status, 413);
  assert.equal(chunked.body.code, "too_large");
  const malformed = await fetch(`${url}/v1/register`, {
    method: "POST",
    headers,
    body: Buffer.from([0x7b, 0xff, 0x7d]),
  });
  assert.equal(malformed.status, 422);
  assert.equal((await malformed.json()).code, "invalid");
  assert.equal((await fetch(`${url}/healthz`)).status, 200);
});
