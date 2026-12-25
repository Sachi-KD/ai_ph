import { signedInRoute } from "@/lib/route";

export const GET = signedInRoute({}, async ({ user }) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  mustChangePassword: user.mustChangePassword,
  pharmacy: user.pharmacy,
  branch: user.branch,
}));
