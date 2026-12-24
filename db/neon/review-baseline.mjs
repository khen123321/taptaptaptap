// Offline only. Reads exclusively the locked legacy migration files.
import { readdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { splitSql, inspectSql } from "./sql-tokens.mjs";
import { transform } from "./review-transform.mjs";
import { inventory } from "./review-inventory.mjs";
import { authDependencies } from "./review-dependencies.mjs";

const source = new URL("../../supabase/migrations/", import.meta.url);
const dir = new URL("./review/", import.meta.url);
const hash = s => createHash("sha256").update(s).digest("hex");
const lock = JSON.parse(await readFile(new URL("source-lock.json", dir), "utf8"));
const files = (await readdir(source)).filter(n => n.endsWith(".sql")).sort();
if (JSON.stringify(files) !== JSON.stringify(lock.map(x => x.file))) throw Error("Legacy file set changed");
const out = [], log = [];
for (const { file, sha256 } of lock) {
  const raw = await readFile(new URL(file, source));
  if (hash(raw) !== sha256) throw Error("Legacy checksum changed: " + file);
  const entries = [];
  out.push("\n-- Source: " + file);
  for (const { sql, tokens: t } of splitSql(raw.toString("utf8").replaceAll("\r\n", "\n"))) {
    const head = t.slice(0, 5).join(" ");
    let reason;
    if (["begin", "commit"].includes(t[0]) && t.length === 1) reason = "Runner owns transaction";
    else if (["grant", "revoke"].includes(t[0])) reason = "Provider privileges not portable; default deny";
    else if (/^(create|drop) policy\b/.test(head)) reason = "Provider RLS policies require reviewed identity integration";
    else if (head.startsWith("create extension")) reason = "PostgreSQL 18 provides gen_random_uuid";
    else if (head.startsWith("insert into storage .")) reason = "Storage provisioning deferred";
    else if (head.startsWith("insert into public . products") || head.startsWith("update public . products") || head.startsWith("update public . sales")) reason = "Production seed/backfill excluded from empty baseline";
    else if (!(
      (t[0] === "create" && (["table", "index", "trigger", "sequence", "unique"].includes(t[1]) ||
        (t[1] === "or" && t[2] === "replace" && t[3] === "function"))) ||
      (t[0] === "drop" && ["function", "trigger", "index"].includes(t[1])) ||
      (t[0] === "alter" && t[1] === "table")
    )) throw Error("Unprocessed statement: " + file + ": " + head);
    if (reason) { entries.push({ head, action: "omit", reason, sha256: hash(sql) }); continue; }
    if (t.some((token, i) => token === "storage" && t[i + 1] === "."))
      throw Error("Unexpected storage dependency: " + head);
    // Function bodies are opaque to the lexer; reject storage references there too.
    if (t.includes("<body>") && /\bstorage\s*\./i.test(sql))
      throw Error("Unexpected storage reference in function: " + head);
    if (t.includes("<body>") && /(?:\bauth\b|"auth")\s*\.\s*(?:\busers\b|"users")/i.test(sql))
      throw Error("Function auth.users reference requires review: " + head);
    let result = transform(sql, t);
    if (authDependencies(sql).length) {
      if (!result.sql.includes(" references auth.users(id) on delete cascade") || authDependencies(sql).length !== 1)
        throw Error("Unknown auth.users dependency requires review: " + head);
      result.sql = result.sql.replace(" references auth.users(id) on delete cascade", "");
      result.changes.push("Retain user UUID without Supabase auth foreign key");
    }
    out.push(result.sql);
    entries.push({ head, action: result.changes.length ? "transform" : "retain", changes: result.changes, sha256: hash(sql) });
  }
  log.push({ file, sha256, statements: entries });
}
const header = `-- REVIEW ONLY. Not approved for execution. Fresh empty database only.
-- No runtime identity or role grants are provisioned.
CREATE SCHEMA auth;
REVOKE ALL ON SCHEMA auth FROM PUBLIC;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT NULL::uuid $$;
CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT 'unconfigured'::text $$;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA auth FROM PUBLIC;
`;
const footer = `
ALTER TABLE public.sales ADD COLUMN request_fingerprint jsonb;
ALTER TABLE public.inventory_movements ADD COLUMN inventory_request_fingerprint jsonb;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC;
`;
const candidate = header + out.join("\n") + footer;
const objects = inventory(inspectSql(candidate).filter(({ tokens: t }) =>
  !(t[0] === "create" && t[1] === "function" && t[2] === "auth" && t[3] === "." && ["uid", "role"].includes(t[4]))));
const reviewed = JSON.parse(await readFile(new URL("reviewed-signatures.json", dir), "utf8"));
if (JSON.stringify(objects) !== JSON.stringify(reviewed)) throw Error("Reviewed signature drift");
// Auth stubs are deliberately excluded from application routine count.
await writeFile(new URL("0001_baseline.candidate.sql", dir), candidate);
await writeFile(new URL("sources.json", dir), JSON.stringify(log, null, 2) + "\n");
await writeFile(new URL("inventory.json", dir), JSON.stringify(objects, null, 2) + "\n");
