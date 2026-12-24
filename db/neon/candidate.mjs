import { readFile } from "node:fs/promises";
import { inspectSql } from "./sql-tokens.mjs";
import { inventory } from "./review-inventory.mjs";
import { plan } from "./runner.mjs";

const sql = await readFile(new URL("./review/0001_baseline.candidate.sql", import.meta.url), "utf8");
const objects = inventory(inspectSql(sql).filter(({ tokens: t }) =>
  !(t[0] === "create" && t[1] === "function" && t[2] === "auth" && t[3] === "." && ["uid", "role"].includes(t[4]))));
const expected = JSON.parse(await readFile(new URL("./review/reviewed-signatures.json", import.meta.url), "utf8"));
if (JSON.stringify(objects) !== JSON.stringify(expected)) throw Error("Candidate inventory drift");
const [migration] = plan([], [{ name: "0001_baseline.sql", sql }]);
console.log(JSON.stringify({ status: "REVIEW ONLY", checksum: migration.checksum, objects }, null, 2));
