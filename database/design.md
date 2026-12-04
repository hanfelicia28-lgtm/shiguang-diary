# Pocket Planet 数据库设计与部署说明

设计日期：2026-12-04。目标是为日记、书籍、电影、书评和影评提供可持续保存的数据结构，同时把私人记录与公开展示分开。技术方案为 GitHub 保存代码和 SQL，Supabase 托管 PostgreSQL 与账号认证。当前交付为数据库设计、执行脚本、测试和导入转换工具；云项目尚未创建，前端登录与云同步尚未接入。

## 部署关系与当前状态

访问者 → GitHub Pages 网站 → Supabase Auth 登录 → 受行级权限保护的 PostgreSQL。未登录访问者未来只能读取主动发布的展览快照。

GitHub Pages 是静态托管，不能直接运行 PostgreSQL 或作为可多人写入的在线数据库。把 SQLite 或 JSON 文件推送到公开仓库不会自动实现账号隔离、即时保存或云同步。实际私人正文应存在数据库中，不进入 Git 历史。

本次不会搬走或删除现有浏览器数据，也没有读取、上传用户的实际日记。正式站仍是本地保存模式。要真正跨设备保存，还须建立 Supabase 项目并接入网站账号与同步。


## 表与关系

| 表 | 用途 | 主要字段与关系 |
| --- | --- | --- |
| auth.users | 由 Supabase Auth 管理账号；不自建密码表。 | UUID 主键。删除账号会级联删除其业务记录。 |
| planet_profiles | 私人账号资料。 | user_id、display_name、created_at、updated_at、revision。user_id 对应 auth.users。没有公开邮箱字段。 |
| planet_diary_entries | 日记与随手记，始终私密。 | 复合主键 (user_id,id)；entry_type、title、content、entry_date、mood、tags、pinned、deleted_at。保留现有回收站逻辑。 |
| planet_collection_items | 个人书籍和电影收藏。 | 复合主键 (user_id,id)；kind=book/film、name、creator、release_year、cover_url、state、note。短评 note 兼容当前网站。 |
| planet_reviews | 独立书评、影评及重读／重看的记录。 | (user_id,collection_item_id) 只能关联自己的收藏；title、body、rating、experienced_on、contains_spoilers、deleted_at。一件收藏可有多篇评论。 |
| planet_showcase_entries | 明确选择后才发布的展览快照。 | 关联自己的同种书影；title、creator、cover_url、caption、sort_order、published_at。只存准备公开的字段，不直接暴露日记或私人评论。 |


## 字段约束与兼容

| 对象 | 约束或行为 |
| --- | --- |
| 记录 ID | 现有日记和收藏可能使用非 UUID ID，业务 ID 使用 1–128 字符 text。主键包含 user_id，不同账号可保留相同旧 ID。公开展览的 ID 使用 UUID。 |
| 日记 | 标题最多 160 字符，正文最多 2,000,000 字符；date 为日期；心情值沿用当前模型。tags 为最多 30 个字符串，每个最多 100 字符。 |
| 书影收藏 | 名称最多 160 字符且非空；creator 最多 160；release_year 为空或四位数字；state 为 wish/reading/done/favorite，电影不可设置为 reading。note 最多 4,000 字符。 |
| 书评影评 | 标题最多 160，正文最多 2,000,000 字符；rating 可空，范围 0–5，以 0.5 为间隔；可记录实际观看／阅读日期和剧透标记。 |
| 封面 | cover_url 可空或使用 HTTPS；数据库拒绝明显带登录信息的 URL。前端仍应使用 URL 解析与图片失败占位，不将封面地址当作可信 HTML。 |
| 时间与并发 | 每表带 created_at、updated_at、revision；插入可保留导入时间。更新时数据库保留 created_at，重置 updated_at 并将 revision 加一。更新条件应包含旧 revision，避免静默覆盖。 |
| 回收与删除 | 日记、评论用 deleted_at 软删除。硬删除收藏会级联删除其评论和展览快照，UI 应在明确确认后执行；本次没有执行任何真实删除。 |
| 查询索引 | 按账号＋日记日期、回收站、书影种类／状态、评论归属／日期及公开展览顺序建立索引。中文全文检索留待实际查询量和分词需求确定后实现。 |


## 访问权限

| 身份 | 允许 | 拒绝 |
| --- | --- | --- |
| 匿名访客 | 只读 published_at 已设置且到期的展览快照。 | 访问日记、账号资料、个人收藏、私人评论；发布草稿、增加或修改记录。 |
| 已登录的记录主人 | 读取、添加、修改、删除自己的私人记录；管理自己的展览草稿与已发布快照。 | 读取别人的私人记录、冒用别人的 user_id、将评论挂到别人的收藏、修改别人的已发布展览。 |
| 其他已登录用户 | 阅读公开展览，管理自己的记录。 | 获取别人的私密正文，即使猜到记录 ID。 |
| 数据库管理员／服务端高权限 | 按服务权限维护数据库。 | 前端不得使用高权限密钥。RLS 不是端到端加密，不能宣称数据库管理员也看不到明文。 |

每张业务表启用并强制 RLS，查询与写入均检查 auth.uid()=user_id；复合外键进一步保证评论归属与账号一致。SQL 显式收紧 anon/authenticated 的表权限，公开读取只单独授予展览快照表。

公开快照只保存用户主动挑选的文字和封面。之后改动私密评论不会自动改变快照。published_at=null 即撤回当前 API 可见性，但无法收回访客此前已经复制或缓存的公开内容。


## 在 Supabase 创建数据库

- 创建一个自己的 Supabase 项目，选择适合的地区并保管数据库密码。项目是否产生费用取决于所选计划、存储与用量，选择时以服务页面为准。
- 在 SQL Editor 用数据库所有者执行 database/migrations/202612040001_initial.sql 一次。它是新库的首次迁移，不是可反复覆盖生产数据的脚本。已有同名表时先检查差异，不直接清库。
- 开启需要的登录方式，例如邮箱。配置正式站的 Site URL 与允许回调地址，并验证登录、退出与邮件回跳。当前仓库未实现这些页面或配置。
- 未来前端只配置项目 URL 与 publishable/anon key；用户登录后使用其会话 JWT，RLS 按账号判断权限。数据库密码、service_role key、secret key 只能留在可信服务端，禁止放进浏览器或公开仓库。
- 首个登录会话可插入自己的 planet_profiles；user_id 由数据库默认值取 auth.uid()。匿名状态插入业务数据会失败。
- 完成真实项目联调后，再启用云保存状态和跨设备同步；在此之前页面不能显示“已保存到云端”。

## 未来前端读写约定

新增数据：已登录客户端向 planet_diary_entries 或 planet_collection_items 插入字段，省略 user_id 由数据库补齐；写书评影评时填写自己的 collection_item_id。普通客户端使用当前登录身份，不能使用高权限凭据代替权限检查。

并发修改：先读取记录及 revision，UPDATE 时同时限制 user_id、id 和原 revision，并要求返回更新后的记录。影响行数为零时提示冲突或无权限，重新读取并让用户保留差异；不可无条件 upsert 覆盖另一设备的新文字。

展示端只请求 planet_showcase_entries 的已发布数据，按作者 user_id、kind 和 sort_order 过滤。记录端请求自己的收藏与评论。若展览需要他人可参观，须在 UI 明确预览公开字段并执行发布，不能把全部私密收藏直接推成公开。

签名图片与上传功能另行接入 Supabase Storage；日记附件应使用私人 bucket 与按账号限制的对象权限。本次没有建立图片存储、上传、签名链接、自动封面搜索或同步服务。


## 旧数据导入步骤

- 先从现有网站导出日记 JSON 和收藏 JSON。原始备份保留，暂不清理浏览器数据。
- 建立并登录目标账号，在 Supabase Auth 获取对应用户 UUID。不要把示例 UUID 当成自己的账号。
- 本地运行：node database/convert-backups.mjs --user-id YOUR_AUTH_USER_UUID --diary /path/to/diary.json --collections /path/to/collections.json。两种备份至少提供一种。
- 工具只生成 database/private/import.private.json；输出路径须以 .private.json 结束，已有文件不会覆盖。它没有联网和上传逻辑。此文件含私人正文，不要提交 GitHub。
- 转换保留原 ID、日记日期、心情、标签、回收站、短评和旧更新时间。旧收藏没有创建时间，以旧更新时间填充；旧 note 仍保留，并用稳定 ID 生成一条独立评论，便于后续扩展长评。
- 导入计划的 tables 应按 planet_collection_items → planet_diary_entries → planet_reviews 顺序，由已登录导入程序或可信管理员写入。它不是 Supabase 可以直接整包执行的 SQL；当前没有自动上传界面。
- 首次导入优先插入不存在的记录；相同 ID 若已存在，先对比旧更新时间并确认差异，避免重复导入覆盖新内容。不要直接批量 upsert。展览快照列表始终为空，不自动公开任何原文。
- 抽查条数、长正文、回收站和评论归属，再在第二个设备验证账号只看得到自己的数据。确认完整后仍保留离线备份。

## 验证与已知边界

已用 PGlite 的 PostgreSQL 引擎实际执行首次迁移，并测试两账号隔离、禁止冒用 user_id、禁止跨账号关联评论、匿名读取日记被拒绝、草稿不公开、公开快照可读、私密修改不传到快照、撤回发布、revision 冲突与字段约束。测试使用虚构账号和虚构文字。

另有旧备份转换测试，验证原 ID、回收站、短评、评论归属和不自动发布。运行方式见 database/README.md；GitHub Actions 会执行数据库和应用测试。

PGlite 模拟 Supabase Auth 的最小 auth.users/auth.uid 契约，不替代真实 Supabase 项目的邮件登录、JWT/PostgREST、网络和权限配置联调。没有真实云项目时，不能宣称已经实现云保存。

备份由数据库服务的备份能力与定期导出共同承担。不同服务计划的保留周期、恢复能力需建库时核实；真实数据库备份不放公开 GitHub。


## 交付文件

- database/migrations/202612040001_initial.sql：可执行的五张业务表、索引、触发器、RLS 与公开快照权限。
- database/tests/schema.test.mjs：可运行的 PostgreSQL 数据库及行级权限测试；database/package.json 和 pnpm-lock.yaml 固定测试依赖。
- database/backup-mapping.mjs 与 convert-backups.mjs：旧备份的本地转换。tests/database-mapping.test.mjs 验证兼容。
- database/README.md、design.md、design.html：运行、导入与部署说明。
- .github/workflows/database-checks.yml：只读仓库权限的自动测试，不读取或上传私人数据。
- .gitignore：忽略 .env、*.private.json、database/private/ 等私有配置与导入文件。

## 后续真实接入需要的信息

需要用户建立并提供自己的 Supabase 项目 URL 与可公开的 publishable/anon key，或通过可用的项目连接授权接入。不要在聊天或公开仓库粘贴数据库密码、service_role 或 secret key。

拿到项目后才能执行云端建表、接入登录、账号隔离的本地数据迁移、冲突处理和跨设备保存。数据库设计与本地测试已完成不代表这些部署步骤已经执行。


## 官方文档

- [Supabase 数据库与表](https://supabase.com/docs/guides/database/tables)
- [行级权限 RLS](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [Supabase API key 类型](https://supabase.com/docs/guides/api/api-keys)
- [Supabase Auth](https://supabase.com/docs/guides/auth)
- [GitHub Pages 静态站点说明](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages)
