import { globSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, test } from "vitest";
import { GET as adminAudit } from "@/app/api/admin/audit-logs/route";
import { GET as auditLogs } from "@/app/api/audit-logs/route";
import { GET as getUser } from "@/app/api/users/[id]/route";
import { RoleCode } from "@/generated/prisma/enums";
import { branchForChange, tenantContext } from "@/lib/context";
import { db } from "@/lib/db";
import { can, type Permission } from "@/lib/permissions";
import { guardedRoutes } from "@/lib/route";
import { readSession } from "@/lib/session";
import { tenantDb } from "@/lib/tenant-db";
import { call, emptyDatabase, makePharmacy, makeUser, signIn, type TestPharmacy } from "./helpers";

type Route = Parameters<typeof call>[0];
type User = Awaited<ReturnType<typeof makeUser>>;
let one: TestPharmacy, two: TestPharmacy;
let ownerTwo: User, cashierOne: User;
const tokens = {} as Record<RoleCode, string>;

const routes: { name: string; method: string; handler: Route; access: Permission | "public" | "signed-in" | undefined }[] = [];
for (const file of globSync("src/app/api/**/route.ts")) {
  const exported = await import(/* @vite-ignore */ pathToFileURL(file).href);
  for (const method of ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]) {
    const handler = exported[method];
    if (handler) routes.push({ name: `${method} ${file}`, method, handler, access: guardedRoutes.get(handler) });
  }
}

beforeAll(async () => {
  await emptyDatabase();
  [one, two] = [await makePharmacy(), await makePharmacy()];
  for (const role of Object.values(RoleCode)) {
    const user = await makeUser(role, role === "SUPER_ADMIN" ? undefined : one);
    if (role === "CASHIER") cashierOne = user;
    tokens[role] = await signIn(user.id);
  }
  ownerTwo = await makeUser("OWNER", two);
});

describe("every API route", () => {
  test("was found", () => expect(routes.length).toBeGreaterThanOrEqual(7));

  test.each(routes)("$name is guarded, and only login is public", ({ access, name }) => {
    expect(access).toBeDefined();
    if (access === "public") expect(name).toMatch(/login/);
  });

  test.each(routes.filter((r) => r.access !== "public"))("$name needs a session", async ({ handler, method }) => {
    expect((await call(handler, { method })).status).toBe(401);
    expect((await call(handler, { method, token: "made-up" })).status).toBe(401);
  });

  const checks = routes.flatMap((r) =>
    r.access && r.access !== "public" && r.access !== "signed-in"
      ? Object.values(RoleCode).map((role) => ({ ...r, role, allowed: can(role, r.access as Permission) }))
      : [],
  );
  test.each(checks)("$name as $role: allowed=$allowed", async ({ handler, method, role, allowed }) => {
    const { status, json } = await call(handler, { method, token: tokens[role] });
    if (allowed) expect([401, 403]).not.toContain(status);
    else expect([status, json.error.code]).toEqual([403, "FORBIDDEN"]);
  });

  test("refusals are logged", async () => {
    const before = await db.auditLog.count({ where: { action: "ACCESS_DENIED", userId: cashierOne.id } });
    await call(auditLogs, { token: tokens.CASHIER });
    expect(await db.auditLog.count({ where: { action: "ACCESS_DENIED", userId: cashierOne.id } })).toBe(before + 1);
  });
});

describe("one pharmacy cannot reach another", () => {
  test("another pharmacy's ID gives the same 404 as an ID that does not exist", async () => {
    const get = (id: string) => call(getUser, { token: tokens.OWNER, params: { id } });
    expect((await get(cashierOne.id)).status).toBe(200);
    const other = await get(ownerTwo.id);
    expect(other.status).toBe(404);
    expect(await get(crypto.randomUUID())).toEqual(other);
    expect(await get("not-an-id")).toEqual(other);
  });

  test("the audit log shows only the owner's pharmacy; the Super Admin sees all", async () => {
    await db.auditLog.create({ data: { action: "TEST", entityType: "x", pharmacyId: two.id, userId: ownerTwo.id } });
    const seen = (r: Awaited<ReturnType<typeof call>>) => r.json.items.map((i: { action: string }) => i.action);
    expect(seen(await call(auditLogs, { token: tokens.OWNER }))).not.toContain("TEST");
    expect(seen(await call(adminAudit, { token: tokens.SUPER_ADMIN }))).toContain("TEST");
  });

  test("the data client limits reads, changes and new rows", async () => {
    const mine = tenantDb(one.id);
    expect((await mine.pharmacy.findMany()).map((p) => p.id)).toEqual([one.id]);
    // Naming the other pharmacy directly does not get around the filter.
    expect(await mine.supplier.findMany({ where: { OR: [{ pharmacyId: two.id }, {}] } })).toEqual([]);
    expect(await mine.user.count({ where: { pharmacyId: two.id } })).toBe(0);
    expect(await mine.session.count({ where: { userId: ownerTwo.id } })).toBe(0);
    expect(await mine.user.updateMany({ where: { id: ownerTwo.id }, data: { name: "x" } })).toEqual({ count: 0 });
    await expect(mine.user.update({ where: { id: ownerTwo.id }, data: { name: "x" } })).rejects.toThrow();
    await expect(mine.user.delete({ where: { id: ownerTwo.id } })).rejects.toThrow();

    const supplier = await mine.supplier.create({ data: { supplierName: "S", pharmacyId: two.id } });
    expect(supplier.pharmacyId).toBe(one.id);
    // The limit also holds inside a transaction.
    await mine.$transaction(async (tx) => expect(await tx.user.findUnique({ where: { id: ownerTwo.id } })).toBeNull());
  });
});

test("staff change only their own branch; the owner names one of theirs", async () => {
  const context = async (token: string) => tenantContext({ user: (await readSession(token))!, ip: null });
  const [cashier, owner] = [await context(tokens.CASHIER), await context(tokens.OWNER)];
  expect(await branchForChange(cashier)).toBe(one.main);
  await expect(branchForChange(cashier, one.second)).rejects.toMatchObject({ status: 403 });
  expect(await branchForChange(owner, one.second)).toBe(one.second);
  await expect(branchForChange(owner)).rejects.toMatchObject({ status: 422 });
  await expect(branchForChange(owner, two.main)).rejects.toMatchObject({ status: 404 });
});

test("audit records cannot be changed or deleted", async () => {
  await expect(db.auditLog.updateMany({ data: { action: "x" } })).rejects.toThrow(/append-only/);
  await expect(db.auditLog.deleteMany()).rejects.toThrow(/append-only/);
});
