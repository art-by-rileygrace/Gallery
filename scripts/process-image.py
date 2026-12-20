#!/usr/bin/env python3
"""Crop and export one artwork photo.
  python3 scripts/process-image.py <src> <slug> [--box x0,y0,x1,y1] [--rotate DEG]
--box is the crop as FRACTIONS of the image (0-1), e.g. 0.05,0.08,0.96,0.93. Omit to keep the whole photo.
Writes images/<slug>.jpg (long edge <= 2000px) and images/<slug>-thumb.jpg (long edge 800px)."""
import argparse, os, sys
from PIL import Image, ImageOps
p = argparse.ArgumentParser()
p.add_argument("src"); p.add_argument("slug")
p.add_argument("--box"); p.add_argument("--rotate", type=float, default=0)
p.add_argument("--quad", help="perspective crop: 8 pixel coords TLx,TLy,TRx,TRy,BRx,BRy,BLx,BLy of the painted area (use for tilted or hand-held photos)")
p.add_argument("--enhance", action="store_true", help="even out lighting: neutral white balance, gentle contrast")
a = p.parse_args()
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "images")
im = ImageOps.exif_transpose(Image.open(a.src)).convert("RGB")
if a.rotate: im = im.rotate(-a.rotate, expand=True, resample=Image.BICUBIC, fillcolor=(255, 255, 255))
if a.quad:
    import math
    v = [float(t) for t in a.quad.split(",")]; (tlx, tly, trx, try_, brx, bry, blx, bly) = v
    w = round((math.dist((tlx, tly), (trx, try_)) + math.dist((blx, bly), (brx, bry))) / 2)
    h = round((math.dist((tlx, tly), (blx, bly)) + math.dist((trx, try_), (brx, bry))) / 2)
    im = im.transform((w, h), Image.QUAD, (tlx, tly, blx, bly, brx, bry, trx, try_), resample=Image.BICUBIC)
if a.box:
    x0, y0, x1, y1 = [float(v) for v in a.box.split(",")]
    if not (0 <= x0 < x1 <= 1 and 0 <= y0 < y1 <= 1): sys.exit("box must be fractions with x0<x1, y0<y1 inside 0-1")
    w, h = im.size; im = im.crop((round(x0 * w), round(y0 * h), round(x1 * w), round(y1 * h)))
if a.enhance:
    from PIL import ImageStat, ImageEnhance, ImageFilter
    # remove uneven lighting: divide by a heavily blurred copy (flat-field), keeping overall brightness
    small = im.copy(); small.thumbnail((200, 200))
    illum = small.filter(ImageFilter.GaussianBlur(30)).resize(im.size, Image.BICUBIC)
    mean = ImageStat.Stat(small).mean
    import numpy as np
    arr = np.asarray(im, dtype="float32"); ill = np.asarray(illum, dtype="float32")
    flat = arr / np.maximum(ill, 1) * np.array(mean, dtype="float32")
    # gray-world white balance, limited so painted colour casts survive
    m = flat.reshape(-1, 3).mean(0); gain = np.clip(m.mean() / m, 0.9, 1.1)
    im = Image.fromarray(np.clip(flat * gain * 0.3 + arr * gain * 0.7, 0, 255).astype("uint8"))
    im = ImageOps.autocontrast(im, cutoff=0.1)
    im = ImageEnhance.Color(im).enhance(1.04)
def save(img, name, edge, q):
    s = min(1, edge / max(img.size)); out = img.resize((round(img.width * s), round(img.height * s)), Image.LANCZOS) if s < 1 else img
    out.save(os.path.join(root, name), "JPEG", quality=q, optimize=True, progressive=True); print(name, out.size)
save(im, a.slug + ".jpg", 2000, 88); save(im, a.slug + "-thumb.jpg", 800, 82)
