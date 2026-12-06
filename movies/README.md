# 电影记录

每部电影用一个 Markdown 文件保存，网站只展示公开的条目。读者点开海报后能看完整正文。编辑内容后提交 GitHub，Pages 会发布更新。

1. 复制 `_template.md`，用英文、数字、中文或连字符命名，例如 `parasite.md`。
2. 修改顶部信息区的片名、导演、海报和观看日期。日期用 YYYY-MM-DD，评分可填 0 到 10，或用 null 留空。
3. 将 `published` 改为 true 后，该条目可在电影页展示。false 为草稿。
4. 在下方写 Markdown 正文，支持标题、段落、列表、引用和图片。
5. 将文件名加入 `index.json` 数组，例如 `["parasite.md"]`。

信息区使用 JSON 语法，属于 YAML 支持的形式。请保留双引号，最后一个字段后面不用逗号。空的海报会使用文字封面。

`impression` 是一句短评，`summary` 是简介，正文用于完整观后感。模板文件不会自动展出。当前没有替用户添加示例电影或感想。

封面使用完整 HTTPS 地址或相对图片路径。日记和浏览器旧收藏仍按原来的方式保存。

Markdown 由项目内固定的 marked 15.0.12 处理，许可见 vendor/marked-LICENSE.md。原始 HTML 会显示成文字，链接和图片限定为 HTTP/HTTPS。
