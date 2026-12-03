"""Cut the painted art out of its plain background and pack it as small webp files.

python3 tools/art.py   (reads art-src/, writes docs/art/)
Characters sit on cream; glowing things sit on dark brown. Pixels connected to the
border that are close to the background colour fade out, so glows and shadows stay soft.
"""
import os
import numpy as np
from PIL import Image
from scipy import ndimage

SRC, OUT = 'art-src', 'docs/art'
# name: (max height, near, far): colour distance where fading starts and where it is fully opaque
CUT = {
    'catcher': (900, 14, 70), 'catcher-wave': (900, 14, 70), 'catcher-catch': (900, 14, 70),
    'catcher-sit': (760, 14, 70), 'catcher-read': (760, 14, 70),
    'jar': (720, 8, 120), 'jar-next': (720, 8, 120), 'wish': (720, 8, 120), 'firefly': (320, 8, 120),
}

def cutout(path, height, near, far):
    a = np.asarray(Image.open(path).convert('RGB')).astype(float)
    h, w, _ = a.shape
    edge = np.concatenate([a[0], a[-1], a[:, 0], a[:, -1]])
    bg = np.median(edge, axis=0)
    dist = np.sqrt(((a - bg) ** 2).sum(-1))
    lab, _ = ndimage.label(dist < far)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    outside = np.isin(lab, list(border))
    alpha = np.ones((h, w))
    alpha[outside] = (np.clip((dist - near) / (far - near), 0, 1) ** 1.3)[outside]
    alpha = ndimage.gaussian_filter(alpha, 0.6)
    al = np.clip(alpha, 1e-3, 1)[..., None]
    rgb = np.clip((a - bg * (1 - al)) / al, 0, 255)          # un-mix the background from soft edges
    out = Image.fromarray(np.dstack([rgb, alpha * 255]).astype(np.uint8), 'RGBA')
    out = out.crop(out.getchannel('A').point(lambda v: 255 if v > 6 else 0).getbbox())
    if out.height > height:
        out = out.resize((round(out.width * height / out.height), height), Image.LANCZOS)
    return out

os.makedirs(OUT, exist_ok=True)
for name, (hgt, near, far) in CUT.items():
    p = f'{SRC}/{name}.png'
    if os.path.exists(p):
        img = cutout(p, hgt, near, far); img.save(f'{OUT}/{name}.webp', quality=88, method=6); print(name, img.size)
p = f'{SRC}/bg-meadow.png'
if os.path.exists(p):
    bg = Image.open(p).convert('RGB'); bg = bg.resize((1800, round(bg.height * 1800 / bg.width)), Image.LANCZOS)
    bg.save(f'{OUT}/bg-meadow.webp', quality=80, method=6); print('bg-meadow', bg.size)
