# 手机记录本接入步骤

当前页面已开发，云端项目与真实账号联调尚未完成。

1. 在 Supabase 创建 Free 组织和项目 `pocket-planet`，自行保存数据库密码。
2. 打开 SQL Editor，把本目录 `mobile-records.sql` 全文粘贴进去执行一次。这套表独立于之前的数据库草案，不需要先执行旧 migrations。
3. Authentication → Users → Add user，创建自己的邮箱和密码账号。随后关闭 Authentication 设置中的公开注册。登录网页使用这个邮箱与密码，不是数据库密码。
4. 复制该账号的 User UID，在 SQL Editor 执行 `insert into public.mobile_owners(id) values ('你的 User UID');`。只有白名单账号可以记录和发布。
5. 在项目设置获取 Project URL 和 Publishable Key，填写根目录 `cloud-config.js` 的 `url` 和 `key`。不要使用 Secret 或 service_role key。
6. 发布后打开 `capture.html`，登录，写草稿并加照片；在另一个设备登录确认可读取。再发布，在无痕窗口确认公开展示。测试撤下后匿名读不到正文和图片。

## 行为与限制

- 自动保存写入私有 mobile_drafts；发布函数将当前内容复制到 mobile_posts。继续编辑草稿不会改变公开快照。
- 跨设备保存使用 revision 检查；冲突时保留页面文字，提示导出再刷新，不覆盖另一台设备内容。
- 离线写作暂时只保留当前打开页面中的文字；不会声称离线已同步。关闭前应导出或恢复网络保存。
- 照片在私有 bucket，公开照片使用有效期 5 分钟的签名地址。撤下后无法再签新地址，已打开链接最多仍有效 5 分钟；他人已经保存的图片无法撤回。
- 移出草稿照片不会删除云端文件，避免破坏仍在公开快照中的图片。文件清理功能尚未提供。
- 第一版通过“关联的书或电影”填写作品名，发布到首页最近内容；尚未自动合并到现有书架/电影 Markdown 详情。
- 支持添加到手机主屏幕（manifest），不提供离线 Service Worker 缓存私人正文。
- 真实 Auth/Storage 联调必须在创建项目后完成。
