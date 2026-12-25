import { z } from "zod";
import type { UserContext } from "@/lib/context";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { checkPassword, hashPassword, newPasswordSchema } from "@/lib/password";
import { createSession, isUsable } from "@/lib/session";
import { writeAudit } from "@/modules/audit/service";

const MAX_FAILURES = 5;
const LOCK_MS = 15 * 60_000;

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().min(1, "Enter your email.").max(320),
  password: z.string().min(1, "Enter your password.").max(200),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Enter your current password.").max(200),
  newPassword: newPasswordSchema,
});

const wrongLogin = () => new AppError(401, "WRONG_LOGIN", "The email or password is incorrect.");
const locked = () =>
  new AppError(423, "ACCOUNT_LOCKED", "Too many failed attempts. Try again in 15 minutes.");

/** Returns the new session token (FR-1.2, FR-1.4). */
export async function login({ email, password }: z.infer<typeof loginSchema>, ip: string | null) {
  // Failures are returned, not thrown, so that the failure count is saved.
  const result = await db.$transaction(async (tx) => {
    // Attempts on one account wait for each other, so parallel guesses cannot pass the limit.
    await tx.$queryRaw`SELECT 1 FROM users WHERE email = ${email} FOR UPDATE`;
    const user = await tx.user.findUnique({
      where: { email },
      include: { role: true, pharmacy: true, branch: true },
    });

    if (!user) {
      await checkPassword(null, password);
      await writeAudit(tx, { user: null, ip }, { action: "LOGIN_FAILED", entityType: "user" });
      return wrongLogin();
    }

    const audit = (action: string) =>
      writeAudit(tx, { user, ip }, { action, entityType: "user", entityId: user.id });

    if (user.lockedUntil && user.lockedUntil > new Date()) return locked();

    if (!(await checkPassword(user.passwordHash, password))) {
      const failures = user.failedLoginAttempts + 1;
      const lock = failures >= MAX_FAILURES;
      await tx.user.update({
        where: { id: user.id },
        data: lock
          ? { failedLoginAttempts: 0, lockedUntil: new Date(Date.now() + LOCK_MS) }
          : { failedLoginAttempts: failures },
      });
      await audit("LOGIN_FAILED");
      if (!lock) return wrongLogin();
      await audit("ACCOUNT_LOCKED");
      return locked();
    }

    if (!isUsable(user)) {
      await audit("LOGIN_REFUSED_INACTIVE");
      return new AppError(403, "ACCOUNT_INACTIVE", "This account is not active. Contact your administrator.");
    }

    await tx.user.update({
      where: { id: user.id },
      data: { failedLoginAttempts: 0, lockedUntil: null },
    });
    await audit("LOGIN");
    return { token: await createSession(tx, user.id), mustChangePassword: user.mustChangePassword };
  });

  if (result instanceof AppError) throw result;
  return result;
}

export async function logout(ctx: UserContext) {
  await db.$transaction(async (tx) => {
    await tx.session.deleteMany({ where: { id: ctx.user.sessionId } });
    await writeAudit(tx, ctx, { action: "LOGOUT", entityType: "user", entityId: ctx.user.id });
  });
}

/** Ends every session of this user and returns a new token for the current browser. */
export async function changePassword(ctx: UserContext, input: z.infer<typeof changePasswordSchema>) {
  const user = await db.user.findUniqueOrThrow({ where: { id: ctx.user.id } });
  if (!(await checkPassword(user.passwordHash, input.currentPassword))) {
    throw new AppError(422, "WRONG_PASSWORD", "The current password is incorrect.");
  }
  if (input.newPassword === input.currentPassword) {
    throw new AppError(422, "SAME_PASSWORD", "Choose a password different from the current one.");
  }
  const passwordHash = await hashPassword(input.newPassword);
  return db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: user.id }, data: { passwordHash, mustChangePassword: false } });
    await tx.session.deleteMany({ where: { userId: user.id } });
    await writeAudit(tx, ctx, { action: "PASSWORD_CHANGED", entityType: "user", entityId: user.id });
    return createSession(tx, user.id);
  });
}
