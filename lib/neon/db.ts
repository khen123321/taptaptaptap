import "server-only";
import { Pool, type QueryResultRow } from "pg";

let pool: Pool | undefined;

// No connection is opened on import.
function getPool() {
  if (pool) return pool;
  const url = process.env.NEON_DATABASE_URL;
  if (!url) throw new Error("NEON_DATABASE_URL is not configured.");
  const parsed = new URL(url);
  if (!["postgres:", "postgresql:"].includes(parsed.protocol) ||
      !parsed.hostname.endsWith(".neon.tech") ||
      decodeURIComponent(parsed.username) !== "taptaptap_app" ||
      [...parsed.searchParams.keys()].some(key => !["sslmode", "channel_binding"].includes(key))) {
    throw new Error("Invalid Neon connection configuration.");
  }
  // pg connection-string SSL options can override the explicit TLS settings.
  parsed.search = "";
  pool = new Pool({
    connectionString: parsed.toString(),
    ssl: { rejectUnauthorized: true },
    max: 2,
    connectionTimeoutMillis: 10000,
    idleTimeoutMillis: 10000,
  });
  pool.on("error", () => console.error("Neon idle connection failed."));
  return pool;
}

export async function neonQuery<T extends QueryResultRow>(sql: string, values: unknown[] = []) {
  return (await getPool().query<T>(sql, values)).rows;
}

export async function neonTransaction<T>(
  work: (query: <R extends QueryResultRow>(sql: string, values?: unknown[]) => Promise<R[]>) => Promise<T>,
) {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const result = await work(async <R extends QueryResultRow>(sql: string, values: unknown[] = []) =>
      (await client.query<R>(sql, values)).rows);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}
