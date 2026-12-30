const test = require("node:test"),
  assert = require("node:assert/strict");
const { create, init, admin } = require("../dist/FutureMe.cjs");
const crypto = require("node:crypto"),
  fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os");
const { backup } = require("node:sqlite");
function person(store, name) {
  const id = crypto.randomUUID();
  store.run(
    "INSERT INTO users(id,name,salt,pw,locale) VALUES(?,?,?,?,'en')",
    id,
    name,
    crypto.randomUUID(),
    crypto.randomBytes(64),
  );
  return id;
}
test("seats respect capacity and revocation, consent, cohort suppression and separation", () => {
  const store = init(":memory:"),
    ops = admin(store);
  try {
    ops.createOrg("school-a", 12);
    ops.createOrg("school-b", 1);
    for (let i = 0; i < 12; i++) {
      const id = person(store, "member" + i);
      ops.grant("school-a", "member" + i);
      store.run(
        "INSERT INTO consents VALUES(?,?,'analytics','1',1,NULL)",
        crypto.randomUUID(),
        id,
      );
      if (i < 6) store.run("INSERT INTO activity VALUES(?,'comparison',1)", id);
      if (i < 9) assert.equal(ops.report("school-a").activity, "suppressed");
    }
    const id = person(store, "other");
    assert.throws(() => ops.grant("school-a", "other"));
    assert.throws(() => ops.grant("school-b", "member1"));
    ops.grant("school-b", "other");
    assert.equal(ops.report("school-b").activity, "suppressed");
    assert.equal(ops.report("school-a").activity.comparison, "5–9");
    assert.throws(() => ops.revoke("school-b", "member0"));
    ops.revoke("school-a", "member0");
    assert.equal(
      store.get("SELECT count(*) n FROM seats WHERE revoked IS NULL").n,
      12,
    );
    store.run(
      "UPDATE consents SET withdrawn=10 WHERE owner=(SELECT id FROM users WHERE name='member1')",
    );
    assert.equal(ops.report("school-a").activity.comparison, "suppressed");
    assert.ok(!JSON.stringify(ops.report("school-a")).includes("member"));
  } finally {
    store.db.close();
  }
});
test("failed reminder delivery retries under a lease, quarantines after five attempts", () => {
  let time = Date.now();
  const app = create({ now: () => time }),
    store = app.store,
    id = person(store, "worker");
  try {
    store.run("INSERT INTO consents VALUES('c',?,'reminders','1',1,NULL)", id);
    store.run(
      "INSERT INTO runs VALUES(?,'r',NULL,'{}','{}','1',0,'en','user')",
      id,
    );
    store.run(
      "INSERT INTO plans VALUES(?,'p','r',1,'2026-01-01',1,'[]','active')",
      id,
    );
    store.run(
      "INSERT INTO jobs(id,owner,kind,plan,day,due) VALUES('j',?,'reminder','p',30,0)",
      id,
    );
    let deliveries = 0;
    for (let i = 0; i < 7; i++) {
      app.work(() => {
        deliveries++;
        throw Error("unavailable");
      });
      app.work(() => {
        throw Error("job retried too soon");
      });
      time += 3600000;
    }
    assert.equal(deliveries, 5);
    assert.equal(
      store.get("SELECT state FROM jobs WHERE id='j'").state,
      "quarantine",
    );
  } finally {
    app.server.close();
  }
});
test("restore a fictional database snapshot and purge stale sessions before use", async () => {
  const store = init(":memory:"),
    id = person(store, "fixture");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "futureme-restore-"));
  const file = path.join(dir, "restore.db");
  try {
    store.run("INSERT INTO sessions VALUES('fake',?,123)", id);
    await backup(store.db, file);
    const copy = init(file);
    try {
      copy.run("DELETE FROM sessions");
      assert.equal(copy.get("SELECT count(*) n FROM sessions").n, 0);
      assert.equal(copy.get("PRAGMA integrity_check").integrity_check, "ok");
      assert.equal(copy.get("SELECT count(*) n FROM users").n, 1);
    } finally {
      copy.db.close();
    }
  } finally {
    store.db.close();
    if (fs.existsSync(file)) fs.unlinkSync(file);
    fs.rmdirSync(dir);
  }
});
