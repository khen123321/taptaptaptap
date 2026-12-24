import "server-only";

// Owner-maintained mapping to existing identities; never infer identity from
// a username or create an account. The session subject is checked after login.
export function getNeonLoginIdentity(username: string) {
  const name = username.trim().toLowerCase();
  if (name !== "ervijude" && name !== "testaccount") return null;
  try {
    const entry = JSON.parse(process.env.NEON_ADMIN_LOGIN_IDENTITIES ?? "{}")[name];
    if (typeof entry?.email !== "string" || !/^ttt-[0-9a-f]{32}@taptaptap\.invalid$/.test(entry.email) ||
        typeof entry?.id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(entry.id)) return null;
    return { email: entry.email, id: entry.id.toLowerCase() };
  } catch {
    return null;
  }
}

export function isStagedAdminSubject(subject: string) {
  return ["ervijude", "testaccount"].some(name => getNeonLoginIdentity(name)?.id === subject.toLowerCase());
}
