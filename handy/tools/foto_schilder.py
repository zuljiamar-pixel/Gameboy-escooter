"""Neon-Schriften, Strassentafeln und Plakate  ->  ../www/foto_schilder.js

  SCHRIFT=<Ordner mit @fontsource-Paketen> python foto_schilder.py
Schriften: monoton, pacifico, limelight, righteous, yellowtail, tilt-neon, bebas-neue (alle SIL Open Font License, npm @fontsource/...).
Neon: "r" = Leuchtröhre (dünne Linien), "f" = ausgefüllte Buchstaben. Das Leuchten rundherum macht der Shader aus den kleineren Stufen.
Alle Namen sind erfunden.
"""
import base64, glob, io, json, math, os
import cv2, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from skimage.morphology import skeletonize

ORD = os.environ['SCHRIFT']; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'www', 'foto_schilder.js'); S = 4
def schrift(n, px): return ImageFont.truetype(glob.glob(f'{ORD}/fontsource-{n}-*/package/files/{n}-latin-400-normal.woff2')[0], px)
def b64(a, q): b = io.BytesIO(); Image.fromarray(a).save(b, 'WEBP', quality=q, method=6); return base64.b64encode(b.getvalue()).decode()


def maske(txt, font, w, h, senk):
    """Text so gross wie möglich in ein Feld w x h (Pixel im Atlas), 4-fach aufgelöst"""
    W, H = w * S, h * S; im = Image.new('L', (W, H)); d = ImageDraw.Draw(im); rand = 0.86
    if senk:
        n = len(txt); p = int(H * rand / n * 1.02); f = schrift(font, p); mx = max(d.textbbox((0, 0), c, font=f)[2] - d.textbbox((0, 0), c, font=f)[0] for c in txt); hh = max(d.textbbox((0, 0), c, font=f)[3] - d.textbbox((0, 0), c, font=f)[1] for c in txt)
        k = min(W * rand * 0.92 / mx, H * rand / n * 0.80 / hh); f = schrift(font, int(p * k)); st = H * rand / n
        for i, c in enumerate(txt): b = d.textbbox((0, 0), c, font=f); d.text((W / 2 - (b[0] + b[2]) / 2, H * (1 - rand) / 2 + st * (i + .5) - (b[1] + b[3]) / 2), c, fill=255, font=f)
    else:
        f = schrift(font, 200); b = d.multiline_textbbox((0, 0), txt, font=f, align='center', spacing=10); k = min(W * rand / (b[2] - b[0]), H * rand / (b[3] - b[1])); f = schrift(font, int(200 * k)); b = d.multiline_textbbox((0, 0), txt, font=f, align='center', spacing=10 * k)
        d.multiline_text((W / 2 - (b[0] + b[2]) / 2, H / 2 - (b[1] + b[3]) / 2), txt, fill=255, font=f, align='center', spacing=10 * k)
    return np.array(im)


def roehre(m, w, art):
    """Leuchtröhre: Mittellinie der Buchstaben (dick w Pixel) oder ihr Rand"""
    b = m > 127
    if art == 'mitte': s = skeletonize(b)
    elif art == 'rand': s = b ^ cv2.erode(b.astype(np.uint8), np.ones((3, 3))).astype(bool)
    else: return cv2.GaussianBlur(m, (0, 0), 1.0)
    d = cv2.distanceTransform((~s).astype(np.uint8), cv2.DIST_L2, 5); return (np.clip(w * S / 2 + .5 - d, 0, 1) * 255).astype(np.uint8)


def linien(w, h, L):
    im = Image.new('L', (w * S, h * S)); d = ImageDraw.Draw(im); q = min(w, h) * S
    ox, oy = (w * S - q) / 2, (h * S - q) / 2
    for li in L: P = [(ox + x * q, oy + y * q) for x, y in li]; d.line(P, fill=255, width=int(2.6 * S), joint='curve'); [d.ellipse((x - 1.3 * S, y - 1.3 * S, x + 1.3 * S, y + 1.3 * S), fill=255) for x, y in P]
    return np.array(im)


def bogen(cx, cy, rx, ry, a, b, n=24): return [(cx + rx * math.cos(math.radians(a + (b - a) * i / n)), cy + ry * math.sin(math.radians(a + (b - a) * i / n))) for i in range(n + 1)]
def kurve(*P):
    """glatte Kurve durch die Punkte (Catmull-Rom)"""
    P = [P[0], *P, P[-1]]; o = []
    for i in range(1, len(P) - 2):
        for k in range(8):
            t = k / 8; a, b, c, d = (np.array(P[i + j]) for j in (-1, 0, 1, 2)); o.append(tuple(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)))
    return o + [P[-1]]


BILD = {   # Neon-Bilder aus Linien, 0-1 (y nach unten)
    'palme': [kurve((.46, .95), (.47, .75), (.52, .55), (.60, .36))] + [kurve((.60, .36), (.60 + a * .5, .36 + b * .5 - .05), (.60 + a, .36 + b)) for a, b in ((-.42, .10), (-.36, -.12), (-.14, -.27), (.12, -.27), (.31, -.08), (.33, .13))] + [bogen(.46, .97, .30, .05, 180, 360)],
    'flamingo': [kurve((.62, .10), (.70, .09), (.74, .15), (.70, .24), (.60, .32), (.55, .42), (.60, .50), (.70, .52)), kurve((.62, .10), (.56, .12), (.52, .18), (.50, .23)), kurve((.55, .42), (.42, .42), (.30, .50), (.16, .56), (.30, .60), (.46, .62), (.60, .60), (.70, .52)), kurve((.48, .62), (.49, .76), (.47, .95)), kurve((.52, .62), (.62, .72), (.52, .80), (.53, .95)), [(.47, .95), (.40, .95)], [(.53, .95), (.60, .95)]],
    'glas': [[(.18, .16), (.82, .16), (.50, .56), (.18, .16)], [(.50, .56), (.50, .90)], [(.32, .90), (.68, .90)], [(.29, .30), (.71, .30)], bogen(.80, .16, .11, .11, 0, 360), [(.44, .34), (.66, .04)]],
    'welle': [bogen(.5, .46, .26, .26, 180, 360)] + [[(.5 + .33 * math.cos(a), .46 + .33 * math.sin(a)), (.5 + .44 * math.cos(a), .46 + .44 * math.sin(a))] for a in (math.radians(180 + 22.5 * i) for i in range(9))] + [[(.08 + .84 * i / 40, y + .03 * math.sin(i / 40 * 6 * math.pi)) for i in range(41)] for y in (.56, .68, .80)],
    'scooter': [bogen(.24, .78, .10, .10, 0, 360), bogen(.72, .42, .10, .10, 0, 360), kurve((.24, .70), (.34, .66), (.56, .54), (.64, .46)), kurve((.66, .40), (.60, .24), (.55, .10)), [(.55, .10), (.45, .13)], [(.06, .90), (.90, .90)]],
}
#      Name, Text, Schrift, Art der Röhre, Breite, Höhe im Atlas
N = [('wheelie', 'WHEELIE INN', 'tilt-neon', 'mitte', 512, 96), ('turbo', 'Hotel Turbo', 'yellowtail', 'mitte', 384, 128), ('casa', 'CASA GAS', 'limelight', 'rand', 384, 96), ('stoppie', 'Stoppie Bar', 'pacifico', 'mitte', 384, 128), ('nohander', 'No-Hander\nClub', 'yellowtail', 'mitte', 320, 192),
     ('palma', 'PALMA', 'monoton', 'voll', 384, 128), ('burnout', 'BURNOUT', 'monoton', 'voll', 448, 112), ('volt', 'THE VOLT', 'monoton', 'voll', 448, 104), ('watt', 'OCEAN WATT', 'righteous', 'rand', 448, 88), ('diner', 'Burnout Diner', 'pacifico', 'mitte', 448, 112),
     ('hotel_s', 'HOTEL', 'tilt-neon', 'mitte', 72, 320), ('palma_s', 'PALMA', 'righteous', 'rand', 72, 320), ('turbo_s', 'TURBO', 'tilt-neon', 'mitte', 72, 320), ('volt_s', 'VOLT', 'righteous', 'rand', 72, 256), ('bar_s', 'BAR', 'tilt-neon', 'mitte', 72, 192), ('casino_s', 'WHEELIE', 'tilt-neon', 'mitte', 72, 384),
     ('cafe', 'Café', 'pacifico', 'mitte', 192, 96), ('bar', 'BAR', 'tilt-neon', 'mitte', 160, 72), ('open', 'OPEN', 'tilt-neon', 'mitte', 160, 64), ('tacos', 'TACOS', 'righteous', 'rand', 224, 72), ('pizza', 'Pizza', 'pacifico', 'mitte', 192, 96), ('surf', 'SURF SHOP', 'righteous', 'rand', 320, 72), ('cocktail', 'Cocktails', 'yellowtail', 'mitte', 256, 96),
     ('musik', 'LIVE MUSIC', 'tilt-neon', 'mitte', 288, 64), ('zimmer', 'VACANCY', 'tilt-neon', 'mitte', 224, 56), ('eis', 'Ice Cream', 'pacifico', 'mitte', 256, 96), ('tattoo', 'TATTOO', 'righteous', 'rand', 224, 72), ('verleih', 'SCOOTER RENTAL', 'tilt-neon', 'mitte', 384, 64), ('strand', 'Beach Club', 'yellowtail', 'mitte', 320, 112), ('24h', '24 H', 'tilt-neon', 'mitte', 128, 64),
     *[(k, None, None, None, 176, 176) for k in BILD]]


def packen(L, W, H):
    """Rechtecke dicht packen (freie Rechtecke merken, das knappste nehmen)"""
    o, frei = {}, [(0, 0, W, H)]
    for n, w, h in sorted(L, key=lambda q: (-max(q[1:]), -q[1] * q[2])):
        k = [(min(fw - w, fh - h), y, x) for x, y, fw, fh in frei if fw >= w and fh >= h]
        if not k: raise SystemExit(f'Atlas zu klein bei {n}')
        _, y, x = min(k); o[n] = (x, y, w, h); neu = []
        for a, b, c, d in frei:
            if a >= x + w or a + c <= x or b >= y + h or b + d <= y: neu.append((a, b, c, d)); continue
            if a < x: neu.append((a, b, x - a, d))
            if a + c > x + w: neu.append((x + w, b, a + c - x - w, d))
            if b < y: neu.append((a, b, c, y - b))
            if b + d > y + h: neu.append((a, y + h, c, b + d - y - h))
        frei = [f for i, f in enumerate(neu) if not any(j != i and g[0] <= f[0] and g[1] <= f[1] and g[0] + g[2] >= f[0] + f[2] and g[1] + g[3] >= f[1] + f[3] and (g != f or j < i) for j, g in enumerate(neu))]
    return o


# ---------------- Strassentafeln und Plakate (Farbe) ----------------
def tafel(w, h, grund, rand=None, r=10):
    im = Image.new('RGB', (w * 2, h * 2), (70, 72, 76)); d = ImageDraw.Draw(im); d.rounded_rectangle((3, 3, w * 2 - 4, h * 2 - 4), r * 2, fill=grund)
    if rand: d.rounded_rectangle((10, 10, w * 2 - 11, h * 2 - 11), r * 2 - 6, outline=rand, width=5)
    return im, d


def mitte(d, x, y, t, f, px, c, mw=None):
    F = schrift(f, px * 2); b = d.textbbox((0, 0), t, font=F)
    if mw and b[2] - b[0] > mw * 2: px = int(px * mw * 2 / (b[2] - b[0])); F = schrift(f, px * 2); b = d.textbbox((0, 0), t, font=F)
    d.text((x * 2 - (b[0] + b[2]) / 2, y * 2 - (b[1] + b[3]) / 2), t, fill=c, font=F)


def verlauf(w, h, F):
    y = np.linspace(0, len(F) - 1, h * 2); F = np.array(F, np.float32); i = np.minimum(y.astype(int), len(F) - 2); c = F[i] + (F[i + 1] - F[i]) * (y - i)[:, None]
    return Image.fromarray(np.repeat(c[:, None], w * 2, 1).astype(np.uint8))


def palmen(d, x, y, g, c):
    for i in range(18): t = i / 17; r = g * .03 * (1 - .4 * t); X, Y = x + g * .10 * math.sin(t * 1.6), y - g * t; d.ellipse((X - r, Y - r, X + r, Y + r), fill=c)
    X, Y = x + g * .10, y - g
    for a in range(0, 360, 33):
        A = math.radians(a + 9); q = [(X + g * .42 * t * math.cos(A), Y + g * .30 * t * math.sin(A) + g * .26 * t * t) for t in np.linspace(0, 1, 14)]
        for i, (px, py) in enumerate(q): l = g * .10 * math.sin(math.pi * min(1, (i + 2) / 14)); d.line((px, py, px - l * .25, py + l), fill=c, width=max(2, int(g * .014))); d.line((px, py, px + l * .35, py + l * .8), fill=c, width=max(2, int(g * .014)))
        d.line(q, fill=c, width=max(2, int(g * .012)))


def schilder():
    T = {}; W_, K = (245, 245, 240), (18, 18, 20)
    im, d = tafel(96, 128, W_, K); mitte(d, 48, 26, 'SPEED', 'bebas-neue', 26, K); mitte(d, 48, 48, 'LIMIT', 'bebas-neue', 26, K); mitte(d, 48, 90, '45', 'bebas-neue', 62, K); T['tempo'] = im
    im, d = tafel(224, 48, (16, 98, 62), W_, 6); mitte(d, 112, 24, 'OCEAN AV', 'bebas-neue', 34, W_); T['strasse1'] = im
    im, d = tafel(224, 48, (16, 98, 62), W_, 6); mitte(d, 112, 24, 'WHEELIE BLVD', 'bebas-neue', 34, W_, 196); T['strasse2'] = im
    im, d = tafel(384, 160, (16, 98, 62), W_, 14); mitte(d, 150, 46, 'BEACHES', 'bebas-neue', 54, W_); mitte(d, 150, 108, 'DOWNTOWN', 'bebas-neue', 54, W_); d.line([(640, 250), (640, 80)], fill=W_, width=16); d.polygon([(640, 48), (600, 104), (680, 104)], fill=W_); T['autobahn1'] = im
    im, d = tafel(384, 160, (16, 98, 62), W_, 14); mitte(d, 192, 46, 'CAUSEWAY EAST', 'bebas-neue', 54, W_, 340); mitte(d, 192, 108, '1/2 MILE', 'bebas-neue', 46, W_); T['autobahn2'] = im
    im = Image.new('RGB', (256, 256), (70, 72, 76)); d = ImageDraw.Draw(im); d.polygon([(128, 4), (252, 128), (128, 252), (4, 128)], fill=(240, 180, 20)); d.line([(128, 20), (236, 128), (128, 236), (20, 128), (128, 20)], fill=K, width=6); mitte(d, 64, 50, 'GATOR', 'bebas-neue', 24, K); mitte(d, 64, 78, 'XING', 'bebas-neue', 28, K); T['gator'] = im
    im, d = tafel(64, 96, W_, (190, 20, 24), 8); mitte(d, 32, 26, 'NO', 'bebas-neue', 24, (190, 20, 24)); mitte(d, 32, 52, 'PARKING', 'bebas-neue', 18, (190, 20, 24)); mitte(d, 32, 74, 'ANY TIME', 'bebas-neue', 13, (190, 20, 24)); T['parkverbot'] = im
    im, d = tafel(64, 96, (24, 70, 150), W_, 8); mitte(d, 32, 40, 'P', 'righteous', 52, W_); mitte(d, 32, 78, 'PAY HERE', 'bebas-neue', 14, W_); T['parken'] = im
    # Plakate 3:1
    im = verlauf(384, 128, [(38, 20, 84), (190, 48, 130), (255, 122, 88), (255, 200, 120)]); d = ImageDraw.Draw(im); d.ellipse((520, 70, 700, 250), fill=(255, 236, 170)); [d.rectangle((500, y, 720, y + 3 + i * 2), fill=tuple(int(a + (b - a) * .7) for a, b in zip((220, 80, 110), (255, 160, 100)))) for i, y in enumerate(range(168, 250, 16))]; palmen(d, 700, 262, 170, (26, 12, 40)); palmen(d, 560, 262, 130, (26, 12, 40)); mitte(d, 128, 44, 'Sunset Radio', 'yellowtail', 58, (255, 244, 230), 236); mitte(d, 128, 92, '98.5 FM', 'monoton', 34, (120, 240, 240), 200); T['plakat1'] = im
    im = verlauf(384, 128, [(0, 150, 168), (60, 208, 200), (190, 244, 226)]); d = ImageDraw.Draw(im); d.ellipse((530, -60, 740, 150), fill=(255, 240, 160)); d.rounded_rectangle((604, 60, 676, 240), 14, fill=(255, 110, 60)); d.rectangle((604, 96, 676, 150), fill=(255, 250, 240)); d.rectangle((618, 40, 662, 64), fill=(240, 240, 240)); mitte(d, 142, 46, 'SOLARA', 'righteous', 60, (255, 255, 255), 250); mitte(d, 142, 94, 'SUN LOTION  SPF 459', 'bebas-neue', 28, (10, 70, 90), 250); T['plakat2'] = im
    im = verlauf(384, 128, [(18, 60, 40), (40, 110, 60), (170, 190, 90)]); d = ImageDraw.Draw(im); mitte(d, 192, 44, 'GATOR TOURS', 'righteous', 58, (255, 226, 90), 350); mitte(d, 192, 94, 'AIRBOAT RIDES  -  NEXT EXIT', 'bebas-neue', 30, (250, 250, 240), 340); T['plakat3'] = im
    im = verlauf(384, 128, [(20, 20, 26), (40, 40, 52)]); d = ImageDraw.Draw(im); d.rectangle((0, 226, 768, 256), fill=(255, 210, 63)); mitte(d, 192, 40, 'KEEP IT ON ONE WHEEL', 'bebas-neue', 46, (255, 210, 63), 356); mitte(d, 192, 84, 'Volta Tires', 'pacifico', 38, (250, 250, 250), 300); T['plakat4'] = im
    im = Image.new('RGB', (512, 256), (250, 246, 236)); d = ImageDraw.Draw(im); [d.rectangle((x, 0, x + 31, 40), fill=(226, 60, 60)) for x in range(0, 512, 64)]; mitte(d, 128, 60, 'Burnout Diner', 'pacifico', 40, (206, 40, 50), 230); mitte(d, 128, 100, 'BREAKFAST  BURGERS  SHAKES', 'bebas-neue', 20, (30, 90, 110), 230); T['diner'] = im
    return {k: np.array(v.resize((v.width // 2, v.height // 2), Image.LANCZOS)) for k, v in T.items()}


if __name__ == '__main__':
    A, B = 1536, 768; P = packen([(n, w, h) for n, *_, w, h in N], A, B); R, F = np.zeros((B, A), np.uint8), np.zeros((B, A), np.uint8)
    for n, t, f, art, w, h in N:
        x, y = P[n][:2]
        if t is None: r = linien(w, h, BILD[n]); m = r
        else: m = maske(t, f, w, h, n.endswith('_s')); r = roehre(m, 3.0, art)
        R[y:y + h, x:x + w] = cv2.resize(r, (w, h), interpolation=cv2.INTER_AREA); F[y:y + h, x:x + w] = cv2.resize(m, (w, h), interpolation=cv2.INTER_AREA)
    T = schilder(); Q = packen([(k, v.shape[1], v.shape[0]) for k, v in T.items()], 1024, 512); C = np.full((512, 1024, 3), 90, np.uint8)
    for k, v in T.items(): x, y, w, h = Q[k]; C[y:y + h, x:x + w] = v
    g = lambda a: np.repeat(a[:, :, None], 3, 2); J = dict(n={k: [x, y, w, h] for k, (x, y, w, h) in P.items()}, r=b64(g(R), 82), f=b64(g(F), 70), t=b64(C, 84), tn={k: list(v) for k, v in Q.items()})
    js = '// Erzeugt von tools/foto_schilder.py - Schriften: SIL Open Font License\nwindow.FOTO = window.FOTO || {};\nFOTO.schilder = ' + json.dumps(J, separators=(',', ':')) + ';\n'
    open(OUT, 'w').write(js); print(round(len(js) / 1e3), 'KB', max(y + h for x, y, w, h in P.values()), max(y + h for x, y, w, h in Q.values()))
    v = os.environ.get('VORSCHAU')
    if v: cv2.imwrite(v, np.vstack([g(R), g(F), np.hstack([C, np.zeros((512, 1024, 3), np.uint8)])])[:, :, ::-1])
