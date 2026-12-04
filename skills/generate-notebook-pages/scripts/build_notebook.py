#!/usr/bin/env python3
"""Compose reference-derived background art with precise Goodnotes page layouts."""
import argparse
import json
import re
import tempfile
import zipfile
from pathlib import Path

import fitz
from fontTools import subset
from fontTools.ttLib import TTFont

LABELS = {'lined': '横线', 'divided': '分区', 'dotted': '点阵', 'blank': '空白'}
CHARS = '日期：主题：灵感记录待办'


def clean_name(value):
    value = re.sub(r'[\\/:*?"<>|\x00-\x1f]', '-', str(value)).strip(' .')
    if not value:
        raise ValueError('A nonempty title and background name are required')
    return value[:80]


def color(value):
    if not re.fullmatch(r'#[0-9a-fA-F]{6}', value):
        raise ValueError('Colors must have the form #RRGGBB')
    return tuple(int(value[k:k + 2], 16) / 255 for k in (1, 3, 5))


def prepare_font(config, destination):
    candidates = [config.get('font_path'),
                  '/usr/share/fonts/opentype/noto/NotoSerifCJK-Regular.ttc',
                  '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc']
    font_path = next((Path(p) for p in candidates if p and Path(p).is_file()), None)
    if font_path is None:
        raise ValueError('Set font_path to an available Chinese font')
    font = TTFont(str(font_path), fontNumber=int(config.get('font_index', 0)))
    missing = set(map(ord, CHARS)) - set(font.getBestCmap())
    if missing:
        raise ValueError('Selected font lacks the required Chinese labels')
    # Retain glyph IDs for reliable CID/CFF rendering across PDF viewers.
    subsetter = subset.Subsetter(options=subset.Options(retain_gids=True))
    subsetter.populate(text=CHARS)
    subsetter.subset(font)
    target = destination / ('labels.otf' if font.sfntVersion == 'OTTO' else 'labels.ttf')
    font.save(target)
    font.close()
    return target


def draw_layout(page, layout, rect, ink, rule, font):
    if layout == 'blank':
        return
    page.insert_font(fontname='Labels', fontfile=str(font))
    x0, y0, x1, y1 = rect
    width, height = x1 - x0, y1 - y0
    scale = page.rect.width / 420
    fs, lw = 8.5 * scale, .45 * scale

    def text(x, y, value):
        page.insert_text((x, y), value, fontname='Labels', fontsize=fs, color=ink)

    def line(a, b, c, d):
        page.draw_line((a, b), (c, d), color=rule, width=lw)

    def dots(box):
        left, top, right, bottom = box
        step = 12 * scale
        y = top
        while y <= bottom:
            x = left
            while x <= right:
                page.draw_circle((x, y), .45 * scale, color=None, fill=rule)
                x += step
            y += step

    text(x0 + 2 * scale, y0 + 11 * scale, '日期：')
    line(x0 + 33 * scale, y0 + 14 * scale, x0 + width * .38, y0 + 14 * scale)
    top = y0 + 37 * scale
    if layout == 'lined':
        y = top
        while y <= y1:
            line(x0, y, x1, y)
            y += 20 * scale
    elif layout == 'dotted':
        dots((x0, top, x1, y1))
    elif layout == 'divided':
        text(x0 + width * .53, y0 + 11 * scale, '主题：')
        line(x0 + width * .53 + 31 * scale, y0 + 14 * scale, x1, y0 + 14 * scale)
        top = y0 + 29 * scale
        gap = 12 * scale
        usable = y1 - top - 2 * gap
        blocks = []
        for proportion, label in ((.27, '灵感'), (.43, '记录'), (.30, '待办')):
            bottom = top + usable * proportion
            box = fitz.Rect(x0, top, x1, bottom)
            page.draw_rect(box, color=rule, width=lw, radius=.035)
            text(x0 + 11 * scale, top + 18 * scale, label)
            blocks.append(box)
            top = bottom + gap
        b = blocks[1]
        dots((b.x0 + 13 * scale, b.y0 + 33 * scale, b.x1 - 12 * scale, b.y1 - 10 * scale))
        b = blocks[2]
        y = b.y0 + 36 * scale
        while y <= b.y1 - 10 * scale:
            page.draw_rect(fitz.Rect(x0 + 12 * scale, y - 6 * scale,
                                     x0 + 17 * scale, y - scale), color=rule, width=lw)
            line(x0 + 26 * scale, y, x1 - 12 * scale, y)
            y += 19 * scale


def build(config_path, output):
    config = json.loads(config_path.read_text(encoding='utf-8'))
    title = clean_name(config.get('title', 'Goodnotes内页'))
    width, height = float(config.get('width_pt', 420)), float(config.get('height_pt', 594))
    if not (200 <= width <= 1500 and 280 <= height <= 2000):
        raise ValueError('Invalid page dimensions')
    layouts = config.get('layouts', ['lined', 'divided'])
    if not layouts or len(set(layouts)) != len(layouts) or any(v not in LABELS for v in layouts):
        raise ValueError('Use unique layouts: lined, divided, dotted, blank')
    backgrounds = config.get('backgrounds', [])
    if not backgrounds:
        raise ValueError('Provide at least one generated background')
    checked, names = [], set()
    for bg in backgrounds:
        name = clean_name(bg['name'])
        if name in names:
            raise ValueError('Background names must be unique')
        names.add(name)
        path = Path(bg['path']).expanduser().resolve()
        if not path.is_file():
            raise ValueError(f'Background not found: {path}')
        image = fitz.Pixmap(str(path))
        if abs((image.width / image.height) / (width / height) - 1) > .03:
            raise ValueError('Background aspect ratio differs from page by more than 3%; regenerate it')
        safe = bg.get('safe_rect', [.12, .15, .88, .85])
        if len(safe) != 4 or not (0 <= safe[0] < safe[2] <= 1 and 0 <= safe[1] < safe[3] <= 1):
            raise ValueError('Invalid safe_rect')
        rect = (safe[0] * width, safe[1] * height, safe[2] * width, safe[3] * height)
        if rect[2] - rect[0] < width * .55 or rect[3] - rect[1] < height * .50:
            raise ValueError('Writing area is too small; revise background or safe_rect')
        checked.append((name, path, rect, color(bg.get('ink_color', '#8c6464')),
                        color(bg.get('rule_color', '#b8b88f'))))
    output = output.resolve()
    skill_root = Path(__file__).resolve().parents[1]
    if output == skill_root or skill_root in output.parents:
        raise ValueError('Write deliverables outside the installed skill directory')
    if output.exists() and any(output.iterdir()):
        raise ValueError('Use a new empty output directory to avoid replacing earlier templates')
    output.mkdir(parents=True, exist_ok=True)
    (output / 'single').mkdir()
    (output / 'previews').mkdir()
    doc = fitz.open()
    manifest = {'title': title, 'page_size_pt': [width, height], 'pages': []}
    with tempfile.TemporaryDirectory() as temp:
        font = prepare_font(config, Path(temp)) if any(v != 'blank' for v in layouts) else None
        for name, path, rect, ink, rule in checked:
            for layout in layouts:
                page = doc.new_page(width=width, height=height)
                page.insert_image(page.rect, filename=str(path), keep_proportion=False)
                draw_layout(page, layout, rect, ink, rule, font)
                manifest['pages'].append({'name': f'{name}_{LABELS[layout]}', 'layout': layout})
    doc.set_metadata({'title': title, 'subject': 'Goodnotes paper templates'})
    combined = output / f'{title}_合集.pdf'
    doc.save(combined, garbage=4, deflate=True)
    doc.close()
    singles = []
    with fitz.open(combined) as check:
        if len(check) != len(checked) * len(layouts):
            raise RuntimeError('Page count mismatch')
        for i, item in enumerate(manifest['pages']):
            page = check[i]
            if item['layout'] != 'blank' and '日期' not in page.get_text():
                raise RuntimeError('Chinese label check failed')
            single_path = output / 'single' / (item['name'] + '.pdf')
            single = fitz.open()
            single.insert_pdf(check, from_page=i, to_page=i)
            single.save(single_path, garbage=4, deflate=True)
            single.close()
            preview = output / 'previews' / (item['name'] + '.png')
            page.get_pixmap(matrix=fitz.Matrix(1.5, 1.5)).save(preview)
            item.update(pdf=str(single_path), preview=str(preview))
            singles.append(single_path)
    archive = output / f'{title}_独立模板包.zip'
    with zipfile.ZipFile(archive, 'w', zipfile.ZIP_DEFLATED) as z:
        for path in singles:
            z.write(path, path.name)
        z.writestr('使用说明.txt', '将单页 PDF 分别导入 Goodnotes 的纸张模板库。\n'
                   '整本合集用于直接导入试写；多页 PDF 作为纸张模板导入时仅添加第一页。\n'
                   '页面背景固定，可通过不同模板混搭；图案不可单独移动或换色。\n')
    manifest.update(pdf=str(combined), zip=str(archive), page_count=len(manifest['pages']))
    (output / 'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding='utf-8')
    print(json.dumps(manifest, ensure_ascii=False))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--config', type=Path, required=True)
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    build(args.config.resolve(), args.output)
