// Leute auf dem Trottoir: laufen, stehen zusammen, schauen ins Handy und jubeln beim Wheelie.
// Die Netze kommen aus leute_daten.js (gemacht mit tools/leute.py), gebogen wird auf der Grafikkarte.
'use strict';
window.makeLeute = function (E, wo) {
  const { T, C, hash, mod, mix, clamp, smooth } = E, { sin, cos, floor, PI, abs, min, max, hypot, pow, atan2 } = Math, D = window.FOTO.leute, TYP = Object.keys(D.m), welt = E.scene2;
  // ---------------- Netze ----------------
  const GEO = {}; { let tot = 0; for (const k in D.m) for (const [n, t] of D.m[k]) tot += n * 26 + t * 9; const B = E.auspacken(E.zahlen(D.z), tot); let p = 0;
    for (const k in D.m) GEO[k] = D.m[k].map(([n, t]) => { const P = new Float32Array(n * 3), N = new Int8Array(n * 4), A = new Uint8Array(n * 4), W = new Uint8Array(n * 4);
      for (let c = 0; c < 13; c++) for (let i = 0, v = 0, a = p + c * n, b = a + 13 * n; i < n; i++) { v = (v + (B[a + i] | B[b + i] << 8)) & 65535; if (c < 3) P[i * 3 + c] = v / 20000 - [0.5, 0.1, 0.6][c]; else if (c < 6) N[i * 4 + c - 3] = clamp(v - 128, -127, 127); else if (c < 10) A[i * 4 + c - 6] = v; else W[i * 4 + c - 10] = v; }
      p += 26 * n; const I = new Uint16Array(t * 3); for (let i = 0, v = 0, a = p, L = t * 3; i < L; i++) { v += (B[a + i] | B[a + L + i] << 8 | B[a + 2 * L + i] << 16) << 8 >> 8; I[i] = v; } p += 9 * t;
      return { p: new T.BufferAttribute(P, 3), n: new T.BufferAttribute(N, 4, true), a: new T.BufferAttribute(A, 4), w: new T.BufferAttribute(W, 4, true), i: new T.BufferAttribute(I, 1) }; }); }
  D.z = null;

  // ---------------- Biegen: Winkel kommen pro Person, Gewichte pro Punkt ----------------
  const BIEG = `
    attribute vec4 aA; attribute vec4 aW; attribute vec4 iBein; attribute vec4 iArm; attribute vec4 iFuss; attribute vec4 iHaut; attribute vec4 iHose;
    vec2 dr(vec2 v, float w) { float c = cos(w), s = sin(w); return vec2(v.x * c - v.y * s, v.x * s + v.y * c); }
    void biegen(inout vec3 p, inout vec3 n) {
      float kl = floor(aA.y + 0.5), se = aA.w / 255.0;
      if (kl < 1.5) { float h = mix(iBein.z, iBein.x, se) * aW.x, k = -mix(iBein.w, iBein.y, se) * aW.y, f = mix(iFuss.y, iFuss.x, se) * aW.z; vec2 a = vec2(-0.004, 0.082), b = vec2(0.018, 0.50), c = vec2(0.0, 0.92);
        p.xy = a + dr(p.xy - a, f); p.xy = b + dr(p.xy - b, k); p.xy = c + dr(p.xy - c, h); n.xy = dr(n.xy, f + k + h); }
      else if (kl > 4.5) { float h = mix(min(iBein.x, iBein.z), max(iBein.x, iBein.z), se) * aW.x; vec2 c = vec2(0.0, 0.92); p.xy = c + dr(p.xy - c, h * 0.8); n.xy = dr(n.xy, h * 0.8); }
      else if (kl < 2.5 || kl > 3.5) { if (kl > 3.5 && (iFuss.w < 0.5 || se < 0.5)) p = vec3(0.03, 0.915, sign(p.z) * 0.24);
        float h = mix(iArm.z, iArm.x, se) * aW.x, k = mix(iArm.w, iArm.y, se) * aW.y; vec2 b = vec2(-0.022, 1.150), c = vec2(-0.012, 1.415); p.xy = b + dr(p.xy - b, k); p.xy = c + dr(p.xy - c, h); n.xy = dr(n.xy, h + k); p.z *= 1.0 - 0.10 * abs(sin(h)) * aW.x; }
      else { float w = -iFuss.z * aW.x; p.xz = vec2(-0.004, 0.0) + dr(p.xz - vec2(-0.004, 0.0), w); n.xz = dr(n.xz, w); }
    }\n`;
  const M = E.patch(E.std({}), 'leute', { vkopf: BIEG.replace('attribute vec4 iHaut; attribute vec4 iHose;', 'attribute vec4 iHaut; attribute vec4 iHose; varying vec3 vR; varying vec4 vM; varying vec4 vHa; varying vec4 vHo;'), vert: '\n{ vec3 lp = position, ln = normal; biegen(lp, ln); transformed = lp; vNW = mat3(modelMatrix) * (mat3(instanceMatrix) * ln); vC = instanceColor; } vR = position; vM = vec4(aA.x, aA.z / 255.0, aA.y, 0.0); vHa = iHaut; vHo = iHose;',
    kopf: 'varying vec3 vR; varying vec4 vM; varying vec4 vHa; varying vec4 vHo; vec3 pE = vec3(0.0); float pS = 0.0;\nfloat li(float x, float w) { float e = max(fwidth(x), 0.0004); return 1.0 - smoothstep(w - e * 0.5, w + e, abs(x)); }\n', frag: {
      color_fragment: `
        { float m = floor(vM.x + 0.5), px = length(fwidth(vR)), nah = 1.0 - smoothstep(0.004, 0.012, px), id = vHo.w; vec3 c = vC; hN = normalize(vNW); hAO = vM.y; hRau = 0.85; vec4 r1 = texture2D(uRau, vec2(vR.x + vR.z, vR.y) * 1.7 + id), r2 = texture2D(uRau, vec2(vR.x + vR.z, vR.y) * 0.45 + id * 3.0); float an = atan(vR.z, vR.x);
          if (m < 0.5) { c = vHa.rgb * (0.88 + 0.20 * r1.g); hRau = 0.55; pS = 0.35;
            if (vM.z > 2.5) { vec3 b = vR - vec3(0.030, 1.640, 0.0); float az = abs(b.z), le = b.y - 0.0050 * pow(min(az / 0.024, 1.25), 2.0) + 0.0651, bo = 1.0 - pow(min(az / 0.0245, 1.6), 2.0), lp = step(0.06, b.x) * smoothstep(-0.10, 0.12, bo - abs(le) / 0.0098 * 0.9);
              c = mix(c, c * vec3(0.80, 0.42, 0.40), lp * 0.85); c *= 1.0 - 0.75 * lp * li(le, 0.0008); vec3 q = (vec3(b.xy, az) - vec3(0.080, -0.030, 0.040)) / vec3(0.03, 0.020, 0.020); c *= mix(vec3(1.0), vec3(1.05, 0.80, 0.76), exp(-dot(q, q)) * 0.6);
              vec3 e = vec3(b.xy, az) - vec3(0.0715, 0.0015, 0.0315); float r = length(e), aw = atan(e.z, e.x), eh = asin(clamp(e.y / r, -1.0, 1.0)), of = pow(clamp(1.0 - aw * aw / 0.8464, 0.0, 1.0), 0.7); c = mix(c, vec3(0.02, 0.012, 0.01), (1.0 - smoothstep(0.0195, 0.0225, r)) * smoothstep(0.17, 0.03, abs(eh - 0.33 * of)) * step(0.02, of)); } }
          else if (m < 1.5) { float w = vHa.w; c = w < 0.35 ? vec3(0.016, 0.012, 0.010) : w < 0.65 ? vec3(0.075, 0.038, 0.018) : w < 0.94 ? vec3(0.42, 0.27, 0.12) : vec3(0.36, 0.35, 0.34); float st = texture2D(uRau, vec2(an * 2.6, vR.y * 0.7)).g; float s2 = texture2D(uRau, vec2(vR.z * 5.0, vR.y * 0.5 + vR.x)).b; c *= 0.25 + 0.8 * st + 0.7 * s2; hRau = 0.6; pS = 0.05; }
          else if (m < 2.5) { float mu = fract(id * 7.31); vec3 c2 = fract(id * 3.7) < 0.5 ? vec3(0.75, 0.73, 0.68) : c * 0.22; c *= 0.86 + 0.24 * r2.r;
            if (mu < 0.22) c = mix(c, c2, step(0.5, fract(vR.y * 17.0)) * (1.0 - smoothstep(0.015, 0.03, px)) + 0.5 * smoothstep(0.015, 0.03, px));                       // Streifen
            else if (mu < 0.52) { vec2 q = vec2(vR.z * 1.0 + step(vR.x, 0.0) * 0.37, vR.y) * 13.0, z = floor(q), g = fract(q) - 0.5; float h = h21(z + floor(id * 90.0)), w = atan(g.y, g.x) + h * 6.0, r = length(g - (vec2(fract(h * 7.0), fract(h * 13.0)) - 0.5) * 0.35), bl = 0.24 + 0.11 * cos(w * 5.0), e = max(px * 13.0, 0.03); float a = (1.0 - smoothstep(bl - e, bl + e, r)) * step(0.18, h); c = mix(c, mix(c2, c.brg * 0.9 + 0.05, step(0.6, h)), a); c = mix(c, vec3(0.75, 0.55, 0.12), (1.0 - smoothstep(0.06, 0.06 + e, r)) * a); }                                                         // Blumen-Muster
            else if (mu < 0.66) c = mix(c, c2, step(0.0, vR.x) * smoothstep(0.012, 0.008, max(abs(vR.y - 1.27) - 0.035, abs(vR.z) - 0.075) + 0.01) * step(0.4, r1.b)); pS = 0.5; }
          else if (m < 3.5) { c = vHo.rgb * (0.80 + 0.36 * r1.b); float ve = smoothstep(0.55, 0.75, vR.y) * smoothstep(0.88, 0.75, vR.y) * step(0.0, vR.x); if (vHo.b > vHo.r * 1.5) c *= 1.0 + 0.7 * ve * r2.g; c *= 1.0 - 0.35 * nah * li(vR.x + 0.004, 0.0012); pS = 0.35; }
          else if (m < 4.5) { float so = smoothstep(0.024, 0.020, vR.y); vec3 s = fract(id * 5.3) < 0.55 ? vec3(0.62, 0.61, 0.58) : fract(id * 5.3) < 0.8 ? vec3(0.03, 0.03, 0.035) : vC; c = mix(s, vec3(0.60, 0.59, 0.56), so); hRau = 0.6; }
          else if (m < 5.5) { vec3 b = normalize(vec3(vR.xy, abs(vR.z)) - vec3(0.1015, 1.6415, 0.0315)); float w = acos(clamp(b.x, -1.0, 1.0)); c = w < 0.22 ? vec3(0.003) : w < 0.48 ? vec3(0.050, 0.028, 0.014) : vec3(0.40, 0.36, 0.34); c *= 1.0 - 0.7 * smoothstep(0.0, 0.42, b.y); hRau = 0.12; }
          else if (m < 6.5) { c = vec3(0.012, 0.013, 0.015); hRau = 0.08; }
          else if (m < 7.5) { bool st = vHo.w > 2.0; c = st ? vec3(0.62, 0.46, 0.27) * (0.8 + 0.3 * step(0.5, fract(length(vR.xz) * 90.0)) * nah + 0.15 * (1.0 - nah)) : c * 0.7; pS = 0.3; }
          else { c = vec3(0.01); hRau = 0.1; pE = step(vNW.y * 0.0 + abs(vR.y - 0.81), 0.066) * step(0.0, 0.031 - abs(abs(vR.z) - 0.224)) * step(vR.x, 0.0325) * vec3(0.55, 0.70, 0.95) * 0.7; }
          diffuseColor.rgb = c; }`,
      normal_fragment_maps: E.NOR, roughnessmap_fragment: E.RAUH, emissivemap_fragment: 'totalEmissiveRadiance += pE;',
      aomap_fragment: E.AO + ' { float fr = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0); reflectedLight.indirectDiffuse += (reflectedLight.indirectDiffuse * 1.6 + reflectedLight.directDiffuse * 0.5) * fr * pS; }' } });
  { const alt = M.onBeforeCompile; M.onBeforeCompile = s => { alt(s); s.vertexShader = s.vertexShader.replace('attribute vec4 aC; attribute vec4 aS; attribute vec2 aUv;', '\n#define aC vec4(1.0)\n#define aS vec4(0.0)\n#define aUv vec2(0.0)\n'); }; }      // höchstens 16 Eingänge erlaubt
  const tief = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
  tief.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + BIEG).replace('#include <begin_vertex>', 'vec3 transformed = position, ln = normal; biegen(transformed, ln);'); }; tief.customProgramCacheKey = () => 'leuteTief';

  // ---------------- Becken: pro Typ und Feinheit ein Netz mit vielen Personen ----------------
  const NAM = ['iBein', 'iArm', 'iFuss', 'iHaut', 'iHose'], KAP = [8, 14, 40], pool = {};
  TYP.forEach(t => GEO[t].forEach((q, l) => { const c = KAP[l], g = new T.BufferGeometry(), d = {}; g.setAttribute('position', q.p); g.setAttribute('normal', q.n); g.setAttribute('aA', q.a); g.setAttribute('aW', q.w); g.setIndex(q.i);
    for (const n of NAM) { d[n] = new Float32Array(c * 4); g.setAttribute(n, new T.InstancedBufferAttribute(d[n], 4).setUsage(T.DynamicDrawUsage)); }
    const m = new T.InstancedMesh(g, M, c); m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(c * 3), 3).setUsage(T.DynamicDrawUsage); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.frustumCulled = false; m.castShadow = l < 2; m.receiveShadow = true; m.customDepthMaterial = tief; m.renderOrder = 2; m.count = 0; m.visible = false; welt.add(m); if (l) E.nurNah.add(m); pool[t + l] = { m, d, c, n: 0 }; }));

  // ---------------- Aussehen: aus der Nummer der Person, immer gleich ----------------
  const HAUT = [0xf0c8a8, 0xe0ac86, 0xc98f66, 0xa56e48, 0x7a4c30, 0x55331f].map(C), STOFF = [0xf5f3ee, 0xf26a5a, 0x38b6b0, 0xf4c24a, 0xf59ac0, 0x2f5fa8, 0x1d1f24, 0x8fd0ea, 0xf08a3a, 0x9bc59a, 0xb9a3dd, 0xc8332f].map(C), HOSE = [0x35507a, 0x24344f, 0x1b1d22, 0xb8a582, 0x6e87a8, 0xd9d2c2, 0x55604a].map(C), looks = new Map();
  function look(s) { let q = looks.get(s); if (q) return q; const w = (L, k) => L[floor(hash(s, k) * L.length) % L.length], t = TYP[floor(hash(s, 1) * TYP.length) % TYP.length], ha = floor(hash(s, 2) * 6), h = ha > 2 ? hash(s, 3) * 0.6 : hash(s, 3);
    q = { t, haut: HAUT[ha], haar: h, oben: w(STOFF, 4), hose: w(HOSE, 5), id: hash(s, 6) + (t === 'f3' ? 3 : 0), gr: (t[0] === 'f' ? 0.93 : 0.99) + (hash(s, 7) - 0.5) * 0.09, ph: hash(s, 8) * 6.28 }; if (looks.size > 900) looks.clear(); looks.set(s, q); return q; }

  // ---------------- Haltung ----------------
  const H = { b: [0, 0, 0, 0], a: [0, 0, 0, 0], f: [0, 0, 0, 0], y: 0 };
  function gehen(p, k, tele) {                                 // p: Phase, k: wie weit die Schritte sind
    for (let i = 0; i < 2; i++) { const q = mod(p + i * PI, 2 * PI), c = cos(q), th = (0.40 * c + 0.03) * k, sw = max(0, sin(q - PI * 0.93)), kn = (0.10 + 0.95 * pow(sw, 1.3) + 0.10 * max(0, sin(q)) ) * k, boden = q < 0.5 ? 0.30 * (1 - q / 0.5) : q < 2.2 ? 0 : q < 3.5 ? -0.75 * smooth(2.2, 3.5, q) : mix(-0.75, 0.30, smooth(3.5, 6.0, q));
      H.b[i * 2] = th; H.b[i * 2 + 1] = kn; H.f[i] = boden * k - th + kn; H.a[i * 2] = -0.42 * c * k; H.a[i * 2 + 1] = 0.22 + 0.22 * max(0, -c) * k; }
    let t = 9; for (let i = 0; i < 2; i++) { const a = H.b[i * 2], b = a - H.b[i * 2 + 1], c = b + H.f[i]; t = min(t, -0.42 * cos(a) - 0.418 * cos(b) - 0.082 * cos(c) + min(-0.06 * sin(c), 0.15 * sin(c))); } H.y = -0.92 - t;      // der tiefere Fuss steht auf dem Boden
    if (tele) { H.a[0] = 0.55; H.a[1] = 1.45; }
  }
  function stehen(time, L, art) { const s = sin(time * 0.7 + L.ph) * 0.02; H.b[0] = 0.02 + s; H.b[1] = 0.03; H.b[2] = 0.10 + s; H.b[3] = 0.16; H.f[0] = 0.01 - s; H.f[1] = 0.06 - s; H.a[0] = 0.02; H.a[1] = 0.2; H.a[2] = -0.02; H.a[3] = 0.24; H.y = -0.004;
    if (art === 1) { const g = smooth(-0.1, 0.5, sin(time * 0.55 + L.ph)); H.a[0] = mix(0.05, 0.35 + 0.12 * sin(time * 3.1 + L.ph), g); H.a[1] = mix(0.2, 1.25 + 0.25 * sin(time * 4.3), g); H.a[2] = mix(0, 0.2, g); H.a[3] = mix(0.25, 1.0 + 0.2 * sin(time * 3.7 + 1), g * 0.8); }
    if (art === 2) { H.a[0] = 0.55; H.a[1] = 1.45 + 0.03 * sin(time * 2); } }
  let freude = 0;
  function person(s, x, y, z, ry, modus, time, k, rx) {        // modus: 0 gehen, 1 reden, 2 Handy, 3 zuschauen ; k: sichtbar 0..1
    const d = hypot(x - 1, z), L = look(s); let l = d < 12 ? 0 : d < 34 ? 1 : 2; if (x < -14 || k < 0.01) return; let P = pool[L.t + l]; if (P.n >= P.c) { P = pool[L.t + min(2, l + 1)]; if (P.n >= P.c) return; }
    const tele = modus === 2 || (modus === 0 && hash(s, 12) < 0.16); let blick = 0, hb = tele ? 1 : 0;
    if (modus === 0) gehen(time * 5.75 + L.ph, 1, tele); else stehen(time, L, modus === 3 ? 0 : modus);
    { let w = atan2(-(0 - z), rx - x) - ry; w = atan2(sin(w), cos(w)); const nah = smooth(26, 14, d); if (abs(w) < 1.9 && !tele) blick = clamp(w, -1.05, 1.05) * nah * (modus === 3 ? 1 : 0.35 + 0.65 * freude); if (modus === 1) blick = mix(0.12 * sin(time * 0.9 + L.ph), blick, freude);
      const f = freude * smooth(38, 24, d) * (modus === 0 ? 0 : 1); if (f > 0.01) { const art = hash(s, 13); if (art < 0.45) { H.a[0] = mix(H.a[0], 1.28, f); H.a[1] = mix(H.a[1], 0.55, f); hb = 1; } else { const h = sin(time * 9 + L.ph) * 0.16; H.a[0] = mix(H.a[0], 2.65 + h, f); H.a[1] = mix(H.a[1], 0.35, f); H.a[2] = mix(H.a[2], 2.6 - h, f); H.a[3] = mix(H.a[3], 0.4, f); H.y += f * 0.05 * max(0, sin(time * 9 + L.ph)); H.f[0] -= f * 0.25 * max(0, sin(time * 9 + L.ph)); H.f[1] -= f * 0.25 * max(0, sin(time * 9 + L.ph)); } } }
    const i = P.n++, m = P.m.instanceMatrix.array, o = i * 16, g = L.gr, gk = g * k, c = cos(ry) * gk, n = sin(ry) * gk; m[o] = c; m[o + 1] = 0; m[o + 2] = -n; m[o + 3] = 0; m[o + 4] = 0; m[o + 5] = gk; m[o + 6] = 0; m[o + 7] = 0; m[o + 8] = n; m[o + 9] = 0; m[o + 10] = c; m[o + 11] = 0; m[o + 12] = x; m[o + 13] = y + H.y * gk; m[o + 14] = z; m[o + 15] = 1;
    const j = i * 4, q = P.d; H.f[2] = blick; H.f[3] = hb; for (let e = 0; e < 4; e++) { q.iBein[j + e] = H.b[e]; q.iArm[j + e] = H.a[e]; q.iFuss[j + e] = H.f[e]; } for (let e = 0; e < 3; e++) { q.iHaut[j + e] = L.haut[e]; q.iHose[j + e] = L.hose[e]; P.m.instanceColor.array[i * 3 + e] = L.oben[e]; } q.iHaut[j + 3] = L.haar; q.iHose[j + 3] = L.id;
  }

  // ---------------- Wer wo ist ----------------
  // Bahnen: [z, Richtung, wie viele auf 220 m] pro Gegend; jede Bahn hat ein Tempo, so läuft niemand in den anderen hinein
  const BAHN = [[[-9.0, 1, 9], [-10.3, -1, 9], [3.4, -1, 7], [10.6, 1, 8], [11.7, -1, 7]], [[-9.0, 1, 10], [-10.3, -1, 10], [4.15, -1, 9], [5.0, 1, 7]], [], [[-7.0, 1, 3], [5.25, -1, 3]], []], D_ = 220;
  const hoch = [0.15, 0.15, 0, 0.1, 0];
  function update(dm, dt, time, menu, rx, jubel, q) {
    freude += clamp((jubel ? 1 : 0) - freude, -dt * 0.7, dt * 3.5); const dichte = q > 3 ? 1 : q > 1 ? 0.75 : 0.45, ort = wo(dm)[0]; for (const k in pool) pool[k].n = 0;
    for (const g of new Set([ort, wo(dm + 200)[0], wo(max(0, dm - 14))[0]])) BAHN[g].forEach(([z, r, n], b) => { if (menu && z > 2 && z < 9) return; const v = 1.28 + 0.07 * b; for (let i = 0; i < n; i++) { const p = i * D_ / n + hash(i, 20 + b + g * 7) * D_ / n * 0.8 + r * v * time - dm, k = floor((p + 14) / D_), x = p - k * D_, s = (k & 1023) * 41 + i * 7 + b * 131 + g * 977; if (hash(s, 9) > dichte) continue;
      const [w, a] = wo(dm + x); if (w !== g) continue; const u = mod(dm + x, 150), quer = g < 2 ? smooth(0.2, 1.0, u) * smooth(10.8, 10.0, u) : 0; if (g < 2 && z < 9 && a < 1) continue; const zz = z + (hash(s, 10) - 0.5) * 0.35; person(s, x, z > 9 ? 0.12 : hoch[g] * (1 - quer), zz, r > 0 ? 0 : PI, 0, time, smooth(D_ - 16, D_ - 40, x), rx); } });
    // Gruppen und Zuschauer
    for (let c = floor((dm - 14) / 10); c < (dm + 170) / 10; c++) { const X = c * 10, [g] = wo(X + 5); if (g > 1 || mod(X, 150) < 10 || mod(X, 150) > 139) continue; for (const se of menu ? [-1] : [-1, 1]) { const s = c * 2 + (se > 0 ? 1 : 0) + 50000, h = hash(s, 30); if (h > 0.55 * dichte) continue;
      const x = X + 5 + (hash(s, 31) - 0.5) * 2 - dm, k = smooth(168, 150, x), z = se < 0 ? -8.35 : g ? 3.6 : 4.1, y = 0.15, zu = se < 0 ? -PI / 2 : PI / 2;
      if (h < 0.20 * dichte) { person(s * 3, x - 0.42, y, z, zu * 0.35, 1, time, k, rx); person(s * 3 + 1, x + 0.42, y, z + 0.05, PI - zu * 0.35, 1, time + 3, k, rx); } else if (h < 0.34 * dichte) person(s * 3, x, y, z, zu * (0.6 + 0.8 * hash(s, 33)), 2, time, k, rx); else { person(s * 3, x, y, z, zu, 3, time, k, rx); if (hash(s, 34) < 0.5) person(s * 3 + 2, x + 0.75, y, z - se * -0.1, zu * 1.1, 3, time, k, rx); } } }
    for (const k in pool) { const P = pool[k]; P.m.count = P.n; P.m.visible = P.n > 0; if (P.n) { P.m.instanceMatrix.needsUpdate = P.m.instanceColor.needsUpdate = true; for (const n of NAM) P.m.geometry.attributes[n].needsUpdate = true; } }
  }
  return { update, person, pool };
};
