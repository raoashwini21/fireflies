# Cut the new white-background art out with "colour to alpha", so soft glows and glass stay soft on the page.
import sys, numpy as np
from PIL import Image
U='/mnt/user-data/uploads/'; OUT='/home/claude/fireflies/docs/art/'
def c2a(im):
    a = np.asarray(im.convert('RGB')).astype(np.float32) / 255
    alpha = np.max(1 - a, axis=2)            # how far from white
    alpha = np.clip((alpha - 0.012) / 0.988, 0, 1)
    safe = np.maximum(alpha, 1e-4)[..., None]
    rgb = np.clip((a - (1 - alpha[..., None])) / safe, 0, 1)
    return Image.fromarray(np.dstack([rgb * 255, alpha * 255]).astype(np.uint8), 'RGBA')
def trim(im, pad=12, maxside=900):
    bb = im.getchannel('A').point(lambda v: 255 if v > 6 else 0).getbbox()
    im = im.crop((max(bb[0]-pad,0), max(bb[1]-pad,0), min(bb[2]+pad,im.width), min(bb[3]+pad,im.height)))
    s = min(1, maxside / max(im.size)); return im.resize((round(im.width*s), round(im.height*s)), Image.LANCZOS)
for src, name in [('a748545a','hero'),('b81cbc82','catching'),('79cce4e4','jar-full'),('01bb47c7','jar-next'),('f47a9abc','quiet'),('d2bf34a6','wish'),('f6c7e5ca','firefly')]:
    im = Image.open(U + src + '-image.png')
    im = im if im.mode == 'RGBA' and src == 'f6c7e5ca' else c2a(im)
    trim(im).save(OUT + name + '.webp', quality=88, method=6)
sill = Image.open(U + '891e2a02-image.png').convert('RGB'); sill.resize((1200, round(1200*sill.height/sill.width)), Image.LANCZOS).save(OUT + 'windowsill.webp', quality=84, method=6)
ic = Image.open(U + 'abc613ca-image.png').convert('RGB'); w = ic.width; m = int(w*0.035); ic = ic.crop((m, m, w-m, w-m))
for s in (512, 192): ic.resize((s, s), Image.LANCZOS).save(OUT + f'icon-{s}.png')
print('done')
