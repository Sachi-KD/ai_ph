import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { can, type Permission } from "./permissions";
import { readSession, SESSION_COOKIE } from "./session";

export const currentUser = cache(async () => readSession((await cookies()).get(SESSION_COOKIE)?.value));

/** Call first in every signed-in page: a layout alone does not protect its pages. */
export async function requireUser(permission?: Permission) {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (user.mustChangePassword) redirect("/change-password");
  if (permission && !can(user.role, permission)) notFound();
  return user;
}
