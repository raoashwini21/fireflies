# Art for "Let go, keep glowing": backgrounds to webp, characters cut out with colour-to-alpha so the glow stays soft.
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
U = '/mnt/user-data/uploads/'; OUT = '/home/claude/fireflies/docs/art/'
def c2a(im):
    a = np.asarray(im.convert('RGB')).astype(np.float32) / 255
    alpha = np.clip((np.max(1 - a, axis=2) - 0.015) / 0.985, 0, 1)
    rgb = np.clip((a - (1 - alpha[..., None])) / np.maximum(alpha, 1e-4)[..., None], 0, 1)
    return Image.fromarray(np.dstack([rgb * 255, alpha * 255]).astype(np.uint8), 'RGBA')
# Characters: the background is the near-white area joined to the border; everything else stays solid,
# with only a soft 1-2px edge (colour-to-alpha would fade the light yellow faces and the glowing heart).
def cutout(im):
    import cv2
    a = np.asarray(im.convert('RGB'))
    near = ((a.min(axis=2) > 232) & ((a.max(axis=2).astype(int) - a.min(axis=2)) < 22)).astype(np.uint8)
    h, w = near.shape; bg = np.zeros((h + 2, w + 2), np.uint8); fill = near.copy()
    for x, y in [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1), (w // 2, 0), (w // 2, h - 1), (0, h // 2), (w - 1, h // 2)]:
        if fill[y, x]: cv2.floodFill(fill, bg, (x, y), 2)
    # White pockets enclosed by the character (between the antennae) are background too; tiny ones are eye highlights.
    n, lab, stats, _ = cv2.connectedComponentsWithStats((fill == 1).astype(np.uint8), 8)
    for k in range(1, n):
        if stats[k, cv2.CC_STAT_AREA] > h * w * 0.0015: fill[lab == k] = 2
    fg = (fill != 2).astype(np.float32)
    fg = cv2.morphologyEx(fg, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    alpha = cv2.GaussianBlur(fg, (0, 0), 1.1)
    af = a.astype(np.float32) / 255; al = np.maximum(alpha, 1e-3)[..., None]
    rgb = np.where(alpha[..., None] < .98, np.clip((af - (1 - al)) / al, 0, 1), af)
    return Image.fromarray(np.dstack([rgb * 255, alpha * 255]).astype(np.uint8), 'RGBA')
def trim(im, pad=16, maxside=560):
    bb = im.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()
    im = im.crop((max(bb[0]-pad, 0), max(bb[1]-pad, 0), min(bb[2]+pad, im.width), min(bb[3]+pad, im.height)))
    s = min(1, maxside / max(im.size)); return im.resize((round(im.width*s), round(im.height*s)), Image.LANCZOS)
for src, name in [('cd83aeaa', 'dusk'), ('c8711b1a', 'night'), ('6d4db8cf', 'sill'), ('ad24e3fe', 'home')]:
    Image.open(U + src + '-image.png').convert('RGB').save(OUT + name + '.webp', quality=84, method=6)
chars = {}
for src, name in [('a54484c3', 'tired'), ('8727139a', 'goodbye'), ('76c341a2', 'keeper')]:
    chars[name] = trim(cutout(Image.open(U + src + '-image.png'))); chars[name].save(OUT + name + '.webp', quality=90, method=6)
# App icon: the keeper on a deep-teal tile with a soft honey glow.
for s in (512, 192):
    bg = Image.new('RGB', (s, s), (14, 52, 58)); g = Image.new('L', (s, s), 0)
    ImageDraw.Draw(g).ellipse((s*.12, s*.14, s*.88, s*.9), fill=150); g = g.filter(ImageFilter.GaussianBlur(s*.12))
    bg = Image.composite(Image.new('RGB', (s, s), (240, 190, 80)), bg, g)
    k = chars['keeper']; sc = s * .86 / max(k.size); k = k.resize((round(k.width*sc), round(k.height*sc)), Image.LANCZOS)
    bg.paste(k, ((s - k.width)//2, (s - k.height)//2 + round(s*.02)), k); bg.save(OUT + f'icon-{s}.png')
print({k: v.size for k, v in chars.items()})

# The hand: closed, open with the dandelion, open with the bare stem. Same framing, so they cross-fade as one moment.
for src, name in [('fc3143b7', 'hand-closed'), ('67f84f31', 'hand-open'), ('32daf9bb', 'hand-bare')]:
    Image.open(U + src + '-image.png').convert('RGB').save(OUT + name + '.webp', quality=84, method=6)
# The seed was painted on black: brightness becomes transparency, so the fine threads and the glow lift off cleanly.
im = np.asarray(Image.open(U + 'ed3ce4d2-image.png').convert('RGB')).astype(np.float32) / 255
alpha = np.clip((im.max(axis=2) - .03) / .97, 0, 1)
rgb = np.clip(im / np.maximum(alpha, 1e-3)[..., None], 0, 1)
seed = Image.fromarray(np.dstack([rgb * 255, alpha * 255]).astype(np.uint8), 'RGBA')
bb = seed.getchannel('A').point(lambda v: 255 if v > 10 else 0).getbbox()
seed = seed.crop((bb[0] - 10, bb[1] - 10, bb[2] + 10, bb[3] + 10)); s = 260 / max(seed.size)
seed.resize((round(seed.width * s), round(seed.height * s)), Image.LANCZOS).save(OUT + 'seed.webp', quality=90, method=6)
print('hand + seed done')
