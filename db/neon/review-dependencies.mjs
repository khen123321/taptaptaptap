import { splitSql } from "./sql-tokens.mjs";

// Track qualified references in SQL syntax; literals/comments are not identifiers.
const ident = t => t?.startsWith('"') ? t.slice(1, -1).toLowerCase() : t;
export function authDependencies(sql) {
  return splitSql(sql).flatMap(({ tokens: t }) => t.flatMap((v, i) =>
    ident(v) === "auth" && t[i + 1] === "." && ident(t[i + 2]) === "users"
      ? [{ index: i }] : []));
}
