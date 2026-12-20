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
a = p.parse_args()
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "images")
im = ImageOps.exif_transpose(Image.open(a.src)).convert("RGB")
if a.rotate: im = im.rotate(-a.rotate, expand=True, resample=Image.BICUBIC, fillcolor=(255, 255, 255))
if a.box:
    x0, y0, x1, y1 = [float(v) for v in a.box.split(",")]
    if not (0 <= x0 < x1 <= 1 and 0 <= y0 < y1 <= 1): sys.exit("box must be fractions with x0<x1, y0<y1 inside 0-1")
    w, h = im.size; im = im.crop((round(x0 * w), round(y0 * h), round(x1 * w), round(y1 * h)))
def save(img, name, edge, q):
    s = min(1, edge / max(img.size)); out = img.resize((round(img.width * s), round(img.height * s)), Image.LANCZOS) if s < 1 else img
    out.save(os.path.join(root, name), "JPEG", quality=q, optimize=True, progressive=True); print(name, out.size)
save(im, a.slug + ".jpg", 2000, 88); save(im, a.slug + "-thumb.jpg", 800, 82)
