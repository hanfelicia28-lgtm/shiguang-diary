# Pocket Planet 数据库

运行目标：Supabase PostgreSQL + Supabase Auth。此目录公开保存结构和测试，**不保存私人正文或密钥**。

本次交付的是可执行、已测试的数据库设计。尚未创建 Supabase 云项目，尚未连接前端账号与同步；当前正式网站仍使用浏览器本地存储。

- [建表与 RLS 权限脚本](migrations/202612040001_initial.sql)：在新 Supabase 项目中执行一次。
- [完整中文设计与部署说明](design.md) / [独立 HTML 版本](design.html)。
- [旧备份转换](convert-backups.mjs)：只在本地转换，不自动上传。
- [数据库权限测试](tests/schema.test.mjs)：用 PGlite 执行 PostgreSQL SQL，模拟 Supabase Auth 的最小契约。

## 本地验证

需要 Node.js 20+ 和 pnpm 11。

```sh
pnpm --dir database install --frozen-lockfile
node --test database/tests/*.test.mjs
node --test tests/*.test.mjs
```

PGlite 测试验证 SQL 与行级权限；不替代真实 Supabase 项目的 Auth、PostgREST、邮件登录、部署和网络联调。测试从不连接真实项目。

## 转换浏览器备份

先在正式网站导出日记 JSON 与收藏 JSON，保留原始文件。取得未来登录账号在 Supabase Auth 中的 UUID 后运行：

```sh
node database/convert-backups.mjs --user-id 11111111-1111-4111-8111-111111111111 --diary /path/to/diary.json --collections /path/to/collections.json
```

命令中的 UUID 是示例，须换成自己的 Auth 用户 ID。默认输出到已被 Git 忽略的 `database/private/import.private.json`；已有文件不会覆盖。输出只是导入计划，**不是已经上传或同步**。

## 目录边界

只有 migrations、说明、测试和转换工具可提交。`.env`、`*.private.json` 与 `database/private/` 被 Git 忽略。不要把实际日记、备份、数据库导出、密码、service_role/secret key 放在公开 GitHub 或网页代码中。
