"use client";

import { useState } from "react";
import { post } from "@/lib/api-client";

export function SignOut() {
  const [failed, setFailed] = useState(false);

  async function signOut() {
    await post("/api/auth/logout");
    // Trust the server, not the reply: an expired session is also signed out.
    const me = await fetch("/api/auth/me").catch(() => null);
    if (me?.status !== 401) return setFailed(true);
    // A full page load clears the user's data from memory.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/login");
  }

  return (
    <button onClick={signOut} className="text-sm text-navy underline">
      {failed ? "Sign out failed. Try again" : "Sign out"}
    </button>
  );
}
