import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthCard } from "@/components/auth-card";
import { currentUser } from "@/lib/page";
import { ChangePasswordForm } from "./change-password-form";

export const metadata: Metadata = { title: "Change password" };

export default async function ChangePasswordPage() {
  const user = await currentUser();
  if (!user) redirect("/login");
  return (
    <AuthCard
      title={user.mustChangePassword ? "Choose your own password to continue" : "Change your password"}
    >
      <ChangePasswordForm email={user.email} canCancel={!user.mustChangePassword} />
    </AuthCard>
  );
}
