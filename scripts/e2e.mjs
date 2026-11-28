import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import { mkdtemp, mkdir, access } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
const folder = await mkdtemp(path.join(tmpdir(), "shiren-e2e-"));
const port = process.env.TEST_PORT || "3196",
  base = "http://127.0.0.1:" + port;
const child = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", port],
  {
    windowsHide: true,
    env: {
      ...process.env,
      DATABASE_URL: "",
      POET_DATA_DIR: folder,
      OPENAI_API_KEY: "",
      POET_MODEL_ENDPOINT: "",
      POET_MODEL_TOKEN: "",
      POET_ADMIN_TOKEN: "isolated-test-only",
    },
    stdio: ["ignore", "ignore", "inherit"],
  },
);
let browser;
try {
  for (let i = 0; i < 80; i++) {
    if (child.exitCode !== null) throw Error("测试服务未启动");
    if (
      await fetch(base)
        .then((r) => r.ok)
        .catch(() => false)
    )
      break;
    await new Promise((r) => setTimeout(r, 250));
  }
  const candidates = [
    process.env.CHROME_PATH,
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "/usr/bin/chromium",
  ].filter(Boolean);
  let exe;
  for (const candidate of candidates) {
    try {
      await access(candidate);
      exe = candidate;
      break;
    } catch {}
  }
  if (!exe) throw Error("请配置 CHROME_PATH");
  browser = await chromium.launch({ executablePath: exe, headless: true });
  const mobile = await browser.newContext({
      viewport: { width: 390, height: 844 },
    }),
    pg = await mobile.newPage();
  const errors = [];
  pg.on("pageerror", (e) => errors.push(e.message));
  await pg.goto(base);
  const find = pg.getByRole("textbox", { name: "搜索诗词" });
  await find.fill("明月松間");
  await pg
    .getByRole("button", { name: /山居秋暝.*王维/ })
    .first()
    .click();
  await pg.getByRole("button", { name: "清泉石上流。", exact: true }).click();
  await pg
    .getByRole("button", { name: "收藏摘句", exact: true })
    .last()
    .click();
  await pg.getByRole("button", { name: "带入创作室" }).click();
  await pg.getByRole("button", { name: "借用手法", exact: true }).click();
  await pg.getByRole("button", { name: /并置两幅画/ }).click();
  await pg.getByText("并置两幅画", { exact: true }).waitFor();
  await pg.getByRole("textbox", { name: "作品标题" }).fill("渡口");
  const editor = pg.getByRole("textbox", { name: "诗歌正文" });
  await editor.fill("渡船靠岸\n我把伞收好");
  await pg.getByLabel("辅导方式").selectOption("给备选写法");
  await pg.getByRole("button", { name: "本地写作练习" }).click();
  await pg.getByRole("button", { name: "采纳为新行" }).click();
  assert.match(await editor.inputValue(), /窗纸/);
  await pg.getByRole("button", { name: "撤销采纳" }).click();
  await pg.getByRole("button", { name: "定稿并鉴赏" }).click();
  await pg.getByText("本地形式观察", { exact: true }).waitFor();
  await pg.getByText("模型服务尚未配置", { exact: false }).waitFor();
  await editor.fill("渡船靠岸\n岸上的人收起伞");
  await pg.getByRole("button", { name: "对照修订稿" }).click();
  await pg.getByRole("heading", { name: "定稿原文" }).waitFor();
  await pg.getByRole("button", { name: "继续修订" }).click();
  await mobile.setOffline(true);
  await pg.reload();
  await pg.getByRole("button", { name: "导航菜单" }).click();
  await pg.getByRole("button", { name: "私人创作室", exact: true }).click();
  assert.equal(await editor.inputValue(), "渡船靠岸\n岸上的人收起伞");
  await pg.getByText("并置两幅画", { exact: true }).waitFor();
  await mobile.setOffline(false);
  await pg.getByRole("button", { name: "导航菜单" }).click();
  await pg.getByRole("button", { name: /访客书房/ }).click();
  await pg.getByRole("button", { name: "注册账号" }).click();
  const name = "reader-" + randomUUID(),
    pw = randomUUID();
  await pg.getByLabel("用户名", { exact: true }).fill(name);
  await pg.getByLabel("密码", { exact: true }).fill(pw);
  await pg.getByRole("button", { name: "创建账号", exact: true }).click();
  await pg.getByText("已登录，私人文集已合并").waitFor();
  const desktop = await browser.newContext({
      viewport: { width: 1440, height: 980 },
    }),
    p = await desktop.newPage();
  await p.goto(base);
  await p.getByRole("button", { name: /访客书房/ }).click();
  await p.getByLabel("用户名", { exact: true }).fill(name);
  await p.getByLabel("密码", { exact: true }).fill(pw);
  await p.getByRole("button", { name: "登录", exact: true }).click();
  await p.getByText("已登录，私人文集已合并").waitFor();
  await p.getByRole("button", { name: "收藏摘句", exact: true }).click();
  await p.getByRole("button", { name: /山居秋暝.*王维/ }).click();
  assert.equal(
    await p
      .getByRole("button", { name: "清泉石上流。", exact: true })
      .getAttribute("aria-pressed"),
    "true",
  );
  await p.getByRole("button", { name: "个人文集", exact: true }).click();
  await p.getByRole("button", { name: /渡口/ }).first().click();
  await p.getByText("并置两幅画", { exact: true }).waitFor();
  await p.getByRole("button", { name: "王维《山居秋暝》" }).click();
  assert.equal(
    await p
      .getByRole("button", { name: "清泉石上流。", exact: true })
      .getAttribute("aria-pressed"),
    "true",
  );
  await p.getByRole("button", { name: "返回创作室" }).click();
  await p.getByText("并置两幅画", { exact: true }).waitFor();
  await p.getByRole("button", { name: "个人文集", exact: true }).click();
  await p.getByRole("button", { name: "移入回收站" }).click();
  await p.getByRole("button", { name: "回收站", exact: true }).click();
  await p.getByRole("button", { name: "恢复作品" }).click();
  await p.getByRole("button", { name: "返回文集" }).click();
  await p.getByRole("button", { name: "导出", exact: true }).click();
  const down = p.waitForEvent("download");
  await p.getByRole("button", { name: "确认导出" }).click();
  assert.match((await down).suggestedFilename(), /\.md$/);
  const unauth = await fetch(base + "/api/sync", {
    method: "POST",
    body: "{}",
  });
  assert.equal(unauth.status, 401);
  await p.getByRole("button", { name: "发现诗库", exact: true }).click();
  await p.getByRole("textbox", { name: "搜索诗词" }).fill("你的好处，在温柔里");
  await p.getByRole("button", { name: /Sonnet 18.*莎士比亚/ }).click();
  const translatedEdition = await p.getByLabel("阅读版本").inputValue();
  await p
    .getByRole("button", { name: "怎么拿夏天来比你？", exact: true })
    .click();
  await p
    .locator(".panel")
    .getByRole("button", { name: "收藏摘句", exact: true })
    .click();
  await p
    .locator("nav")
    .getByRole("button", { name: "收藏摘句", exact: true })
    .click();
  await p.getByRole("button", { name: /Sonnet 18.*莎士比亚/ }).click();
  assert.equal(await p.getByLabel("阅读版本").inputValue(), translatedEdition);
  assert.equal(await p.locator(".verse[aria-pressed=true]").count(), 2);
  await p.getByRole("button", { name: "发现诗库", exact: true }).click();
  await p.getByRole("button", { name: "阅读全诗" }).waitFor();
  await p.locator(".poem-card").first().waitFor();
  await mkdir("test-results", { recursive: true });
  await p.locator(".toast").waitFor({ state: "hidden" });
  await p.screenshot({ path: "test-results/library-desktop.png" });
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForFunction(
    () => document.querySelector(".sidebar").getBoundingClientRect().right <= 1,
  );
  await p.screenshot({ path: "test-results/library-mobile.png" });
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    true,
  );
  assert.deepEqual(errors, []);
  console.log(
    "PASS: mobile search / excerpt / draft / coaching / revision / offline reload / registration / cross-device origin / trash / export / unauthorized access",
  );
} finally {
  await browser?.close();
  child.kill();
}
