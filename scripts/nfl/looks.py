"""Reads a skin shade, hair and beard for each player from the portrait on EA's ratings page.

    python3 scripts/nfl/looks.py <dir with snapshot.json> [--cached]

Small copies are kept in <dir>/portraits, outside git. Only the numbers in looks.json are used by the game, never a picture.
"""
import io, json, os, sys, time, random, urllib.error, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image

D = sys.argv[1]; os.makedirs(f"{D}/portraits", exist_ok=True)
P = json.load(open(f"{D}/snapshot.json"))["players"]
# The game's eight skin shades (shell/portrait.ts), lightest first.
SKIN = np.array([[int(h[i:i + 2], 16) for i in (0, 2, 4)] for h in "f0c9a8 e3b48c cf9a6e b57e53 96623f 784a2e 5d3822 47291a".split()], float)
lum = lambda c: c @ np.array([0.299, 0.587, 0.114])

def fetch(p):
    f = f"{D}/portraits/{p['id']}.png"
    if os.path.exists(f): return
    for go in range(4):
        try:
            u = p["portrait"].split("?")[0] + "?im=FaceCrop,padding=0.7;Resize,width=120"
            b = urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0 (compatible; ratings-snapshot/1.0)"}), timeout=25).read()
            Image.open(io.BytesIO(b)).load(); open(f, "wb").write(b); time.sleep(0.3 + random.random() * 0.3); return
        except urllib.error.HTTPError as e:
            if e.code in (403, 404): return  # no portrait for him
            time.sleep(2 ** go)
        except Exception: time.sleep(2 ** go)

def look(p):
    f = f"{D}/portraits/{p['id']}.png"
    if not os.path.exists(f): return None
    a = np.asarray(Image.open(f).convert("RGBA").resize((120, 120)), float); rgb, on = a[..., :3], a[..., 3] > 200
    if on.mean() < 0.15 or on.mean() > 0.97: return None
    box = lambda x0, x1, y0, y1: rgb[y0:y1, x0:x1][on[y0:y1, x0:x1]]
    cheeks = np.concatenate([box(44, 53, 66, 78), box(67, 76, 66, 78), box(54, 66, 48, 53)])
    if len(cheeks) < 60: return None
    r, g, b = cheeks.T
    skinny = cheeks[(r > g) & (g > b * 0.95) & (r - b > 12)]
    if len(skinny) < 40: return None
    tone = np.median(skinny, axis=0); L = lum(tone)
    chin, lip, hair = box(53, 67, 88, 95), box(52, 68, 70, 74), box(50, 70, 26, 34)
    sides = np.concatenate([box(28, 38, 84, 104), box(82, 92, 84, 104)])
    dark = lambda c, k: float((lum(c) < L * k).mean()) if len(c) else 0.0
    return {"id": p["id"], "rgb": [int(v) for v in tone], "l": round(float(L), 1), "chin": round(dark(chin, 0.62), 2), "lip": round(dark(lip, 0.62), 2),
            "top": round(dark(hair, 0.6), 2), "long": round(dark(sides, 0.5), 2), "hair": [int(v) for v in np.median(hair, axis=0)] if len(hair) else None, "capped": len(hair) > 0 and float(np.ptp(np.median(hair, axis=0))) > 70}

t = time.time()
if "--cached" not in sys.argv:
    with ThreadPoolExecutor(3) as ex: list(ex.map(fetch, P))
out = [x for x in map(look, P) if x]
json.dump(out, open(f"{D}/looks.json", "w"))
print(len(out), "of", len(P), "read in", round(time.time() - t), "s")
