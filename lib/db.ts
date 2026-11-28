import "server-only";
import { readFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { Pool } from "pg";
import { PGlite } from "@electric-sql/pglite";
import { Converter } from "opencc-js";
import type { Poem } from "./types";
const simplify = Converter({ from: "tw", to: "cn" });
export const fold = (v: string) =>
  simplify(v).normalize("NFKC").toLowerCase().trim();
export function tokens(s: string) {
  const a = Array.from(s);
  return [
    ...new Set(
      a.flatMap((c, i) => (i + 1 < a.length ? [c, c + a[i + 1]] : [c])),
    ),
  ];
}
type DB = { query: (sql: string, args?: any[]) => Promise<{ rows: any[] }> };
const globalDB = globalThis as typeof globalThis & { poetStore?: Promise<DB> };
export async function db() {
  if (!globalDB.poetStore)
    globalDB.poetStore = start().catch((e) => {
      delete globalDB.poetStore;
      const code = typeof e?.code === "string" && /^[A-Z0-9_]{1,40}$/.test(e.code)
        ? e.code : "UNKNOWN";
      console.error(`Database initialization failed (code: ${code})`);
      throw e;
    });
  return globalDB.poetStore;
}
async function start() {
  let client: DB;
  if (process.env.DATABASE_URL)
    client = new Pool({ connectionString: process.env.DATABASE_URL, max: 8 });
  else {
    const dir = path.resolve(process.env.POET_DATA_DIR || ".poet/database");
    await mkdir(dir, { recursive: true });
    client = new PGlite(dir);
  }
  for (const sql of [
    "CREATE TABLE IF NOT EXISTS poems(id text primary key, item jsonb not null, searchable text not null, grams text[] not null, published boolean default true)",
    "CREATE TABLE IF NOT EXISTS users(id text primary key, name text unique not null, password text not null, shelf jsonb not null, rev integer default 0)",
    "CREATE TABLE IF NOT EXISTS sessions(token text primary key, owner text references users(id) on delete cascade, expires timestamptz not null)",
    "CREATE TABLE IF NOT EXISTS events(kind text, stamp timestamptz default now(), elapsed integer default 0, input integer default 0, output integer default 0)",
    "CREATE TABLE IF NOT EXISTS limits(key text primary key,n integer not null,expires timestamptz not null)",
    "CREATE TABLE IF NOT EXISTS submissions(id text primary key,item jsonb not null, stamp timestamptz default now())",
    "CREATE TABLE IF NOT EXISTS migrations(id text primary key)",
  ])
    await client.query(sql);
  if (process.env.DATABASE_URL)
    await client.query("CREATE INDEX IF NOT EXISTS poem_grams ON poems USING gin(grams)");
  for (const [migration, file] of [
    ["initial-library-v1", "seed.json"],
    ["anthologies-v2", "anthologies-v2.json"],
  ]) {
    if ((await client.query("SELECT id FROM migrations WHERE id=$1", [migration])).rows.length)
      continue;
    const items: Poem[] = JSON.parse(
      await readFile(path.join(process.cwd(), "data", file), "utf8"),
    );
    for (let offset = 0; offset < items.length; offset += 4) {
      const rows = items.slice(offset, offset + 4).map(item => {
        const searchable = searchText(item);
        return {id: item.id, item, searchable, grams: tokens(searchable)};
      });
      await client.query(
        "INSERT INTO poems(id,item,searchable,grams) SELECT id,item,searchable,grams FROM jsonb_to_recordset($1::jsonb) AS r(id text,item jsonb,searchable text,grams text[]) ON CONFLICT(id) DO NOTHING",
        [JSON.stringify(rows)],
      );
    }
    await client.query(
      "INSERT INTO migrations VALUES($1) ON CONFLICT DO NOTHING", [migration],
    );
  }
  return client;
}
function searchText(p: Poem) {
  return fold(
    [
      p.title,
      p.author,
      p.era,
      p.region,
      p.language,
      p.genre,
      p.theme,
      ...p.versions.flatMap((v) => [v.text, v.source]),
    ].join("\n"),
  );
}
export async function putPoem(
  client: DB,
  p: Poem,
  replace = true,
  expected?: Poem,
) {
  const s = searchText(p);
  const result = await client.query(
    "INSERT INTO poems(id,item,searchable,grams) VALUES($1,$2::jsonb,$3,$4::text[]) ON CONFLICT(id) " +
      (replace
        ? "DO UPDATE SET item=excluded.item,searchable=excluded.searchable,grams=excluded.grams,published=true WHERE poems.item=$5::jsonb RETURNING id"
        : "DO NOTHING"),
    [
      p.id,
      JSON.stringify(p),
      s,
      tokens(s),
      ...(replace ? [expected ? JSON.stringify(expected) : null] : []),
    ],
  );
  return result.rows.length > 0;
}
export async function event(
  kind: string,
  start = Date.now(),
  input = 0,
  output = 0,
) {
  await (
    await db()
  ).query("INSERT INTO events(kind,elapsed,input,output) VALUES($1,$2,$3,$4)", [
    kind,
    Date.now() - start,
    input,
    output,
  ]);
}
export async function take(key: string, max: number, seconds: number) {
  const r = await (
    await db()
  ).query(
    `INSERT INTO limits VALUES($1,1,now()+$2::int * interval '1 second') ON CONFLICT(key) DO UPDATE SET n=CASE WHEN limits.expires<=now() THEN 1 ELSE limits.n+1 END,expires=CASE WHEN limits.expires<=now() THEN excluded.expires ELSE limits.expires END WHERE limits.expires<=now() OR limits.n<$3 RETURNING n`,
    [key, seconds, max],
  );
  return !!r.rows.length;
}
