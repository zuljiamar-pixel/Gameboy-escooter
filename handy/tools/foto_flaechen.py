"""Oberflächen, Strassenbelag, Fassaden und Pflanzen-Bilder  ->  ../www/foto_flaechen.js

  FOTO_CACHE=<Ordner> python foto_flaechen.py
Bilder: ambientCG.com und polyhaven.com (beide CC0); Palmwedel: evolveduk (26e787f2, 11acf710) und BaptisteBerard (8faa7528), CC-BY.
Pro Oberfläche: Farbe (sRGB) und "Relief" (R, G = Normale x, y; B = Rauheit).  Pflanzen: Farbe und Deckkraft getrennt.
"""
import base64, glob, io, json, math, os, re, struct, subprocess, sys
import cv2, numpy as np
from PIL import Image

CACHE = os.environ.get('FOTO_CACHE', os.path.expanduser('~/.cache/wheelie-foto'))
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'www', 'foto_flaechen.js')
# Name: (Bild, Meter pro Kachel)
FL = {'putz': ('PaintedPlaster017', 2.6), 'putz2': ('white_plaster_02', 2.6), 'beton': ('Concrete034', 3.0), 'beton2': ('concrete_floor_worn_001', 2.6), 'siding': ('WoodSiding009', 1.9), 'dach': ('RoofingTiles014A', 2.4), 'planken': ('Planks023A', 2.2),
      'sand': ('Ground080', 3.0), 'sandw': ('aerial_beach_01', 9.0), 'rasen': ('Grass005', 1.7), 'wiese': ('Grass004', 1.9), 'erde': ('Ground062S', 2.4), 'platten': ('PavingStones136', 5.2), 'promenade': ('PavingStones037', 2.4), 'stein': ('sandstone_blocks_05', 2.4),
      'palme': ('palm_tree_bark', 1.1), 'terrazzo': ('Terrazzo013', 1.3), 'blech': ('corrugated_iron', 2.0), 'stoff': ('Fabric062', 0.5), 'rinde': ('Bark012', 1.2)}
FA = {'rippen': ('Facade021', 40, 46), 'glas': ('Facade023', 36, 40), 'gitter': ('Facade006', 30, 28), 'dunkel': ('Facade025', 44, 44)}   # Breite, Höhe einer Kachel in m


def b64(a, q): b = io.BytesIO(); Image.fromarray(a).save(b, 'WEBP', quality=q, method=6); return base64.b64encode(b.getvalue()).decode()
def lies(n, k): f = glob.glob(f'{CACHE}/roh/tex/{n}/{k}.*'); return np.array(Image.open(f[0]).convert('RGB')) if f else None
def klein(a, s): return cv2.resize(a, (s, s), interpolation=cv2.INTER_AREA)
def lin(a): return np.where(a <= 0.04045 * 255, a / 255 / 12.92, ((a / 255 + 0.055) / 1.055) ** 2.4)


def relief(n, s):
    a = klein(lies(n, 'n'), s); r = lies(n, 'r'); a = a.copy(); a[:, :, 2] = klein(r, s)[:, :, 0] if r is not None else 200; return a


def flaeche(n, s=512, ao=0.7):
    c = klein(lies(n, 'c'), s).astype(np.float32); o = lies(n, 'a')
    if o is not None: c *= (1 - ao + ao * klein(o, s).astype(np.float32) / 255)
    return c.clip(0, 255).astype(np.uint8)


def glb_bild(f, rx):
    d = open(f'{CACHE}/glb/{f}.glb', 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; J = json.loads(d[20:20 + n]); B = d[28 + n:]
    m = next(m for m in J['materials'] if re.search(rx, m['name'])); v = J['bufferViews'][J['images'][J['textures'][m['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]['bufferView']]
    o = v.get('byteOffset', 0); return np.array(Image.open(io.BytesIO(B[o:o + v['byteLength']])).convert('RGBA'))


def fuellen(im):
    """durchsichtige Stellen mit der nächsten Blattfarbe füllen, damit am Rand kein Saum entsteht"""
    a = im[:, :, 3:4].astype(np.float32) / 255; a = np.where(a > 0.5, a, 0); c = im[:, :, :3].astype(np.float32) * a; L = [(c, a)]
    while L[-1][0].shape[0] > 1: L.append((cv2.resize(L[-1][0], None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA).reshape(L[-1][0].shape[0] // 2, -1, 3), cv2.resize(L[-1][1], None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA).reshape(L[-1][0].shape[0] // 2, -1, 1)))
    f = L[-1][0] / np.maximum(L[-1][1], 1e-6)
    for c, a in L[-2::-1]: u = cv2.resize(f, (c.shape[1], c.shape[0]), interpolation=cv2.INTER_LINEAR).reshape(c.shape); w = np.clip(a * 1.6, 0, 1); f = c / np.maximum(a, 1e-6) * w + u * (1 - w)
    return f.clip(0, 255).astype(np.uint8)


SPR = {'farn': ('fern_02', '_b', 0), 'farn2': ('fern_02', '_c', 40), 'gras': ('grass_medium_02', '_d', 0), 'gras2': ('grass_medium_02', '_e', 20), 'strauch': ('pachira_aquatica_01', '_c$', 0), 'strauch2': ('pachira_aquatica_01', '_d$', 0),
       'laub': ('island_tree_01', 'WAND', 0), 'baum0': ('island_tree_01', '.', 0), 'baum1': ('island_tree_02', '.', 0), 'baum2': ('tree_small_02', '.', 0), 'baum3': ('jacaranda_tree', '.', 0)}


def sprite(n):
    """Pflanze mit Blender von der Seite fotografieren: nur Farbe (ohne Licht) und Deckkraft"""
    import bpy, mathutils
    d, rx, win = SPR[n]; win = math.radians(win); wand = rx == 'WAND'; rx = '.' if wand else rx
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=glob.glob(f'{CACHE}/roh/modell/{d}/*.gltf')[0]); S = bpy.context.scene; M = [o for o in bpy.data.objects if o.type == 'MESH' and re.search(rx, o.name)]
    for o in list(bpy.data.objects):
        if o not in M: bpy.data.objects.remove(o)
    for m in bpy.data.materials:
        if not m.node_tree: continue
        nt = m.node_tree; B = next((q for q in nt.nodes if q.type == 'BSDF_PRINCIPLED'), None); O = next((q for q in nt.nodes if q.type == 'OUTPUT_MATERIAL'), None)
        if not B or not O: continue
        em, tr, mx = nt.nodes.new('ShaderNodeEmission'), nt.nodes.new('ShaderNodeBsdfTransparent'), nt.nodes.new('ShaderNodeMixShader'); c, a = B.inputs['Base Color'], B.inputs['Alpha']
        if c.links: nt.links.new(c.links[0].from_socket, em.inputs[0])
        if a.links: nt.links.new(a.links[0].from_socket, mx.inputs[0])
        else: mx.inputs[0].default_value = 1
        nt.links.new(tr.outputs[0], mx.inputs[1]); nt.links.new(em.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], O.inputs[0])
    P = [o.matrix_world @ mathutils.Vector(v) for o in M for v in o.bound_box]; mn = [min(p[k] for p in P) for k in range(3)]; mx_ = [max(p[k] for p in P) for k in range(3)]; c = mathutils.Vector([(a + b) / 2 for a, b in zip(mn, mx_)])
    R = max(math.hypot(mx_[0] - mn[0], mx_[1] - mn[1]) if win else mx_[0] - mn[0], mx_[2] - mn[2]) * 1.01
    if wand: R = 1.5; c = mathutils.Vector((0.1, c[1], 3.3))
    else: c[2] = mn[2] + R / 2
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = R; cam.clip_end = 1000; co = bpy.data.objects.new('c', cam); S.collection.objects.link(co); S.camera = co; co.location = c + mathutils.Vector((math.sin(win) * 100, -math.cos(win) * 100, 0)); co.rotation_euler = (math.pi / 2, 0, win)
    S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.cycles.samples = 32; S.cycles.use_denoising = False; S.cycles.transparent_max_bounces = 512; S.cycles.max_bounces = 0; S.render.film_transparent = True; S.render.threads_mode = 'FIXED'; S.render.threads = 2
    S.render.resolution_x = S.render.resolution_y = 1024; S.view_settings.view_transform = 'Standard'; S.render.image_settings.file_format = 'PNG'; S.render.image_settings.color_mode = 'RGBA'; S.render.filepath = f'{CACHE}/spr/{n}.png'; bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    if len(sys.argv) > 2 and sys.argv[1] == 'sprite': [sprite(n) for n in sys.argv[2:]]; sys.exit()
    from concurrent.futures import ThreadPoolExecutor
    os.makedirs(f'{CACHE}/spr', exist_ok=True); L = [n for n in SPR if not os.path.exists(f'{CACHE}/spr/{n}.png')]
    for q in ThreadPoolExecutor(3).map(lambda n: subprocess.run([sys.executable, __file__, 'sprite', n], capture_output=True, text=True), L): print(q.stderr[-300:] if q.returncode else '.', end='', flush=True)
    J = dict(fl=[], fa=[], pf=[], str={})
    for n, (b, m) in FL.items(): c = flaeche(b); J['fl'].append(dict(n=n, m=m, f=[round(float(v), 4) for v in lin(c.astype(np.float64)).mean((0, 1))], c=b64(c, 80), r=b64(relief(b, 512), 84)))
    for n, (b, w, h) in FA.items():
        v = 'B' if lies(b + 'B', 'c') is not None else ''; c = flaeche(b + v, 1024, 0.5); e = lies(b + v, 'e')
        if e is None:                                                      # keine Leucht-Karte dabei: Scheiben einzeln suchen und zufällig einschalten
            c1 = lies(b, 'c').astype(np.int32); g = ((c1.max(2) < 135)).astype(np.uint8); g = cv2.erode(g, np.ones((3, 3))); k, lb = cv2.connectedComponents(g, connectivity=4); rs = np.random.RandomState(4); f = rs.rand(k) < 0.42; f[0] = False; t = rs.rand(k)[:, None]; col = (np.array([[255, 196, 120]]) * t + np.array([[214, 226, 255]]) * (1 - t)) * (0.35 + 0.65 * rs.rand(k)[:, None]) * f[:, None]
            e = cv2.GaussianBlur(col[lb].astype(np.float32), (0, 0), 1.2).clip(0, 255).astype(np.uint8)
        J['fa'].append(dict(n=n, w=w, h=h, c=b64(c, 80), r=b64(relief(b + v, 1024), 82), e=b64(klein(e, 512), 80)))
    a, b = flaeche('Asphalt015', 1024, 0.6), flaeche('asphalt_02', 1024, 0.8); J['str'] = dict(c=b64(a, 82), r=b64(relief('Asphalt015', 1024), 86), c2=b64(b, 82), r2=b64(relief('asphalt_02', 1024), 84), f=[round(float(v), 4) for v in lin(a.astype(np.float64)).mean((0, 1))], f2=[round(float(v), 4) for v in lin(b.astype(np.float64)).mean((0, 1))])
    P = {'kokos': glb_bild('26e787f2', 'Tree_2Mat'), 'dattel': glb_bild('11acf710', 'Tree_1Mat'), 'faecher': glb_bild('8faa7528', '^palm_frond$'), 'duerr': glb_bild('8faa7528', '^palm_frond_2$')}
    for n in SPR: P[n] = np.array(Image.open(f'{CACHE}/spr/{n}.png'))
    for n, im in P.items():
        if im.shape[0] != 1024: im = cv2.resize(im, (1024, 1024), interpolation=cv2.INTER_CUBIC)
        c = klein(fuellen(im), 512); a = klein(im[:, :, 3], 512); J['pf'].append(dict(n=n, c=b64(c, 80), a=b64(np.repeat(a[:, :, None], 3, 2), 80)))
    js = '// Erzeugt von tools/foto_flaechen.py - Bilder: ambientCG.com, polyhaven.com (CC0); Palmwedel: evolveduk, BaptisteBerard (CC-BY)\nwindow.FOTO = window.FOTO || {};\nFOTO.flaechen = ' + json.dumps(J, separators=(',', ':')) + ';\n'
    open(OUT, 'w').write(js); z = lambda L, *k: sum(len(q[i]) for q in L for i in k) // 1000; print('\n', round(len(js) / 1e6, 2), 'MB: Flächen', z(J['fl'], 'c'), z(J['fl'], 'r'), 'Fassaden', z(J['fa'], 'c', 'r', 'e'), 'Strasse', sum(len(v) for v in J['str'].values() if isinstance(v, str)) // 1000, 'Pflanzen', z(J['pf'], 'c', 'a'))
    H = lambda L: np.hstack([cv2.resize(x, (150, 150)) for x in L]); D = lambda t: np.array(Image.open(io.BytesIO(base64.b64decode(t))).convert('RGB'))
    pf = [(D(q['c']) * (D(q['a']) / 255.) + np.array([110, 130, 160]) * (1 - D(q['a']) / 255.)).astype(np.uint8) for q in J['pf']]; cv2.imwrite(f'{CACHE}/pflanzen.jpg', np.vstack([H(pf), H([D(q['c']) for q in J['pf']])])[:, :, ::-1])
