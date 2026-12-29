"""Tách nét 12 chữ K Q R B N P / k q r b n p của IBM Plex Sans 600 thành <path> cho bộ quân
Chữ cái (scripts/build-letter-pieces.mjs đọc scripts/letter-glyphs.json).

Vẽ bằng nét chứ không bằng <text>: khỏi chờ font tải (chữ không nhảy từ Arial sang Plex) và
không bị viền xanh đỏ do khử răng cưa chữ. Chỉ chạy lại khi muốn đổi font hoặc đổi chữ:
    pip install fonttools brotli && python scripts/letter-glyphs.py
"""
import json
from fontTools.ttLib import TTFont
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

font = TTFont('node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-600-normal.woff2')
glyphs, cmap, em = font.getGlyphSet(), font.getBestCmap(), font['head'].unitsPerEm
out = {}
for ch in 'KQRBNPkqrbnp':
    g = glyphs[cmap[ord(ch)]]
    box = BoundsPen(glyphs)
    g.draw(box)
    x0, y0, x1, y1 = box.bounds
    if ch == 'Q':
        y0 = -12  # cái đuôi của Q không tính khi canh giữa, không thì vòng chữ bị đẩy lên
    pen = SVGPathPen(glyphs, ntos=lambda v: ('%.1f' % v).rstrip('0').rstrip('.') or '0')
    k = 100 / em  # cỡ chữ 100, tâm hình chữ ở (0, 0), trục y quay xuống
    g.draw(TransformPen(pen, (k, 0, 0, -k, -(x0 + x1) / 2 * k, (y0 + y1) / 2 * k)))
    out[ch] = pen.getCommands()
with open('scripts/letter-glyphs.json', 'w', encoding='utf8', newline='\n') as f:
    json.dump(out, f, indent=2)
    f.write('\n')
