import { createServer } from "node:http";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { mkdtemp } from "node:fs/promises";
import { once } from "node:events";
import { tmpdir } from "node:os";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
const temp = await mkdtemp(path.join(tmpdir(), "shiren-api-")),
  dir = path.join(temp, "db"),
  backup = path.join(temp, "library.gz"),
  restored = path.join(temp, "restored");
const provider = createServer(async (request, response) => {
  let raw = "";
  for await (const part of request) raw += part;
  const input = JSON.parse(JSON.parse(raw).messages.at(-1).content);
  if (["额度测试", "限速测试"].includes(input.title)) {
    const code = input.title === "额度测试" ? "credit_balance_exhausted" : "rate_limit_exceeded";
    response.writeHead(429, { "content-type": "application/json" });
    response.end(JSON.stringify({ error: { code } }));
    return;
  }
  const quote =
    input.title === "错引测试" ? "故意错引" : input.body.split("\n")[0];
  const reply =
    input.kind === "coach"
      ? { comment: "你想保留哪一次停顿？", candidate: "不应采纳" }
      : {
          findings: [{ line: 1, quote, aspect: "起笔", comment: "测试用解读" }],
        };
  response.setHeader("content-type", "application/json");
  response.end(
    JSON.stringify({
      choices: [{ message: { content: JSON.stringify(reply) } }],
      usage: { prompt_tokens: 12, completion_tokens: 5 },
    }),
  );
});
provider.listen(0, "127.0.0.1");
await once(provider, "listening");
const env = {
  ...process.env,
  POET_DATA_DIR: dir,
  DATABASE_URL: "",
  OPENAI_API_KEY: "",
  POET_MODEL_ENDPOINT:
    "http://127.0.0.1:" + provider.address().port + "/v1/chat/completions",
  POET_MODEL_TOKEN: "test-fixture",
  POET_ADMIN_TOKEN: "integration-only",
};
const port = process.env.API_TEST_PORT || "3197",
  base = "http://127.0.0.1:" + port;
const processRef = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", port],
  { env, windowsHide: true, stdio: ["ignore", "ignore", "inherit"] },
);
async function req(action, body, cookie = "", admin = false) {
  const r = await fetch(base + "/api/" + action, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      "content-type": "application/json",
      cookie,
      ...(admin ? { "x-poet-admin": env.POET_ADMIN_TOKEN } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return {
    status: r.status,
    body: await r.json(),
    cookie: r.headers.get("set-cookie")?.split(";")[0] || "",
  };
}
try {
  for (let i = 0; i < 60; i++) {
    if (
      await fetch(base)
        .then((r) => r.ok)
        .catch(() => false)
    )
      break;
    await new Promise((r) => setTimeout(r, 300));
  }
  const a = await req("register", {
      name: "test-a",
      password: "test-password",
    }),
    b = await req("register", { name: "test-b", password: "test-password" });
  assert.equal(a.status, 200);
  assert.equal(b.status, 200);
  const s = { ...a.body.shelf, history: ["private-reference"] };
  assert.equal(
    (await req("sync", { owner: a.body.id, rev: 0, shelf: s }, a.cookie))
      .status,
    200,
  );
  assert.equal(
    (await req("sync", { owner: a.body.id, rev: 1, shelf: s }, b.cookie))
      .status,
    401,
  );
  assert.deepEqual(
    (await req("session", undefined, b.cookie)).body.shelf.history,
    [],
  );
  assert.equal(
    (await req("sync", { owner: a.body.id, rev: 0, shelf: s }, a.cookie))
      .status,
    409,
  );
  assert.equal((await req("admin")).status, 403);
  const seed = (await req("poem?id=shan-ju-qiu-ming")).body;
  const sample = { ...seed, id: "review-check", title: "审核样本" },
    before = (await req("facets")).body.total;
  for (let n = 0; n < 2; n++) {
    assert.equal(
      (await req("admin", { op: "stage", items: [sample] }, "", true)).status,
      200,
    );
    assert.equal(
      (await req("admin", { op: "approve", id: sample.id }, "", true)).status,
      200,
    );
  }
  assert.equal((await req("facets")).body.total, before + 1);
  await req(
    "admin",
    {
      op: "stage",
      items: [
        {
          ...sample,
          versions: [{ ...sample.versions[0], text: "改过的正文" }],
        },
      ],
    },
    "",
    true,
  );
  assert.equal(
    (await req("admin", { op: "approve", id: sample.id }, "", true)).status,
    400,
  );
  assert.equal(
    (await req("admin", { op: "withdraw", id: sample.id }, "", true)).status,
    200,
  );
  assert.equal((await req("poem?id=review-check")).status, 404);
  for (const [title, message] of [["额度测试", /额度已耗尽/], ["限速测试", /请求频率/]]) {
    const result = await req("assist", { kind: "report", title, body: "灯亮了" });
    assert.match(result.body.error, message);
  }
  assert.equal(
    (
      await req("assist", {
        kind: "report",
        title: "错引测试",
        body: "渡口的灯还亮着",
      })
    ).status,
    503,
  );
  const analysis = await req("assist", {
    kind: "report",
    title: "测试稿",
    body: "明月松间照，\n我把伞收好",
  });
  assert.equal(analysis.status, 200);
  assert.equal(analysis.body.findings[0].quote, "明月松间照，");
  assert.ok(analysis.body.references.length > 0);
  const coach = await req("assist", {
    kind: "coach",
    body: "车站的钟",
    mode: "只问我问题",
  });
  assert.equal(coach.body.candidate, "");
  assert.match(coach.body.comment, /？$/);
  console.log(
    "PASS: model protocol fixture, exact quote validation, traceable library reference, question-only mode",
  );
  console.log(
    "PASS: account ownership, stale revision, idempotent import, edition protection, withdrawal, model failure",
  );
} finally {
  const exit = once(processRef, "exit");
  processRef.kill();
  await exit;
  provider.close();
}
for (const args of [
  ["save", backup],
  ["restore", backup, restored],
]) {
  const result = spawnSync(process.execPath, ["scripts/backup.mjs", ...args], {
    env,
    encoding: "utf8",
    timeout: 60000,
  });
  if (result.status !== 0) throw Error(result.stderr.slice(-1400));
  console.log(result.stdout.trim());
}
const db = new PGlite(restored);
try {
  const restoredShelf = (
    await db.query("SELECT shelf FROM users WHERE name='test-a'")
  ).rows[0].shelf;
  assert.deepEqual(restoredShelf.history, ["private-reference"]);
  console.log("PASS: recovered account and private shelf from database backup");
} finally {
  await db.close();
}
