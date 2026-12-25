import { NextResponse } from "next/server";
import { signedInRoute } from "@/lib/route";
import { sessionCookie } from "@/lib/session";
import { changePassword, changePasswordSchema } from "@/modules/auth/service";

export const POST = signedInRoute({ body: changePasswordSchema }, async (ctx, { body }) => {
  const token = await changePassword(ctx, body);
  const response = NextResponse.json({ ok: true });
  response.cookies.set(sessionCookie(token));
  return response;
});
