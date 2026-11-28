# 诗人

面向手机与电脑的中文诗库、私人创作室和作品鉴赏应用。Next.js、TypeScript、PostgreSQL，客户端草稿保存在 IndexedDB。

## 本机启动

使用 Node.js 24，在项目目录执行：

```sh
npm ci
npm run build
npm start
```

浏览器打开 http://localhost:3000。开发时运行 `npm run dev`。生产构建会缓存网页外壳，首次联网打开后可离线改稿。服务工作线程需要 localhost 或 HTTPS。

## 数据与账号

- 默认使用嵌入式 PostgreSQL（PGlite），存储在 .poet/database，单目录限一个应用进程。部署多进程时给 DATABASE_URL 配置独立 PostgreSQL 实例。启动后自动建表、索引并导入 data/seed.json。
- 内置馆藏 1,512 部、1,517 个可定位版本。第二批收入《诗经》305 篇、《楚辞》65 篇、宋词 269 阕、元散曲 564 篇和莎士比亚十四行诗 147 首。两批合计收齐 154 首莎士比亚十四行诗。来源与使用依据逐版本记录；数字整理本许可位于 data/。启动时增量导入，已有版本及私人摘句继续使用原标识。
- 管理员在服务器设置 POET_ADMIN_TOKEN，通过 /admin 导入 JSON 数组、审核、纠错和下架。格式见 data/seed.json。作品 id 去重；修改已发布正文时使用新版本 id。书目条目以空 text 和合法来源 URL 表示。
- 账号采用随机盐 scrypt 密码摘要及 HttpOnly 会话 Cookie。生产域名使用 HTTPS。浏览器离线副本留在本设备，退出账号前先同步，退出后清除本机账号文集。
- 默认备份：先停止使用目标目录的应用进程，运行 `node scripts/backup.mjs save archive.gz`。运行 `node scripts/backup.mjs restore archive.gz NEW_DIRECTORY` 恢复到新目录，再设置 POET_DATA_DIR 为该目录。外部 PostgreSQL 模式使用 pg_dump / pg_restore，恢复时将 DATABASE_URL 指向新建的空数据库。备份含私人稿件与账号资料，应放在受控位置。

## 模型与文学评审

若服务器需要代理访问模型接口，在 `.env.local` 设置 `HTTPS_PROXY` 为实际代理地址，并设置 `NO_PROXY=localhost,127.0.0.1,::1`。使用 Node.js 24.14 或更高版本，重新运行 `npm start` 或 `npm run dev` 后生效。

复制 .env.example 为 .env.local 后配置服务端 OPENAI_API_KEY 和可用的 OPENAI_MODEL。如选择自有兼容模型服务，在服务器分别设置 POET_MODEL_ENDPOINT（完整 chat/completions 地址）和该服务专用 POET_MODEL_TOKEN。模型接收当前稿、作者填写的目标和保留项，以及明确授权的旧作和带入的摘句。AI_OUTPUT_PRICE 和 AI_INPUT_PRICE 均以每百万 tokens 的单价计。模型错误或缺失密钥时保留定稿，页面显示本地观察和重试入口。
 
模型需返回每条解读对应的原句和行号，服务端逐条校验。格律检查使用 data/rhymes.json 中两部韵书，字位和作者择音单列。数据整理本可能漏字，待考字不判错。

data/review-cases.json 收录 68 个文学评审样例。发布评审请记录评审者、模型和提示词版本，对具体性、作者意图和可操作性各给 0–2 分并说明理由。自动化结果不计作人工文学评分。

## 验证

```sh
npm test
npm run typecheck
npm run build
npm run test:api
npm run test:browser
npm run bench
```

API 测试在临时目录演练账号隔离、冲突、重复导入、撤稿和备份恢复。浏览器测试使用本机 Chrome 与两个隔离会话，覆盖手机阅读摘句、离线草稿、跨设备登录、版本鉴赏、回收站和导出。可通过 CHROME_PATH 指定 Chrome 路径。压测衡量嵌入式数据库的查询与分页耗时，线上全链路延迟需在部署环境测量。

