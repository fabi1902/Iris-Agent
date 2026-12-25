# Malt das Iris-Auge als Programmsymbol: python werkzeug/icon.py (braucht Pillow)
import math, random, pathlib
from PIL import Image, ImageDraw
repo = pathlib.Path(__file__).resolve().parent.parent
def auge(px, strahlen, dick):
    S = 4 * px; b = Image.new('RGBA', (S, S)); z = ImageDraw.Draw(b); m = S / 2; r = random.Random(7)
    kreis = lambda k, f: z.ellipse([m - k * m, m - k * m, m + k * m, m + k * m], fill=f); kreis(.98, (11, 15, 26, 255))
    def strahl(w, a, e, f): z.line([m + math.cos(w) * a * m, m + math.sin(w) * a * m, m + math.cos(w) * e * m, m + math.sin(w) * e * m], fill=f, width=max(1, round(dick * S / 100)))
    for i in range(strahlen): w = i / strahlen * math.tau; strahl(w, .38, r.uniform(.74, .92), r.choice([(140, 190, 245, 255), (168, 200, 255, 255), (150, 160, 235, 255)]))
    for i in range(strahlen): w = (i + .3) / strahlen * math.tau; strahl(w, .34, r.uniform(.5, .66), r.choice([(255, 122, 60, 255), (240, 150, 70, 255)]))
    kreis(.37, (4, 5, 9, 255)); g = .1 * m; x, y = m - .17 * m, m - .19 * m; z.ellipse([x - g, y - g, x + g, y + g], fill=(235, 238, 245, 255))
    return b.resize((px, px), Image.LANCZOS)
G = {16: (18, 6), 20: (20, 5), 24: (24, 4.5), 32: (30, 3.4), 48: (44, 2.4), 64: (56, 1.9), 128: (84, 1.2), 256: (110, .9)}; B = [auge(k, *v) for k, v in G.items()]
B[-1].save(repo / 'app/ui/bilder/iris.ico', sizes=[(k, k) for k in G], append_images=B[:-1]); auge(276, 110, .9).save(repo / 'setup/iris.png')
