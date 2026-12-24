import "server-only";
import { jwtVerify, createRemoteJWKSet } from "jose";
import { getNeonAuth } from "./auth-server";
import { withVerifiedSubject } from "./verified-db";
import { authDiagnostic } from "./auth-diagnostics";
import { isStagedAdminSubject } from "./login-identities";

let keys: ReturnType<typeof createRemoteJWKSet> | undefined;

export async function getNeonAdminAccess() {
  const base = process.env.NEON_AUTH_BASE_URL;
  const jwks = process.env.NEON_AUTH_JWKS_URL;
  if (!base || !jwks) {
    authDiagnostic("configuration", "missing");
    return { status: "unauthenticated" as const };
  }
  let subject: string;
  try {
    const origin = new URL(base).origin;
    const keyUrl = new URL(jwks);
    if (!origin.startsWith("https://") || keyUrl.origin !== origin) throw new Error("Invalid JWKS");
    const auth = getNeonAuth();
    const { data: session } = await auth.getSession({ query: { disableCookieCache: "true" } });
    if (!session?.user?.id) {
      authDiagnostic("session", "missing");
      return { status: "unauthenticated" as const };
    }
    const { data } = await auth.token();
    if (!data?.token) {
      authDiagnostic("token", "missing");
      return { status: "unauthenticated" as const };
    }
    keys ??= createRemoteJWKSet(keyUrl);
    const { payload } = await jwtVerify(data.token, keys, {
      algorithms: ["EdDSA"], issuer: origin, audience: origin,
      requiredClaims: ["sub", "exp", "iss", "aud"],
    });
    if (!payload.sub || payload.sub !== session.user.id) {
      authDiagnostic("jwt", "subject-mismatch");
      return { status: "unauthenticated" as const };
    }
    subject = payload.sub;
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error ? error.code : null;
    const known = ["ERR_JWT_CLAIM_VALIDATION_FAILED", "ERR_JWT_EXPIRED", "ERR_JWS_SIGNATURE_VERIFICATION_FAILED",
      "ERR_JWKS_NO_MATCHING_KEY", "ERR_JWKS_TIMEOUT", "ERR_JOSE_ALG_NOT_ALLOWED"];
    authDiagnostic("session-or-jwt", typeof code === "string" && known.includes(code) ? code : "verification-failed");
    return { status: "unauthenticated" as const };
  }
  // IDs may be text in Neon Auth. Do not cast unvalidated input to UUID.
  if (!isStagedAdminSubject(subject)) {
    authDiagnostic("subject", "not-mapped");
    return { status: "forbidden" as const };
  }
  let profile: { id: string; email: string | null; role: string } | undefined;
  try {
    [profile] = await withVerifiedSubject(subject, query => query<{ id: string; email: string | null; role: string }>(
      "select id, email, role from public.profiles where neon_subject = $1", [subject]));
  } catch {
    authDiagnostic("profile", "database-verification-failed");
    return { status: "forbidden" as const };
  }
  if (profile?.role !== "admin") {
    authDiagnostic("profile", "not-admin-or-unlinked");
    return { status: "forbidden" as const };
  }
  authDiagnostic("profile", "admin-verified");
  return { status: "admin" as const, session: { userId: subject, profileId: profile.id,
    email: profile.email ?? "", role: "admin" as const } };
}
