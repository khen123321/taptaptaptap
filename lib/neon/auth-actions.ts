"use server";

import { redirect } from "next/navigation";
import { getNeonAuth } from "./auth-server";
import { getNeonLoginIdentity } from "./login-identities";
import { authDiagnostic } from "./auth-diagnostics";

export async function neonSignIn(form: FormData) {
  const identity = getNeonLoginIdentity(String(form.get("username") ?? ""));
  const password = String(form.get("password") ?? "");
  if (!identity || !password) {
    authDiagnostic("mapping", "missing-or-invalid");
    return { error: "Invalid admin credentials." };
  }
  try {
    const { data, error } = await getNeonAuth().signIn.email({ email: identity.email, password });
    if (error || !data?.user?.id) {
      authDiagnostic("sign-in", "rejected-or-no-user", error?.status, error?.code);
      return { error: "Invalid admin credentials." };
    }
    if (data.user.id.toLowerCase() !== identity.id) {
      authDiagnostic("sign-in", "subject-mismatch");
      await getNeonAuth().signOut();
      return { error: "Admin access denied." };
    }
    // SDK cookies are set on the response. Session/JWT and profile checks
    // must run on the subsequent request, not against the old request headers.
    authDiagnostic("sign-in", "accepted-awaiting-session");
  } catch {
    authDiagnostic("sign-in", "exception");
    return { error: "Sign in is unavailable." };
  }
  redirect("/admin");
}

export async function neonSignOut() {
  await getNeonAuth().signOut();
  redirect("/admin/login");
}

