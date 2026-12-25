"""Foto-Himmel, Spiegelbilder und Zimmer für die 3D-Welt (alles CC0 von polyhaven.com).

  FOTO_CACHE=<Ordner> python foto_himmel.py      ->  ../www/foto_himmel.js

Aus jedem HDR-Rundumbild entsteht:
  sky   Himmel über dem Horizont, 4096 x 1024, vorne und am Horizont feiner aufgelöst (Zeile 0 = Horizont)
  env   Würfel-Bilder für Spiegelungen, 7 Stufen von scharf bis matt (GGX), alle in einem Bild
  sh    weiches Himmelslicht (9 Kugelfunktionen x RGB)
Helligkeit x wird als sqrt(x / (1 + x)) gespeichert, so passt auch die Sonne in 8 Bit.
Braucht: numpy, opencv-python-headless, pillow
"""
import base64, io, json, os, sys, urllib.request
import cv2, numpy as np
from PIL import Image

CACHE = os.environ.get('FOTO_CACHE', os.path.expanduser('~/.cache/wheelie-foto'))
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'www', 'foto_himmel.js')
PI = np.pi
# Gegend: Bild, wo die Sonne im Bild ist (Anteil Breite), Winkel zur Straße (Grad, + = rechts), Helligkeit vom Himmelslicht,
# Boden (Rückstrahlung), Umgebung am Horizont für die Spiegelungen, bis zu welcher Höhe der Horizont ausgebessert wird
ORTE = {
    'strand':  dict(bild='the_sky_is_on_fire', x=0.7188, az=16, hell=0.62, boden=(0.30, 0.24, 0.20), flick=1),
    'stadt':   dict(bild='qwantani_dusk_2_puresky', x=0.6035, az=8, hell=0.30, boden=(0.10, 0.09, 0.10), um=('golden_bay', 0.10, 24, 0.55)),
    'bruecke': dict(bild='kloofendal_48d_partly_cloudy_puresky', x=0.5947, az=38, hell=0.85, boden=(0.10, 0.22, 0.26)),
    'villen':  dict(bild='table_mountain_2_puresky', x=0.6377, az=40, hell=0.62, boden=(0.20, 0.19, 0.12), um=('wide_street_01', 2.0, 13, 0.0)),
    'sumpf':   dict(bild='kloppenheim_06_puresky', x=0.6064, az=0, hell=0.60, boden=(0.13, 0.13, 0.08)),
}
INNEN = ['hotel_room', 'relax_inn_seaview_suite', 'cabin', 'kiara_interior', 'lythwood_lounge', 'decor_shop',      # Zimmer
         'comfy_cafe', 'warm_bar', 'phone_shop', 'aft_lounge', 'st_fagans_interior', 'warm_restaurant_night']       # Erdgeschoss


def hdr(i, r):
    f = f'{CACHE}/roh/himmel/{i}_{r}.hdr'
    if not os.path.exists(f):
        os.makedirs(os.path.dirname(f), exist_ok=True)
        U = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'asset-fetch/1.0'}), timeout=100).read()
        open(f, 'wb').write(U(json.loads(U('https://api.polyhaven.com/files/' + i))['hdri'][r]['hdr']['url']))
    return cv2.imread(f, cv2.IMREAD_ANYDEPTH | cv2.IMREAD_COLOR)[:, :, ::-1].astype(np.float32)


def web(a, q):
    b = io.BytesIO(); Image.fromarray(a).save(b, 'WEBP', quality=q, method=6); return base64.b64encode(b.getvalue()).decode()


kode = lambda x: (np.sqrt(np.clip(x / (1 + x), 0, 0.972)) * 255 + 0.5).astype(np.uint8)


def ausbessern(im, sx):
    """the_sky_is_on_fire: Häuser, Berge und Laternen am Rand durch Himmel ersetzen (Himmel dort bis zum Horizont ziehen)"""
    H, W = im.shape[:2]; h = H // 2
    # Laterne weit hinten (links von 180 Grad): Spalten aus den Nachbarn füllen
    c = int(((sx - 176.0 / 360) % 1) * W); w = int(W * 7 / 360); hh = slice(h - int(H * 37 / 180), h); t = np.linspace(0, 1, 2 * w)[None, :, None]; ix = np.arange(c - w, c + w)
    im[hh.start:hh.stop, ix % W] = im[hh.start:hh.stop][:, (c - w - 1 - (ix - c + w)) % W] * (1 - t) + im[hh.start:hh.stop][:, (c + 3 * w - 1 - (ix - c + w)) % W] * t
    d = ((np.arange(W) / W - sx + 0.5) % 1 - 0.5) * 360; st = lambda a, b: (lambda q: q * q * (3 - 2 * q))(np.clip((d - a) / (b - a), 0, 1))
    e0 = 0.7 + 12 * st(36, 76) + 4 * st(80, 100) + 15 * st(-66, -118); el = (h - 0.5 - np.arange(h + int(H * 3 / 180))) * 180 / H; z = 70.0
    src = np.where(el[:, None] < z, e0 + np.maximum(el, 0)[:, None] * (z - e0) / z, el[:, None]).astype(np.float32); mx = np.repeat(np.arange(W, dtype=np.float32)[None], len(el), 0)
    im[:len(el)] = cv2.remap(im.copy(), mx, (h - 0.5 - src * H / 180).astype(np.float32), cv2.INTER_LINEAR)
    return im


def lese(im, az, el, sx, saz):
    """Bild an Richtung az/el (Radiant) lesen; saz = Winkel der Sonne zur Straße"""
    H, W = im.shape[:2]
    u = (((az - np.radians(saz)) / (2 * PI) + sx) % 1) * W - 0.5; v = (0.5 - el / PI) * H - 0.5
    P = np.concatenate([im[:, -2:], im, im[:, :2]], 1)
    return cv2.remap(P, (u + 2).astype(np.float32), v.astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)


def ort(n, o):
    im = hdr(o['bild'], '8k'); H, W = im.shape[:2]; lum = np.array([.2126, .7152, .0722], np.float32)
    if o.get('flick'): im = ausbessern(im, o['x'])
    # Messung auf klein gerechnetem Bild, Sonne getrennt
    s = cv2.resize(im, (1024, 512), interpolation=cv2.INTER_AREA); el = (0.5 - (np.arange(512) + .5) / 512) * PI; az = (np.arange(1024) + .5) / 1024 * 2 * PI
    L = s @ lum; up = np.where(el[:, None] > 0, L, 0); y, x = np.unravel_index(np.argmax(cv2.GaussianBlur(up, (0, 0), 2)), up.shape)
    x = int(o['x'] * 1024) if o.get('flick') or n == 'stadt' else x
    dw = (2 * PI / 1024) * (PI / 512) * np.cos(el)[:, None]
    lim = np.percentile(L[(el > 0.03)], 99.3) * 1.6                                   # heller als das: gehört zur Sonne
    f = np.minimum(1, lim / np.maximum(L, 1e-6))[..., None]; sonne = ((s - s * f) * dw[..., None] * (el > -0.02)[:, None, None]).sum((0, 1)); s = s * f
    E = (s * (dw * np.maximum(np.sin(el), 0)[:, None])[..., None]).sum((0, 1)); k = o['hell'] * PI / float(E @ lum)      # auf gewünschte Helligkeit bringen
    im *= k; s *= k; E = E * k; sonne = sonne * k
    # --- Himmelsbild ---
    TW, TH = 4096, 1024
    g = (np.arange(TW) + .5) / TW * 2 - 1; a = np.sign(g) * PI * np.abs(g) / (2 - np.abs(g))
    h = (np.arange(TH) + .5) / TH; e = (PI / 2) * h / (2.5 - 1.5 * h)
    src = im
    Lk = src @ lum; src = src * np.minimum(1, 30 / np.maximum(Lk, 1e-6))[..., None]
    hin = cv2.GaussianBlur(src, (0, 0), 1.2)                                          # hinten ist die Auflösung kleiner: vorher weichzeichnen
    A, Eg = np.meshgrid(a, e); sky = lese(src, A, Eg, o['x'], o['az']); sky2 = lese(hin, A, Eg, o['x'], o['az'])
    t = np.clip((np.abs(a) - 1.2) / 0.5, 0, 1)[None, :, None]; sky = sky * (1 - t) + sky2 * t
    # --- Umgebung für Licht und Spiegelung: unten Boden statt Spiegel-Himmel ---
    EH, EW = 512, 1024; ea = (np.arange(EW) + .5) / EW * 2 * PI - PI; ee = (0.5 - (np.arange(EH) + .5) / EH) * PI
    A, Eg = np.meshgrid(ea, ee); env = lese(s, A, np.maximum(Eg, 0.004), o['x'], o['az'])
    B = np.array(o['boden']) * (E + sonne * 0.35) / PI
    if 'um' in o:
        q, kk, hoch, sxx = o['um']; u = cv2.GaussianBlur(np.minimum(hdr(q, '1k') * kk, 6), (0, 0), 0.7); u = lese(u, A, Eg, sxx, 0)
        w = np.clip((np.radians(hoch) - Eg) / 0.10, 0, 1) * np.maximum(np.clip((u[..., 0] / np.maximum(u[..., 2], 1e-4) - 0.42) / 0.2, 0, 1), np.clip((0.04 - Eg) / 0.03, 0, 1)); w = cv2.GaussianBlur(w.astype(np.float32), (0, 0), 0.8)[..., None]; env = env * (1 - w) + u * w
        w = np.clip((-Eg - 0.02) / 0.35, 0, 1)[..., None]; env = env * (1 - w * 0.75) + B * w * 0.75
    else:
        w = np.clip((-Eg + 0.004) / 0.012, 0, 1)[..., None]; env = env * (1 - w) + (B * (1 + 0.25 * np.sin(Eg))[..., None]) * w
    env = env.astype(np.float32)
    # --- weiches Licht: Kugelfunktionen ---
    ew = (2 * PI / EW) * (PI / EH) * np.cos(ee)[:, None]; dx, dy, dz = np.cos(Eg) * np.cos(A), np.sin(Eg), np.cos(Eg) * np.sin(A)
    Y = [0 * dx + 0.282095, 0.488603 * dy, 0.488603 * dz, 0.488603 * dx, 1.092548 * dx * dy, 1.092548 * dy * dz, 0.315392 * (3 * dz * dz - 1), 1.092548 * dx * dz, 0.546274 * (dx * dx - dy * dy)]
    co = [PI] + [2 * PI / 3] * 3 + [PI / 4] * 5; sh = [[float((env[..., c] * y * ew).sum() * q / PI) for c in range(3)] for y, q in zip(Y, co)]
    # --- Würfel, 7 Stufen ---
    mips = [env];
    while mips[-1].shape[0] > 4: mips.append(cv2.resize(mips[-1], (mips[-1].shape[1] // 2, mips[-1].shape[0] // 2), interpolation=cv2.INTER_AREA))
    atlas = np.zeros((508, 1536, 3), np.float32); y0 = 0
    for lv in range(7):
        n_ = 256 >> lv; r = (lv / 6) ** 1.5; al = max(r * r, 1e-4); c = (np.arange(n_) + .5) / n_ * 2 - 1; S, T_ = np.meshgrid(c, c); I = np.ones_like(S)
        for fa, D in enumerate([(I, -T_, -S), (-I, -T_, S), (S, I, T_), (S, -I, -T_), (S, -T_, I), (-S, -T_, -I)]):
            N = np.stack(D, -1); N /= np.linalg.norm(N, axis=-1, keepdims=True); out = np.zeros((n_, n_, 3)); ws = 0
            K = 1 if lv == 0 else 96
            up = np.where(np.abs(N[..., 1:2]) < 0.9, [[[0, 1., 0]]], [[[1., 0, 0]]]); X = np.cross(up, N); X /= np.linalg.norm(X, axis=-1, keepdims=True); Yv = np.cross(N, X)
            for i in range(K):
                u1 = (i + .5) / K; u2 = (i * 0.61803398875) % 1
                if lv == 0: Rr = N; w = 1; mp = 0
                else:
                    ct = np.sqrt((1 - u1) / (1 + (al * al - 1) * u1)); st = np.sqrt(max(0, 1 - ct * ct)); ph = 2 * PI * u2
                    Hh = X * (st * np.cos(ph)) + Yv * (st * np.sin(ph)) + N * ct; Rr = 2 * ct * Hh - N; w = max(0., 2 * ct * ct - 1)
                    if w <= 0: continue
                    d = (al * al) / (PI * ((ct * ct) * (al * al - 1) + 1) ** 2); om = 1 / (K * d / 4 + 1e-4); mp = np.clip(0.5 * np.log2(om / (4 * PI / (EW * EH))) + 0.5, 0, len(mips) - 1)
                m = mips[int(round(mp))]; h_, w_ = m.shape[:2]
                uu = (np.arctan2(Rr[..., 2], Rr[..., 0]) / (2 * PI) + 0.5) * w_ - 0.5; vv = (0.5 - np.arcsin(np.clip(Rr[..., 1], -1, 1)) / PI) * h_ - 0.5
                P = np.concatenate([m[:, -1:], m, m[:, :1]], 1); out += cv2.remap(P, (uu + 1).astype(np.float32), vv.astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE).reshape(n_, n_, 3) * w; ws += w
            atlas[y0:y0 + n_, fa * n_:(fa + 1) * n_] = out / ws
        y0 += n_
    print(n, 'Faktor', round(k, 3), 'E Himmel/pi', (E / PI).round(3), 'Sonne/pi', (sonne / PI).round(2), 'Horizont vorn', sky[4, TW // 2].round(2))
    cv2.imwrite(f'{CACHE}/v_{n}.jpg', np.vstack([cv2.resize(kode(sky)[::-1], (1536, 384)), kode(atlas)])[:, :, ::-1])
    hz = sky[3:30].mean(0); hf = [hz[int((g_ + 1) / 2 * TW) - 120:int((g_ + 1) / 2 * TW) + 120].mean(0).round(4).tolist() for g_ in (-0.9, -0.55, -0.3, 0, 0.3, 0.55, 0.9)]
    return dict(sky=web(kode(sky), 90), env=web(kode(atlas), 92), sh=[[round(c, 5) for c in q] for q in sh], E=(E / PI).round(4).tolist(), sonne=(sonne / PI).round(4).tolist(), hor=hf)


if __name__ == '__main__':
    from concurrent.futures import ProcessPoolExecutor
    cv2.setNumThreads(1)
    with ProcessPoolExecutor(4) as P: R = dict(zip(ORTE, P.map(ort, ORTE, ORTE.values())))
    Z = []
    for i in INNEN:
        a = cv2.resize(hdr(i, '1k'), (512, 256), interpolation=cv2.INTER_AREA); L = a.mean(2); a = a / np.percentile(L, 60) * 0.55; Z.append(web(kode(np.minimum(a, 6)), 74))
    js = '// Erzeugt von tools/foto_himmel.py - Bilder: polyhaven.com (CC0)\nwindow.FOTO = window.FOTO || {};\nFOTO.himmel = ' + json.dumps(R, separators=(',', ':')) + ';\nFOTO.innen = ' + json.dumps(Z) + ';\n'
    open(OUT, 'w').write(js); print(round(len(js) / 1e6, 2), 'MB', {n: (len(R[n]['sky']) // 1000, len(R[n]['env']) // 1000) for n in R}, 'Zimmer', sum(map(len, Z)) // 1000)
