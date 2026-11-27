import { PGlite } from "@electric-sql/pglite";
import { mkdir, readFile, writeFile, stat } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";
const [action, file, target] = process.argv.slice(2);
if (!["save", "restore"].includes(action) || !file)
  throw Error(
    "node scripts/backup.mjs save FILE | restore FILE NEW_DATABASE_DIRECTORY",
  );
if (process.env.DATABASE_URL) {
  const args =
    action === "save"
      ? [
          "--format=custom",
          "--file",
          file,
          "--dbname",
          process.env.DATABASE_URL,
        ]
      : [
          "--exit-on-error",
          "--single-transaction",
          "--no-owner",
          "--dbname",
          process.env.DATABASE_URL,
          file,
        ];
  if (action === "save" && (await stat(file).catch(() => null)))
    throw Error("备份文件已存在");
  const p = spawnSync(action === "save" ? "pg_dump" : "pg_restore", args, {
    stdio: "inherit",
  });
  if (p.error || p.status !== 0)
    throw Error("PostgreSQL 备份工具未能完成，请检查客户端及目标库");
} else if (action === "save") {
  const dir = path.resolve(process.env.POET_DATA_DIR || ".poet/database");
  if (!(await stat(path.join(dir, "PG_VERSION")).catch(() => null)))
    throw Error("数据库目录不存在");
  const db = new PGlite(dir.replaceAll(path.sep, "/"));
  try {
    await db.waitReady;
    const archive = await db.dumpDataDir("gzip");
    await writeFile(file, new Uint8Array(await archive.arrayBuffer()), {
      flag: "wx",
      mode: 0o600,
    });
  } finally {
    await db.close();
  }
} else {
  if (!target) throw Error("恢复需要指定新的目录");
  await mkdir(target, { recursive: false });
  const db = new PGlite(target, {
    loadDataDir: new Blob([await readFile(file)]),
  });
  try {
    await db.waitReady;
    console.log(
      await db
        .query("SELECT count(*) AS poems FROM poems")
        .then((r) => r.rows[0]),
    );
  } finally {
    await db.close();
  }
}
console.log("完成", action);
