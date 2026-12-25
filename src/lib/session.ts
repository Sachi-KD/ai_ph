import { createHash, randomBytes } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import type { RoleCode } from "@/generated/prisma/enums";
import { db } from "./db";

export const SESSION_COOKIE = "medichain_session";
const MINUTE = 60_000;
export const IDLE_LIMIT_MS = 30 * MINUTE;
export const TOTAL_LIMIT_MS = 12 * 60 * MINUTE;

export type SessionUser = {
  sessionId: string;
  id: string;
  name: string;
  email: string;
  role: RoleCode;
  mustChangePassword: boolean;
  pharmacy: { id: string; name: string } | null;
  branch: { id: string; name: string } | null;
};

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export async function createSession(tx: Prisma.TransactionClient, userId: string) {
  const token = randomBytes(32).toString("base64url");
  // Also clears this user's old rows, so the table does not grow for ever.
  await tx.session.deleteMany({ where: { userId, expiresAt: { lt: new Date() } } });
  await tx.session.create({
    data: {
      userId,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + TOTAL_LIMIT_MS),
    },
  });
  return token;
}

export const sessionCookie = (token: string) => ({
  name: SESSION_COOKIE,
  value: token,
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: token ? TOTAL_LIMIT_MS / 1000 : 0,
});

/** The signed-in user, or null. Checks the account on every request, so deactivation is immediate. */
export async function readSession(token: string | undefined): Promise<SessionUser | null> {
  if (!token) return null;
  const session = await db.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: { include: { role: true, pharmacy: true, branch: true } } },
  });
  if (!session) return null;

  const now = Date.now();
  const { user } = session;
  const expired =
    session.expiresAt.getTime() <= now || session.lastSeenAt.getTime() + IDLE_LIMIT_MS <= now;
  if (expired || !isUsable(user)) {
    await db.session.deleteMany({ where: { id: session.id } });
    return null;
  }

  // One write a minute is enough to track idleness.
  if (now - session.lastSeenAt.getTime() > MINUTE) {
    await db.session.updateMany({ where: { id: session.id }, data: { lastSeenAt: new Date(now) } });
  }

  return {
    sessionId: session.id,
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role.code,
    mustChangePassword: user.mustChangePassword,
    pharmacy: user.pharmacy && { id: user.pharmacy.id, name: user.pharmacy.name },
    branch: user.branch && { id: user.branch.id, name: user.branch.branchName },
  };
}

type Account = Prisma.UserGetPayload<{ include: { role: true; pharmacy: true; branch: true } }>;

/** Active, in an active pharmacy, and with the branch its role needs. */
export function isUsable(user: Account) {
  if (user.status !== "ACTIVE") return false;
  if (user.role.code === "SUPER_ADMIN") return user.pharmacyId === null;
  if (user.pharmacy?.status !== "ACTIVE") return false;
  return user.role.code === "OWNER" || user.branch?.status === "ACTIVE";
}
