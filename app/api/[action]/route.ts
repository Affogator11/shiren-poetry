import { NextRequest, NextResponse } from "next/server";
import {
  randomBytes,
  randomUUID,
  createHash,
  scrypt as scryptCb,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";
import { db, event, fold, tokens, putPoem, take } from "../../../lib/db";
import { assist } from "../../../lib/ai";
import { emptyShelf } from "../../../lib/types";
import type { Poem } from "../../../lib/types";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ action: string }> };
const scrypt = promisify(scryptCb);
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const json = (data: unknown, status = 200) =>
  NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
const err = (message: string, status = 400) => json({ error: message }, status);
async function user(r: NextRequest) {
  const token = r.cookies.get("poet-session")?.value;
  if (!token) return null;
  return (
    (
      await (
        await db()
      ).query(
        "SELECT u.id,u.name,u.shelf,u.rev FROM sessions s JOIN users u ON s.owner=u.id WHERE s.token=$1 AND s.expires>now()",
        [hash(token)],
      )
    ).rows[0] || null
  );
}
const admin = (r: NextRequest) =>
  !!process.env.POET_ADMIN_TOKEN &&
  hash(r.headers.get("x-poet-admin") || "") ===
    hash(process.env.POET_ADMIN_TOKEN);
const fields = [
  "era",
  "region",
  "language",
  "genre",
  "theme",
  "author",
] as const;
export async function GET(r: NextRequest, ctx: Ctx) {
  try {
    const { action } = await ctx.params,
      params = r.nextUrl.searchParams,
      store = await db();
    if (action === "session") {
      const u = await user(r);
      return json(u || { id: null });
    }
    if (action === "poem") {
      const row = (
        await store.query("SELECT item FROM poems WHERE published AND id=$1", [
          params.get("id"),
        ])
      ).rows[0];
      return row ? json(row.item) : err("该版本已下架或不存在。", 404);
    }
    if (action === "catalog") {
      const values: any[] = [],
        clauses = ["published"];
      const add = (v: any) => {
        values.push(v);
        return "$" + values.length;
      };
      const q = fold((params.get("q") || "").slice(0, 120));
      if (q) {
        clauses.push("grams @> " + add(tokens(q)) + "::text[]");
        if (Array.from(q).length > 2)
          clauses.push("strpos(searchable," + add(q) + ")>0");
      }
      for (const k of fields)
        if (params.get(k))
          clauses.push("item->>'" + k + "'=" + add(params.get(k)));
      const selection = params.get("selection");
      if (selection === "mountain")
        clauses.push("item->>'theme' IN ('山水','山居','春景','寻访')");
      if (selection === "moon")
        clauses.push("item->>'theme' IN ('月夜','相思','思乡','怀友','思亲')");
      const category = params.get("category");
      if (category === "古典诗词")
        clauses.push(
          "item->>'region'='中国' AND item->>'genre' NOT IN ('现代诗','新诗')",
        );
      if (category === "现代诗")
        clauses.push(
          "item->>'genre' IN ('现代诗','新诗') AND item->>'region'='中国'",
        );
      if (category === "海外诗选") clauses.push("item->>'region'<>'中国'");
      const where = clauses.join(" AND "),
        page = Math.max(
          0,
          Math.min(100000, parseInt(params.get("page") || "0") || 0),
        );
      const count = Number(
        (
          await store.query(
            "SELECT count(*) n FROM poems WHERE " + where,
            values,
          )
        ).rows[0].n,
      );
      const rows = (
        await store.query(
          "SELECT item FROM poems WHERE " +
            where +
            " ORDER BY id LIMIT 12 OFFSET " +
            add(page * 12),
          values,
        )
      ).rows;
      if (q && !count) await event("search-empty");
      return json({
        total: count,
        items: rows.map(({ item }) => {
          const p = item as Poem;
          let match;
          if (q)
            for (const v of p.versions) {
              const lines = v.text.split("\n");
              const i = lines.findIndex((l) => fold(l).includes(q));
              if (i >= 0) {
                const start = fold(lines[i]).indexOf(q);
                match = {
                  edition: v.id,
                  line: i,
                  text: lines[i],
                  start,
                  length: q.length,
                };
                break;
              }
            }
          return { ...p, match };
        }),
      });
    }
    if (action === "facets") {
      const facets = (
        await store.query(
          "SELECT " +
            fields
              .map((k) => "array_agg(DISTINCT item->>'" + k + "') AS " + k)
              .join(",") +
            ", count(*)::int AS total FROM poems WHERE published",
        )
      ).rows[0];
      const totals = (
        await store.query(
          "SELECT count(DISTINCT id) FILTER (WHERE v->>'text'<>'')::int AS full,count(*) FILTER (WHERE coalesce(v->>'translator','')<>'')::int AS translations FROM poems CROSS JOIN LATERAL jsonb_array_elements(item->'versions') v WHERE published",
        )
      ).rows[0];
      const feature = (
        await store.query(
          "SELECT item FROM poems WHERE published ORDER BY (id='shan-ju-qiu-ming') DESC,id LIMIT 1",
        )
      ).rows[0];
      return json({ ...facets, ...totals, featured: feature?.item });
    }
    if (action === "admin" && admin(r)) {
      const metrics = (
        await store.query(
          "SELECT kind,count(*) n,round(avg(elapsed)) ms,sum(input) input,sum(output) output FROM events WHERE stamp>now()-interval '7 days' GROUP BY kind",
        )
      ).rows;
      return json({
        queue: (
          await store.query(
            "SELECT id,item FROM submissions ORDER BY stamp DESC LIMIT 200",
          )
        ).rows,
        metrics: metrics.map((m) => ({
          ...m,
          cost:
            process.env.AI_INPUT_PRICE && process.env.AI_OUTPUT_PRICE
              ? (m.input * Number(process.env.AI_INPUT_PRICE) +
                  m.output * Number(process.env.AI_OUTPUT_PRICE)) /
                1e6
              : null,
        })),
      });
    }
    return err("没有访问权限", 403);
  } catch {
    return err("数据库暂时不可用。", 503);
  }
}
function validPoem(p: any): p is Poem {
  return (
    p &&
    [
      "id",
      "title",
      "author",
      "era",
      "region",
      "language",
      "genre",
      "theme",
    ].every((k) => typeof p[k] === "string" && p[k].trim()) &&
    Array.isArray(p.versions) &&
    p.versions.length > 0 &&
    new Set(p.versions.map((v: any) => v.id)).size === p.versions.length &&
    p.versions.every(
      (v: any) =>
        v &&
        ["id", "label", "source", "rights", "url"].every(
          (k) => typeof v[k] === "string" && v[k].trim(),
        ) &&
        /^https?:\/\//.test(v.url) &&
        typeof v.text === "string",
    )
  );
}
export async function POST(r: NextRequest, ctx: Ctx) {
  try {
    if (
      r.headers.get("origin") &&
      new URL(r.headers.get("origin")!).host !== r.headers.get("host")
    )
      return err("请求来源无效", 403);
    const text = await r.text();
    if (text.length > 5000000) return err("数据超过本次提交上限", 413);
    const b = JSON.parse(text);
    const { action } = await ctx.params,
      store = await db();
    if (["login", "register"].includes(action)) {
      const name = String(b.name || "")
          .trim()
          .toLowerCase(),
        pass = String(b.password || "");
      if (
        name.length < 2 ||
        name.length > 64 ||
        pass.length < 8 ||
        pass.length > 256
      )
        return err("用户名需 2–64 个字符，密码至少 8 个字符。");
      if (!(await take("login:" + hash(name), 30, 900)))
        return err("尝试次数过多，请稍后重试。", 429);
      let u;
      if (action === "register") {
        const salt = randomBytes(16).toString("hex"),
          derived = (await scrypt(pass, salt, 64)) as Buffer;
        u = (
          await store.query(
            "INSERT INTO users(id,name,password,shelf) VALUES($1,$2,$3,$4::jsonb) ON CONFLICT(name) DO NOTHING RETURNING id,name,shelf,rev",
            [
              randomUUID(),
              name,
              salt + "." + derived.toString("hex"),
              JSON.stringify(emptyShelf()),
            ],
          )
        ).rows[0];
        if (!u) return err("该用户名已被使用。", 409);
      } else {
        u = (await store.query("SELECT * FROM users WHERE name=$1", [name]))
          .rows[0];
        const [salt, h] = (u?.password || "dummy." + "00".repeat(64)).split(
          ".",
        );
        if (
          !timingSafeEqual(
            (await scrypt(pass, salt, 64)) as Buffer,
            Buffer.from(h, "hex"),
          ) ||
          !u
        )
          return err("用户名或密码有误。", 401);
        delete u.password;
      }
      const token = randomBytes(32).toString("hex");
      await store.query(
        "INSERT INTO sessions VALUES($1,$2,now()+interval '30 days')",
        [hash(token), u.id],
      );
      const res = json(u);
      res.cookies.set("poet-session", token, {
        httpOnly: true,
        sameSite: "lax",
        secure: r.nextUrl.protocol === "https:",
        path: "/",
        maxAge: 2592000,
      });
      return res;
    }
    const u = await user(r);
    if (action === "logout") {
      await store.query("DELETE FROM sessions WHERE token=$1", [
        hash(r.cookies.get("poet-session")?.value || ""),
      ]);
      const res = json({ ok: true });
      res.cookies.delete("poet-session");
      return res;
    }
    if (action === "sync") {
      if (!u || u.id !== b.owner) return err("请重新登录以同步。", 401);
      const s = b.shelf;
      if (
        !s ||
        !Array.isArray(s.drafts) ||
        !Array.isArray(s.clips) ||
        !Array.isArray(s.history) ||
        typeof s.preferred !== "string"
      )
        return err("文集格式错误。");
      const out = await store.query(
        "UPDATE users SET shelf=$1::jsonb,rev=rev+1 WHERE id=$2 AND rev=$3 RETURNING rev",
        [JSON.stringify(s), u.id, b.rev],
      );
      return out.rows.length
        ? json(out.rows[0])
        : json(
            {
              conflict: true,
              ...(
                await store.query("SELECT shelf,rev FROM users WHERE id=$1", [
                  u.id,
                ])
              ).rows[0],
            },
            409,
          );
    }
    if (action === "delete-account" && u) {
      if (b.confirm !== u.name) return err("请输入账号名确认删除。");
      await store.query("DELETE FROM users WHERE id=$1", [u.id]);
      const res = json({ ok: true });
      res.cookies.delete("poet-session");
      return res;
    }
    if (action === "assist") {
      if (
        !["report", "coach"].includes(b.kind) ||
        typeof b.body !== "string" ||
        b.body.length > 16000 ||
        text.length > 36000 ||
        (b.kind === "report" && !b.body.trim())
      )
        return err("请将单篇鉴赏控制在 16000 字以内。");
      try {
        return json(await assist(b, u?.id || "guest"));
      } catch (e) {
        return err((e as Error).message, 503);
      }
    }
    if (action === "admin" && admin(r)) {
      if (b.op === "stage") {
        if (
          !Array.isArray(b.items) ||
          b.items.length > 1000 ||
          !b.items.every(validPoem)
        ) {
          await event("import-error");
          return err("请检查每首作品、版本、来源和使用依据。");
        }
        for (const p of b.items)
          await store.query(
            "INSERT INTO submissions(id,item) VALUES($1,$2::jsonb) ON CONFLICT(id) DO UPDATE SET item=excluded.item",
            [p.id, JSON.stringify(p)],
          );
        return json({ count: new Set(b.items.map((p: Poem) => p.id)).size });
      }
      if (b.op === "approve") {
        const p = (
          await store.query("SELECT item FROM submissions WHERE id=$1", [b.id])
        ).rows[0]?.item;
        if (!p) return err("此条待审作品已处理。");
        const staged = JSON.stringify(p);
        const old = (
          await store.query("SELECT item FROM poems WHERE id=$1", [b.id])
        ).rows[0]?.item as Poem | undefined;
        if (old) {
          for (const v of old.versions) {
            const next = p.versions.find((n: any) => n.id === v.id);
            if (next && next.text !== v.text)
              return err("正文发生变化时请使用新版本 ID。");
            if (!next) p.versions.push(v);
          }
        }
        if (!(await putPoem(store, p, true, old)))
          return err("馆藏已被另一位编辑更新，请重新审核。", 409);
        await store.query(
          "DELETE FROM submissions WHERE id=$1 AND item=$2::jsonb",
          [b.id, staged],
        );
        return json({ ok: true });
      }
      if (b.op === "withdraw") {
        await store.query("UPDATE poems SET published=false WHERE id=$1", [
          b.id,
        ]);
        return json({ ok: true });
      }
      if (b.op === "reject") {
        await store.query("DELETE FROM submissions WHERE id=$1", [b.id]);
        return json({ ok: true });
      }
    }
    return err("没有访问权限", 403);
  } catch {
    return err("请求未完成，请检查输入并重试。", 400);
  }
}
