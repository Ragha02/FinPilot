import {
  sqliteTable,
  text,
  integer,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
export const entries = sqliteTable(
  "entries",
  {
    id: text().primaryKey(),
    owner: text().notNull(),
    ref: text().notNull(),
    party: text().notNull(),
    day: text().notNull(),
    kind: text().notNull(),
    amount: integer().notNull(),
    against: text().notNull(),
    tax: integer(),
    reported: integer(),
    created: text().notNull(),
  },
  (t) => [uniqueIndex("ref_owner").on(t.owner, t.ref)],
);
export const decisions = sqliteTable("decisions", {
  entry: text().primaryKey(),
  owner: text().notNull(),
  status: text().notNull(),
  stamp: text().notNull(),
});
export const traces=sqliteTable('traces',{id:text().primaryKey(),owner:text().notNull(),stamp:text().notNull(),steps:text().notNull()})
export const evidence=sqliteTable('evidence',{
 id:text().primaryKey(),owner:text().notNull(),entry:text().notNull(),stamp:text().notNull(),
 kind:text().notNull(),value:text().notNull(),source:text().notNull(),revision:integer().notNull()
},t=>[uniqueIndex('entry_revision').on(t.entry,t.revision)])
