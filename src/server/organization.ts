import crypto from "node:crypto";
import type { init } from "./server";
function reject(status: number, code: string): never {
  throw Object.assign(new Error(code), { code, status });
}
export const admin = (db: ReturnType<typeof init>, now = Date.now) => {
  const { run, get, tx } = db;
  function createOrg(name: string, capacity: number) {
    if (
      !/^[a-z0-9-]{3,40}$/.test(name) ||
      !Number.isSafeInteger(capacity) ||
      capacity < 1 ||
      capacity > 10000
    )
      reject(422, "organization");
    const id = crypto.randomUUID();
    run("INSERT INTO organizations VALUES(?,?,?)", id, name, capacity);
    return { name, capacity };
  }
  function org(name: string) {
    const row = get<{ id: string; capacity: number }>(
      "SELECT * FROM organizations WHERE name=?",
      name,
    );
    if (!row) reject(404, "organization");
    return row;
  }
  function grant(name: string, handle: string) {
    return tx(() => {
      const o = org(name),
        user = get<{ id: string }>(
          "SELECT id FROM users WHERE name=? AND deleting=0",
          handle,
        );
      if (!user) reject(404, "account");
      const occupied = get<{ n: number }>(
        "SELECT count(*) n FROM seats WHERE org=? AND revoked IS NULL",
        o.id,
      )!.n;
      if (occupied >= o.capacity) reject(409, "capacity");
      if (get("SELECT 1 FROM seats WHERE owner=? AND revoked IS NULL", user.id))
        reject(409, "assigned");
      run("INSERT OR REPLACE INTO seats VALUES(?,?,NULL)", o.id, user.id);
      run(
        "INSERT INTO audit VALUES(?,?,'operator-seat-grant',?)",
        crypto.randomUUID(),
        user.id,
        now(),
      );
      return { assigned: true };
    });
  }
  function revoke(name: string, handle: string) {
    return tx(() => {
      const o = org(name),
        seat = get<{ owner: string }>(
          "UPDATE seats SET revoked=? WHERE org=? AND owner=(SELECT id FROM users WHERE name=?) AND revoked IS NULL RETURNING owner",
          now(),
          o.id,
          handle,
        );
      if (!seat) reject(404, "seat");
      run(
        "INSERT INTO audit VALUES(?,?,'operator-seat-revoke',?)",
        crypto.randomUUID(),
        seat.owner,
        now(),
      );
      return { revoked: true };
    });
  }
  function report(name: string) {
    const o = org(name);
    const occupied = get<{ n: number }>(
      "SELECT count(*) n FROM seats WHERE org=? AND revoked IS NULL",
      o.id,
    )!.n;
    // No free-form filters. Only members with live consent contribute to activity.
    const cohorts =
      " FROM seats s JOIN consents c ON c.owner=s.owner AND c.scope='analytics' AND c.withdrawn IS NULL WHERE s.org=? AND s.revoked IS NULL";
    const size = get<{ n: number }>("SELECT count(*) n" + cohorts, o.id)!.n;
    const result = {
      organization: name,
      capacity: o.capacity,
      occupied,
      activity: "suppressed",
    };
    if (size < 10) return result;
    const values: Record<string, string> = {};
    for (const key of ["comparison", "plan", "review"]) {
      const count = get<{ n: number }>(
        "SELECT count(*) n" +
          cohorts +
          " AND EXISTS(SELECT 1 FROM activity a WHERE a.owner=s.owner AND a.kind=?)",
        o.id,
        key,
      )!.n;
      values[key] =
        count < 5 || size - count < 5
          ? "suppressed"
          : Math.floor(count / 5) * 5 + "–" + (Math.floor(count / 5) * 5 + 4);
    }
    return { ...result, activity: values };
  }
  return { createOrg, grant, revoke, report };
};
