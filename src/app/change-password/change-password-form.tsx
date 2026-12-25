"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Field, FormError } from "@/components/field";
import { post } from "@/lib/api-client";

export function ChangePasswordForm({ email, canCancel }: { email: string; canCancel: boolean }) {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [fields, setFields] = useState<Record<string, string[] | undefined>>({});
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError(undefined);
    setFields({});
    if (form.get("newPassword") !== form.get("repeatPassword")) {
      setFields({ repeatPassword: ["The two passwords do not match."] });
      return;
    }
    setBusy(true);
    const result = await post("/api/auth/change-password", {
      currentPassword: form.get("currentPassword"),
      newPassword: form.get("newPassword"),
    });
    if (result.ok) {
      router.replace("/");
      router.refresh();
      return;
    }
    setError(result.message);
    setFields(result.fields);
    setBusy(false);
  }

  return (
    <form method="post" onSubmit={submit} className="space-y-4">
      <FormError message={error} />
      {/* Tells password managers which account this is. */}
      <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
      <Field label="Current password" name="currentPassword" type="password" autoComplete="current-password" errors={fields.currentPassword} required />
      <Field label="New password" name="newPassword" type="password" autoComplete="new-password" hint="At least 10 characters." errors={fields.newPassword} required />
      <Field label="Repeat new password" name="repeatPassword" type="password" autoComplete="new-password" errors={fields.repeatPassword} required />
      <button className="button w-full" disabled={busy}>
        {busy ? "Saving…" : "Save password"}
      </button>
      {canCancel && (
        <Link href="/" className="block text-center text-sm text-navy underline">
          Cancel
        </Link>
      )}
    </form>
  );
}
