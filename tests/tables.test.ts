import { expect, it } from "vitest";
import { tablesIn, viewsIn } from "../helper/storage/sql-tables";

const column = (name: string, type: string, more = {}) => ({
  name,
  type,
  primary: false,
  optional: false,
  ...more,
});

it("reads columns, keys and links, and skips checks, comments and defaults", () => {
  const [orders] = tablesIn([
    `-- create table fake (id int);
     CREATE TABLE IF NOT EXISTS public.orders (
       id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
       buyer uuid NOT NULL REFERENCES public.buyers (id) ON DELETE CASCADE, -- who, and why
       price numeric(10, 2) DEFAULT 0 NOT NULL CHECK (price >= 0),
       kind "shop"."order_kind" NOT NULL,
       note text DEFAULT 'a, b; (c',
       "createdAt" timestamp with time zone NOT NULL,
       CONSTRAINT short CHECK ((length(note) < 40))
     );`,
  ]);
  expect(orders).toEqual({
    name: "public.orders",
    columns: [
      column("id", "uuid", { primary: true }),
      column("buyer", "uuid", { references: "public.buyers" }),
      column("price", "numeric(10, 2)"),
      column("kind", "order_kind"),
      column("note", "text", { optional: true }),
      column("createdAt", "timestamptz"),
    ],
  });
});

it("shows a table as later migrations leave it", () => {
  const tables = tablesIn([
    "create table a (id int not null, old text, gone text); create table b (id int);",
    `alter table only a add constraint a_pkey primary key (id), add constraint f foreign key (old) references b(id);
     alter table a rename column old to fresh; alter table a drop column if exists gone, add column size int not null;
     alter table a alter column size type bigint using size::bigint; alter table a rename constraint f to g;
     create function f() returns void as $$ begin create table hidden (id int); end $$ language plpgsql;
     drop table b; alter table a rename to c;`,
  ]);
  expect(tables).toEqual([
    {
      name: "c",
      columns: [
        column("id", "int", { primary: true }),
        column("fresh", "text", { optional: true, references: "b" }),
        column("size", "bigint"),
      ],
    },
  ]);
});

it("finds the tables behind a view, through other views, as last defined", () => {
  const sql = [
    "create table public.runs (id int); create table public.people (id int); create table public.old (id int);",
    "create view public.list as select * from public.old;",
    `create or replace view public.list with (security_invoker = on) as
       select r.id, extract(epoch from now()) from ((public.runs r left join public.people p on true));
     create materialized view recent as select 'from public.old' from public.list join public.runs on true;`,
  ];
  expect([...viewsIn(sql, tablesIn(sql))]).toEqual([
    ["public.list", ["public.runs", "public.people"]],
    ["recent", ["public.runs", "public.people"]],
  ]);
});
