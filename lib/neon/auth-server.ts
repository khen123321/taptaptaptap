import "server-only";
import { createNeonAuth } from "@neon/auth/next/server";

// Initialize only when a request needs an authenticated session.
export function getNeonAuth() {
  const baseUrl = process.env.NEON_AUTH_BASE_URL;
  const secret = process.env.NEON_AUTH_COOKIE_SECRET;
  if (!baseUrl || !secret || secret.length < 32) throw new Error("Neon Auth is not configured.");
  return createNeonAuth({ baseUrl, cookies: { secret }, logLevel: "silent" });
}
