"""生成门店学堂 PWA 图标：192 / 512 / maskable(512)。用完可删除本脚本。"""
from PIL import Image, ImageDraw, ImageFont
import math, os

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "icons")
os.makedirs(OUT, exist_ok=True)


def find_font(size):
    candidates = [
        "C:/Windows/Fonts/msyhbd.ttc",
        "C:/Windows/Fonts/msyh.ttc",
        "C:/Windows/Fonts/simhei.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    ]
    for p in candidates:
        if os.path.exists(p):
            return p
    return None


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def gradient(size, c1, c2):
    img = Image.new("RGB", (size, size))
    px = img.load()
    for y in range(size):
        for x in range(size):
            t = (x + y) / (2 * size)
            px[x, y] = lerp(c1, c2, t)
    return img


def rounded_mask(size, radius):
    m = Image.new("L", (size, size), 0)
    d = ImageDraw.Draw(m)
    d.rounded_rectangle([0, 0, size - 1, size - 1], radius=radius, fill=255)
    return m


def draw_icon(size, maskable=False):
    S = 4  # 超采样
    n = size * S
    c1, c2 = (79, 70, 229), (124, 58, 237)  # indigo -> violet
    img = gradient(n, c1, c2)

    # 柔光圆点装饰
    d = ImageDraw.Draw(img, "RGBA")
    for (cx, cy, r, a) in [
        (0.16 * n, 0.18 * n, 0.16 * n, 26),
        (0.86 * n, 0.82 * n, 0.22 * n, 22),
        (0.78 * n, 0.12 * n, 0.10 * n, 18),
    ]:
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(255, 255, 255, a))

    # 中心图形：打开的书本（象征学习）
    cx, cy = n * 0.5, n * (0.47 if not maskable else 0.46)
    bw, bh = n * 0.30, n * 0.20
    white = (255, 255, 255, 255)
    lw = max(2, int(n * 0.014))
    # 左页
    d.polygon([(cx, cy - bh * 0.55), (cx - bw, cy - bh * 0.2),
               (cx - bw, cy + bh * 0.85), (cx, cy + bh * 0.5)], fill=white)
    # 右页
    d.polygon([(cx, cy - bh * 0.55), (cx + bw, cy - bh * 0.2),
               (cx + bw, cy + bh * 0.85), (cx, cy + bh * 0.5)], fill=(255, 255, 255, 235))
    # 书脊
    d.line([(cx, cy - bh * 0.55), (cx, cy + bh * 0.5)], fill=(124, 58, 237, 90), width=lw)
    # 页面线条
    for k in (0.15, 0.42, 0.69):
        yy = cy - bh * 0.2 + bh * k
        d.line([(cx - bw * 0.78, yy - bh * 0.06), (cx - bw * 0.12, yy + bh * 0.02)],
               fill=(99, 102, 241, 120), width=lw)
        d.line([(cx + bw * 0.12, yy + bh * 0.02), (cx + bw * 0.78, yy - bh * 0.06)],
               fill=(99, 102, 241, 120), width=lw)

    # 文字
    font_path = find_font(int(n * 0.115))
    if font_path:
        try:
            font = ImageFont.truetype(font_path, int(n * 0.115))
            txt = "门店学堂"
            bbox = d.textbbox((0, 0), txt, font=font)
            tw = bbox[2] - bbox[0]
            ty = n * (0.74 if not maskable else 0.70)
            d.text(((n - tw) / 2, ty), txt, font=font, fill=(255, 255, 255, 255))
        except Exception:
            pass

    img = img.resize((size, size), Image.LANCZOS)
    if maskable:
        return img  # maskable 保持方形铺满，安全区内已留白
    mask = rounded_mask(size, int(size * 0.22))
    out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    out.paste(img, (0, 0), mask)
    return out


for size, name, maskable in [
    (192, "icon-192.png", False),
    (512, "icon-512.png", False),
    (512, "icon-maskable.png", True),
]:
    draw_icon(size, maskable).save(os.path.join(OUT, name))
    print("generated", name)
