# Pocket Planet

Pocket Planet 是一个可以探索的中文日记小星球，无需注册。打开本子写字，点照片看示例相册，点信封写给自己，月亮、小花和纸片猫藏着小彩蛋。

**在线使用：** https://hanfelicia28-lgtm.github.io/shiguang-diary/

## 功能

- 星空拼贴首页、物件入口、回忆纸页与三个小彩蛋。
- 日记编辑、日期、全文搜索、本地自动保存、单篇 Markdown 与全部 JSON 导出。
- 圆润纸页内窗、奶油／淡粉／浅紫纸色、圆体／小楷字体切换，外观偏好保存在当前浏览器。字体使用系统可用字体，不同设备可能显示不同。
- 三种新页模板：平凡的一天、收集一点开心、给未来的自己；选择模板会新建手记，不覆盖原文。
- [手记与备份](https://hanfelicia28-lgtm.github.io/shiguang-diary/classic/index.html)保留完整的分类、心情、标签、置顶、回收站、恢复及备份合并导入。
- 首页与手记管理共用原有浏览器存储，升级后无需迁移；回收站内容继续保留。
- 手机布局、键盘操作、可关闭的弹窗和减少动态效果的系统偏好。
- 相册目前是两张示例照片，尚未支持个人照片上传；正式站不会自动添加示例日记。

## 数据与隐私

网站程序公开，笔记内容仅保存在使用者当前设备、当前浏览器的 localStorage 中。应用不将日记上传到服务器，不包含统计追踪，不提供账户或跨设备同步。

清除网站数据、换浏览器或换设备后，不会自动出现原来的笔记。请定期下载 JSON 备份；首页提供“存一份备份”，在“手记与备份 → 数据与备份”中也可以导出、导入。备份包含回收站内容，并且是明文文件。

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

首页主程序为 index.html、world.css、interiors.css、world.js、model.js 和 assets/。classic/ 保存手记管理界面，两个界面都使用 shiguang.entries.v1 存储键。

server.mjs 仅用于本地预览。设计试作目录、截图及本地生成脚本不发布。

## 示例图片来源

两张示例照片来自 Unsplash，作为固定封面和示例相册使用，不代表使用者上传的照片。

- 桌面与咖啡：https://images.unsplash.com/photo-1499750310107-5fef28a66643
- 湖畔风景：https://images.unsplash.com/photo-1470770841072-f978cf4d019e
