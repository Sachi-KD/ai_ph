import { beforeEach, describe, expect, test } from "vitest";
import { POST as changePassword } from "@/app/api/auth/change-password/route";
import { POST as login } from "@/app/api/auth/login/route";
import { POST as logout } from "@/app/api/auth/logout/route";
import { GET as me } from "@/app/api/auth/me/route";
import { GET as auditLogs } from "@/app/api/audit-logs/route";
import { db } from "@/lib/db";
import { call, emptyDatabase, makePharmacy, makeUser, PASSWORD, signIn, type TestPharmacy } from "./helpers";

let pharmacy: TestPharmacy;
beforeEach(async () => {
  await emptyDatabase();
  pharmacy = await makePharmacy();
});

const attempt = (email: string, password: string) =>
  call(login, { method: "POST", body: { email, password } });
const actions = async () => (await db.auditLog.findMany({ orderBy: { createdAt: "asc" } })).map((a) => a.action);
const minutesAgo = (n: number) => new Date(Date.now() - n * 60_000);

describe("signing in", () => {
  test("works, ignores letter case in the email, and stores only a hash of the token", async () => {
    const user = await makeUser("CASHIER", pharmacy);
    const result = await attempt(user.email.toUpperCase(), PASSWORD);
    expect(result.status).toBe(200);
    expect(result.setCookie).toMatch(/HttpOnly/i);
    expect(result.setCookie).toMatch(/SameSite=lax/i);
    const session = await db.session.findFirstOrThrow();
    expect(session.tokenHash).not.toBe(result.cookie);
    const who = await call(me, { token: result.cookie });
    expect(who.json).toMatchObject({ role: "CASHIER", pharmacy: { id: pharmacy.id }, branch: { id: pharmacy.main } });
    expect(JSON.stringify(who.json)).not.toContain("argon2");
    expect(await actions()).toEqual(["LOGIN"]);
  });

  test("gives the same answer for a wrong password and an unknown email", async () => {
    const user = await makeUser("CASHIER", pharmacy);
    const wrong = await attempt(user.email, "nope");
    const unknown = await attempt("nobody@example.test", "nope");
    expect(wrong.status).toBe(401);
    expect(unknown).toMatchObject({ status: 401, json: wrong.json });
  });

  test("locks after five failures, refuses the right password, and opens after 15 minutes", async () => {
    const user = await makeUser("CASHIER", pharmacy);
    for (let i = 0; i < 4; i++) expect((await attempt(user.email, "nope")).status).toBe(401);
    expect((await attempt(user.email, "nope")).status).toBe(423);
    expect((await attempt(user.email, PASSWORD)).status).toBe(423);
    expect(await actions()).toContain("ACCOUNT_LOCKED");

    const { lockedUntil } = await db.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(Math.round((lockedUntil!.getTime() - Date.now()) / 60_000)).toBe(15);
    await db.user.update({ where: { id: user.id }, data: { lockedUntil: minutesAgo(0) } });
    expect((await attempt(user.email, PASSWORD)).status).toBe(200);
  });

  test("a success resets the count", async () => {
    const user = await makeUser("CASHIER", pharmacy);
    for (let i = 0; i < 4; i++) await attempt(user.email, "nope");
    await attempt(user.email, PASSWORD);
    expect((await attempt(user.email, "nope")).status).toBe(401);
  });

  test("simultaneous guesses cannot pass the limit", async () => {
    const user = await makeUser("CASHIER", pharmacy);
    const results = await Promise.all(Array.from({ length: 8 }, () => attempt(user.email, "nope")));
    expect(results.filter((r) => r.status === 401)).toHaveLength(4);
    expect(results.filter((r) => r.status === 423)).toHaveLength(4);
  });

  test("refuses inactive users, pharmacies and branches", async () => {
    const user = await makeUser("CASHIER", pharmacy);
    await db.user.update({ where: { id: user.id }, data: { status: "INACTIVE" } });
    expect((await attempt(user.email, PASSWORD)).status).toBe(403);
    await db.user.update({ where: { id: user.id }, data: { status: "ACTIVE" } });
    await db.pharmacyBranch.update({ where: { id: pharmacy.main }, data: { status: "INACTIVE" } });
    expect((await attempt(user.email, PASSWORD)).status).toBe(403);
    await db.pharmacyBranch.update({ where: { id: pharmacy.main }, data: { status: "ACTIVE" } });
    await db.pharmacy.update({ where: { id: pharmacy.id }, data: { status: "INACTIVE" } });
    expect((await attempt(user.email, PASSWORD)).status).toBe(403);
  });

  test("refuses requests from another website or without an origin", async () => {
    const user = await makeUser("CASHIER", pharmacy);
    const body = { email: user.email, password: PASSWORD };
    for (const origin of ["https://evil.example", "null", null]) {
      expect((await call(login, { method: "POST", body, origin })).status).toBe(403);
    }
  });

  test("rejects malformed input", async () => {
    expect((await call(login, { method: "POST" })).status).toBe(422);
    expect((await call(login, { method: "POST", body: { email: 1 } })).status).toBe(422);
  });
});

describe("sessions", () => {
  test.each([
    ["30 minutes idle", { lastSeenAt: minutesAgo(30) }, 401],
    ["29 minutes idle", { lastSeenAt: minutesAgo(29) }, 200],
    ["12 hours in total", { expiresAt: minutesAgo(0) }, 401],
  ])("%s", async (_name, data, status) => {
    const user = await makeUser("OWNER", pharmacy);
    const token = await signIn(user.id);
    await db.session.updateMany({ data });
    expect((await call(me, { token })).status).toBe(status);
    if (status === 200) {
      const { lastSeenAt } = await db.session.findFirstOrThrow();
      expect(Date.now() - lastSeenAt.getTime()).toBeLessThan(5_000);
    }
  });

  test("deactivating a user ends the session at once", async () => {
    const user = await makeUser("OWNER", pharmacy);
    const token = await signIn(user.id);
    await db.user.update({ where: { id: user.id }, data: { status: "INACTIVE" } });
    expect((await call(me, { token })).status).toBe(401);
  });

  test("signing out ends the session", async () => {
    const user = await makeUser("OWNER", pharmacy);
    const token = await signIn(user.id);
    expect((await call(logout, { method: "POST", token })).status).toBe(200);
    expect((await call(me, { token })).status).toBe(401);
  });
});

describe("changing a password", () => {
  test("a temporary password blocks everything else until changed, and ends other sessions", async () => {
    const user = await makeUser("OWNER", pharmacy, { mustChangePassword: true });
    const [token, other] = [await signIn(user.id), await signIn(user.id)];
    expect((await call(auditLogs, { token })).json.error.code).toBe("PASSWORD_CHANGE_REQUIRED");

    const change = (currentPassword: string, newPassword: string) =>
      call(changePassword, { method: "POST", token, body: { currentPassword, newPassword } });
    expect((await change("wrong", "a new password")).json.error.code).toBe("WRONG_PASSWORD");
    expect((await change(PASSWORD, PASSWORD)).json.error.code).toBe("SAME_PASSWORD");
    expect((await change(PASSWORD, "short")).json.error.details.fields.newPassword).toHaveLength(1);

    const done = await change(PASSWORD, "a new password");
    expect(done.status).toBe(200);
    expect((await call(me, { token: other })).status).toBe(401);
    expect((await call(me, { token })).status).toBe(401);
    expect((await call(auditLogs, { token: done.cookie })).status).toBe(200);
    expect((await attempt(user.email, "a new password")).status).toBe(200);
    expect(JSON.stringify(await db.auditLog.findMany())).not.toContain("a new password");
  });
});
