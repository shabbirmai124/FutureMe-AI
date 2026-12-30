import crypto from "node:crypto";
import type { DatabaseSync } from "node:sqlite";

export function checkoutService(
  db: DatabaseSync,
  origin: string,
  key: string,
  secret: string,
  now: () => number,
) {
  const live = key.startsWith("sk_live_");
  if (
    !origin ||
    !/^sk_(test|live)_\w+$/.test(key) ||
    !/^whsec_\w+$/.test(secret)
  )
    throw Error("Invalid Stripe configuration");
  const mode = live ? "live" : "test";
  const amount = 29900;
  const duration = 30 * 86400000;
  async function start(owner: string) {
    // Reuse the same pending order across retries and simultaneous clicks.
    db.prepare("DELETE FROM checkout_orders WHERE expires<=?").run(
      now() - duration,
    );
    let order = db
      .prepare(
        "SELECT id,expires FROM checkout_orders WHERE owner=? AND mode=? AND expires>?",
      )
      .get(owner, mode, now());
    if (!order) {
      order = {
        id: crypto.randomUUID(),
        expires: Math.ceil(now() / 1000) * 1000 + 3600000,
      };
      db.prepare("INSERT INTO checkout_orders VALUES(?,?,?,?)").run(
        order.id,
        owner,
        mode,
        order.expires,
      );
    }
    const id = String(order.id);
    const response = await fetch(
      "https://api.stripe.com/v1/checkout/sessions",
      {
        method: "POST",
        redirect: "error",
        signal: AbortSignal.timeout(9000),
        headers: { Authorization: "Bearer " + key, "Idempotency-Key": id },
        body: new URLSearchParams({
          mode: "payment",
          success_url: origin + "/?checkout=return",
          cancel_url: origin + "/",
          expires_at: String(Number(order.expires) / 1000),
          "payment_method_types[0]": "card",
          "payment_intent_data[metadata][futureme_order]": id,
          "line_items[0][price_data][currency]": "bdt",
          "line_items[0][price_data][unit_amount]": String(amount),
          "line_items[0][price_data][product_data][name]":
            "FutureMe Plus · 30 days",
          "line_items[0][quantity]": "1",
        }),
      },
    );
    if (!response.ok) throw Error("Checkout unavailable");
    const result = (await response.json()) as { url: string };
    if (new URL(result.url).origin !== "https://checkout.stripe.com")
      throw Error("Invalid checkout URL");
    return { url: result.url };
  }
  function receive(raw: string, header: string) {
    const parts = header.split(",").map((x) => x.trim());
    const timestamp = parts.find((x) => /^t=\d+$/.test(x))?.slice(2);
    if (!timestamp || Math.abs(Number(timestamp) * 1000 - now()) > 300000)
      return false;
    const expected = crypto
      .createHmac("sha256", secret)
      .update(timestamp + "." + raw)
      .digest();
    if (
      !parts.some(
        (p) =>
          /^v1=[0-9a-f]{64}$/.test(p) &&
          crypto.timingSafeEqual(expected, Buffer.from(p.slice(3), "hex")),
      )
    )
      return false;
    const event = JSON.parse(raw);
    if (event.livemode !== live || !Number.isSafeInteger(event.created))
      return false;
    const data = event.data?.object;
    if (!data) return false;
    if (["charge.refunded", "charge.dispute.created"].includes(event.type)) {
      if (!/^pi_\w+$/.test(data.payment_intent)) return false;
      // Retain the reversal even if delivered before the success notification.
      db.prepare(
        "INSERT INTO checkout_payments(id,mode,revoked) VALUES(?,?,1) ON CONFLICT(id) DO UPDATE SET revoked=1",
      ).run(data.payment_intent, mode);
    } else if (
      event.type === "payment_intent.succeeded" &&
      data.metadata?.futureme_order
    ) {
      if (
        data.status !== "succeeded" ||
        data.currency !== "bdt" ||
        data.amount_received !== amount ||
        !/^pi_\w+$/.test(data.id)
      )
        return false;
      db.prepare(
        "INSERT OR IGNORE INTO checkout_payments(id,mode,owner,until,revoked) SELECT ?,mode,owner,?,0 FROM checkout_orders WHERE id=? AND mode=?",
      ).run(
        data.id,
        event.created * 1000 + duration,
        data.metadata.futureme_order,
        mode,
      );
    }
    return true;
  }
  function access(owner: string) {
    return db
      .prepare(
        "SELECT until,'paid' AS kind FROM checkout_payments WHERE owner=? AND mode=? AND revoked=0 AND until>? ORDER BY until DESC LIMIT 1",
      )
      .get(owner, mode, now());
  }
  return { mode, start, receive, access };
}
