"""Generates abstract placeholder paintings + data/artworks.json. Run once; the nightly run replaces them with real work."""
import json, random, math
from PIL import Image, ImageFilter
random.seed(7)
specs = [
 ("Morning Fog", "Oil on canvas", "24 x 30 in", 1800, ["#dfe6ea","#9fb4c2","#53697a"], (1200,1500)),
 ("Ember Field", "Acrylic on panel", "18 x 18 in", 950, ["#f2d9b8","#d9763a","#7a2b1d"], (1400,1400)),
 ("Low Tide", "Watercolor on paper", "12 x 16 in", 600, ["#eef2ee","#a9c5b8","#4e7d73"], (1200,1600)),
 ("Quiet Hours", "Oil on linen", "30 x 40 in", 3200, ["#e9e3dc","#b79f8c","#4a3a33"], (1200,1600)),
 ("Violet Hour", "Acrylic on canvas", "20 x 24 in", 1400, ["#efe3f0","#a57fb5","#3b2a5a"], (1300,1560)),
 ("Salt Garden", "Mixed media", "16 x 20 in", 780, ["#f6f1e1","#c9c07a","#5d6b3a"], (1280,1600)),
]
def hexrgb(h): return tuple(int(h[i:i+2],16) for i in (1,3,5))
def paint(cols, size):
    w,h = size; img = Image.new("RGB",(w,h))
    c = [hexrgb(x) for x in cols]
    px = img.load()
    ph = random.random()*6
    for y in range(h):
        for x in range(w):
            t = (y/h) + 0.18*math.sin(x/w*4+ph) + 0.1*math.sin(y/h*9+ph*2)
            t = min(max(t,0),1)*2
            a,b,f = (c[0],c[1],t) if t<1 else (c[1],c[2],t-1)
            px[x,y] = tuple(int(a[i]+(b[i]-a[i])*f) for i in range(3))
    return img.filter(ImageFilter.GaussianBlur(6))
works = []
for i,(t,m,d,p,cols,size) in enumerate(specs):
    slug = t.lower().replace(" ","-")
    small = paint(cols,(size[0]//4,size[1]//4)).resize(size, Image.BICUBIC)
    small.save(f"images/{slug}.jpg", quality=88)
    small.copy().resize((size[0]//3,size[1]//3)).save(f"images/{slug}-thumb.jpg", quality=82)
    works.append({"slug":slug,"title":t,"year":2025,"medium":m,"dimensions":d,"price":p,"sold":False,"featured":i<3,
      "category":"Paintings" if "Watercolor" not in m else "Works on paper","order":i,
      "description":"Placeholder work. The first nightly run replaces this with her real pieces.",
      "image":f"images/{slug}.jpg","thumb":f"images/{slug}-thumb.jpg"})
json.dump(works, open("data/artworks.json","w"), indent=2)
