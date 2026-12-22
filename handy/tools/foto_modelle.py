"""3D-Modelle für die Foto-Welt: Autos, Strassen-Sachen, Hochhäuser  ->  ../www/foto_modelle.js

  FOTO_CACHE=<Ordner> python foto_modelle.py        (Python 3.13 mit: bpy numpy opencv-python-headless pillow)

Quellen im Cache:  glb/<id>.glb (Sketchfab über den Objaverse-Datensatz, CC-BY, Namen siehe README) und
roh/modell/<name>/ (polyhaven.com, CC0). Alles wird auf Meter gebracht (x = vorne, y = oben, z = rechts),
vereinfacht (nah / mittel / fern), gerundet, zip-gepackt und mit den Bildern als Text gespeichert.
Bild 1: Farbe (Autolack ist grau, damit er im Spiel umgefärbt werden kann).  Bild 2: R = Lack / Fenster / Deckkraft, G = Rauheit, B = Metall.
"""
import base64, glob, io, json, math, os, pickle, re, subprocess, sys, zlib
import bpy, cv2, mathutils, numpy as np
from PIL import Image

CACHE = os.environ.get('FOTO_CACHE', os.path.expanduser('~/.cache/wheelie-foto'))
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'www', 'foto_modelle.js')
N = 512
LACK, GLAS, LICHT, KLEBER, FENSTER = 0, 1, 2, 3, 4                       # Art der Fläche
ebenen, platz, regal, viertel = [], {}, [], set()                                        # Bild-Ebenen, schon gepackte Bilder, freie Viertel


def web(a, q):
    b = io.BytesIO(); Image.fromarray(a).save(b, 'WEBP', quality=q, method=6); return base64.b64encode(b.getvalue()).decode()


def bild(im):
    a = np.array(im.pixels[:], np.float32).reshape(im.size[1], im.size[0], im.channels)[::-1]
    return (np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)


def quelle(sock):
    """Bild hinter einem Eingang suchen (auch durch Misch- und Trenn-Knoten)"""
    if not sock.links: return None
    st, seen = [sock.links[0].from_node], set()
    while st:
        n = st.pop(0)
        if n in seen: continue
        seen.add(n)
        if n.type == 'TEX_IMAGE' and n.image: return n.image
        for i in n.inputs:
            for l in i.links: st.append(l.from_node)
    return None


def mat_bilder(m):
    b = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None) if m.node_tree else None
    if not b: return None, None, (1, 1, 1, 1)
    c = quelle(b.inputs['Base Color']); r = quelle(b.inputs['Roughness']) or quelle(b.inputs['Metallic'])
    return (bild(c) if c else None), (bild(r) if r else None), tuple(b.inputs['Base Color'].default_value)


def lege(name, C, R, art, gross, lack, maske=None):
    """Bild in eine Ebene legen (ganz oder ein Viertel); gibt Ebene und Verschiebung zurück"""
    if name in platz: return platz[name]
    s = N if gross else N // 2
    c = cv2.resize(C[:, :, :3], (s, s), interpolation=cv2.INTER_AREA).astype(np.float32); a = cv2.resize(C[:, :, 3], (s, s), interpolation=cv2.INTER_AREA) if C.shape[2] > 3 else np.full((s, s), 255, np.uint8)
    p = np.zeros((s, s, 3), np.float32); p[:, :, 1] = 200
    if R is not None: q = cv2.resize(R[:, :, :3], (s, s), interpolation=cv2.INTER_AREA).astype(np.float32); p[:, :, 1:] = q[:, :, 1:]
    if art == KLEBER: p[:, :, 0] = a
    elif art == FENSTER:                                                   # Hochhaus: bläuliche dunkle Flächen sind Fenster
        l = c.max(2); f = np.clip((c[:, :, 2] - c[:, :, 0]) / 14, 0, 1) * np.clip((150 - l) / 50, 0, 1); p[:, :, 0] = f * 255; p[:, :, 1] = 215 - 190 * f
    elif lack:
        v = c.max(2); h = c / np.maximum(v, 1)[..., None]; m = (p[:, :, 1] < 75) & ((p[:, :, 2] < 60) | ((h.min(2) < 0.4) & (v > 60)))
        if m.any():
            hell = m & (v > np.percentile(v[m], 50)); f0 = np.median(h[hell], 0); m &= (np.abs(h - f0).max(2) < 0.22) | (v < 6); top = np.percentile(v[m], 92)
            g = np.clip(v / top, 0, 1.15) * 205; mm = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 0.6)[..., None]; c = c * (1 - mm) + g[..., None] * mm; p[:, :, 0] = mm[..., 0] * 255; p[:, :, 2] *= 1 - mm[..., 0]
    if maske is not None: p[:, :, 0] = cv2.resize(maske, (s, s), interpolation=cv2.INTER_AREA)
    c = np.clip(c, 0, 255).astype(np.uint8); p = np.clip(p, 0, 255).astype(np.uint8)
    if gross: ebenen.append([c, p]); r = (len(ebenen) - 1, 0, 0, 1)
    else:
        if not regal: ebenen.append([np.full((N, N, 3), 90, np.uint8), np.zeros((N, N, 3), np.uint8)]); viertel.add(len(ebenen) - 1); regal.extend((len(ebenen) - 1, x, y) for y in (0, 1) for x in (0, 1))
        e, x, y = regal.pop(0); ebenen[e][0][y * s:(y + 1) * s, x * s:(x + 1) * s] = c; ebenen[e][1][y * s:(y + 1) * s, x * s:(x + 1) * s] = p; r = (e, x * 0.5, y * 0.5, 0.5)
    platz[name] = r; return r


def netz(obs, ratio):
    """Dreiecke aller Objekte (Welt-Koordinaten), vereinfacht auf den Anteil ratio"""
    dg = bpy.context.evaluated_depsgraph_get(); out = []
    for o in obs:
        md = None
        if ratio < 1: md = o.modifiers.new('d', 'DECIMATE'); md.ratio = ratio; dg.update()
        e = o.evaluated_get(dg); me = e.to_mesh(); me.calc_loop_triangles(); nt = len(me.loop_triangles)
        if nt:
            li = np.empty(nt * 3, np.int32); me.loop_triangles.foreach_get('loops', li); vi = np.empty(nt * 3, np.int32); me.loop_triangles.foreach_get('vertices', vi)
            P = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', P); Nn = np.empty(len(me.loops) * 3, np.float32); me.corner_normals.foreach_get('vector', Nn)
            U = np.zeros(len(me.loops) * 2, np.float32)
            if me.uv_layers: me.uv_layers[0].data.foreach_get('uv', U)
            mi = np.empty(nt, np.int32); me.loop_triangles.foreach_get('material_index', mi); W = np.array(o.matrix_world); I = np.linalg.inv(W[:3, :3]).T
            p = P.reshape(-1, 3)[vi] @ W[:3, :3].T + W[:3, 3]; n = Nn.reshape(-1, 3)[li] @ I.T; n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
            if np.linalg.det(W[:3, :3]) < 0: q = np.arange(nt * 3).reshape(-1, 3)[:, ::-1].ravel(); p, n, li = p[q], n[q], li[q]
            u = U.reshape(-1, 2)[li].copy(); u[:, 1] = 1 - u[:, 1]                        # Bild-Zeile 0 = oben
            out.append((p, n, u, [o.material_slots[k].material for k in mi] if o.material_slots else [None] * nt))
        e.to_mesh_clear()
        if md: o.modifiers.remove(md)
    return out


def packe(name, obs, M, lods, art_von, gross_von, lack=True, uvmax=1.001):
    """Modell speichern. M: 4x4 aus Blender-Welt nach (x vorne, y oben, z rechts)"""
    r = []
    for ratio in lods:
        teile = netz(ratio, 1) if isinstance(ratio, list) else netz(obs, ratio)
        P, Nn, U, K = [], [], [], []
        for p, n, u, mt in teile:
            for m in dict.fromkeys(mt):
                w = np.repeat(np.array([q is m for q in mt]), 3); art = art_von(m.name)
                if m.name in fest:                                         # einfarbig oder eigenes Bild (Supercars)
                    key, C, R, zelle = fest[m.name]; e, x, y, s = lege(key, C, R, art, C.shape[1] >= N, False, fest_lack.get(key)); q = u[w]
                    q = np.full_like(q, 0) + [(zelle % 8 + 0.5) / 8, (zelle // 8 + 0.5) / 8] if zelle is not None else np.clip(q, 0.002, 0.998)
                    P.append(p[w]); Nn.append(n[w]); U.append(np.stack([x + q[:, 0] * s, y + q[:, 1] * s], 1)); K.append(np.full(w.sum(), e + art * 32)); continue
                C, R, f = mat_bilder(m)
                if art == GLAS or C is None: C = np.full((4, 4, 4), 255, np.uint8); C[:, :, :3] = [6, 8, 9] if art == GLAS else [int(255 * min(1, max(0, v)) ** 0.4545) for v in f[:3]]; key = f'glatt{art}{C[0, 0, :3]}'; R = np.full((4, 4, 3), 0, np.uint8); R[:, :, 1] = 10 if art == GLAS else 150
                else: key = m.name.split('.')[0] + str(C.shape) + str(int(C.sum()))
                e, x, y, s = lege(key, C, R, art, gross_von(m.name) and C.shape[0] > 4, lack and art == LACK)
                q = u[w]; ok = q.min() > -0.01 and q.max() < uvmax; q = np.clip(q, 0.002, 0.998) if ok else q - np.floor(q)      # nur Bilder ohne Wiederholung
                P.append(p[w]); Nn.append(n[w]); U.append(np.stack([x + q[:, 0] * s, y + q[:, 1] * s], 1)); K.append(np.full(w.sum(), e + art * 32))
        P = np.concatenate(P) @ M[:3, :3].T + M[:3, 3]; Nn = np.concatenate(Nn) @ np.linalg.inv(M[:3, :3]); Nn /= np.maximum(np.linalg.norm(Nn, axis=1, keepdims=True), 1e-9); U = np.concatenate(U); K = np.concatenate(K)
        if ratio == lods[0]: mn, mx = P.min(0), P.max(0)
        a = np.concatenate([np.round((P - mn) / (mx - mn) * 4095), np.round(Nn * 127) + 128, np.round(U * 2047), K[:, None]], 1).clip(0, 65535).astype(np.uint16)
        v, ix = np.unique(a, axis=0, return_inverse=True); ix = ix.reshape(-1, 3); ix = ix[(ix[:, 0] != ix[:, 1]) & (ix[:, 1] != ix[:, 2]) & (ix[:, 0] != ix[:, 2])]
        # Ecken in der Reihenfolge der Benutzung (packt besser, zeichnet schneller)
        o = np.lexsort(tuple(v[ix[:, 0]][:, k] for k in (1, 2, 0))); ix = ix[o]; _, first = np.unique(ix.ravel(), return_index=True); order = ix.ravel()[np.sort(first)]; inv = np.empty(len(v), np.int64); inv[order] = np.arange(len(order)); v = v[order]; ix = inv[ix]
        r.append((v, ix))
    modelle[name] = dict(mn=[round(float(q), 4) for q in mn], mx=[round(float(q), 4) for q in mx], l=r)
    print(name, [len(q[1]) for q in r], 'Mass', [round(float(q), 2) for q in mx - mn], flush=True)


def lade(f):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f); bpy.context.view_layer.update(); return [o for o in bpy.data.objects if o.type == 'MESH']


def mitte(o): return np.array(o.matrix_world @ (sum((mathutils.Vector(v) for v in o.bound_box), mathutils.Vector()) / 8))


def richtung(obs, achse):
    """Vorne = wo die hellen Lampen sind, hinten = rote Lampen"""
    ro, we = [], []
    for p, n, u, mt in netz([o for o in obs if any('ptics' in q.material.name for q in o.material_slots if q.material)], 1):
        for i, m in enumerate(mt):
            if 'ptics' not in m.name: continue
            if m.name not in cache: cache[m.name] = mat_bilder(m)[0]
            t = cache[m.name]; q = u[i * 3:i * 3 + 3].mean(0) % 1; c = t[int(q[1] * (t.shape[0] - 1)), int(q[0] * (t.shape[1] - 1)), :3].astype(int); w = p[i * 3:i * 3 + 3].mean(0)
            if c[0] > 90 and c[1] < 60: ro.append(w)
            elif min(c) > 90: we.append(w)
    return 1 if (np.mean(we, 0) - np.mean(ro, 0)) @ achse > 0 else -1


def achse(P):
    """Längs-Richtung und Mitte vom kleinsten Rechteck um die Punkte (von oben gesehen)"""
    best = None
    for g in np.radians(np.arange(0, 90, 0.25)):
        a, b = P[:, 0] * math.cos(g) + P[:, 1] * math.sin(g), -P[:, 0] * math.sin(g) + P[:, 1] * math.cos(g); w, h = np.ptp(a), np.ptp(b)
        if best is None or w * h < best[0]: best = (w * h, g, w, h, (a.max() + a.min()) / 2, (b.max() + b.min()) / 2)
    _, g, w, h, ma, mb = best; e, q = np.array([math.cos(g), math.sin(g), 0.]), np.array([-math.sin(g), math.cos(g), 0.]); return (e if w > h else q), e * ma + q * mb


def basis(c, f):
    """Matrix: Mitte c (Boden) nach 0, Richtung f nach +x, Blender-z nach y"""
    f = f / np.linalg.norm(f); r = np.array([f[1], -f[0], 0.]); M = np.eye(4); M[:3, :3] = np.stack([f, [0, 0, 1], r]); M[:3, 3] = -M[:3, :3] @ c; return M


modelle, cache, fest, fest_lack = {}, {}, {}, {}


def palette(name, F):
    """Einfarbige Materialien teilen sich ein kleines Bild. F: {Material: (Farbe 0..255, Lack, Rauheit, Metall)}"""
    C, R, L = np.zeros((256, 256, 3), np.uint8), np.zeros((256, 256, 3), np.uint8), np.zeros((256, 256), np.uint8)
    for i, (m, (c, l, r, me)) in enumerate(F.items()):
        q = (slice(i // 8 * 32, i // 8 * 32 + 32), slice(i % 8 * 32, i % 8 * 32 + 32)); C[q] = c; R[q] = (0, r, me); L[q] = l; fest[m] = ('palette' + name, C, R, i)
    fest_lack['palette' + name] = L


def stufen(obs, ziele):
    """Fein modellierte Autos: Punkte verschweissen, dann jedes Teil nach seiner Fläche vereinfachen"""
    import bmesh
    for o in obs:
        b = bmesh.new(); b.from_mesh(o.data); g = max(o.dimensions) / max(abs(v) for v in o.matrix_world.to_scale()); bmesh.ops.remove_doubles(b, verts=b.verts, dist=g * 2e-5); bmesh.ops.triangulate(b, faces=b.faces)
        for f in b.faces: f.smooth = True
        b.to_mesh(o.data); b.free()
        if 'custom_normal' in o.data.attributes: o.data.attributes.remove(o.data.attributes['custom_normal'])
    fl = np.array([sum(f.area for f in o.data.polygons) * abs(o.matrix_world.determinant()) ** (2 / 3) for o in obs]); n = np.array([len(o.data.polygons) for o in obs]); W = fl ** 0.62; out = []
    for z in ziele:
        L = []
        for o, k, w in zip(obs, n, W / W.sum()):
            c = o.copy(); c.data = o.data.copy(); bpy.context.scene.collection.objects.link(c); t = max(w * z, 12)
            if t < k: md = c.modifiers.new('d', 'DECIMATE'); md.ratio = t / k; bpy.context.view_layer.update(); me = bpy.data.meshes.new_from_object(c.evaluated_get(bpy.context.evaluated_depsgraph_get())); c.modifiers.clear(); c.data = me
            c.data.set_sharp_from_angle(angle=math.radians(38)); L.append(c)
        bpy.context.view_layer.update(); out.append(L)
    return out


def kode(v, ix):
    """Unterschiede statt Werte, Byte für Byte getrennt: viel kleiner im zip"""
    d = np.diff(v.astype(np.int32), axis=0, prepend=0) & 65535; i = np.diff(ix.ravel(), prepend=0)
    return np.concatenate([(d & 255).astype(np.uint8).T.ravel(), (d >> 8).astype(np.uint8).T.ravel()] + [((i >> k) & 255).astype(np.uint8) for k in (0, 8, 16)]).tobytes()


def roh_bild(f, i):
    """Bild Nummer i direkt aus der GLB-Datei"""
    d = open(f, 'rb').read(); n = int.from_bytes(d[12:16], 'little'); J = json.loads(d[20:20 + n]); v = J['bufferViews'][J['images'][i]['bufferView']]; o = 28 + n + v.get('byteOffset', 0); return d[o:o + v['byteLength']]


def arbeit(job):
    art = lambda n: GLAS if 'lass' in n else LICHT if 'ptics' in n else KLEBER if 'ecal' in n else LACK
    # --- Autos ohne Marke (comrade1280, CC-BY) ---
    was, _, nur = job.partition(':'); nur = nur.split(',')
    if was == 'auto': A = lade(f'{CACHE}/glb/20f9af9b.glb'); raeder = [o for o in A if o.name.startswith('Wheel')]
    for n, k in (('compact', 'Compact'), ('coupe', 'Coupe'), ('hatch', 'Hatchback'), ('van', 'minivan'), ('jeep', 'Offroad'), ('pickup', 'Pickup'), ('sedan', 'Sedan'), ('sport', 'Sport'), ('suv', 'SUV'), ('kombi', 'Wagon')) if was == 'auto' else ():
        if n not in nur: continue
        B = [o for o in A if o.name.startswith(k)]; f, c = achse(np.concatenate([q[0] for q in netz(B, 1)])); r = np.array([f[1], -f[0], 0.]); T = [w for w in raeder if abs((mitte(w) - c) @ f) < 2.4 and abs((mitte(w) - c) @ r) < 1.15]
        f = f * richtung(B, f); bod = min(min((o.matrix_world @ mathutils.Vector(v)).z for v in o.bound_box) for o in T)
        packe(n, B + T, basis(np.array([c[0], c[1], bod]), f), (1, 0.32, 0.08), art, lambda q: 'Whee' not in q)
    # --- Dienst-Autos (comrade1280, CC-BY) ---
    if was == 'dienst': A = lade(f'{CACHE}/glb/8ff2a13f.glb')
    for n, k in (('taxi', 'taxi'), ('polizei', 'police_sedan'), ('bus', 'citybus'), ('schulbus', 'school_bus')) if was == 'dienst' else ():
        if n not in nur: continue
        B = [o for o in A if o.name.startswith(k)]; P = np.concatenate([q[0] for q in netz(B, 1)]); f, c = achse(P); M = basis(np.array([c[0], c[1], P[:, 2].min()]), f * richtung(B, f))
        packe(n, B, M, (1, 0.3, 0.08), art, lambda q: 'ptics' in q or 'ecal' not in q, lack=False)
    # --- Supercars, frei erfunden (ollitei und unityfan777, CC-BY) ---
    for n, k, vorn, mass in (('super0', '0a20e49a', 1, 4.55), ('super1', 'f17b9d37', -1, 4.6), ('super2', '0b4ca2a1', -1, 4.5)) if was == 'super' else ():
        fest.clear(); B = [o for o in lade(f'{CACHE}/glb/{k}.glb') if not re.search(r'shadow|clearcoat|Text', o.name)]; bi = lambda i: np.array(Image.open(io.BytesIO(roh_bild(f'{CACHE}/glb/{k}.glb', i))).convert('RGB').resize((N, N), Image.LANCZOS)).astype(np.float32)
        if n == 'super0':
            d, sp, ao = bi(3), bi(4), bi(5)[:, :, :1] / 255; g = np.clip((sp[:, :, 1] - np.maximum(sp[:, :, 0], sp[:, :, 2]) - 20) / 40, 0, 1); me = np.clip((sp.min(2) - 60) / 120, 0, 1) * (1 - g); ll = sp.max(2)
            C = (d * 1.6 + 12) * (1 - g[..., None]) + 205 * g[..., None]; C = C * (1 - me[..., None]) + sp * 0.75 * me[..., None]; C *= 0.35 + 0.65 * ao; R = np.stack([g * 0, 120 - 85 * me, me * 255], 2)
            palette(n, {'car_tire': ((16, 16, 17), 0, 225, 0)}); fest['car_body'] = ('gb', C.clip(0, 255).astype(np.uint8), R.astype(np.uint8), None); fest_lack['gb'] = (g * 255).astype(np.uint8)
        else: palette(n, {'body_color_supra.001': ((205, 205, 205), 255, 60, 0), 'blockers': ((6, 6, 7), 0, 200, 0), 'brakeCalipers': ((150, 14, 12), 0, 90, 0), 'chrome': ((200, 202, 205), 0, 22, 255), 'chrome_turnlight': ((235, 235, 235), 0, 60, 0), 'Material.001': ((225, 14, 10), 0, 40, 0),
                          'Material.002': ((240, 240, 235), 0, 40, 0), 'metal_1.001': ((150, 150, 152), 0, 70, 255), 'plasticBlur': ((14, 14, 15), 0, 150, 0), 'plasticMatte': ((24, 24, 26), 0, 140, 0), 'rims.001': ((52, 53, 56), 0, 60, 255), 'rubber___tires.001': ((16, 16, 17), 0, 225, 0), 'tireProtector': ((18, 18, 19), 0, 215, 0)})
        P = np.concatenate([q[0] for q in netz(B, 1)]); M = basis(np.array([(P[:, 0].max() + P[:, 0].min()) / 2, (P[:, 1].max() + P[:, 1].min()) / 2, P[:, 2].min()]), np.array([0., vorn, 0])); M[:3] *= mass / np.ptp(P[:, 1])
        packe(n, B, M, stufen(B, (13500, 3200, 650)), lambda q: GLAS if re.search(r'glass|plasticShiny|headlightCovers', q) else LICHT if re.search(r'^Material|turnlight', q) else LACK, lambda q: False)
    # --- Hochhäuser (aitortilla01, CC-BY) ---
    for n, k, s in (('hoch0', 'f8c0a550', 0.01), ('hoch1', 'dcf171dc', 0.01), ('hoch2', '4d2c3f34', 0.01)) if was == 'hoch' else ():
        B = lade(f'{CACHE}/glb/{k}.glb'); P = np.concatenate([q[0] for q in netz(B, 1)]); M = basis(np.array([(P[:, 0].max() + P[:, 0].min()) / 2, (P[:, 1].max() + P[:, 1].min()) / 2, P[:, 2].min()]), np.array([1., 0, 0])); M[:3] *= s
        packe(n, B, M, (1, 0.35), lambda q: FENSTER, lambda q: True)
    # --- Strassen-Sachen (polyhaven.com, CC0) ---
    for n, k, rx, ra, dreh in (('hydrant', 'fire_hydrant', r'aged', (0.05, 0.012), 0), ('kuebel', 'metal_trash_can', r'^(?!.*(rust|_lid))', (0.25, 0.06), 0), ('strom', 'utility_box_01', r'.', (0.25, 0.05), 0), ('klima', 'exterior_aircon_unit', r'unit$', (0.12, 0.03), 0),
                            ('trog', 'planter_box_01', r'.', (0.15, 0.03), 0), ('sack', 'trashbag', r'.', (0.3, 0.08), 0), ('ring', 'lifebuoy', r'.', (0.12, 0.04), 0), ('plane', 'covered_car', r'.', (0.6, 0.12), 90), ('sperre', 'concrete_road_barrier', r'.', (0.012, 0.004), 0)) if was == 'sachen' else ():
        B = [o for o in lade(glob.glob(f'{CACHE}/roh/modell/{k}/*.gltf')[0]) if re.search(rx, o.name)]; P = np.concatenate([q[0] for q in netz(B, 1)]); a = math.radians(dreh)
        packe(n, B, basis(np.array([(P[:, 0].max() + P[:, 0].min()) / 2, (P[:, 1].max() + P[:, 1].min()) / 2, P[:, 2].min()]), np.array([math.cos(a), math.sin(a), 0.])), ra, lambda q: KLEBER if q == '-' else LACK, lambda q: k == 'covered_car', lack=False, uvmax=1.02)
    pickle.dump((modelle, ebenen, viertel), open(f'{CACHE}/job_{job.replace(":", "_").replace(",", "_")}.pkl', 'wb'))


JOBS = ['auto:compact,coupe,hatch,van', 'auto:jeep,pickup,sedan', 'auto:sport,suv,kombi', 'dienst:taxi,polizei', 'dienst:bus,schulbus', 'hoch', 'sachen', 'super']
if __name__ == '__main__':
    if len(sys.argv) > 2 and sys.argv[1] == 'job': arbeit(sys.argv[2]); sys.exit()
    # jede Gruppe in einem eigenen Blender-Prozess, 4 gleichzeitig; fertige Gruppen bleiben im Cache (python foto_modelle.py neu = alles neu)
    neu = sys.argv[1:]; pk = lambda j: f'{CACHE}/job_{j.replace(":", "_").replace(",", "_")}.pkl'
    from concurrent.futures import ThreadPoolExecutor
    L = [j for j in JOBS if not os.path.exists(pk(j)) or any(n in j or n == 'neu' for n in neu)]
    def los(j): q = subprocess.run([sys.executable, __file__, 'job', j], capture_output=True, text=True); return j, q.returncode, [l for l in q.stdout.split('\n') if ' Mass ' in l], q.stderr[-1500:] if q.returncode else ''
    for j, c, o, e in ThreadPoolExecutor(4).map(los, L): print(j, 'ok' if not c else 'FEHLER', *o, e, sep='\n  ', flush=True)
    alle, eb, blob, fach, frei, H = {}, [], [], {}, [], N // 2                            # gleiche Bilder nur einmal, Viertel neu zusammenrücken
    for j in JOBS:
        m, e, vt = pickle.load(open(pk(j), 'rb')); neu_ = {}
        for i, (c, p) in enumerate(e):
            for qx, qy in ([(0, 0), (1, 0), (0, 1), (1, 1)] if i in vt else [(0, 0)]):
                sl = (slice(qy * H, qy * H + H), slice(qx * H, qx * H + H)) if i in vt else (slice(None), slice(None)); C, P = c[sl], p[sl]; h = C.tobytes() + P.tobytes()
                if i in vt and np.ptp(C) == 0 and not P.any(): continue
                if h not in fach:
                    if i in vt:
                        if not frei: eb.append([np.full((N, N, 3), 90, np.uint8), np.zeros((N, N, 3), np.uint8)]); frei += [(len(eb) - 1, x, y) for y in (0, 1) for x in (0, 1)]
                        E, x, y = frei.pop(0); eb[E][0][y * H:y * H + H, x * H:x * H + H] = C; eb[E][1][y * H:y * H + H, x * H:x * H + H] = P; fach[h] = (E, x, y)
                    else: eb.append([c, p]); fach[h] = (len(eb) - 1, 0, 0)
                neu_[(i, qx, qy)] = fach[h]
        for n, q in m.items():
            for v, ix in q['l']:
                w = v.astype(np.int32); ee = w[:, 8] & 31
                for (i, qx, qy), (E, x, y) in neu_.items():
                    t = ee == i
                    if i in vt: t &= (v[:, 6] >= 1024) == bool(qx); t &= (v[:, 7] >= 1024) == bool(qy)
                    w[t, 8] += E - i; w[t, 6] += (x - qx) * 1024; w[t, 7] += (y - qy) * 1024
                blob.append(kode(w.clip(0, 65535).astype(np.uint16), ix))
            alle[n] = dict(mn=q['mn'], mx=q['mx'], l=[(len(v), len(ix)) for v, ix in q['l']])
    assert len(eb) <= 32, len(eb)
    z = zlib.compress(b''.join(blob), 9)[2:-4]; J = dict(m=alle, z=base64.b64encode(z).decode(), c=[web(c, 80) for c, _ in eb], p=[web(p, 78) for _, p in eb])
    js = '// Erzeugt von tools/foto_modelle.py - Autos: comrade1280, Supercars: ollitei und unityfan777 (CC-BY), Hochhäuser: aitortilla01 (CC-BY), Rest: polyhaven.com (CC0)\nwindow.FOTO = window.FOTO || {};\nFOTO.modelle = ' + json.dumps(J, separators=(',', ':')) + ';\n'
    open(OUT, 'w').write(js); print(round(len(js) / 1e6, 2), 'MB', len(eb), 'Ebenen, Form', len(J['z']) // 1000, 'Farbe', sum(map(len, J['c'])) // 1000, 'Rest', sum(map(len, J['p'])) // 1000)
    cv2.imwrite(f'{CACHE}/ebenen.jpg', np.vstack([np.hstack([cv2.resize(e[k], (150, 150)) for e in eb[h:h + 13]] + [np.zeros((150, 150 * (13 - len(eb[h:h + 13])), 3), np.uint8)]) for h in range(0, len(eb), 13) for k in (0, 1)])[:, :, ::-1])
