import { expect, it } from "vitest";
import { kindOfStore } from "@shared/databases";
import { engineOf } from "../helper/storage/sql-engine";

it("tells the kind of database from its SQL", () => {
  expect(engineOf(["create table a (at timestamptz, data jsonb);"])).toBe("Postgres");
  expect(engineOf(["create table a (id int auto_increment) engine=InnoDB;"])).toBe("MySQL");
  expect(engineOf(["create table a (id integer primary key autoincrement);"])).toBe("SQLite");
  expect(engineOf(["create table a (id int);"])).toBeUndefined();
});
it("keeps what the drawing says if that is clear, and otherwise goes by the SQL", () => {
  expect(kindOfStore("PostgreSQL 17 in the bundled setup", "Postgres")).toBe(
    "PostgreSQL 17 in the bundled setup",
  );
  expect(kindOfStore("Supabase", "Postgres")).toBe("Postgres on Supabase");
  expect(kindOfStore("Supabase, lib/hook.ts", "Postgres")).toBe("Postgres on Supabase");
  expect(kindOfStore("memory schema", "Postgres")).toBe("Postgres");
  expect(kindOfStore("job table in Postgres")).toBe("Postgres");
  expect(kindOfStore("user_api_key table")).toBeUndefined();
  expect(kindOfStore("main queue, read by the worker")).toBeUndefined();
  expect(kindOfStore("In-memory queue")).toBe("In-memory queue");
});
