# 图案生成与导出约定

## 可填写的生图提示词

用观察得到的词替换花括号，不把示例色彩当作固定风格：

> Create ONE flat digital notebook paper background based closely on the attached reference. Preserve {distinctive motifs}, {palette} and {material character}. Output one high-resolution A5-proportion portrait page, full bleed, front view, no mockup, shadows, props, labels or lettering. Translate the reference into {top/bottom trim OR sparse perimeter border}. Reserve the rectangle x={left%}–{right%}, y={top%}–{bottom%} as completely clear {light paper color} for handwriting. Keep all motifs outside this rectangle. Preserve recognizable shapes and texture without importing the photographed object's folds or scene. No rules, grids, text, watermarks or boxes: these will be drawn precisely afterward. Avoid generic decoration unrelated to the reference.

安全矩形初值可设为 `[0.12, 0.15, 0.88, 0.85]`，实际值必须看图后确定。需要更大书写区时缩小花边，而不是把横线压进图案。蕾丝适合上下条带；卷叶花纹适合稀疏四边；其他参考按实际风格判断。若生图比例略偏，重生成或仅在差异小于约 3% 时用于同尺寸 PDF，避免明显拉伸。

## 脚本调用

依赖 Python 3、PyMuPDF (`fitz`)、fonttools。传入中文 OTF/TTF/TTC 字体路径，或让脚本寻找本机 Noto Serif/Sans CJK。字体缺失时，指定真实可用字体；不要用不含中文字形的默认英文字体。

```bash
python /absolute/skill/path/scripts/build_notebook.py \
  --config /absolute/work/config.json \
  --output /absolute/work/output
```

配置示例（路径只是占位示例，执行前替换）：

```json
{
  "title": "春日织花",
  "width_pt": 420,
  "height_pt": 594,
  "layouts": ["lined", "divided"],
  "backgrounds": [
    {
      "name": "原色",
      "path": "/actual/generated-background.png",
      "safe_rect": [0.12, 0.15, 0.88, 0.85],
      "ink_color": "#8c6464",
      "rule_color": "#b8b88f"
    }
  ]
}
```

- 版式支持 `lined`、`divided`、`dotted`、`blank`，按传入顺序输出。
- `safe_rect` 是相对整页的 `[左, 上, 右, 下]`，坐标原点为左上。
- 每个背景可有不同的安全矩形与线条颜色；未设置时使用示例默认值。
- 可选 `font_path` 与 `font_index`。TTC 中默认索引 0；需要简体中文特定字形时明确指定正确索引。
- 背景 × 版式形成笛卡尔积；脚本不会生成新图，也不会自动上传。
- 产出 `<title>_合集.pdf`、`<title>_独立模板包.zip`、`single/`、`previews/` 和 `manifest.json`。只交付最终所需文件；manifest 与逐页预览用于检查，若作为独立产物交付也要持久化。
- 输出目录不可位于技能目录内。每轮使用新的输出目录以避免覆盖旧模板。
- 不直接打包技能脚本或私有配置到用户模板包中。

## Goodnotes 操作来源

在需要描述当前界面时核对官方来源：
- https://support.goodnotes.com/hc/en-us/articles/7353728093199-Import-and-manage-custom-notebook-templates
- https://support.goodnotes.com/hc/en-us/articles/7353717816463-Import-files-into-Goodnotes

区分整本导入和纸张模板导入。整本 PDF 用于直接试写，单页 PDF 用于模板库中自由选择。交付真实 PDF，不伪造 `.goodnotes` 扩展名。
