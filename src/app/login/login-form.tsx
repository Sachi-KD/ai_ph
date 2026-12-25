"use client";

import { useState } from "react";
import { Field, FormError } from "@/components/field";
import { post } from "@/lib/api-client";

export function LoginForm() {
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError(undefined);
    const result = await post<{ mustChangePassword: boolean }>("/api/auth/login", {
      email: form.get("email"),
      password: form.get("password"),
    });
    if (result.ok) {
      // A full page load, so nothing from an earlier user stays in memory.
      window.location.assign(result.data.mustChangePassword ? "/change-password" : "/");
      return;
    }
    setError(result.message);
    setBusy(false);
  }

  return (
    // method="post" keeps the password out of the address bar if scripts have not loaded.
    <form method="post" onSubmit={submit} className="space-y-4">
      <FormError message={error} />
      <Field label="Email" name="email" type="email" autoComplete="username" required autoFocus />
      <Field label="Password" name="password" type="password" autoComplete="current-password" required />
      <button className="button w-full" disabled={busy}>
        {busy ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
