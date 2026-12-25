import { NextResponse } from "next/server";
import { publicRoute } from "@/lib/route";
import { sessionCookie } from "@/lib/session";
import { login, loginSchema } from "@/modules/auth/service";

export const POST = publicRoute({ body: loginSchema }, async ({ ip }, { body }) => {
  const { token, mustChangePassword } = await login(body, ip);
  const response = NextResponse.json({ mustChangePassword });
  response.cookies.set(sessionCookie(token));
  return response;
});
