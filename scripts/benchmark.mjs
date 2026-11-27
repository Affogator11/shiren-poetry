import { PGlite } from "@electric-sql/pglite";
import { Converter } from "opencc-js";
import { readFile } from "node:fs/promises";
import { performance } from "node:perf_hooks";
const db = new PGlite();
const fold = Converter({ from: "tw", to: "cn" });
function grams(s) {
  const chars = Array.from(s);
  return [
    ...new Set(
      chars.flatMap((v, i) =>
        i + 1 < chars.length ? [v, v + chars[i + 1]] : [v],
      ),
    ),
  ];
}
try {
  const originals = JSON.parse(await readFile("data/seed.json", "utf8"));
  await db.exec(
    "CREATE TEMP TABLE fixtures(n int primary key,item jsonb,searchable text,grams text[]);CREATE TABLE poems(id text primary key,item jsonb,searchable text,grams text[],published boolean)",
  );
  for (const [i, p] of originals.entries()) {
    const s = fold(
      [
        p.title,
        p.author,
        p.era,
        p.region,
        p.language,
        p.genre,
        p.theme,
        ...p.versions.map((v) => v.text),
      ].join("\n"),
    )
      .normalize("NFKC")
      .toLowerCase();
    await db.query("INSERT INTO fixtures VALUES($1,$2::jsonb,$3,$4::text[])", [
      i,
      JSON.stringify(p),
      s,
      grams(s),
    ]);
  }
  await db.query(
    "INSERT INTO poems SELECT lpad(g::text,7,'0'),f.item,f.searchable,f.grams,true FROM generate_series(0,99999) g JOIN fixtures f ON f.n=g%$1",
    [originals.length],
  );
  await db.exec("CREATE INDEX ON poems USING gin(grams);ANALYZE poems");
  const times = [];
  for (let i = 0; i < 44; i++) {
    const term = ["明月", "王维", "春", "love"][i % 4],
      args = term.length > 2 ? [grams(term), term] : [grams(term)],
      where =
        " FROM poems WHERE published AND grams @> $1::text[]" +
        (term.length > 2 ? " AND strpos(searchable,$2)>0" : "");
    const start = performance.now();
    const count = (await db.query("SELECT count(*) AS total" + where, args))
      .rows[0].total;
    const rows = (
      await db.query(
        "SELECT item" +
          where +
          " ORDER BY id LIMIT 12 OFFSET $" +
          (args.length + 1),
        [...args, (i % 11) * 12],
      )
    ).rows;
    if (+count <= 120 || rows.length !== 12) throw Error("检索或分页结果有误");
    if (i >= 4) times.push(performance.now() - start);
  }
  times.sort((a, b) => a - b);
  const p95 = times[Math.ceil(times.length * 0.95) - 1];
  console.log(
    JSON.stringify({
      records: 100000,
      samples: times.length,
      p95_ms: +p95.toFixed(1),
      engine: "PGlite in-memory, seeded full-text records, count and page",
    }),
  );
  if (p95 >= 1000) process.exitCode = 1;
} finally {
  await db.close();
}
