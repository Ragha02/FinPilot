import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
const sql = new DatabaseSync(process.env.DB_PATH || "finance.sqlite");
if (!sql.prepare("select name from sqlite_master where name='entries'").get())
  sql.exec(fs.readFileSync("drizzle/0000_pale_serpent_society.sql", "utf8"));
if (!sql.prepare("select name from sqlite_master where name='traces'").get())
  sql.exec(fs.readFileSync("drizzle/0001_organic_redwing.sql", "utf8"));
sql.exec(
  fs
    .readFileSync("drizzle/0002_fuzzy_zarek.sql", "utf8")
    .replace("CREATE TABLE ", "CREATE TABLE IF NOT EXISTS ")
    .replace("CREATE UNIQUE INDEX ", "CREATE UNIQUE INDEX IF NOT EXISTS "),
);
export const DB = {
  prepare: (s) => ({
    bind: (...v) => ({
      all: () => ({ results: sql.prepare(s).all(...v) }),
      run: () => ({ meta: sql.prepare(s).run(...v) }),
    }),
  }),
  batch: (b) => {
    sql.exec("BEGIN");
    try {
      b.forEach((q) => q.run());
      sql.exec("COMMIT");
    } catch (e) {
      sql.exec("ROLLBACK");
      throw e;
    }
  },
};
