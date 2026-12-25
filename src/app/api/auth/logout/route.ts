import { NextResponse } from "next/server";
import { signedInRoute } from "@/lib/route";
import { sessionCookie } from "@/lib/session";
import { logout } from "@/modules/auth/service";

export const POST = signedInRoute({}, async (ctx) => {
  await logout(ctx);
  const response = NextResponse.json({ ok: true });
  response.cookies.set(sessionCookie(""));
  return response;
});
