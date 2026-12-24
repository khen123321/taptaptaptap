// Track final objects, not occurrences in comments or superseded definitions.
export function inventory(statements) {
  const objects = new Map();
  for (const { tokens: t } of statements) {
    let i, action, kind;
    if (t[0] === "create" && t[1] === "function") {
      i = 2; action = "put"; kind = "function";
    } else if (t[0] === "create" && t[1] === "or" && t[2] === "replace" && t[3] === "function") {
      i = 4; action = "put"; kind = "function";
    } else if (t[0] === "drop" && t[1] === "function") {
      i = t[2] === "if" ? 4 : 2; action = "drop"; kind = "function";
    } else if (t[0] === "create" && t[1] === "table") {
      i = t[2] === "if" ? 5 : 2; action = "put"; kind = "table";
    } else if ((t[0] === "drop" && t[1] === "table") ||
      (t[0] === "alter" && t[1] === "table" && t.includes("rename"))) {
      throw Error("Unsupported table removal or rename");
    } else continue;
    if (t[i + 1] !== ".") throw Error("Object must be schema-qualified: " + t.slice(0, 9).join(" "));
    let key = kind + " " + t.slice(i, i + 3).join("");
    i += 3;
    if (kind === "function") {
      if (t[i++] !== "(") throw Error("Missing function signature");
      const args = [];
      let arg = [], depth = 0;
      for (; i < t.length; i++) {
        const x = t[i];
        if (x === ")" && depth === 0) { if (arg.length) args.push(arg); break; }
        if (x === "," && depth === 0) { args.push(arg); arg = []; continue; }
        if (x === "(") depth++;
        if (x === ")") depth--;
        arg.push(x);
      }
      if (i === t.length) throw Error("Unterminated function signature");
      const types = args.map(a => {
        const d = a.indexOf("default");
        if (d >= 0) a = a.slice(0, d);
        // CREATE has named arguments; DROP uses types only.
        if (action === "put") a = a.slice(1);
        if (!a.length) throw Error("Unsupported argument");
        return a.join("");
      });
      key += "(" + types.join(",") + ")";
    }
    if (action === "drop") {
      if (!objects.delete(key) && t[2] !== "if") throw Error("Drop of unknown object: " + key);
    } else objects.set(key, true);
  }
  return [...objects.keys()].sort();
}
