import "server-only";
import { createHmac } from "node:crypto";
import { neonTransaction } from "./db";

// Only call with a subject verified by the server-side Auth SDK/JWT verifier.
// The MAC binds the subject to this transaction, not to a pooled connection.
export async function withVerifiedSubject<T>(subject: string, work: Parameters<typeof neonTransaction<T>>[0]) {
  const secret = process.env.NEON_DB_IDENTITY_SECRET;
  if (!secret || !/^[0-9a-f]{64}$/.test(secret) ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(subject))
    throw new Error("Database identity is not configured.");
  return neonTransaction(async query => {
    const [row] = await query<{ xid: string }>("select txid_current()::text as xid");
    const payload = JSON.stringify({ sub: subject, xid: row.xid, exp: Math.floor(Date.now() / 1000) + 60 });
    const mac = createHmac("sha256", secret).update(payload).digest("hex");
    await query("select set_config('ttt.identity_payload', $1, true), set_config('ttt.identity_mac', $2, true)", [payload, mac]);
    return work(query);
  });
}
