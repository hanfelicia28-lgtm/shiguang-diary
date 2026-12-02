# 拾光日记

一个安静的中文日记与随手记网页应用，无需注册。

**在线使用：** https://hanfelicia28-lgtm.github.io/shiguang-diary/

## 功能

- 日记、随手记、日期、心情和标签。
- 本地自动保存、全文搜索、排序与置顶。
- 回收站与恢复，避免误删。
- 单篇 Markdown 导出、全部 JSON 备份与合并导入。
- 深色模式、专注模式和手机适配。

## 数据与隐私

网站程序公开，笔记内容仅保存在使用者当前设备、当前浏览器的 localStorage 中。应用不将日记上传到服务器，不包含统计追踪，不提供账户或跨设备同步。

清除网站数据、换浏览器或换设备后，不会自动出现原来的笔记。请定期在“数据与备份”中导出 JSON 文件；备份包含回收站内容，并且是明文文件。

同一浏览器配置内的使用者可能看到笔记。本工具不提供密码锁或加密。GitHub Pages 的基础托管请求由 GitHub 处理。

如果之前在本地预览网址使用过，请先在本地导出备份，再到正式网址导入，两者的浏览器存储互相独立。

## 本地运行

需要 Node.js 20 或以上，无需安装依赖。

```bash
npm start
```

打开 http://127.0.0.1:4173 。请通过 HTTP 服务器使用，不要直接双击 index.html。

```bash
npm test
```

## GitHub Pages

在仓库 Settings → Pages 中，选择 Deploy from a branch，分支为 main，目录为 / (root)。页面使用相对路径，无构建步骤。

主程序为 index.html、styles.css、app.js、model.js 和 icon.svg。server.mjs 仅用于本地预览。
