#!/usr/bin/env python3
"""Makes Zuno's own GIFs (public/gifs) for the chat picker: aimed at about 300 KB or less each, and they
loop. Emoji come from the system colour emoji font when there is one; without it, fallback shapes are drawn.
Run: python3 scripts/make-gifs.py   (needs Pillow)"""
import math, pathlib, random
from PIL import Image, ImageDraw, ImageFont

OUT = pathlib.Path(__file__).resolve().parent.parent / "public" / "gifs"
OUT.mkdir(parents=True, exist_ok=True)
SIZE, SS, FRAMES = 220, 2, 16
EMOJI_FONT = "/System/Library/Fonts/Apple Color Emoji.ttc"
# A colour emoji font only carries fixed picture sizes (32/48/64/96/160 on macOS): draw at the big one and scale.
EMOJI_PX = 160
try:
    FONT = ImageFont.truetype(EMOJI_FONT, EMOJI_PX)
    HAVE_EMOJI = True
except Exception:
    FONT = ImageFont.load_default(size=48 * SS)
    HAVE_EMOJI = False


def frame():
    return Image.new("RGBA", (SIZE * SS, SIZE * SS), (0, 0, 0, 0))


def down(img):
    return img.resize((SIZE, SIZE), Image.LANCZOS)


def emoji_tile(ch, scale=1.0, angle=0.0):
    glyph = Image.new("RGBA", (EMOJI_PX + 40, EMOJI_PX + 40), (0, 0, 0, 0))
    d = ImageDraw.Draw(glyph)
    d.text((20, 14), ch, font=FONT, embedded_color=True)
    box = glyph.getbbox()
    if box:
        glyph = glyph.crop(box)
    side = max(glyph.size)
    square = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    square.paste(glyph, ((side - glyph.size[0]) // 2, (side - glyph.size[1]) // 2), glyph)
    s = max(8, int(SIZE * SS * 0.78 * scale))
    tile = square.resize((s, s), Image.LANCZOS)
    big = frame()
    big.paste(tile, ((SIZE * SS - s) // 2, (SIZE * SS - s) // 2), tile)
    tile = big
    if angle:
        tile = tile.rotate(angle, resample=Image.BICUBIC, center=(SIZE * SS / 2, SIZE * SS / 2))
    return down(tile)


def shadow(img, squash=1.0, darkness=90):
    d = ImageDraw.Draw(img)
    w = 90 * SS * squash
    cx, cy = SIZE * SS / 2, 196 * SS
    d.ellipse([cx - w / 2, cy - 8 * SS, cx + w / 2, cy + 10 * SS], fill=(0, 0, 0, darkness))
    return img


def bounce_frames(ch, rot=0.0):
    frames = []
    for i in range(FRAMES):
        u = i / FRAMES
        lift = abs(math.sin(math.pi * u))  # 0 on the ground, 1 at the top
        y = int((1 - lift) * 34 * SS)
        tile = emoji_tile(ch, 0.92 + 0.08 * lift, rot * math.sin(2 * math.pi * u))
        img = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
        img.paste(tile, (0, -y // SS + 18), tile)
        shadow(img, 0.55 + 0.45 * (1 - lift), int(50 + 50 * (1 - lift)))
        frames.append(img)
    return frames


def pulse_frames(ch, grow=0.16):
    return [emoji_tile(ch, 1.0 + grow * math.sin(2 * math.pi * i / FRAMES) ** 3) for i in range(FRAMES)]


def shake_frames(ch, deg=14):
    return [emoji_tile(ch, 1.05, deg * math.sin(2 * math.pi * i / FRAMES * 2)) for i in range(FRAMES)]


def flame_frames():
    frames = []
    for i in range(FRAMES):
        u = i / FRAMES
        img = Image.new("RGBA", (SIZE * SS, SIZE * SS), (0, 0, 0, 0))
        d = ImageDraw.Draw(img)
        for x, y, r, c in [(70, 60 + 40 * math.sin(u * 9), 7, "#ffd23f"), (120, 40 + 30 * math.cos(u * 7), 5, "#ff8c42"),
                           (155, 75 + 35 * math.sin(u * 11 + 2), 6, "#ffe9a8"), (95, 25 + 20 * math.sin(u * 13), 4, "#ffb703")]:
            x, y, r = x * SS, y * SS, r * SS
            d.line([x - r * 2.4, y, x, y - r * 3.4, x + r * 2.4, y], fill=c + "ff", width=max(2, r // 2))
            d.line([x - r * 1.4, y, x, y - r * 2.1, x + r * 1.4, y], fill="#ffdf8e" + "ff", width=max(2, r // 3))
        frames.append(down(img))
    return frames


def star_frames():
    frames = []
    for i in range(FRAMES):
        u = i / FRAMES
        img = frame()
        d = ImageDraw.Draw(img)
        cx = cy = SIZE * SS / 2
        for k in range(5):
            a = u * 2 * math.pi + k * 2 * math.pi / 5
            x, y = cx + 74 * SS * math.cos(a), cy + 74 * SS * math.sin(a)
            d.line([cx, cy, x, y], fill=(255, 233, 150, 150), width=5 * SS)
        pts = []
        for k in range(10):
            a = -math.pi / 2 + k * math.pi / 5 + 0.12 * math.sin(u * 2 * math.pi)
            r = (78 if k % 2 == 0 else 34) * SS * (1 + 0.08 * math.sin(u * 2 * math.pi))
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
        d.polygon(pts, fill="#f7b731", outline="#8f5f14", width=4 * SS)
        frames.append(down(img))
    return frames


def confetti_frames():
    rnd = random.Random(7)
    bits = [(rnd.uniform(0, SIZE), rnd.uniform(-30, SIZE), rnd.choice(["#ff6b6b", "#ffd93d", "#6bcbff", "#95e06c", "#c39bff"]), rnd.uniform(5, 9), rnd.uniform(0, 6.28)) for _ in range(46)]
    frames = []
    for i in range(FRAMES):
        u = i / FRAMES
        img = frame()
        d = ImageDraw.Draw(img)
        for x, y0, c, r, rot in bits:
            y = (y0 + u * (SIZE + 60)) % (SIZE + 40) - 20
            x2 = x + 14 * SS * math.sin(u * 6 + rot)
            d.rectangle([x2 - r * SS, y * SS - r * SS * 0.4, x2 + r * SS, y * SS + r * SS * 0.4], fill=c)
        frames.append(down(img))
    return frames


def rocket_frames():
    frames = []
    for i in range(FRAMES):
        u = i / FRAMES
        tile = emoji_tile("🚀", 0.95, 38 + 5 * math.sin(u * 2 * math.pi))
        img = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
        img.paste(tile, (int(26 * math.sin(u * 2 * math.pi)), int(-24 + 30 * u)), tile)
        frames.append(img)
    return frames


def save(name, frames):
    path = OUT / f"{name}.gif"
    frames[0].save(path, save_all=True, append_images=frames[1:], duration=95, loop=0, optimize=True, disposal=2)
    print(name, path.stat().st_size // 1024, "KB")


if HAVE_EMOJI:
    save("thumbs-up", bounce_frames("👍", 6))
    save("fire", pulse_frames("🔥", 0.18))
    save("trophy", bounce_frames("🏆", 4))
    save("heart", pulse_frames("❤️", 0.22))
    save("soccer", bounce_frames("⚽", 20))
    save("basketball", bounce_frames("🏀", 10))
    save("clap", bounce_frames("👏", 5))
    save("party", shake_frames("🎉", 12))
    save("laugh", shake_frames("😂", 13))
    save("football", bounce_frames("🏈", 24))
    save("rocket", rocket_frames())
else:
    save("star", star_frames())
save("star", star_frames())
save("confetti", confetti_frames())
save("flames", flame_frames())
print("emoji font:", HAVE_EMOJI)
