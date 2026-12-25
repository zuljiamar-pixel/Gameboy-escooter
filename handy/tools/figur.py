#!/usr/bin/env python3
# Modelliert den Fahrer und schreibt www/figur_daten.js.
#
# Jedes Teil ist eine Abstandsfunktion (SDF): weiche Formen, die ineinander übergehen, mit
# Falten im Stoff. Daraus wird ein Dreiecksnetz gemacht, vereinfacht und gespeichert.
# Aufruf:  pip install numpy scikit-image fast-simplification ; python3 tools/figur.py
# Meter, x nach vorn, y nach oben, z nach rechts, Nullpunkt = Hüfte (Kopf: Kopfmitte usw.)
import base64, json, os, sys, time
import numpy as np
from skimage import measure
import fast_simplification

F = np.float32
U = 1 / 26.0
V = lambda *a: np.array(a, F)
norm = lambda v: v / np.linalg.norm(v)

# ---------------- Werkzeuge ----------------
def lerp(a, b, t): return a + (b - a) * t
def sstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)
def ell(p, c, r):
    r = np.array(r, F); q = (p - np.array(c, F)); k0 = np.linalg.norm(q / r, axis=1); k1 = np.linalg.norm(q / (r * r), axis=1) + 1e-6
    return k0 * (k0 - 1) / k1
def cap(p, a, b, ra, rb=None):
    a = np.array(a, F); b = np.array(b, F); d = b - a; t = np.clip((p - a) @ d / (d @ d), 0, 1)
    return np.linalg.norm(p - a - t[:, None] * d, axis=1) - lerp(ra, ra if rb is None else rb, t)
def path(p, pts, rs, k=0.004):
    d = None
    for i in range(len(pts) - 1):
        e = cap(p, pts[i], pts[i + 1], rs[i], rs[i + 1]); d = e if d is None else smin(d, e, k)
    return d
def box(p, c, h, r):
    q = np.abs(p - np.array(c, F)) - (np.array(h, F) - r)
    return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(axis=1), 0) - r
def curve(x, xs, ys):
    # weiche Kurve durch Stützpunkte
    xs = np.array(xs, float); ys = np.array(ys, float); m = np.gradient(ys, xs); i = np.clip(np.searchsorted(xs, x) - 1, 0, len(xs) - 2)
    h = xs[i + 1] - xs[i]; t = np.clip((x - xs[i]) / h, 0, 1); t2 = t * t; t3 = t2 * t
    return ((2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1]).astype(F)
_L = np.random.default_rng(7).random((64, 64, 64)).astype(F)
def noise(x, y, z):
    ix, iy, iz = np.floor(x).astype(int), np.floor(y).astype(int), np.floor(z).astype(int)
    fx, fy, fz = [(a - b).astype(F) for a, b in ((x, ix), (y, iy), (z, iz))]; fx, fy, fz = [f * f * (3 - 2 * f) for f in (fx, fy, fz)]
    g = lambda a, b, c: _L[(ix + a) & 63, (iy + b) & 63, (iz + c) & 63]
    return lerp(lerp(lerp(g(0, 0, 0), g(1, 0, 0), fx), lerp(g(0, 1, 0), g(1, 1, 0), fx), fy), lerp(lerp(g(0, 0, 1), g(1, 0, 1), fx), lerp(g(0, 1, 1), g(1, 1, 1), fx), fy), fz)
def ridge(n): return (1 - np.abs(2 * n - 1)) ** 2 - 0.42      # Falten: schmale Grate, breite Täler

# ---------------- Skelett in der Bau-Haltung ----------------
ARM, LEG, SY = 6.2 * U, 8.7 * U, 9.7 * U
S = {}
for s, n in ((1, 'R'), (-1, 'L')):
    sh = V(0, SY, s * 3.9 * U); el = sh + norm(V(.50, -.66, s * .40)) * ARM; ha = el + norm(V(.80, -.36, s * .26)) * ARM
    hp = V(0, 0, s * 2.6 * U); kn = hp + norm(V(.50, -.86, s * .03)) * LEG; an = kn + norm(V(-.14, -.99, 0)) * LEG
    S[n] = dict(sh=sh, el=el, ha=ha, hp=hp, kn=kn, an=an, s=s)

def limb(p, a, m, b, ref):
    # Lage entlang Glied (0..1 oben, 1..2 unten) und Richtung quer dazu
    d1, d2 = m - a, b - m; l1, l2 = d1 @ d1, d2 @ d2
    t1, t2 = (p - a) @ d1 / l1, (p - m) @ d2 / l2
    n = norm(norm(d1) + norm(d2)); low = sstep(-.03, .03, (p - m) @ n)
    t = np.where(low > .5, 1 + np.maximum(t2, 0), np.minimum(t1, 1))
    c1 = a + np.clip(t1, 0, 1)[:, None] * d1; c2 = m + np.clip(t2, 0, 1)[:, None] * d2
    q1, q2 = p - c1, p - c2; r1, r2 = np.linalg.norm(q1, axis=1), np.linalg.norm(q2, axis=1)
    use2 = r2 < r1; q = np.where(use2[:, None], q2, q1); r = np.minimum(r1, r2)
    tt = np.where(use2, 1 + np.clip(t2, 0, 1), np.clip(t1, 0, 1)); raw = np.where(use2, 1 + t2, t1)
    d = np.where(use2[:, None], norm(d2), norm(d1)); z = np.array(ref, F); x = np.cross(-d, z); x /= np.linalg.norm(x, axis=1)[:, None]
    zz = np.cross(x, -d)
    return raw, tt, r, (q * x).sum(1), (q * zz).sum(1)

# ---------------- Hoodie ----------------
def torso(p):
    x, y, z = p.T; ys = [-.125, -.095, -.03, .06, .15, .25, .325, .37, .405, .44, .47]
    b = curve(y, ys, [.140, .153, .157, .148, .150, .164, .168, .146, .104, .074, .064]); a = curve(y, ys, [.106, .119, .121, .111, .110, .119, .115, .102, .086, .072, .060])
    xc = curve(y, ys, [.004, .006, .008, .006, .0, -.004, -.008, -.010, -.008, .0, .006])
    d = ((np.abs(x - xc) / a) ** 2.3 + (np.abs(z) / b) ** 2.3 + 1e-9) ** (1 / 2.3) - 1
    return smax(d * np.minimum(a, b) * .92, np.maximum(-.118 - y, y - .455), .012)
def jacke(p, falten=True):
    x, y, z = p.T; d = smin(torso(p), smax(hose(p, False) - .008, np.maximum(-.112 - y, y - .06), .012), .040)      # der Saum fällt über die Jeans
    if falten:
        f = ridge(noise(y / .052 + np.abs(z) * 3.2 + 5, x / .13 + 9, z / .12 + 7)) * (.0042 + .004 * sstep(.05, -.06, y)) + ridge(noise(y / .03 + 3, x / .09 + 2, z / .07 + 1)) * .0016
        rib = sstep(-.075, -.088, y); d = d - f * (1 - rib) * sstep(.40, .34, y) + rib * .010
    for n in 'RL':
        j = S[n]; raw, t, r, lx, lz = limb(p, j['sh'], j['el'], j['ha'], (0, 0, 1))
        rad = curve(t, [0, .25, .6, 1, 1.3, 1.52, 1.60, 1.66, 1.71, 1.74], [.066, .064, .058, .055, .055, .052, .050, .040, .037, .0365])
        if falten:
            c, s_ = lx / (r + 1e-4), lz / (r + 1e-4); am = .0022 + .0040 * np.exp(-((t - 1) / .22) ** 2) + .0042 * np.exp(-((t - 1.52) / .12) ** 2) + .0025 * np.exp(-((t - .15) / .2) ** 2)
            rad = rad + ridge(noise(t * 6.6 + s_ * .45 + (3 if n == 'R' else 11), c * 1.15 + 4, s_ * 1.15 + 6)) * am * 1.35 * sstep(1.67, 1.60, t)
        e = np.maximum(r - rad, (raw - 1.74) * ARM); d = smin(d, e, .038)
    # Kapuze liegt im Nacken, vorn offen
    ang = np.arctan2(z, x - .000); back = (1 - np.cos(ang)) / 2
    R = np.stack([.072 * np.cos(ang) - .004 - .018 * back, .404 + .034 * back + .010 * np.sin(back * 3.1), (.078 + .012 * back) * np.sin(ang)], 1)
    q = np.linalg.norm((p - R) * np.array([1, .85, 1], F), axis=1); h = q - (.0165 + .027 * back ** 1.5) - ridge(noise(ang * 2.2 + 9, y / .035, x / .05)) * .003 * back
    d = smin(d, h, .010)
    d = smax(d, -cap(p, (.004, .36, 0), (.010, .60, 0), .052, .062), .008)         # Halsöffnung
    for s in (1, -1): d = smin(d, path(p, [V(.076, .398, s * .020), V(.104, .365, s * .026), V(.127, .315, s * .027), V(.131, .262, s * .029)], [.0042] * 4), .0015)
    # Bauchtasche
    pk = np.maximum(np.maximum(np.abs(z) - lerp(.098, .066, sstep(-.05, .06, y)), y - .062), -.068 - y); d = d - .0035 * sstep(.004, -.004, pk) * (x > 0)
    # Rucksack-Träger drücken sich in den Stoff
    return d + .0025 * sstep(.030, .012, np.abs(np.abs(z) - .092)) * sstep(.10, .16, y) * sstep(.47, .40, y)

# ---------------- Jeans ----------------
def hose(p, falten=True):
    x, y, z = p.T; ys = [-.17, -.11, -.05, .0, .05]
    a = curve(y, ys, [.075, .108, .116, .112, .106]); b = curve(y, ys, [.085, .145, .156, .150, .142])
    d = ((np.abs(x + .004) / a) ** 2.2 + (np.abs(z) / b) ** 2.2 + 1e-9) ** (1 / 2.2) - 1; d = smax(d * np.minimum(a, b), np.maximum(y - .03, -.125 - y), .03)
    legs = []
    for n in 'RL':
        j = S[n]; raw, t, r, lx, lz = limb(p, j['hp'], j['kn'], j['an'], (0, 0, 1))
        rad = curve(t, [0, .2, .55, .9, 1.05, 1.3, 1.6, 1.85, 2.0], [.094, .092, .080, .066, .063, .064, .057, .053, .056])
        rad = rad + .006 * np.exp(-((t - .98) / .1) ** 2) * np.clip(lx / (r + 1e-4), 0, 1) + .008 * np.exp(-((t - 1.35) / .2) ** 2) * np.clip(-lx / (r + 1e-4), 0, 1)     # Knie, Wade
        if falten:
            c, s_ = lx / (r + 1e-4), lz / (r + 1e-4); am = .0020 + .0036 * np.exp(-((t - 1.02) / .16) ** 2) * (1.1 - .6 * c) + .0052 * np.exp(-((t - 1.86) / .16) ** 2) + .0040 * np.exp(-((t - .06) / .16) ** 2)
            rad = rad + ridge(noise(t * 8.4 + s_ * .5 - c * .25 + (21 if n == 'R' else 33), c * 1.2 + 14, s_ * 1.2 + 16)) * am * 1.3
        legs.append(np.maximum(r - rad, (raw - 1.985) * LEG) if falten else r - rad)
    d = smin(d, smin(legs[0], legs[1], .006), .030); return smax(d, y + .055, .003) if falten else d        # was unter dem Hoodie steckt, fällt weg

# ---------------- Kopf ----------------
def kopf_roh(p):
    q = p.copy(); q[:, 2] = np.abs(q[:, 2]); x, y, z = q.T
    d = ell(q, (-.014, .030, 0), (.096, .087, .0765)); d = smin(d, ell(q, (.020, -.026, 0), (.069, .080, .0605)), .030)
    d = smin(d, ell(q, (.030, -.070, .018), (.042, .034, .038)), .030); d = smin(d, ell(q, (.062, -.092, 0), (.024, .019, .024)), .024)       # Kiefer, Kinn
    d = smin(d, ell(q, (.060, -.030, .034), (.026, .024, .023)), .026)                                                                        # Wangen
    d = smin(d, cap(q, (.083, .021, .014), (.066, .024, .046), .0085, .0085), .016)                                                            # Brauenbogen
    d = smax(d, -ell(q, (.0980, .003, .0315), (.0190, .0125, .0190)), .012)                                                                    # Augenhöhle
    return d, q
def gesicht(p):
    d, q = kopf_roh(p); x, y, z = q.T
    d = smin(d, path(q, [V(.082, .012, 0), V(.097, -.016, 0), V(.106, -.031, 0)], [.0062, .0078, .0098], .006), .010); d = smin(d, ell(q, (.096, -.0355, .0095), (.0095, .0070, .0072)), .006)     # Nase
    d = smax(d, -ell(q, (.0985, -.0425, .0062), (.0048, .0036, .0032)), .002)
    mz = np.minimum(z / .024, 1.25); lift = .0050 * mz * mz                                                                                                       # Mund lächelt leicht
    m = np.stack([x, y - lift, z], 1); d = smin(d, ell(m, (.0815, -.0608, 0), (.0100, .0046, .0235)), .006); d = smin(d, ell(m, (.0805, -.0692, 0), (.0105, .0054, .0205)), .006)
    d = smax(d, -np.maximum(np.abs(m[:, 1] + .0651) - .0009, np.maximum(np.abs(z) - .0250, .0835 + z * z * 9 - x)), .0020)
    # Augenlider: Schale um den Augapfel mit mandelförmiger Öffnung
    e = q - V(.0715, .0015, .0315); r = np.linalg.norm(e, axis=1); lid = np.abs(r - .0172) - .0013
    az = np.arctan2(e[:, 2], e[:, 0]); eh = np.arcsin(np.clip(e[:, 1] / (r + 1e-6), -1, 1)); of = np.clip(1 - (az / .92) ** 2, 0, 1) ** .7
    offen = np.minimum(.31 * of - eh, eh + .25 * of) * .0172; d = smin(d, np.maximum(lid, .004 - e[:, 0]), .0025); d = smax(d, np.minimum(np.minimum(offen, e[:, 0] - .002), .024 - r), .0012)
    # Ohren
    o = q - V(-.004, -.006, .0755); c, s = np.cos(.28), np.sin(.28); o = np.stack([o[:, 0] * c + o[:, 2] * s, o[:, 1], -o[:, 0] * s + o[:, 2] * c], 1); ear = ell(o, (-.003, .002, .004), (.0175, .0290, .0075))
    ear = smax(ear, -ell(o, (.001, .004, .0115), (.0110, .0200, .0065)), .004); ear = smin(ear, ell(o, (.0015, -.022, .004), (.0075, .0085, .005)), .004); d = smin(d, ear, .006)
    n = smin(cap(q, (-.014, -.050, 0), (-.030, -.225, 0), .0465, .049), cap(q, (-.022, -.05, .045), (.018, -.215, .012), .014, .012), .018); return smin(d, n, .018)
def haare(p):
    d, q = kopf_roh(p); x, y, z = q.T
    lin = curve(x, [-.12, -.06, -.025, -.004, .012, .03, .06, .10], [-.070, -.062, -.030, .028, -.018, .030, .066, .070])      # Haaransatz, Kotelette
    st = noise(p[:, 0] / .035 + 3, p[:, 1] / .05 + 7, p[:, 2] / .009 + 40) * .003 + noise(p[:, 0] / .02, p[:, 1] / .03, p[:, 2] / .02) * .002
    h = smax(d - .0055 - st, (lin - y) * .8, .006)
    for i, (a, b) in enumerate([(.030, .036), (.012, .020), (-.006, .002), (-.024, -.016), (-.040, -.034), (.044, .050)]):      # Strähnen schauen unter dem Helm hervor
        h = smin(h, path(p, [V(.044, .082, a * .9), V(.081, .058, a * 1.05), V(.0935 - abs(b) * .30, .040 - (i % 3) * .005, b)], [.0090, .0070, .0018]), .005)
    br = path(q, [V(.0935, .0205, .0165), V(.0890, .0262, .034), V(.0735, .0215, .0500)], [.0036, .0040, .0018], .002)
    return np.minimum(h, br - noise(p[:, 0] / .004, p[:, 1] / .006, p[:, 2] / .003) * .0010)

# ---------------- Helme ----------------
def helm0(p):                    # offener Stadt-Helm mit Luftschlitzen, Schirm und Riemen
    x, y, z = p.T; az = np.abs(z); o = ell(p, (-.012, .034, 0), (.128, .106, .1055)); d = o
    d = smin(d, ell(p, (-.075, .012, 0), (.066, .064, .080)), .03)
    for zz, l in ((0, .10), (.036, .088), (.068, .060)): d = smax(d, -(np.linalg.norm(np.stack([(az - zz) / .0085, np.maximum(np.abs(x + .010) - l, 0) / .012], 1), axis=1) - 1) * .0085 * 1.0, .003) if False else d
    schlitz = 9 * np.ones_like(x)
    for zz, c, l in ((0, -.02, .070), (.040, -.018, .062), (.074, -.02, .040)): schlitz = np.minimum(schlitz, np.maximum(np.abs(az - zz - .10 * (x + .02) * (zz > 0) * -.25) - .0105, np.abs(np.abs(x - c) - l * .52) - l * .40))
    d = smax(d, -np.maximum(schlitz, -(o + .016)), .004)
    rand = lerp(.034, -.030, sstep(.05, -.09, x)); d = smax(d, rand - y, .008)
    i = ell(p, (-.012, .030, 0), (.106, .088, .0870)); d = smax(d, -i, .003)
    sch = np.maximum(np.maximum(np.abs(y - .046 + .22 * (x - .11) + z * z * 3.2) - .0052, (((x - .050) / .098) ** 2 + (z / .088) ** 2 - 1) * .045), .06 - x); d = smin(d, sch, .009)
    st = np.minimum(path(np.stack([x, y, az], 1), [V(.034, .030, .092), V(.026, -.030, .0765), V(.022, -.062, .066), V(.030, -.098, .036), V(.034, -.108, 0)], [.0052] * 5), path(np.stack([x, y, az], 1), [V(-.056, .008, .083), V(-.018, -.040, .0745), V(.020, -.060, .067)], [.0048] * 3))
    return np.minimum(d, st)
def oeffnung(p, y0, y1, b):
    x, y, z = p.T; m = (y0 + y1) / 2; return np.maximum(((np.abs(y - m - .02 * (x - .1)) / ((y1 - y0) / 2)) ** 3 + (np.abs(z) / b) ** 6 + 1e-9) ** (1 / 3.5) - 1, -(x - .008) / .05) * .045
def helm1_roh(p):
    x, y, z = p.T; d = smin(ell(p, (-.012, .020, 0), (.142, .131, .1190)), ell(p, (.040, -.064, 0), (.108, .068, .0905)), .040); d = smin(d, ell(p, (-.060, -.045, 0), (.086, .070, .092)), .03)
    d = smin(d, ell(p, (-.108, .060, 0), (.055, .022, .050)), .018); return smax(d, -.121 - .10 * (x < -.02) * (x + .02) - y, .012)
def helm1(p):                    # Integralhelm
    x, y, z = p.T; az = np.abs(z); d = helm1_roh(p); o = oeffnung(p, -.040, .058, .112); d = smax(d, -o, .004); d = smin(d, np.maximum(np.abs(d + .001) - .003, np.abs(o - .004) - .003), .003)
    d = smax(d, -box(p, (.150, -.072, 0), (.022, .0060, .030), .004), .003); d = smax(d, -box(np.stack([x, y, az], 1), (.120, -.074, .052), (.030, .0050, .012), .004), .003); d = smax(d, -box(np.stack([x, y, az], 1), (.055, .128, .034), (.028, .016, .007), .004), .003)
    return smax(d, -np.minimum(ell(p, (-.008, .012, 0), (.124, .114, .100)), cap(p, (.0, -.05, 0), (-.01, -.20, 0), .078, .082)), .004)
def visier1(p): return np.maximum(np.abs(helm1_roh(p) + .0042) - .0022, oeffnung(p, -.046, .064, .116))
def helm2_roh(p):
    x, y, z = p.T; d = smin(ell(p, (-.016, .024, 0), (.138, .126, .1170)), ell(p, (.030, -.066, 0), (.086, .060, .0900)), .035); d = smin(d, ell(p, (-.062, -.040, 0), (.080, .064, .090)), .03)
    return smax(d, -.115 - y, .012)
def helm2(p):                    # Motocross: langer Kinnbügel, Schirm
    x, y, z = p.T; az = np.abs(z); q = np.stack([x, y, az], 1); d = helm2_roh(p); o = oeffnung(p, -.052, .062, .118); d = smax(d, -np.maximum(o, .0 - x), .006)
    k = path(q, [V(.030, -.070, .092), V(.100, -.078, .070), V(.158, -.082, .026), V(.166, -.083, 0)], [.024, .0225, .0205, .0205], .008); k = smax(k, -box(p, (.182, -.078, 0), (.018, .008, .024), .004), .004); d = smin(d, k, .012)
    d = smax(d, -np.minimum(ell(p, (-.010, .012, 0), (.120, .112, .098)), cap(p, (.0, -.05, 0), (-.01, -.20, 0), .076, .080)), .004); d = smax(d, -ell(p, (.075, -.045, 0), (.075, .050, .060)), .006)
    u_ = (x - .020) / .190; s = np.abs(y - (.118 + .022 * u_ - .055 * np.clip(u_ - .55, 0, 1)) + z * z * (3.4 - 1.2 * u_)) - .0042; w = lerp(.084, .058, np.clip(u_, 0, 1)); s = np.maximum(np.maximum(s, np.abs(z) - w), np.maximum(-u_ * .19, (u_ - 1) * .19 + z * z * 3))
    d = smin(d, s, .004); return smin(d, path(q, [V(.030, .100, .050), V(.075, .120, .046)], [.009, .006]), .006)
def brille2(p):
    x, y, z = p.T; o = ((np.abs(y - .003) / .037) ** 3 + (np.abs(z) / .077) ** 4 + 1e-9) ** (1 / 3.3) - 1; g = (x + z * z * 4.4)
    rahmen = np.maximum(np.abs(g - .106) - .014, np.abs(o + .02) * .037 - .0062); band = np.maximum(np.abs(ell(p, (-.012, .012, 0), (.1435, .134, .1215))) - .0022, np.maximum(np.abs(y - .004) - .017, x - .062))
    return np.minimum(smax(rahmen, -.005 - x, .01), np.where(np.abs(z) > .06, band, 9))
def glas2(p):
    x, y, z = p.T; o = ((np.abs(y - .003) / .0365) ** 3 + (np.abs(z) / .0765) ** 4 + 1e-9) ** (1 / 3.3) - 1; return np.maximum(np.abs(x + z * z * 4.4 - .1165 + y * y * 2) - .003, o * .034)
def sonnenbrille(p):
    q = np.stack([p[:, 0], p[:, 1], np.abs(p[:, 2])], 1); x, y, z = q.T; o = ((np.abs(y - .003 + .10 * (z - .034)) / .0190) ** 2.6 + (np.abs(z - .0365) / .0325) ** 3 + 1e-9) ** (1 / 2.8) - 1
    return np.maximum(np.abs(x - .1075 + z * z * 7.0) - .0013, o * .019)
def gestell(p):
    q = np.stack([p[:, 0], p[:, 1], np.abs(p[:, 2])], 1); x, y, z = q.T; o = ((np.abs(y - .003 + .10 * (z - .034)) / .0205) ** 2.6 + (np.abs(z - .0365) / .0340) ** 3 + 1e-9) ** (1 / 2.8) - 1
    r = np.maximum(np.abs(x - .1075 + z * z * 7.0) - .0026, np.maximum(np.abs(o) * .0205 - .0022, -.004 - y + .0 * z)); return np.minimum(np.minimum(r, cap(q, (.1080, .010, 0), (.1070, .011, .007), .0024)), path(q, [V(.076, .010, .0670), V(.030, .010, .0800), V(-.012, .008, .0835)], [.0032, .0026, .0024]))

# ---------------- Hände, Schuhe, Rucksack ----------------
def hand_griff(p):               # rechte Hand hält den Griff (Stange entlang z)
    x, y, z = p.T; d = smin(box(p, (-.024, .0255, -.001), (.030, .0135, .0400), .013), cap(p * V(1, 1, .82), (-.045, .020, 0), (-.090, .012, 0), .0235, .0235), .020)
    d = smin(d, ell(p, (-.036, .013, -.026), (.030, .016, .017)), .012)
    for i, zz in enumerate((-.0300, -.0098, .0104, .0296)):
        r = (.0106, .0110, .0104, .0092)[i]; l = (0, .003, .001, -.003)[i]
        d = smin(d, path(p, [V(-.004, .0290, zz), V(.0235 + l, .0230, zz), V(.0305, -.004, zz), V(.0140, -.0250, zz), V(-.004, -.0230, zz)], [r * 1.04, r * 1.02, r * .97, r * .90, r * .80], .004), .0032)
    d = smin(d, path(p, [V(-.044, .010, -.030), V(-.026, -.012, -.040), V(-.004, -.0275, -.036), V(.016, -.0315, -.026)], [.0145, .0128, .0112, .0092], .006), .008)
    return d
def hand_offen(p):               # rechte Hand offen, Finger nach +x, Handfläche nach -y, Daumen nach -z
    x, y, z = p.T; d = smin(box(p, (-.004, 0, 0), (.046, .0125, .0400), .0125), cap(p * V(1, 1, .82), (-.042, .0, 0), (-.090, .0, 0), .0225, .0235), .022); d = smin(d, ell(p, (-.020, -.006, -.026), (.032, .014, .017)), .012)
    for i, (zz, zs, l) in enumerate(((-.0295, -.012, .064), (-.0098, -.003, .073), (.0102, .004, .068), (.0290, .014, .054))):
        r = (.0102, .0106, .0100, .0088)[i]; d = smin(d, path(p, [V(.034, .001, zz), V(.040 + l * .42, .003, zz + zs * .5), V(.040 + l * .76, -.003, zz + zs * .85), V(.040 + l, -.012, zz + zs)], [r * 1.05, r, r * .93, r * .80], .004), .0035)
    return smin(d, path(p, [V(-.026, -.004, -.032), V(.002, -.010, -.054), V(.026, -.013, -.064), V(.044, -.014, -.066)], [.0145, .0122, .0108, .0088], .006), .009)
def schuh_teile(p):
    x, y, z = p.T; zz = z - .006 * sstep(-.02, .10, x) + .004 * sstep(.10, .15, x)
    w = curve(x, [-.118, -.105, -.07, -.02, .04, .09, .125, .146], [.012, .028, .0365, .0365, .0430, .0465, .0380, .012]); h = curve(x, [-.118, -.10, -.06, -.02, .02, .06, .10, .13, .146], [.046, .070, .074, .064, .052, .034, .021, .013, -.008])
    yb = -.024; end = np.maximum(-.112 - x, x - .143)
    up = ((np.abs(zz) / w) ** 2.5 + (np.maximum(y - yb, 0) / (h - yb)) ** 2.1 + 1e-9) ** (1 / 2.3) - 1; up = smax(np.maximum(up * np.minimum(w, .036), yb - .004 - y), end, .014)
    rock = .012 * sstep(.085, .155, x) ** 1.4 + .004 * sstep(-.09, -.12, x); ws = w + .0060; yy = y - rock
    so = np.maximum(np.maximum(np.abs(zz) - ws, np.abs(yy + .0285) - .0115), np.maximum(-.119 - x, x - .151)); so = smax(smax(np.abs(zz) - ws, np.abs(yy + .0285) - .0115, .008), np.maximum(-.120 - x, x - .152), .02)
    return up, so, zz
def schuh(p):
    x, y, z = p.T; up, so, zz = schuh_teile(p)
    up = smax(up, -np.maximum(ell(p, (-.046, .078, 0), (.036, .052, .0255)), -.2), .006)                                  # Einstieg
    zu = np.minimum(up, smax(ell(p, (.004, .058, .002), (.040, .013, .0190)), -(x + .045), .01)); up = smin(up, zu, .004)    # Zunge
    kap = np.maximum(up - .0022, .092 + .10 * np.abs(zz) - x); up = smin(up, kap, .0025); fer = np.maximum(up - .0024, np.maximum(x + .078, y - .050)); up = smin(up, fer, .003)
    d = smin(up, so, .0022)
    for i in range(5):                                                                                                      # Schnürsenkel
        cx = .012 + i * .0165; cy = .0575 - i * .0082; b = .021 + .001 * i
        d = np.minimum(d, path(p, [V(cx - .004, cy - .006, -b), V(cx + .002, cy + .0035, -b * .45), V(cx + .002, cy + .0035, b * .45), V(cx - .004, cy - .006, b)], [.0027] * 4, .002))
    d = np.minimum(d, path(p, [V(.010, .062, .0), V(.004, .070, .014), V(.020, .066, .020), V(.011, .062, .002)], [.0021] * 4, .001)); d = np.minimum(d, path(p, [V(.010, .062, .0), V(.004, .070, -.014), V(.020, .066, -.020), V(.011, .062, -.002)], [.0021] * 4, .001))
    return np.minimum(d, np.maximum(ell(p, (-.046, .075, 0), (.034, .20, .0300)), np.abs(y - .070) - .046))                      # Socke
def rucksack(p):
    x, y, z = p.T; az = np.abs(z); q = np.stack([x, y, az], 1); bul = .012 * np.cos(np.clip(z / .12, -1, 1) * 1.4) * np.cos(np.clip((y - .20) / .18, -1, 1) * 1.3)
    d = box(p + np.stack([bul, 0 * x, 0 * x], 1), (-.182, .195, 0), (.060, .168, .118), .046); d = smin(d, box(p + np.stack([bul * 1.4, 0 * x, 0 * x], 1), (-.245, .128, 0), (.026, .078, .090), .024), .006); d = smin(d, box(p, (-.236, .268, 0), (.018, .038, .070), .017), .006)
    d = d - ridge(noise(x / .05 + 1, y / .045 + 2, z / .06 + 3)) * .0022
    d = np.minimum(d, path(q, [V(-.150, .360, .024), V(-.150, .388, .018), V(-.150, .392, 0)], [.0052] * 3)); d = np.minimum(d, box(q, (-.182, .10, .124), (.040, .058, .013), .010))
    return np.minimum(d, np.minimum(cap(p, (-.184, .085, .142), (-.184, .205, .142), .026, .026), cap(p, (-.184, .205, .142), (-.184, .232, .142), .012, .013)))

# ---------------- Felder für die Farben ----------------
def kordel(p): return np.minimum(*[path(p, [V(.076, .398, s * .020), V(.104, .365, s * .026), V(.127, .315, s * .027), V(.131, .262, s * .029)], [.0042] * 4) for s in (1, -1)])
def k_jacke(p, n): return [.0022 - kordel(p), 0 * p[:, 0] - 1]
def k_helm0(p, n):
    x, y, z = p.T; o = np.minimum(ell(p, (-.012, .034, 0), (.128, .106, .1055)), ell(p, (-.075, .012, 0), (.066, .064, .080))); rand = lerp(.034, -.030, sstep(.05, -.09, x))
    schirm = .004 - np.abs(y - .046 + .22 * (x - .11) + z * z * 3.2) + 0 * x; return [np.maximum(np.where(x > .075, -1, -o - .0052), rand - .0035 - y), 0 * x - 1]
def k_helm1(p, n):
    d = helm1_roh(p); o = oeffnung(p, -.040, .058, .112); return [-d - .0045, np.minimum(.0075 - np.abs(o - .004), .004 - np.abs(d))]
def k_helm2(p, n):
    d = np.minimum(helm2_roh(p), 9); x, y, z = p.T; v = (x > .085) & (y < .02); innen = np.where(v, -1, -d - .0045); return [innen, np.maximum(.004 - np.abs(np.abs(z) - .030) - 9 * (y < .10), box(p, (.182, -.078, 0), (.020, .010, .027), .004) * -1 + .001)]
def k_schuh(p, n):
    up, so, zz = schuh_teile(p); x, y, z = p.T; sen = 9 + 0 * x
    for i in range(5):
        cx = .012 + i * .0165; cy = .0575 - i * .0082; b = .021 + .001 * i; sen = np.minimum(sen, path(p, [V(cx - .004, cy - .006, -b), V(cx + .002, cy + .0035, -b * .45), V(cx + .002, cy + .0035, b * .45), V(cx - .004, cy - .006, b)], [.0027] * 4, .002))
    socke = np.maximum(ell(p, (-.046, .075, 0), (.034, .20, .0300)), .040 - y); return [np.where(y < .0, up - so, -1), np.maximum(.0014 - sen, .0010 - socke)]
def k_ruck(p, n):
    f = np.minimum(cap(p, (-.184, .085, .142), (-.184, .205, .142), .026, .026), cap(p, (-.184, .205, .142), (-.184, .232, .142), .012, .013)); return [np.where(p[:, 2] > .13, .0018 - f, -1), .006 - np.abs(p[:, 1] - .213) + 9 * (p[:, 1] > .213) - 18 * (p[:, 1] > .24)]

# ---------------- Netz bauen ----------------
def ev(f, P, n=400000): return np.concatenate([f(P[i:i + n].astype(F)) for i in range(0, len(P), n)]) if len(P) else np.zeros(0, F)
def grad(f, P, e=.0012):
    g = np.stack([ev(f, P + V(*(e if i == k else 0 for i in range(3)))) - ev(f, P - V(*(e if i == k else 0 for i in range(3)))) for k in range(3)], 1); return g / (2 * e)
def netz(name, f, lo, hi, h, tris, ao=None, eps=None, k=None):
    t0 = time.time(); C = 4; lo, hi = np.array(lo, float), np.array(hi, float); nc = np.ceil((hi - lo) / (h * C)).astype(int) + 1; n = (nc - 1) * C + 1
    ax = [lo[k] + np.arange(nc[k]) * h * C for k in range(3)]; g = np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3); c = ev(f, g).reshape(nc)
    big = np.repeat(np.repeat(np.repeat(c, C, 0), C, 1), C, 2)[C // 2:C // 2 + n[0], C // 2:C // 2 + n[1], C // 2:C // 2 + n[2]]
    big = np.pad(big, [(0, n[k] - big.shape[k]) for k in range(3)], mode='edge'); m = np.abs(big) < h * C * 2.0; i = np.argwhere(m); big[m] = ev(f, lo + i * h)
    v, t, _, _ = measure.marching_cubes(big, 0.0, spacing=(h, h, h)); v = v + lo; 
    if len(t) > tris: v, t = fast_simplification.simplify(v.astype(F), t.astype(np.int32), target_count=tris, agg=3)
    if len(t) > tris * 1.2: v, t = fast_simplification.simplify(v.astype(F), t.astype(np.int32), target_count=tris, agg=9)      # sehr grobe Netze brauchen mehr Mut
    for _ in range(2):
        d = ev(f, v); G = grad(f, v); v = v - np.clip(d, -.0015, .0015)[:, None] * G / np.maximum((G * G).sum(1), .2)[:, None]
    N = grad(f, v, eps or .0016); N /= np.linalg.norm(N, axis=1)[:, None] + 1e-9
    fn = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]); flip = ((fn * N[t].mean(1)).sum(1)).mean() < 0
    if flip: t = t[:, ::-1]; fn = -fn
    vn = np.zeros_like(N); [np.add.at(vn, t[:, k], fn) for k in range(3)]; vn /= np.linalg.norm(vn, axis=1)[:, None] + 1e-9; bad = (vn * N).sum(1) < .35; N[bad] = vn[bad]
    A = np.ones(len(v), F)                                                               # Schatten in Falten und Ecken
    if ao is not False:
        occ = np.zeros(len(v), F); fa = ao or f
        for q in (.004, .009, .017, .030, .048): occ += np.clip(q - ev(fa, v + N * q), 0, q) / q
        A = np.clip(1 - occ / 5 * 1.25, .18, 1)
    print(f'{name:10s} {len(v):6d} Punkte {len(t):6d} Dreiecke  {time.time() - t0:5.1f} s', flush=True); M = dict(v=v.astype(F), n=N.astype(F), t=t.astype(np.int32), a=A)
    if k: M['k'] = np.stack([np.clip(.5 + .5 * q / .008, 0, 1) for q in k(M['v'], M['n'])], 1)      # > 0,5 = im Feld
    return M

BONES = ['pelvis', 'chest', 'uaR0', 'uaR1', 'faR', 'uaL0', 'uaL1', 'faL', 'thR', 'shR', 'thL', 'shL']
def haut_jacke(M):
    p = M['v']; W = np.zeros((len(p), 12), F); x, y, z = p.T; low = sstep(.26, .06, y); W[:, 0] = low; W[:, 1] = 1 - low; L = np.zeros((len(p), 3), F)
    for n, o in (('R', 8), ('L', 10)):             # Saum geht mit den Oberschenkeln mit, genau wie die Jeans darunter
        j = S[n]; d = norm(j['kn'] - j['hp']); w = sstep(-.055, .085, (p - j['hp']) @ d) * sstep(-.018, .018, z * j['s']) * sstep(.05, -.04, y); W[:, o] = w * W[:, 0]
    W[:, 0] -= W[:, 8] + W[:, 10]
    for n, o in (('R', 2), ('L', 5)):
        j = S[n]; raw, t, r, lx, lz = limb(p, j['sh'], j['el'], j['ha'], (0, 0, 1)); d = norm(j['el'] - j['sh']); s = (p - j['sh']) @ d; side = z * j['s']
        eig = sstep(-.012, .020, torso(p) - (r - .056))                    # gehört der Punkt zum Ärmel oder zum Bauch?
        w = sstep(-.045, .070, s) * sstep(.15, .10, r) * np.maximum(eig, sstep(.10, .16, side) * sstep(.20, .30, y)); w = np.where(side < 0, 0, w)
        e = sstep(.80, 1.20, raw); tw = sstep(.15, .75, raw) * (1 - e); u0 = 1 - e - tw; W *= (1 - w)[:, None]; W[:, o] += w * u0; W[:, o + 1] += w * tw; W[:, o + 2] += w * e
        k = w > .35; L[k] = np.stack([np.maximum(raw, .01), lx, lz], 1)[k]
    M['w'] = W; M['l'] = L; return M
def haut_hose(M):
    p = M['v']; W = np.zeros((len(p), 12), F); x, y, z = p.T; W[:, 0] = 1; L = np.zeros((len(p), 3), F)
    for n, o in (('R', 8), ('L', 10)):
        j = S[n]; raw, t, r, lx, lz = limb(p, j['hp'], j['kn'], j['an'], (0, 0, 1)); d = norm(j['kn'] - j['hp']); s = (p - j['hp']) @ d; w = sstep(-.055, .085, s) * sstep(-.018, .018, z * j['s'])
        w = np.where(raw > .7, z * j['s'] > 0, w).astype(F); e = sstep(.84, 1.16, raw); W[:, 0] -= w; W[:, o] += w * (1 - e); W[:, o + 1] += w * e; k = z * j['s'] >= 0; L[k] = np.stack([raw, lx, lz], 1)[k]
    M['w'] = np.clip(W, 0, 1); M['l'] = L; return M

def b64(a): return base64.b64encode(a.tobytes()).decode()
def packe(M):
    v = M['v']; lo, hi = v.min(0), v.max(0); s = float((hi - lo).max()); q = np.round((v - lo) / s * 65535).astype(np.uint16)
    # Dreiecke nach Lage sortieren (kleinere Datei, schneller), Punkte in der Reihenfolge der Benutzung
    t = M['t']; order = np.full(len(v), -1); seq = []
    for i in t.reshape(-1):
        if order[i] < 0: order[i] = len(seq); seq.append(i)
    seq = np.array(seq); t = order[t].astype(np.uint16); assert len(seq) < 65536
    o = dict(n=len(seq), lo=[round(float(c), 5) for c in lo], s=round(s, 6), p=b64(q[seq]), t=b64(t), a=b64(np.concatenate([np.round(M['n'][seq] * 127).astype(np.int8).view(np.uint8), np.round(M['a'][seq] * 255).astype(np.uint8)[:, None]], 1)))
    if 'k' in M: o['k'] = b64(np.round(M['k'][seq] * 255).astype(np.uint8))
    if 'w' in M:
        W = M['w'][seq]; i = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, i, 1); w = w / w.sum(1)[:, None]; wq = np.round(w * 255).astype(int); wq[:, 0] += 255 - wq.sum(1)
        o['j'] = b64(i.astype(np.uint8)); o['w'] = b64(wq.astype(np.uint8)); o['l'] = b64(np.round(np.clip(M['l'][seq], -3, 3) * 10000).astype(np.int16))
    return o

if __name__ == '__main__':
    alles = lambda p: np.minimum(jacke(p, False), hose(p, False))
    kopf_ao = lambda p: np.minimum(gesicht(p), haare(p))
    def unten(f):                # was unter dem Helm steckt, bleibt dunkel
        return f
    T_ = {
        'jacke': lambda: haut_jacke(netz('jacke', jacke, (-.20, -.14, -.40), (.44, .50, .40), .0040, 13500, lambda p: np.minimum(jacke(p), np.maximum(rucksack(p), -9)), None, k_jacke)),
        'hose': lambda: haut_hose(netz('hose', hose, (-.16, -.68, -.20), (.30, .06, .20), .0036, 8000, lambda p: np.minimum(hose(p), jacke(p, False)))),
        'gesicht': lambda: netz('gesicht', gesicht, (-.13, -.21, -.10), (.13, .13, .10), .0019, 8000, kopf_ao, .0009), 'haare': lambda: netz('haare', haare, (-.13, -.09, -.10), (.12, .14, .10), .0022, 4200, kopf_ao, .0010),
        'helm0': lambda: netz('helm0', helm0, (-.16, -.13, -.13), (.18, .16, .13), .0024, 7500, None, None, k_helm0), 'helm1': lambda: netz('helm1', helm1, (-.18, -.15, -.14), (.18, .17, .14), .0026, 7500, None, None, k_helm1), 'visier1': lambda: netz('visier1', visier1, (-.02, -.07, -.14), (.18, .09, .14), .0022, 2200, False),
        'helm2': lambda: netz('helm2', helm2, (-.18, -.14, -.14), (.23, .17, .14), .0026, 8000, None, None, k_helm2), 'brille2': lambda: netz('brille2', brille2, (-.18, -.06, -.14), (.14, .06, .14), .0024, 2800), 'glas2': lambda: netz('glas2', glas2, (.05, -.05, -.10), (.13, .05, .10), .0020, 1400, False),
        'sonne': lambda: netz('sonne', sonnenbrille, (.06, -.03, -.08), (.12, .04, .08), .0011, 1400, False), 'gestell': lambda: netz('gestell', gestell, (-.03, -.03, -.10), (.12, .04, .10), .0011, 2600, False),
        'griff': lambda: netz('griff', hand_griff, (-.11, -.06, -.07), (.06, .06, .07), .0017, 2300, None, .0009), 'offen': lambda: netz('offen', hand_offen, (-.11, -.05, -.09), (.14, .05, .07), .0017, 2300, None, .0009),
        'schuh': lambda: netz('schuh', schuh, (-.14, -.06, -.07), (.17, .13, .07), .0018, 3800, None, .0009, k_schuh), 'rucksack': lambda: netz('rucksack', rucksack, (-.30, .0, -.18), (-.10, .42, .19), .0032, 3800, lambda p: np.minimum(rucksack(p), torso(p)), None, k_ruck) }
    here = os.path.dirname(os.path.abspath(__file__)); cache = os.environ.get('FIGUR_CACHE'); nur = sys.argv[1:]; out = {}
    if nur == ['liste']: print(' '.join(T_)); sys.exit()
    for n, f in T_.items():
        c = cache and os.path.join(cache, n + '.json')
        if nur and nur != ['paket'] and n not in nur: continue
        if nur == ['paket']: out[n] = json.load(open(c)); continue
        out[n] = packe(f())
        if c: json.dump(out[n], open(c, 'w'))
    if nur and nur != ['paket']: sys.exit()
    sk = {n: {k: [round(float(c), 5) for c in S[n][k]] for k in ('sh', 'el', 'ha', 'hp', 'kn', 'an')} for n in 'RL'}
    ziel = os.path.join(here, '..', 'www', 'figur_daten.js')
    with open(ziel, 'w') as fh: fh.write('// Erzeugt von tools/figur.py - nicht von Hand ändern\nwindow.FIGUR = ' + json.dumps(dict(sk=sk, sy=round(SY, 5), teile=out), separators=(',', ':')) + ';\n')
    print('figur_daten.js:', os.path.getsize(ziel) // 1024, 'KB')
