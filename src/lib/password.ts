import { hash, verify } from "@node-rs/argon2";
import { z } from "zod";

export const newPasswordSchema = z
  .string()
  .min(10, "Use at least 10 characters.")
  .max(200, "Use at most 200 characters.");

// The library's defaults are Argon2id with OWASP's recommended cost.
export const hashPassword = (password: string) => hash(password);

let decoy: Promise<string> | undefined;

/** Without a stored hash, does the same work so response time does not reveal unknown emails. */
export async function checkPassword(stored: string | null, password: string) {
  const matches = await verify(stored ?? (await (decoy ??= hash("no such account"))), password);
  return stored !== null && matches;
}
