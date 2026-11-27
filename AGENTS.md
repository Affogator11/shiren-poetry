# 诗人项目约定

- 使用 Node.js 24。开发为 `npm install`、`npm run dev`。交付前运行 `npm test`、`npm run typecheck`、`npm run build`。生产构建后运行 `npm run test:api` 和 `npm run test:browser`，后者使用本机 Chrome（可设置 CHROME_PATH）。`npm run bench` 在隔离库压测 10 万条检索记录。
- DATABASE_URL 指向 PostgreSQL；留空时使用单进程 PGlite。本地目录默认 .poet/database。迁移与首批数据导入由 lib/db.ts 初始化。新增迁移采用新标识并确保重复运行安全，不可复用已有标识覆盖历史版本。
- 诗库修改使用 poetry-corpus；格律使用 chinese-prosody；辅导使用 poetry-coach；报告与模型回归使用 poetry-critique-eval。项目 Skill 位于 .agents/skills。
- 版本 ID 与原文分行构成摘句锚点。保存定稿先于调用模型。报告内部的行号从 1 起，摘句索引从 0 起，两者都包含空行。
- 私人数据按会话所有者与修订号同步，冲突保留双方稿件。日志仅记汇总。测试使用隔离数据库和自创诗稿。

