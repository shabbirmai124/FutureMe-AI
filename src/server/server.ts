import { generate as generateReflection } from "./provider";
import { checkoutService } from "./checkout";
import http from "node:http";
import crypto from "node:crypto";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import type { AddressInfo } from "node:net";
import { Engine as E } from "../shared/engine";
import { Coach } from "../shared/coach";
import type {
  Inputs,
  Comparison,
  Review,
  Task,
  Problem,
  Intent,
} from "../shared/types";
declare const __SCHEMA__: string;
declare const __ASSETS__: Record<string, string>;
const assets = __ASSETS__;
type Body = Inputs &
  Review & {
    name: string;
    password: string;
    locale: string;
    scope: string;
    grant: boolean;
    kind: string;
    revision: number;
    path: number;
    goal: string;
    intent: Intent;
    start: string;
    tasks: Task[];
    checks?: Review[];
  };
interface User {
  id: string;
  pw: Uint8Array;
  name: string;
  salt: string;
  locale: string;
  zone: string;
  deleting: number;
}
interface Job {
  id: string;
  attempts: number;
  owner: string;
  kind: string;
  plan: string;
  day: number;
}
interface StoredRun {
  id: string;
  inputs: string;
  result: string;
}
interface StoredPlan {
  id: string;
  tasks: string;
  revision: number;
  run: string;
}
type Subscription = { at: number; until: number; kind: string };
const { valid, integer } = E,
  uuid = crypto.randomUUID;
const minute = 60000,
  day = 1440 * minute;
const digest = (s: string) =>
  crypto.createHash("sha256").update(s).digest("hex");
const secret = () => crypto.randomBytes(32).toString("hex");
const derive = (p: string, s: string) =>
  new Promise<Buffer>((resolve, reject) =>
    crypto.scrypt(
      p,
      s,
      64,
      { N: 131072, r: 8, p: 1, maxmem: 180 * 1024 * 1024 },
      (err, key) => (err ? reject(err) : resolve(key)),
    ),
  );
function fail(status: number, code: string): never {
  throw Object.assign(new Error(code), { status, code });
}
function dateOK(v: unknown) {
  return (
    typeof v === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(v) &&
    Number.isFinite(Date.parse(v)) &&
    new Date(v).toISOString().slice(0, 10) === v
  );
}
function canonical(v: unknown, depth = 0): string {
  if (depth > 32) fail(422, "invalid");
  if (Array.isArray(v))
    return "[" + v.map((i) => canonical(i, depth + 1)).join(",") + "]";
  if (v && typeof v === "object")
    return (
      "{" +
      Object.keys(v)
        .sort()
        .map(
          (k) =>
            JSON.stringify(k) +
            ":" +
            canonical((v as Record<string, unknown>)[k], depth + 1),
        )
        .join(",") +
      "}"
    );
  return JSON.stringify(v);
}
export function init(file: string) {
  const db = new DatabaseSync(file);
  db.exec(__SCHEMA__);
  const get = <T = unknown>(q: string, ...p: SQLInputValue[]) =>
    db.prepare(q).get(...p) as T | undefined;
  const all = <T = unknown>(q: string, ...p: SQLInputValue[]) =>
    db.prepare(q).all(...p) as T[];
  const run = (q: string, ...p: SQLInputValue[]) => db.prepare(q).run(...p);
  const tx = <T>(fn: () => T) => {
    db.exec("BEGIN IMMEDIATE");
    try {
      const result = fn();
      db.exec("COMMIT");
      return result;
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  };
  return { db, get, all, run, tx };
}
export function create({
  file = ":memory:",
  sandbox = false,
  origin = "",
  stripeKey = "",
  stripeSecret = "",
  now = Date.now,
  generate = generateReflection,
} = {}) {
  if (
    origin &&
    (sandbox ||
      !origin.startsWith("https://") ||
      new URL(origin).origin !== origin)
  )
    throw Error("Require canonical HTTPS origin and disable sandbox");
  const store = init(file),
    { db, get, all, run, tx } = store;
  const stripe =
    stripeKey || stripeSecret
      ? checkoutService(db, origin, stripeKey, stripeSecret, now)
      : undefined;
  const limits = new Map<string, { n: number; until: number }>(),
    billingKey = secret();
  let working = 0;
  function limit(k: string, max: number, ttl: number) {
    let r = limits.get(k);
    if (!r || r.until <= now()) {
      r = { n: 0, until: now() + ttl };
      limits.set(k, r);
    }
    if (++r.n > max) fail(429, "slow_down");
  }
  const active = (owner: string, scope: string) =>
    !!get(
      "SELECT 1 FROM consents WHERE owner=? AND scope=? AND withdrawn IS NULL",
      owner,
      scope,
    );
  const paid = (owner: string) =>
    !!stripe?.access(owner) ||
    (!origin &&
      !!get(
        "SELECT 1 FROM subscriptions WHERE owner=? AND until>?",
        owner,
        now(),
      )) ||
    !!get("SELECT 1 FROM seats WHERE owner=? AND revoked IS NULL", owner);
  const month = () => new Date(now()).toISOString().slice(0, 7);
  const used = (owner: string) =>
    get<{ n: number }>(
      "SELECT count(*) n FROM usage WHERE owner=? AND month=?",
      owner,
      month(),
    )!.n;
  const getRun = (owner: string, id: string) => {
    const obj = get<StoredRun>(
      "SELECT * FROM runs WHERE owner=? AND id=?",
      owner,
      id,
    );
    if (!obj) fail(404, "not_found");
    return {
      ...obj,
      inputs: JSON.parse(obj.inputs) as Inputs,
      result: JSON.parse(obj.result) as Comparison,
    };
  };
  const getPlan = (owner: string, id: string) => {
    const p = get<StoredPlan>(
      "SELECT * FROM plans WHERE owner=? AND id=?",
      owner,
      id,
    );
    if (!p) fail(404, "not_found");
    return {
      ...p,
      tasks: JSON.parse(p.tasks) as Task[],
      checks: all(
        "SELECT day,cash,minutes,note,choice FROM checkpoints WHERE owner=? AND plan=? ORDER BY day",
        owner,
        id,
      ),
    };
  };
  const jobs = (owner: string, plan: string, start: string, months: number) => {
    for (const d of [30, 60, 90])
      if (d <= months * 30)
        run(
          "INSERT OR IGNORE INTO jobs(id,owner,kind,plan,day,due) VALUES(?,?,'reminder',?,?,?)",
          uuid(),
          owner,
          plan,
          d,
          Date.parse(start) + (d - 1) * day + 3 * 3600000,
        );
  };
  function writeReview(
    owner: string,
    id: string,
    check: Review,
    months: number,
  ) {
    valid(check && typeof check === "object");
    const { day: d, cash, minutes, note, choice } = check;
    valid(
      [30, 60, 90].includes(d) &&
        typeof note === "string" &&
        note.length <= 800 &&
        ["continue", "switch", "stop"].includes(choice),
    );
    integer(cash, -1e11, 1e11, "cash");
    integer(minutes, 0, d * 1440, "minutes");
    if (d > months * 30) fail(422, "horizon");
    run(
      "INSERT OR REPLACE INTO checkpoints VALUES(?,?,?,?,?,?,?)",
      owner,
      id,
      d,
      cash,
      minutes,
      note,
      choice,
    );
    const latest = get<Review>(
      "SELECT day,choice FROM checkpoints WHERE owner=? AND plan=? ORDER BY day DESC LIMIT 1",
      owner,
      id,
    )!;
    const state =
      latest.choice === "continue"
        ? latest.day === 90
          ? "complete"
          : "active"
        : latest.choice;
    run(
      "UPDATE jobs SET state='done' WHERE owner=? AND plan=? AND day=?",
      owner,
      id,
      d,
    );
    if (state !== "active")
      run(
        "UPDATE jobs SET state='paused' WHERE owner=? AND plan=? AND state IN ('pending','delivered','leased')",
        owner,
        id,
      );
    else if (active(owner, "reminders"))
      run(
        "UPDATE jobs SET state='pending' WHERE owner=? AND plan=? AND state='paused'",
        owner,
        id,
      );
    run("UPDATE plans SET state=? WHERE owner=? AND id=?", state, owner, id);
  }
  const audit = (owner: string, event: string) =>
    run("INSERT INTO audit VALUES(?,?,?,?)", uuid(), owner, event, now());
  function work(
    deliver: (job: {
      id: string;
      owner: string;
      kind: string;
    }) => void = () => {},
  ) {
    run("DELETE FROM sessions WHERE expires<=?", now());
    run("DELETE FROM retries WHERE expires<=?", now());
    run("DELETE FROM audit WHERE at<?", now() - 14 * day);
    for (const [k, v] of limits) if (v.until <= now()) limits.delete(k);
    const queue = all<{ id: string }>(
      "SELECT id FROM jobs WHERE state IN ('pending','leased') AND due<=? AND lease<=? ORDER BY kind,due LIMIT 50",
      now(),
      now(),
    );
    for (const { id } of queue) {
      const job = tx(() =>
        get<Job>(
          "UPDATE jobs SET state='leased',lease=? WHERE id=? AND state IN ('pending','leased') AND lease<=? RETURNING *",
          now() + minute,
          id,
          now(),
        ),
      );
      if (!job) continue;
      try {
        tx(() => {
          const u = get<User>("SELECT * FROM users WHERE id=?", job.owner);
          if (!u) return;
          if (job.kind === "delete" && u.deleting) {
            run("DELETE FROM users WHERE id=?", u.id);
            return;
          }
          const enabled =
            !u.deleting &&
            active(u.id, "reminders") &&
            get(
              "SELECT 1 FROM plans WHERE owner=? AND id=? AND state='active'",
              u.id,
              job.plan,
            ) &&
            !get(
              "SELECT 1 FROM checkpoints WHERE owner=? AND plan=? AND day=?",
              u.id,
              job.plan,
              job.day,
            );
          if (enabled) deliver({ id, owner: u.id, kind: "review" });
          run(
            "UPDATE jobs SET state=?,lease=0 WHERE id=?",
            enabled ? "delivered" : "paused",
            id,
          );
        });
      } catch {
        run(
          "UPDATE jobs SET attempts=attempts+1,state=?,lease=0,due=? WHERE id=?",
          job.attempts >= 4 ? "quarantine" : "pending",
          now() + minute * 2 ** job.attempts,
          id,
        );
      }
    }
  }
  function payment(payload: string, signature: string) {
    if (!sandbox) fail(404, "not_found");
    const proof = crypto
      .createHmac("sha256", billingKey)
      .update(payload)
      .digest();
    if (
      !/^[0-9a-f]{64}$/.test(signature) ||
      !crypto.timingSafeEqual(proof, Buffer.from(signature, "hex"))
    )
      fail(403, "invalid_event");
    const event = JSON.parse(payload);
    valid(
      ["paid", "refund", "cancel"].includes(event.kind) &&
        event.amount === 299 &&
        event.currency === "BDT",
    );
    return tx(() => {
      const { id, owner, kind, at, until } = event;
      if (get("SELECT id FROM receipts WHERE id=?", id))
        return { duplicate: true };
      const prior = get<Subscription>(
        "SELECT * FROM subscriptions WHERE owner=?",
        owner,
      );
      run(
        "INSERT INTO receipts VALUES(?,?,?,?,?,?)",
        id,
        owner,
        kind,
        at,
        299,
        "BDT",
      );
      if (!prior || prior.at <= at) {
        const end =
          kind === "paid" ? until : kind === "refund" ? at : prior?.until || at;
        run(
          "INSERT OR REPLACE INTO subscriptions VALUES(?,?,?,?)",
          owner,
          end,
          kind,
          at,
        );
      }
      return { id, kind };
    });
  }
  const timer = setInterval(() => {
    try {
      work();
    } catch {
      console.error("Worker cycle failed. Will retry.");
    }
  }, 15000);
  timer.unref();
  const server = http.createServer(async (req, res) => {
    const requestId = uuid(),
      method = req.method,
      url = (req.url || "/").split("?")[0];
    const send = (body: unknown, status = 200, headers = {}) => {
      res.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8",
        ...headers,
      });
      res.end(JSON.stringify(body));
    };
    res.setHeader("X-Request-Id", requestId);
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'self'",
    );
    try {
      if (origin)
        res.setHeader("Strict-Transport-Security", "max-age=31536000");
      const host = origin
        ? new URL(origin).host
        : "127.0.0.1:" + (server.address() as AddressInfo).port;
      if (
        req.headers.host !== host ||
        (req.headers.origin &&
          req.headers.origin !== (origin || "http://" + host))
      )
        fail(403, "origin");
      if (method === "GET" && url === "/healthz") {
        get("SELECT 1 FROM users LIMIT 1");
        return send({ ok: true });
      }
      const webhook = method === "POST" && url === "/v1/stripe/webhook";
      if (!url.startsWith("/v1/")) {
        const name = url === "/" ? "index.html" : url.slice(1);
        const allowed: Record<string, string> = {
          "index.html": "text/html",
          "app.js": "text/javascript",
          "style.css": "text/css",
          "pilot.css": "text/css",
          "mark.svg": "image/svg+xml",
        };
        if (method !== "GET" || !Object.hasOwn(allowed, name))
          fail(404, "not_found");
        const data = assets[name];
        res.writeHead(200, {
          "Content-Type": allowed[name] + "; charset=utf-8",
        });
        return res.end(data);
      }
      let body = {} as Body,
        raw = "";
      if (method !== "GET") {
        if (
          req.headers["content-type"]?.split(";")[0] !== "application/json" ||
          (!webhook && req.headers["x-futureme"] !== "1")
        )
          fail(403, "origin");
        // Limit encoded bytes, not JavaScript UTF-16 code units. Leave the
        // stream intact on early exit so the client receives a JSON 413.
        const MAX_BODY_BYTES = 60_000;
        const rejectLargeBody = () => {
          res.setHeader("Connection", "close");
          req.resume();
          fail(413, "too_large");
        };
        if (Number(req.headers["content-length"]) > MAX_BODY_BYTES)
          rejectLargeBody();
        const chunks: Buffer[] = [];
        let bytes = 0;
        for await (const chunk of req.iterator({ destroyOnReturn: false })) {
          const data = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
          bytes += data.length;
          if (bytes > MAX_BODY_BYTES) rejectLargeBody();
          chunks.push(data);
        }
        try {
          raw = new TextDecoder("utf-8", { fatal: true }).decode(
            Buffer.concat(chunks),
          );
          body = JSON.parse(raw);
        } catch {
          fail(422, "invalid");
        }
        valid(body && typeof body === "object" && !Array.isArray(body));
      }
      if (webhook) {
        if (
          !stripe ||
          !stripe.receive(raw, String(req.headers["stripe-signature"] || ""))
        )
          fail(400, "invalid");
        return send({ received: true });
      }
      const route = method + " " + url,
        hash = digest(
          req.headers.cookie?.match(
            /(?:^|;\s*)fm=([0-9a-f]{64})(?:;|$)/,
          )?.[1] || "",
        );
      const user = get<User>(
        "SELECT u.* FROM users u JOIN sessions s ON u.id=s.owner WHERE s.hash=? AND s.expires>? AND u.deleting=0",
        hash,
        now(),
      );
      const cookie = (value: string, seconds: number) =>
        res.setHeader(
          "Set-Cookie",
          "fm=" +
            value +
            "; HttpOnly; SameSite=Strict; Path=/; Max-Age=" +
            seconds +
            (origin ? "; Secure" : ""),
        );
      if (["POST /v1/login", "POST /v1/register"].includes(route)) {
        limit("auth", 24, minute);
        const { name, password } = body;
        valid(
          typeof name === "string" &&
            /^[a-zA-Z0-9_.-]{3,40}$/.test(name) &&
            typeof password === "string" &&
            password.length >= 12 &&
            password.length <= 128,
          "credentials",
        );
        if (working >= 2) fail(429, "slow_down");
        const handle = name.toLowerCase(),
          known = get<User>("SELECT * FROM users WHERE name=?", handle),
          salt = known?.salt || secret();
        working++;
        let pw;
        try {
          pw = await derive(password, salt);
        } finally {
          working--;
        }
        const token = secret(),
          owner = known?.id || uuid();
        tx(() => {
          if (url.endsWith("register")) {
            if (get("SELECT 1 FROM users WHERE name=?", handle))
              fail(409, "taken");
            run(
              "INSERT INTO users(id,name,salt,pw,locale) VALUES(?,?,?,?,?)",
              owner,
              handle,
              salt,
              pw,
              body.locale === "bn" ? "bn" : "en",
            );
          } else if (
            !known ||
            !crypto.timingSafeEqual(known.pw, pw) ||
            !get("SELECT id FROM users WHERE id=? AND deleting=0", owner)
          )
            fail(401, "credentials");
          run("DELETE FROM sessions WHERE hash=?", hash);
          run(
            "INSERT INTO sessions VALUES(?,?,?)",
            digest(token),
            owner,
            now() + 3600000,
          );
          audit(owner, "signin");
        });
        cookie(token, 3600);
        return send({ ok: true });
      }
      if (route === "GET /v1/me" && !user)
        return send({ guest: true, sandbox });
      if (!user) fail(401, "signin");
      // The cookie is shared by tabs. Reject a stale tab before applying a change.
      const expectedAccount = req.headers["x-active-account"];
      if (expectedAccount !== undefined && expectedAccount !== user.name)
        fail(409, "account_changed");
      const owner = user.id;
      const runs = () =>
        all<{ id: string }>(
          "SELECT id,parent,created,version,locale,source FROM runs WHERE owner=? ORDER BY created DESC,rowid DESC",
          owner,
        );
      const plans = () =>
        all<{ id: string }>(
          "SELECT id,run,path,start,revision,state FROM plans WHERE owner=? ORDER BY rowid DESC",
          owner,
        );
      const account = () => ({
        name: user.name,
        locale: user.locale,
        zone: user.zone,
        plus: paid(owner),
        ai: active(owner, "ai"),
        reminders: active(owner, "reminders"),
        analytics: active(owner, "analytics"),
        used: used(owner),
        sandbox,
        available: !!process.env.OPENAI_API_KEY && !!process.env.OPENAI_MODEL,
        checkout: stripe?.mode,
        subscription: origin
          ? stripe?.access(owner)
          : get("SELECT until,kind FROM subscriptions WHERE owner=?", owner),
        receipts: all(
          "SELECT id,kind,at,amount,currency FROM receipts WHERE owner=? ORDER BY at DESC",
          owner,
        ),
        runs: runs(),
        plans: plans(),
        alerts: all(
          "SELECT plan,day FROM jobs WHERE owner=? AND state='delivered'",
          owner,
        ),
      });
      if (route === "GET /v1/me") return send(account());
      if (route === "POST /v1/logout") {
        run("DELETE FROM sessions WHERE hash=?", hash);
        cookie("", 0);
        return send({ ok: true });
      }
      if (route === "GET /v1/export") {
        return send(
          {
            ...account(),
            runs: runs().map((r) => getRun(owner, r.id)),
            plans: plans().map((p) => getPlan(owner, p.id)),
            consents: all(
              "SELECT scope,version,granted,withdrawn FROM consents WHERE owner=?",
              owner,
            ),
            usage: all(
              "SELECT month,model,version,at FROM usage WHERE owner=?",
              owner,
            ),
            activity: all("SELECT kind,at FROM activity WHERE owner=?", owner),
            audit: all("SELECT event,at FROM audit WHERE owner=?", owner),
          },
          200,
          {
            "Content-Disposition": 'attachment; filename="futureme-data.json"',
          },
        );
      }
      if (route === "DELETE /v1/me") {
        limit("delete", 4, minute);
        valid(typeof body.password === "string" && body.password.length <= 128);
        if (
          !crypto.timingSafeEqual(
            user.pw,
            await derive(body.password, user.salt),
          )
        )
          fail(401, "credentials");
        tx(() => {
          if (
            !get(
              "SELECT 1 FROM sessions WHERE hash=? AND expires>?",
              hash,
              now(),
            )
          )
            fail(401, "signin");
          run("UPDATE users SET deleting=1 WHERE id=?", owner);
          run("DELETE FROM sessions WHERE owner=?", owner);
          run("DELETE FROM jobs WHERE owner=?", owner);
          run(
            "INSERT INTO jobs(id,owner,kind,due) VALUES(?,?,'delete',?)",
            uuid(),
            owner,
            now(),
          );
        });
        cookie("", 0);
        return send({ accepted: true }, 202);
      }
      if (route === "POST /v1/consent") {
        const { scope, grant } = body;
        valid(
          ["reminders", "ai", "analytics"].includes(scope) &&
            typeof grant === "boolean",
        );
        tx(() => {
          run(
            "UPDATE consents SET withdrawn=? WHERE owner=? AND scope=? AND withdrawn IS NULL",
            now(),
            owner,
            scope,
          );
          if (grant)
            run(
              "INSERT INTO consents VALUES(?,?,?,'1',?,NULL)",
              uuid(),
              owner,
              scope,
              now(),
            );
          if (scope === "reminders") {
            if (grant)
              run(
                "UPDATE jobs SET state='pending' WHERE owner=? AND state='paused' AND plan IN (SELECT id FROM plans WHERE state='active')",
                owner,
              );
            else
              run(
                "UPDATE jobs SET state='paused' WHERE owner=? AND kind='reminder' AND state IN ('pending','delivered','leased')",
                owner,
              );
          }
          if (scope === "analytics" && !grant)
            run("DELETE FROM activity WHERE owner=?", owner);
        });
        return send(account());
      }
      if (route === "POST /v1/checkout") {
        if (!stripe || paid(owner)) fail(409, "unavailable");
        limit("checkout:" + owner, 5, minute);
        try {
          return send(await stripe.start(owner));
        } catch {
          fail(503, "unavailable");
        }
      }
      if (route === "POST /v1/billing") {
        if (!sandbox) fail(403, "unavailable");
        const { kind } = body,
          sub = get<Subscription>(
            "SELECT * FROM subscriptions WHERE owner=?",
            owner,
          );
        if (
          (kind === "paid" && (sub?.until ?? 0) > now()) ||
          (kind !== "paid" && (!sub || sub.until <= now())) ||
          (kind === "cancel" && sub?.kind === "cancel")
        )
          fail(409, "state");
        const event = JSON.stringify({
          kind,
          owner,
          amount: 299,
          currency: "BDT",
          at: now(),
          id: uuid(),
          until: now() + 30 * day,
        });
        payment(
          event,
          crypto.createHmac("sha256", billingKey).update(event).digest("hex"),
        );
        return send(account());
      }
      const mark = (kind: string) => {
        if (active(owner, "analytics"))
          run(
            "INSERT OR IGNORE INTO activity VALUES(?,?,?)",
            owner,
            kind,
            now(),
          );
      };
      if (route === "GET /v1/runs") return send(runs());
      if (route === "POST /v1/runs") {
        const key = String(req.headers["idempotency-key"] || ""),
          parent = String(req.headers["x-parent"] || "") || null,
          locale = req.headers["x-locale"] === "bn" ? "bn" : "en",
          source = req.headers["x-source"] === "example" ? "example" : "user";
        valid(
          /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(key || ""),
          "key",
        );
        const fingerprint = digest(canonical({ body, parent, locale, source }));
        const id = tx(() => {
          const old = get<{ fingerprint: string; run: string }>(
            "SELECT * FROM retries WHERE owner=? AND route=? AND key=? AND expires>?",
            owner,
            route,
            key,
            now(),
          );
          if (old) {
            if (old.fingerprint !== fingerprint) fail(409, "retry_conflict");
            return old.run;
          }
          if (parent) getRun(owner, parent);
          const result = E.compare(body);
          if (!paid(owner) && get("SELECT 1 FROM runs WHERE owner=?", owner))
            fail(429, "plus");
          const id = uuid();
          run(
            "INSERT INTO runs VALUES(?,?,?,?,?,?,?,?,?)",
            owner,
            id,
            parent,
            JSON.stringify(body),
            JSON.stringify(result),
            E.version,
            now(),
            locale,
            source,
          );
          run(
            "INSERT OR REPLACE INTO retries VALUES(?,?,?,?,?,?)",
            owner,
            route,
            key,
            fingerprint,
            id,
            now() + day,
          );
          mark("comparison");
          return id;
        });
        return send(getRun(owner, id), 201, { Location: "/v1/runs/" + id });
      }
      const match =
        /^\/v1\/(runs|plans)\/([a-f0-9-]+)(?:\/(plans|checkpoints|reflections|download))?$/.exec(
          url,
        );
      if (!match) fail(404, "not_found");
      const [, type, id, sub] = match;
      if (type === "runs") {
        const snapshot = getRun(owner, id);
        if (method === "GET" && !sub) return send(snapshot);
        if (method === "GET" && sub === "download") {
          if (!paid(owner)) fail(429, "plus");
          const csv = ["month,case,path,income,cost,cash,difference"];
          for (const c of ["expected", "downside"] as const)
            snapshot.result[c].forEach((a, i) =>
              a.rows.forEach((r) =>
                csv.push(
                  [r.m, c, "ABC"[i], r.income, r.cost, r.cash, r.delta].join(
                    ",",
                  ),
                ),
              ),
            );
          res.writeHead(200, {
            "Content-Type": "text/csv",
            "Content-Disposition": 'attachment; filename="comparison.csv"',
          });
          return res.end(csv.join("\r\n"));
        }
        if (method === "POST" && sub === "plans") {
          const { path, start, tasks, checks = [] } = body;
          valid(
            Array.isArray(checks) &&
              checks.length <= 3 &&
              new Set(checks.map((x) => x?.day)).size === checks.length,
          );
          integer(path, 0, 2, "path");
          valid(dateOK(start), "start");
          E.validateTasks(tasks, snapshot.inputs.weekly);
          if (
            get(
              "SELECT 1 FROM plans WHERE owner=? AND run=? AND path=?",
              owner,
              id,
              path,
            )
          )
            fail(409, "plan_exists");
          const pid = uuid();
          tx(() => {
            run(
              "INSERT INTO plans VALUES(?,?,?,?,?,1,?,'active')",
              owner,
              pid,
              id,
              path,
              start,
              JSON.stringify(tasks),
            );
            jobs(owner, pid, start, snapshot.inputs.months);
            for (const check of checks)
              writeReview(owner, pid, check, snapshot.inputs.months);
            if (checks.length) mark("review");
            mark("plan");
          });
          return send(getPlan(owner, pid), 201);
        }
        if (method === "POST" && sub === "reflections") {
          if (!active(owner, "ai")) fail(403, "consent");
          if (!paid(owner) || used(owner) >= 20) fail(429, "plus");
          const { path, goal, locale, intent } = body;
          integer(path, 0, 2, "path");
          valid(
            ["en", "bn"].includes(locale) &&
              typeof goal === "string" &&
              goal.length <= 100 &&
              ["risk", "start", "evidence"].includes(intent),
          );
          const data = Coach.context(snapshot, path, goal, locale, intent);
          if (
            generate === generateReflection &&
            (!process.env.OPENAI_API_KEY || !process.env.OPENAI_MODEL)
          )
            return send({ fallback: true });
          run(
            "INSERT INTO usage VALUES(?,?,?,?,?,?)",
            uuid(),
            owner,
            month(),
            process.env.OPENAI_MODEL || "test",
            Coach.version,
            now(),
          );
          try {
            const answer = await generate(data);
            if (
              !get(
                "SELECT 1 FROM sessions WHERE hash=? AND expires>?",
                hash,
                now(),
              ) ||
              !active(owner, "ai") ||
              !paid(owner)
            )
              return send({ fallback: true });
            return send({ answer: Coach.validate(answer, data) });
          } catch {
            return send({ fallback: true });
          }
        }
      } else {
        const plan = getPlan(owner, id);
        if (method === "GET" && !sub) return send(plan);
        if (method === "PATCH" && !sub) {
          if (body.revision !== plan.revision) fail(409, "revision");
          E.validateTasks(body.tasks, getRun(owner, plan.run).inputs.weekly);
          if (
            run(
              "UPDATE plans SET tasks=?,revision=revision+1 WHERE owner=? AND id=? AND revision=?",
              JSON.stringify(body.tasks),
              owner,
              id,
              body.revision,
            ).changes !== 1
          )
            fail(409, "revision");
          return send(getPlan(owner, id));
        }
        if (method === "POST" && sub === "checkpoints") {
          if (body.revision !== plan.revision) fail(409, "revision");
          tx(() => {
            const updated = run(
              "UPDATE plans SET revision=revision+1 WHERE owner=? AND id=? AND revision=?",
              owner,
              id,
              body.revision,
            );
            if (updated.changes !== 1) fail(409, "revision");
            writeReview(owner, id, body, getRun(owner, plan.run).inputs.months);
            mark("review");
          });
          return send(getPlan(owner, id), 201);
        }
      }
      fail(404, "not_found");
    } catch (cause) {
      const e = cause as Problem;
      send(
        {
          code: e.code && e.status ? e.code : "internal",
          field: e.status === 422 ? e.field : undefined,
          requestId,
        },
        e.status || 500,
      );
    }
  });
  server.on("close", () => {
    clearInterval(timer);
    db.close();
  });
  return {
    server,
    work,
    store,
    payment,
    signForTest: (payload: string) =>
      crypto.createHmac("sha256", billingKey).update(payload).digest("hex"),
  };
}
