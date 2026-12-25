import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { writeAudit } from "@/modules/audit/service";
import { tenantContext, type TenantContext, type UserContext } from "./context";
import { db } from "./db";
import { AppError, forbidden, notFound } from "./errors";
import { can, type Permission } from "./permissions";
import { readSession, SESSION_COOKIE, type SessionUser } from "./session";

type Schemas<B, Q, P> = { body?: z.ZodType<B>; query?: z.ZodType<Q>; params?: z.ZodType<P> };
type Input<B, Q, P> = { body: B; query: Q; params: P };
type NextArgs = { params: Promise<Record<string, string | string[] | undefined>> };

/** Handlers made here. A test checks that every API route is in it (NFR-SEC.2). */
export const guardedRoutes = new WeakMap<object, Permission | "public" | "signed-in">();

/** Login only: no session needed. */
export const publicRoute = <B, Q, P, R>(
  schemas: Schemas<B, Q, P>,
  handler: (ctx: { ip: string | null }, input: Input<B, Q, P>) => Promise<R>,
) => build("public", schemas, async (_user, ip, input) => handler({ ip }, await input()));

/** Any signed-in user, even one who must still change a temporary password. */
export const signedInRoute = <B, Q, P, R>(
  schemas: Schemas<B, Q, P>,
  handler: (ctx: UserContext, input: Input<B, Q, P>) => Promise<R>,
) => build("signed-in", schemas, async (user, ip, input) => handler({ user: user!, ip }, await input()));

/** Work inside the user's own pharmacy. */
export const tenantRoute = <B, Q, P, R>(
  permission: Permission,
  schemas: Schemas<B, Q, P>,
  handler: (ctx: TenantContext, input: Input<B, Q, P>) => Promise<R>,
) =>
  build(permission, schemas, async (user, ip, input) =>
    handler(tenantContext({ user: user!, ip }), await input()),
  );

/** Super Admin work across pharmacies. */
export const platformRoute = <B, Q, P, R>(
  permission: Permission,
  schemas: Schemas<B, Q, P>,
  handler: (ctx: UserContext, input: Input<B, Q, P>) => Promise<R>,
) =>
  build(permission, schemas, async (user, ip, input) => {
    if (user!.role !== "SUPER_ADMIN") throw forbidden();
    return handler({ user: user!, ip }, await input());
  });

function build<B, Q, P, R>(
  access: Permission | "public" | "signed-in",
  schemas: Schemas<B, Q, P>,
  run: (user: SessionUser | null, ip: string | null, input: () => Promise<Input<B, Q, P>>) => Promise<R>,
) {
  const route = async (request: NextRequest, args: NextArgs) => {
    try {
      const ip = clientIp(request);
      if (request.method !== "GET" && !isSameOrigin(request)) {
        throw new AppError(403, "BAD_ORIGIN", "The request did not come from this application.");
      }

      let user: SessionUser | null = null;
      if (access !== "public") {
        user = await readSession(request.cookies.get(SESSION_COOKIE)?.value);
        if (!user) throw new AppError(401, "NOT_SIGNED_IN", "Please sign in.");
      }
      if (user && access !== "public" && access !== "signed-in") {
        if (user.mustChangePassword) {
          throw new AppError(403, "PASSWORD_CHANGE_REQUIRED", "Change your temporary password first.");
        }
        if (!can(user.role, access)) {
          await writeAudit(db, { user, ip }, {
            action: "ACCESS_DENIED",
            entityType: "route",
            newValue: { method: request.method, path: request.nextUrl.pathname, permission: access },
          });
          throw forbidden();
        }
      }

      const result = await run(user, ip, () => readInput(schemas, request, args));
      return result instanceof Response ? result : NextResponse.json(result ?? { ok: true });
    } catch (error) {
      return errorResponse(error);
    }
  };
  guardedRoutes.set(route, access);
  return route;
}

async function readInput<B, Q, P>(
  schemas: Schemas<B, Q, P>,
  request: NextRequest,
  args: NextArgs,
): Promise<Input<B, Q, P>> {
  const params = schemas.params?.safeParse(await args.params);
  if (params && !params.success) throw notFound();
  return {
    params: params?.data as P,
    query: schemas.query?.parse(Object.fromEntries(request.nextUrl.searchParams)) as Q,
    body: schemas.body?.parse(await request.json().catch(() => undefined)) as B,
  };
}

/** Stops other websites from sending changes with the user's cookie. */
function isSameOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (!origin || !URL.canParse(origin)) return false;
  const expected = process.env.APP_URL ? new URL(process.env.APP_URL).host : request.headers.get("host");
  return new URL(origin).host === expected;
}

/** The header can be forged unless our own proxy sets it, so it is off by default. */
function clientIp(request: NextRequest) {
  if (process.env.TRUST_PROXY !== "true") return null;
  // The last entry is the one added by our proxy.
  return request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || null;
}

function errorResponse(error: unknown) {
  if (error instanceof AppError) return errorJson(error.status, error.code, error.message, error.details);
  if (error instanceof z.ZodError) {
    const { fieldErrors, formErrors } = z.flattenError(error);
    return errorJson(422, "INVALID_INPUT", "Check the highlighted fields.", {
      fields: fieldErrors,
      form: formErrors,
    });
  }
  console.error(error);
  return errorJson(500, "SERVER_ERROR", "Something went wrong. Please try again.", {});
}

const errorJson = (status: number, code: string, message: string, details: Record<string, unknown>) =>
  NextResponse.json({ error: { code, message, details } }, { status });
