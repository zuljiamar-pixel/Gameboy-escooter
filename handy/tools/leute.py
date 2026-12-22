#!/usr/bin/env python3
# Modelliert die Leute auf dem Trottoir und schreibt www/leute_daten.js  (Werkzeuge aus figur.py).
#   python3 tools/leute.py            alle     |  python3 tools/leute.py typ m1    nur ein Typ (für parallele Läufe, FIGUR_CACHE=<Ordner>)
# Meter, x nach vorn, y nach oben, z nach rechts, Füsse bei y = 0. Haltung: stehend, Arme hängen.
import base64, json, os, subprocess, sys, zlib
import numpy as np
import figur as f
from figur import F, V, sstep, smin, smax, ell, cap, path, box, curve, noise, ridge, lerp

KOPF = V(.030, 1.640, 0)
HUEFT, KNIE, KNOECHEL = (0., .92), (.018, .50), (-.004, .082)
SKIN, HAAR, OBEN, UNTEN, SCHUH, AUGE, DUNKEL, HUT, TELEFON = range(9)
RUMPF, BEIN, ARM, KOPFTEIL, HANDY, ROCK = range(6)

TYP = {
    'm1': dict(w=0, oben='shirt', unten='shorts', haar='kurz', hut=None, brille=0),
    'm2': dict(w=0, oben='hemd', unten='hose', haar='kurz', hut='kappe', brille=1),
    'm3': dict(w=0, oben='shirt', unten='hose', haar='kurz', hut=None, brille=1),
    'f1': dict(w=1, oben='kleid', unten=None, haar='lang', hut=None, brille=0),
    'f2': dict(w=1, oben='shirt', unten='hose', haar='zopf', hut=None, brille=0),
    'f3': dict(w=1, oben='shirt', unten='shorts', haar='lang', hut='sonnenhut', brille=1),
}

def bau(t):
    """Alle Teile eines Typs: Liste (Name, Abstandsfunktion, Kasten, Raster, Dreiecke nah/mittel/fern, Material, Gelenk-Art)"""
    w = t['w']; YS = [.80, .86, .93, 1.02, 1.10, 1.20, 1.31, 1.395, 1.445, 1.485, 1.53, 1.58]
    B = [.120, .162, .178, .160, .134, .138, .152, .147, .112, .064, .050, .049] if w else [.110, .150, .168, .162, .152, .160, .180, .176, .136, .078, .060, .058]
    A = [.080, .108, .118, .100, .089, .099, .114, .099, .078, .059, .050, .049] if w else [.080, .102, .112, .106, .102, .112, .120, .110, .090, .070, .060, .058]
    X = [-.012, -.016, -.014, -.002, .002, .002, .004, -.008, -.014, -.012, -.004, .002]
    ZS = .152 if w else .182; k = .86 if w else 1.0
    SH, EL, HA = V(-.012, 1.415, ZS), V(-.022, 1.150, ZS + .050), V(.030, .915, ZS + .072)

    def rumpf(p, d=0., dy=0.):
        x, y, z = p.T; b = curve(y, YS, B) + d; a = curve(y, YS, A) + d; xc = curve(y, YS, X); e = ((np.abs(x - xc) / a) ** 2.25 + (np.abs(z) / b) ** 2.25 + 1e-9) ** (1 / 2.25) - 1; return e * np.minimum(a, b) * .9
    def arm(p, d=0., e=0.):
        q = p.copy(); q[:, 2] = np.abs(q[:, 2]); r = [.050 * k, .044 * k, .036 * k, .040 * k, .024 * (.92 if w else 1)]
        M1, M2 = SH + (EL - SH) * .5, EL + (HA - EL) * .28; return smin(ell(q, SH + V(0, -.012, -.012), V(.056, .066, .054) * k + d), path(q, [SH, M1, EL, M2, HA], [v + d for v in r], .012), .02)
    def armT(p):
        q = p.copy(); q[:, 2] = np.abs(q[:, 2]); a, b = EL - SH, HA - EL; t1 = (q - SH) @ a / (a @ a); t2 = (q - EL) @ b / (b @ b); return np.where(t1 < 1, t1, 1 + np.maximum(t2, 0)), q
    def bein(p, d=0., gerade=0.):
        q = p.copy(); q[:, 2] = np.abs(q[:, 2]); x, y, z = q.T; ys = [.03, .09, .16, .25, .34, .43, .50, .57, .70, .84, .94]
        r = curve(y, ys, [.034, .034, .036, .046, .053, .050, .050, .056, .070, .083, .088] if w else [.038, .038, .040, .049, .056, .053, .055, .059, .071, .081, .085]); r = lerp(r, np.maximum(r, curve(y, ys, [.062, .062, .062, .062, .063, .063, .064, .067, .076, .086, .090])), gerade) + d
        cx = curve(y, ys, [-.006, -.004, -.012, -.020, -.018, -.002, .012, .012, .008, .0, -.004]); cz = curve(y, ys, [.092, .092, .090, .090, .090, .090, .089, .089, .089, .088, .086])
        return np.sqrt((x - cx) ** 2 + ((z - cz) * 1.04) ** 2) - r
    def schuh(p):
        q = p.copy(); q[:, 2] = np.abs(q[:, 2]) - .094; q[:, 1] -= .040; c, s = np.cos(.13), np.sin(.13); q = np.stack([q[:, 0] * c + q[:, 2] * s, q[:, 1], -q[:, 0] * s + q[:, 2] * c], 1); g = .90 if w else 1.0; q[:, 0] += .004; return f.schuh(q / g) * g
    def hand(p):
        q = p.copy(); q[:, 2] = np.abs(q[:, 2]); d = f.norm(HA - EL + V(0, -.05, 0)); o = q - (HA + d * .085); zl = f.norm(V(-1, 0, 0) + d * d[0]); yl = np.cross(zl, d); g = .88 if w else .98; return f.hand_offen(np.stack([o @ d, o @ yl, o @ zl], 1) / g) * g
    kl = lambda p: p - KOPF
    def kopf_w(p):                                                       # Frauen: schmalerer Kiefer
        q = kl(p); 
        if w: u = sstep(-.015, -.10, q[:, 1]) * sstep(-.17, -.13, q[:, 1]); q = q * np.stack([1 + 0 * u, 1 + .05 * u, 1 + .13 * u], 1)
        return q
    def kopf(p): return smax(f.gesicht(kopf_w(p)), 1.462 - p[:, 1], .004)
    def haar(p):
        q = kl(p); x, y, z = q.T; d, qq = f.kopf_roh(q); az = np.abs(z); st = noise(x / .035 + 3, y / .05 + 7, z / .009 + 40) * .004 + noise(x / .02, y / .03, z / .02) * .003
        lin = curve(x, [-.12, -.06, -.025, -.004, .012, .03, .06, .10], [-.070, -.062, -.030, .020, -.010, .034, .062, .068])
        br = path(qq, [V(.0935, .0205, .0165), V(.0890, .0262, .034), V(.0735, .0215, .0500)], [.0030, .0034, .0016], .002)
        rand = sstep(-.004, .034, y - lin + (noise(x / .02 + 5, y / .02, z / .006) - .5) * .016); dick = (.001 + (.011 + .012 * sstep(.02, .10, y)) * rand); st = st * (.4 + 1.3 * rand); h = np.maximum(d - dick - st, (lin - y + (noise(x / .03 + 5, y / .03, z / .007) - .5) * .012) * .8)
        if t['haar'] == 'lang':
            wl = .010 * np.sin(y * 34 + 1.2 * np.sign(z)) + .006 * np.sin(np.arctan2(z, x) * 13 + y * 9); u = sstep(.06, -.10, y)
            mantel = np.maximum(ell(q, (-.030, -.055, 0), (.098, .170, .108)) + wl * u, -ell(q, (.062, -.080, 0), (.105, .150, .0745))); h = smin(smax(d - .014 - st, (lin - y) * .8 - .02 * sstep(.0, -.05, x), .01), smax(mantel, x - .050 - .03 * sstep(.0, .08, y), .012), .02)
        if t['haar'] == 'zopf': h = smin(h, path(q, [V(-.088, .055, 0), V(-.130, .050, 0), V(-.150, -.02, 0), V(-.140, -.13, 0), V(-.128, -.20, 0)], [.020, .026, .030, .024, .006], .01) + .004 * np.sin(np.arctan2(z, x + .14) * 9 + y * 20), .010)
        if t['hut']: h = np.maximum(h, y - (.046 if t['hut'] == 'kappe' else .060) - .10 * np.minimum(x, 0) * (t['hut'] == 'kappe'))
        return np.minimum(h, br)
    def falten(p, am=1., s=0.): x, y, z = p.T; return (ridge(noise(y / .06 + np.abs(z) * 3 + 5 + s, x / .14 + 9, z / .12 + 7)) * .0042 + ridge(noise(y / .032 + 3 + s, x / .09 + 2, z / .07 + 1)) * .0016) * am
    arml = {'shirt': .60, 'hemd': .72, 'kleid': .30}[t['oben']]; saum = {'shirt': .855, 'hemd': .815, 'kleid': .52}[t['oben']]
    def oben(p):
        x, y, z = p.T; lo = .013 if w else .016; weit = (.003 if w else .009) * sstep(1.12, .86, y) + (.012 if not w else .004) * sstep(1.25, 1.10, y)
        d = rumpf(p, lo) - weit
        if t['oben'] == 'kleid':
            an = np.arctan2(z, x); u = sstep(1.08, .56, y); a = curve(y, [.50, .70, .90, 1.02, 1.10, 1.2], [.205, .175, .142, .112, .100, .11]) + .010 * u * np.sin(an * 11 + 1.5 * np.sin(y * 7)); b = curve(y, [.50, .70, .90, 1.02, 1.10, 1.2], [.245, .222, .196, .170, .145, .15]) + .010 * u * np.sin(an * 11 + 1.5 * np.sin(y * 7))
            ro = (np.sqrt((x + .008) ** 2 / a ** 2 + z ** 2 / b ** 2 + 1e-9) - 1) * np.minimum(a, b) * .85; d = np.where(y < 1.13, smin(ro, np.maximum(d, 1.05 - y), .01), d)
        else: d = smin(d, np.maximum(bein(p, .020), y - .95), .05)
        t_, q = armT(p); ae = arm(p, .013 if w else .017) - .007 * sstep(.2, .6, t_); ae = np.maximum(ae, (t_ - arml) * .27); d = smin(d, ae, .030) - falten(p, .9 if t['oben'] != 'kleid' else .35 + .5 * sstep(1.2, 1.35, y))
        d = np.maximum(d, saum + .008 * np.sin(np.arctan2(z, x) * 2 + 1) - y); aus = (.048, .062) if t['oben'] == 'shirt' else (.052, .066)
        ko = 1.488 if t['oben'] == 'hemd' else 1.470 if w else 1.478; d = smax(d, y + .55 * np.maximum(x - .01, 0) - ko, .004)
        d = smax(d, -cap(p, (.010, 1.45, 0), (.030, 1.66, 0), aus[0] + (.018 if w else .004), aus[1] + .02), .008)
        if t['oben'] == 'hemd': d = smin(d, np.maximum(np.abs(rumpf(p, .020)) - .004, np.maximum(1.448 - y - .3 * np.maximum(x - .02, 0), y - 1.505 + .35 * np.maximum(x, 0))), .004); d = np.where((x > .03) & (y > 1.36), smax(d, .012 + (1.36 - y) * .30 + np.abs(z) * 0 - np.abs(z) * -1 * 0 + -1, .003), d)
        return d
    def unten(p):
        x, y, z = p.T; kurz = t['unten'] == 'shorts'; g = .7 if w else 1.0; l = bein(p, (.017 + .010 * sstep(.8, .55, y)) if kurz else .010, 0 if kurz else g)
        d = smin(rumpf(p, .008), l, .02); d = np.maximum(d, y - (1.0 if t['oben'] != 'kleid' else .9)); an = 1.1 if kurz else .8 + 1.1 * sstep(.22, .10, y) + .9 * np.exp(-((y - .50) / .07) ** 2); d = d - falten(p, an, 17)
        d = smax(d, .009 * sstep(.845, .76, y) - .012 * sstep(.79, .86, y) - np.abs(z), .010)                      # zwischen den Beinen ist Luft
        return np.maximum(d, (.535 if kurz else .062) - y)
    def haut(p):                                                          # nur was man sieht: Arme und Hände, bei Shorts und Kleid die Beine
        t_, q = armT(p); return smin(np.maximum(arm(p), (arml - .10 - t_) * .27), hand(p), .012)
    def beine(p): x, y, z = p.T; return np.maximum(bein(p), np.maximum(y - .62, .05 - y))
    def augen(p): q = kl(p); q[:, 2] = np.abs(q[:, 2]); return np.linalg.norm(q - V(.0715, .0015, .0315), axis=1) - .0158
    def brille(p): return np.minimum(f.sonnenbrille(kl(p)), f.gestell(kl(p)))
    def hut(p):
        q = kl(p); x, y, z = q.T; r = np.sqrt((x + .008) ** 2 + (z * 1.12) ** 2)
        if t['hut'] == 'kappe':
            dom = np.maximum(np.abs(ell(q, (-.012, .046, 0), (.112, .094, .096))) - .003, .040 - y + x * .10); sch = np.maximum(np.maximum(np.abs(y - .052 + (x - .09) * .28 + z * z * 5) - .0035, np.sqrt((x - .085) ** 2 * .72 + (z * 1.02) ** 2) - .082), .070 - x); return smin(dom, sch, .006)
        kr = np.abs(y - .062 - .012 * np.sin(np.arctan2(z, x) * 2 + 1) + sstep(.1, .22, r) * .030) - .003; return smin(np.maximum(kr, np.maximum(r - .215, .088 - r)), np.maximum(np.abs(ell(q, (-.010, .062, 0), (.116, .098, .100))) - .003, .056 - y), .008)
    def telefon(p): return box(p, HA + V(.006, -.105, -.030), (.0055, .072, .036), .004)
    alles = lambda p: np.minimum(np.minimum(oben(p), unten(p) if t['unten'] else bein(p)), kopf(p))
    K = (-.17, 1.44, -.12), (.17, 1.80, .12); breit = ZS + .16
    T = [('kopf', kopf, K, .0024, (2600, 420, 70), SKIN, KOPFTEIL), ('haar', haar, ((-.21, 1.36, -.15), (.15, 1.80, .15)), .0032, (1100, 260, 60), HAAR, KOPFTEIL), ('augen', augen, ((.07, 1.60, -.06), (.13, 1.67, .06)), .0030, (160, 0, 0), AUGE, KOPFTEIL),
         ('oben', oben, ((-.27, .48, -breit), (.27, 1.56, breit)), .0065, (3200, 620, 130), OBEN, ROCK if t['oben'] == 'kleid' else RUMPF), ('haut', haut, ((-.12, .68, -breit), (.16, 1.45, breit)), .0040, (1700, 340, 60), SKIN, ARM), ('schuh', schuh, ((-.16, -.01, -.19), (.18, .16, .19)), .0042, (1100, 260, 40), SCHUH, BEIN),
         ('telefon', telefon, ((-.05, .70, -breit), (.12, .95, breit)), .0030, (60, 24, 0), TELEFON, HANDY)]
    if t['unten']: T.append(('unten', unten, ((-.18, .04, -.25), (.18, 1.02, .25)), .0060, (1500, 420, 110), UNTEN, BEIN))
    if t['unten'] != 'hose': T.append(('beine', beine, ((-.12, .03, -.18), (.12, .64, .18)), .0050, (620, 160, 40), SKIN, BEIN))
    if t['brille']: T.append(('brille', brille, ((-.02, 1.60, -.10), (.15, 1.69, .10)), .0018, (420, 90, 0), DUNKEL, KOPFTEIL))
    if t['hut']: T.append(('hut', hut, ((-.25, 1.64, -.24), (.26, 1.82, .24)), .0036, (700, 200, 60), HUT, KOPFTEIL))
    return T, alles, armT

def gelenke(v, art, armT):
    """Gewichte (Hüfte/Schulter/Hals, Knie/Ellbogen, Fuss) und Seite (0 links, 1 rechts; beim Rock 0 hinten, 1 vorn)"""
    x, y, z = v.T; n = len(v); W = np.zeros((n, 3)); s = sstep(-.03, .03, z); a = np.full(n, art)
    bw = lambda: np.stack([sstep(.99, .80, y), sstep(.56, .44, y), sstep(.115, .070, y)], 1)
    if art == BEIN: W = bw(); s = np.where(y < .80, z > 0, sstep(-.05, .05, z)).astype(float)
    if art == KOPFTEIL: W[:, 0] = sstep(1.47, 1.56, y)
    if art in (ARM, HANDY): t, _ = armT(v); W[:, 0] = 1; W[:, 1] = sstep(.80, 1.18, t) if art == ARM else 1; s = (z > 0).astype(float)
    if art in (RUMPF, ROCK):
        t, q = armT(v); az = np.abs(z); am = sstep(.0, .20, t) * sstep(.128, .170, az + .10 * np.maximum(t, 0) - .012) * (y > 1.12); arm = am > .02; W[arm, 0] = am[arm]; a[arm] = ARM; a[~arm] = BEIN if art == RUMPF else ROCK; W[~arm, 0] = sstep(.99, .80, y[~arm]) * (.75 if art == RUMPF else 1)
        if art == ROCK: W[~arm, 0] = sstep(1.04, .62, y[~arm]) * .92; s = np.where(arm, z > 0, sstep(-.11, .11, x)).astype(float)
        else: s = np.where(arm, z > 0, sstep(-.10, .10, z)).astype(float)
    return W, s, a

def typ(name):
    T, alles, armT = bau(TYP[name]); st = [[], [], []]
    for n, fn, (lo, hi), h, tr, mat, art in T:
        for i, z in enumerate(tr):
            if not z: continue
            M = f.netz(name + ' ' + n, fn, lo, hi, h * (1, 1.5, 3.2)[i], z, False if n in ('augen', 'telefon', 'brille') or i == 2 else (lambda p, fn=fn: np.minimum(fn(p), alles(p)))); W, s, a = gelenke(M['v'], art, armT); st[i].append((M, W, s, a, mat))
    r = []
    for L in st:
        P = np.concatenate([m['v'] for m, *_ in L]); N = np.concatenate([m['n'] for m, *_ in L]); I = []; o = 0
        for m, *_ in L: I.append(m['t'] + o); o += len(m['v'])
        A = np.concatenate([np.stack([np.full(len(s), mat), a, np.round(m['a'] * 255), np.round(s * 255), *np.round(W.T * 255)], 1) for m, W, s, a, mat in L]); I = np.concatenate(I)
        _, e = np.unique(I.ravel(), return_index=True); od = I.ravel()[np.sort(e)]; inv = np.zeros(len(P), int); inv[od] = np.arange(len(od)); I = inv[I]
        r.append((np.concatenate([np.round((P[od] + [.5, .1, .6]) * 20000), np.round(N[od] * 127) + 128, A[od]], 1).clip(0, 65535).astype(np.uint16), I))
    return r

if __name__ == '__main__':
    C = os.environ.get('FIGUR_CACHE', '/tmp'); hier = os.path.dirname(os.path.abspath(__file__)); ab = lambda n: os.path.join(C, f'leute_{n}.npz')
    if sys.argv[1:2] == ['typ']:
        r = typ(sys.argv[2]); np.savez(ab(sys.argv[2]), **{f'{k}{i}': q[j] for i, q in enumerate(r) for j, k in enumerate('vi')}); sys.exit()
    if sys.argv[1:] != ['paket']:
        L = list(TYP); 
        for i in range(0, 6, 3): [p.wait() for p in [subprocess.Popen([sys.executable, __file__, 'typ', n]) for n in L[i:i + 3]]]
    blob, J = [], {}
    for n in TYP:
        Z = np.load(ab(n)); J[n] = []
        for i in range(3): v, t = Z[f'v{i}'].astype(np.int32), Z[f'i{i}']; d = np.diff(v, axis=0, prepend=0) & 65535; e = np.diff(t.ravel(), prepend=0); blob += [(d & 255).astype(np.uint8).T.tobytes(), (d >> 8).astype(np.uint8).T.tobytes()] + [((e >> k) & 255).astype(np.uint8).tobytes() for k in (0, 8, 16)]; J[n].append([len(v), len(t)])
    z = zlib.compress(b''.join(blob), 9)[2:-4]; js = '// Erzeugt von tools/leute.py\nwindow.FOTO = window.FOTO || {};\nFOTO.leute = ' + json.dumps(dict(m=J, z=base64.b64encode(z).decode()), separators=(',', ':')) + ';\n'
    open(os.path.join(hier, '..', 'www', 'leute_daten.js'), 'w').write(js); print(round(len(js) / 1e6, 2), 'MB', J)
