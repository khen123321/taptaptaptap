// Conservative SQL lexer for reviewed migration files, not a general SQL parser.
// Quoted bodies are opaque; reject unsupported lexical forms rather than guess.
export function splitSql(sql) {
  const statements = [];
  let start = 0, first = -1, i = 0, tokens = [];
  while (i < sql.length) {
    const c = sql[i], n = sql[i + 1];
    if (/\s/.test(c)) { i++; continue; }
    if (c === "-" && n === "-") {
      i = sql.indexOf("\n", i + 2);
      if (i < 0) i = sql.length;
      continue;
    }
    if (c === "/" && n === "*") {
      let depth = 1;
      i += 2;
      while (i < sql.length && depth) {
        if (sql.startsWith("/*", i)) { depth++; i += 2; }
        else if (sql.startsWith("*/", i)) { depth--; i += 2; }
        else i++;
      }
      if (depth) throw Error("Unterminated block comment");
      continue;
    }
    if (c === "\\") throw Error("psql directives are not allowed");
    if (c !== ";" && first < 0) first = i;
    if (c === "'" || c === '"') {
      const quotedStart = i;
      // Escape strings and backslash-sensitive quoting are deliberately unsupported.
      let closed = false;
      for (i++; i < sql.length; i++) {
        if (sql[i] === "\\") throw Error("Backslash in quoted SQL is unsupported");
        if (sql[i] === c) {
          if (sql[i + 1] === c) { i++; continue; }
          i++; closed = true; break;
        }
      }
      if (!closed) throw Error("Unterminated quote");
      const identifier = c === '"' ? sql.slice(quotedStart, i).slice(1, -1).replaceAll('""', '"') : null;
      tokens.push(identifier === null ? "<quoted>" : '"' + identifier + '"');
      continue;
    }
    if (c === "$") {
      const tag = /^\$(?:[A-Za-z_][A-Za-z_0-9]*)?\$/.exec(sql.slice(i));
      if (!tag) throw Error("Unsupported dollar syntax");
      const end = sql.indexOf(tag[0], i + tag[0].length);
      if (end < 0) throw Error("Unterminated dollar quote");
      tokens.push("<body>");
      i = end + tag[0].length;
      continue;
    }
    if (c === ";") {
      if (tokens.length) statements.push({ sql: sql.slice(first, i + 1), tokens });
      tokens = []; first = -1; start = ++i; continue;
    }
    const word = /^[A-Za-z_][A-Za-z_0-9]*/.exec(sql.slice(i));
    if (word) { tokens.push(word[0].toLowerCase()); i += word[0].length; continue; }
    tokens.push(c); i++;
  }
  if (tokens.length) throw Error("SQL missing terminator");
  return statements;
}

export function inspectSql(sql) {
  const statements = splitSql(sql);
  for (const { tokens: t } of statements) {
    if (["begin", "commit", "end", "rollback", "abort", "savepoint", "release"].includes(t[0]) ||
        (t[0] === "start" && t[1] === "transaction") ||
        (t[0] === "prepare" && t[1] === "transaction") ||
        (t[0] === "set" && ["transaction", "session"].includes(t[1]))) {
      throw Error("Transaction control not allowed");
    }
  }
  return statements;
}
