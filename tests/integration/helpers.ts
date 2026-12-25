import { NextRequest } from "next/server";
import { RoleCode } from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { createSession, SESSION_COOKIE } from "@/lib/session";

export const PASSWORD = "correct horse 1";
let passwordHash: Promise<string> | undefined;

export async function emptyDatabase() {
  const tables = await db.$queryRaw<{ name: string }[]>`
    SELECT quote_ident(tablename) AS name FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  await db.$executeRawUnsafe(`TRUNCATE ${tables.map((t) => t.name).join(",")} CASCADE`);
  await db.role.createMany({ data: Object.values(RoleCode).map((code) => ({ code })) });
}

let serial = 0;

export async function makePharmacy() {
  const n = ++serial;
  const pharmacy = await db.pharmacy.create({
    data: {
      name: `Pharmacy ${n}`, registrationNumber: `R${n}`, address: "x", phone: "0",
      branches: { create: [{ branchName: "Main", address: "x" }, { branchName: "Second", address: "x" }] },
    },
    include: { branches: { orderBy: { branchName: "asc" } } },
  });
  return { id: pharmacy.id, main: pharmacy.branches[0]!.id, second: pharmacy.branches[1]!.id };
}
export type TestPharmacy = Awaited<ReturnType<typeof makePharmacy>>;

export async function makeUser(code: RoleCode, pharmacy?: TestPharmacy, extra: { mustChangePassword?: boolean } = {}) {
  const role = await db.role.findUniqueOrThrow({ where: { code } });
  return db.user.create({
    data: {
      name: code, email: `user${++serial}@example.test`, roleId: role.id,
      passwordHash: await (passwordHash ??= hashPassword(PASSWORD)),
      mustChangePassword: false,
      pharmacyId: pharmacy?.id,
      branchId: pharmacy && code !== "OWNER" ? pharmacy.main : null,
      ...extra,
    },
  });
}

export const signIn = (userId: string) => db.$transaction((tx) => createSession(tx, userId));

type Route = (request: NextRequest, args: { params: Promise<Record<string, string>> }) => Promise<Response>;

export async function call(
  route: Route,
  options: { method?: string; token?: string; body?: unknown; params?: Record<string, string>; origin?: string | null; query?: string } = {},
) {
  const { method = "GET", token, body, params = {}, origin = "http://localhost", query = "" } = options;
  const headers = new Headers({ host: "localhost" });
  if (origin) headers.set("origin", origin);
  if (token) headers.set("cookie", `${SESSION_COOKIE}=${token}`);
  const request = new NextRequest(`http://localhost/api/test${query}`, {
    method, headers, body: body === undefined ? undefined : JSON.stringify(body),
  });
  const response = await route(request, { params: Promise.resolve(params) });
  return {
    status: response.status,
    json: await response.json(),
    cookie: /medichain_session=([^;]*)/.exec(response.headers.get("set-cookie") ?? "")?.[1],
    setCookie: response.headers.get("set-cookie"),
  };
}
