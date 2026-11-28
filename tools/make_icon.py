#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
DoIT 图标生成器（零依赖，只用标准库）

用法：
    python tools/make_icon.py

会生成：
    android/app/src/main/res/mipmap-*/ic_launcher.png           圆角方形（老系统用）
    android/app/src/main/res/mipmap-*/ic_launcher_round.png     圆形（老系统的圆形启动器）
    android/app/src/main/res/mipmap-*/ic_launcher_background.png 自适应图标的背景层
    android/app/src/main/res/mipmap-*/ic_launcher_foreground.png 自适应图标的前景层
    preview/icon-512.png                                        预览图，改完先看这个

想改配色：调下面的 C1 / C2 / BOLT_COLOR。
想改图形：调 CHECK 和 BOLT 的坐标（都在 0~1 的局部坐标系里）。
"""

import math
import os
import struct
import zlib

# ---------------- 配色 ----------------
C1 = (76, 110, 245)      # 左上：靛蓝 #4C6EF5
C2 = (139, 92, 246)      # 右下：紫罗兰 #8B5CF6
INK = (255, 255, 255)    # 对勾用纯白
BOLT = (255, 201, 74)    # 闪电用琥珀 #FFC94A

# ---------------- 图形（局部 0~1 坐标系） ----------------
# 对勾：两段折线
CHECK = [((0.02, 0.56), (0.28, 0.83)), ((0.28, 0.83), (0.70, 0.30))]
CHECK_W = 0.125           # 笔画粗细（占局部宽度比例）

# 闪电：六边形，放在右上角
BOLT_PTS = [
    (0.985, 0.02),
    (0.735, 0.215),
    (0.845, 0.215),
    (0.795, 0.375),
    (0.995, 0.155),
    (0.885, 0.155),
]

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RES = os.path.join(ROOT, 'android', 'app', 'src', 'main', 'res')


# ---------------- PNG 编码 ----------------
def write_png(path, width, height, rows):
    raw = b''.join(b'\x00' + bytes(r) for r in rows)

    def chunk(tag, data):
        return (
            struct.pack('>I', len(data))
            + tag
            + data
            + struct.pack('>I', zlib.crc32(tag + data) & 0xFFFFFFFF)
        )

    ihdr = struct.pack('>IIBBBBB', width, height, 8, 6, 0, 0, 0)
    payload = (
        b'\x89PNG\r\n\x1a\n'
        + chunk(b'IHDR', ihdr)
        + chunk(b'IDAT', zlib.compress(raw, 9))
        + chunk(b'IEND', b'')
    )
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'wb') as f:
        f.write(payload)


# ---------------- 数学工具 ----------------
def seg_dist(px, py, ax, ay, bx, by):
    vx, vy = bx - ax, by - ay
    wx, wy = px - ax, py - ay
    L2 = vx * vx + vy * vy
    t = 0.0 if L2 == 0 else max(0.0, min(1.0, (wx * vx + wy * vy) / L2))
    dx, dy = px - (ax + t * vx), py - (ay + t * vy)
    return math.hypot(dx, dy)


def in_poly(px, py, pts):
    inside = False
    n = len(pts)
    for i in range(n):
        x1, y1 = pts[i]
        x2, y2 = pts[(i + 1) % n]
        if (y1 > py) != (y2 > py):
            xin = x1 + (py - y1) * (x2 - x1) / (y2 - y1)
            if px < xin:
                inside = not inside
    return inside


def lerp(a, b, t):
    return a + (b - a) * t


def gradient(u, v):
    """斜向渐变 + 左上角一点提亮，让底色不死板"""
    t = min(1.0, max(0.0, u * 0.32 + v * 0.68))
    r = lerp(C1[0], C2[0], t)
    g = lerp(C1[1], C2[1], t)
    b = lerp(C1[2], C2[2], t)
    # 左上柔光
    d = math.hypot(u - 0.12, v - 0.08)
    glow = max(0.0, 1.0 - d / 0.72) ** 2 * 0.16
    return (
        min(255, r + (255 - r) * glow),
        min(255, g + (255 - g) * glow),
        min(255, b + (255 - b) * glow),
    )


def rounded_rect_coverage(x, y, size, radius):
    """返回 0~1 的圆角矩形覆盖率，用于老系统图标"""
    px, py = x + 0.5, y + 0.5
    cx, cy = size / 2, size / 2
    dx = abs(px - cx) - (size / 2 - radius)
    dy = abs(py - cy) - (size / 2 - radius)
    if dx <= 0 and dy <= 0:
        dist = max(dx, dy) - radius
    else:
        dist = math.hypot(max(0, dx), max(0, dy)) - radius
    if dist <= -0.5:
        return 1.0
    if dist >= 0.5:
        return 0.0
    return 0.5 - dist


def circle_coverage(x, y, size):
    px, py = x + 0.5, y + 0.5
    c = size / 2
    dist = math.hypot(px - c, py - c) - (c - 0.5)
    if dist <= -0.5:
        return 1.0
    if dist >= 0.5:
        return 0.0
    return 0.5 - dist


# ---------------- 渲染 ----------------
def render(size, glyph_scale, background, shape='square', radius_ratio=0.22):
    """
    size         输出边长
    glyph_scale  图形占画布的比例（0.6 表示占 60%）
    background   True=带渐变底；False=透明底（自适应图标前景层）
    shape        'square' 直角 / 'rounded' 圆角 / 'circle' 圆形
    """
    half = glyph_scale / 2.0
    stroke = CHECK_W * glyph_scale

    # 局部坐标 -> 画布坐标
    def to_canvas(p):
        return (0.5 + (p[0] - 0.5) * glyph_scale, 0.5 + (p[1] - 0.5) * glyph_scale)

    segs = [(to_canvas(a), to_canvas(b)) for a, b in CHECK]
    bolt = [to_canvas(p) for p in BOLT_PTS]

    bolt_xs = [p[0] for p in bolt]
    bolt_ys = [p[1] for p in bolt]
    bx0, bx1 = min(bolt_xs), max(bolt_xs)
    by0, by1 = min(bolt_ys), max(bolt_ys)

    rows = []
    for y in range(size):
        row = bytearray()
        for x in range(size):
            u = (x + 0.5) / size
            v = (y + 0.5) / size

            if background:
                r, g, b = gradient(u, v)
                a = 255.0
                if shape == 'rounded':
                    a = 255.0 * rounded_rect_coverage(x, y, size, size * radius_ratio)
                elif shape == 'circle':
                    a = 255.0 * circle_coverage(x, y, size)
            else:
                r = g = b = 0.0
                a = 0.0

            # 对勾
            dmin = 1e9
            for (ax, ay), (bx, by) in segs:
                dmin = min(dmin, seg_dist(u, v, ax, ay, bx, by))
            cov = (stroke / 2.0 - dmin) * size + 0.5
            cov = 0.0 if cov < 0 else (1.0 if cov > 1 else cov)
            if cov > 0:
                r = lerp(r, INK[0], cov)
                g = lerp(g, INK[1], cov)
                b = lerp(b, INK[2], cov)
                if not background:
                    a = max(a, 255.0 * cov)

            # 闪电（只在包围盒内计算，省时间；2x2 采样抗锯齿）
            if bx0 <= u <= bx1 and by0 <= v <= by1:
                hit = 0
                for sx in (0.25, 0.75):
                    for sy in (0.25, 0.75):
                        if in_poly((x + sx) / size, (y + sy) / size, bolt):
                            hit += 1
                cov2 = hit / 4.0
                if cov2 > 0:
                    r = lerp(r, BOLT[0], cov2)
                    g = lerp(g, BOLT[1], cov2)
                    b = lerp(b, BOLT[2], cov2)
                    if not background:
                        a = max(a, 255.0 * cov2)

            row += bytes((int(r), int(g), int(b), int(a)))
        rows.append(row)

    return rows


DENSITIES = {
    'mdpi': 1.0,
    'hdpi': 1.5,
    'xhdpi': 2.0,
    'xxhdpi': 3.0,
    'xxxhdpi': 4.0,
}


def main():
    total = 0
    for name, scale in DENSITIES.items():
        d = os.path.join(RES, 'mipmap-' + name)

        # 老系统图标：48dp
        s = int(round(48 * scale))
        write_png(os.path.join(d, 'ic_launcher.png'), s, s,
                  render(s, 0.74, True, 'rounded', 0.22))
        write_png(os.path.join(d, 'ic_launcher_round.png'), s, s,
                  render(s, 0.74, True, 'circle'))
        total += 2

        # 自适应图标：108dp
        s2 = int(round(108 * scale))
        write_png(os.path.join(d, 'ic_launcher_background.png'), s2, s2,
                  render(s2, 0.0, True, 'square'))
        # 前景层安全区：图形只占中间 66%，避免被裁掉
        write_png(os.path.join(d, 'ic_launcher_foreground.png'), s2, s2,
                  render(s2, 0.56, False))
        total += 2
        print(f'{name}: {s}x{s} + {s2}x{s2}')

    # 预览图
    write_png(os.path.join(ROOT, 'preview', 'icon-512.png'), 512, 512,
              render(512, 0.74, True, 'rounded', 0.22))
    print(f'共 {total} 个图标 + preview/icon-512.png')


if __name__ == '__main__':
    main()
