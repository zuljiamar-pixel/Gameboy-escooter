// Der Fahrer in 3D: ein Skelett, darüber Hoodie und Jeans, die sich mitbiegen, dazu Kopf, Hände,
// Schuhe, Helme und Rucksack. Die Netze kommen aus figur_daten.js (gemacht mit tools/figur.py).
'use strict';
window.makeFigur = function (T, noiT) {
  const D = window.FIGUR, SK = D.sk, group = new T.Group();
  // ---------------- Vektoren als [x, y, z] ----------------
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.hypot(a[0], a[1], a[2]);
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const add = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], norm = a => mul(a, 1 / (len(a) || 1)), mix3 = (a, b, k) => add(mul(a, 1 - k), b, k);
  const axYZ = (y, z) => { y = norm(y); const x = norm(cross(y, z)); return [x, y, cross(x, y)]; };       // y genau, z ungefähr
  const axXY = (x, y) => { x = norm(x); const z = norm(cross(x, y)); return [x, cross(z, x), z]; };       // x genau, y ungefähr
  const axX = (x, z) => { x = norm(x); const y = norm(cross(z, x)); return [x, y, cross(x, y)]; };        // x genau, z ungefähr
  const rotate = (A, v) => [A[0][0] * v[0] + A[1][0] * v[1] + A[2][0] * v[2], A[0][1] * v[0] + A[1][1] * v[1] + A[2][1] * v[2], A[0][2] * v[0] + A[1][2] * v[1] + A[2][2] * v[2]];
  const back = (A, v) => [dot(A[0], v), dot(A[1], v), dot(A[2], v)];
  const spin = (v, a, w) => { const c = Math.cos(w), s = Math.sin(w), q = cross(a, v), d = dot(a, v) * (1 - c); return [v[0] * c + q[0] * s + a[0] * d, v[1] * c + q[1] * s + a[1] * d, v[2] * c + q[2] * s + a[2] * d]; };
  const swing = (from, to, A) => { const x = cross(from, to), s = len(x), c = dot(from, to); if (s < 1e-5) return A; const a = mul(x, 1 / s), w = Math.atan2(s, c); return A.map(v => spin(v, a, w)); };
  const setM = (m, A, p, ky) => m.set(A[0][0], A[1][0] * ky, A[2][0], p[0], A[0][1], A[1][1] * ky, A[2][1], p[1], A[0][2], A[1][2] * ky, A[2][2], p[2], 0, 0, 0, 1);

  // ---------------- Netze auspacken ----------------
  const bytes = s => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a.buffer; };
  function geo(name, mirror) {
    const d = D.teile[name], g = new T.BufferGeometry(), q = new Uint16Array(bytes(d.p)), p = new Float32Array(q.length), a = new Uint8Array(bytes(d.a)), nr = new Float32Array(q.length), ao = new Uint8Array(d.n), idx = new Uint16Array(bytes(d.t));
    for (let i = 0; i < q.length; i++) p[i] = q[i] / 65535 * d.s + d.lo[i % 3];
    for (let i = 0; i < d.n; i++) { for (let c = 0; c < 3; c++) { const v = a[i * 4 + c]; nr[i * 3 + c] = (v > 127 ? v - 256 : v) / 127; } ao[i] = a[i * 4 + 3]; }
    if (mirror) { for (let i = 2; i < p.length; i += 3) { p[i] = -p[i]; nr[i] = -nr[i]; } for (let i = 0; i < idx.length; i += 3) { const t = idx[i]; idx[i] = idx[i + 1]; idx[i + 1] = t; } }
    g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(nr, 3)); g.setAttribute('aA', new T.BufferAttribute(ao, 1, true)); g.setIndex(new T.BufferAttribute(idx, 1));
    g.setAttribute('aK', new T.BufferAttribute(d.k ? new Uint8Array(bytes(d.k)) : new Uint8Array(d.n * 2), 2, true));
    let L = new Float32Array(d.n * 3); if (d.l) L = Float32Array.from(new Int16Array(bytes(d.l)), v => v / 10000);
    g.setAttribute('aL', new T.BufferAttribute(L, 3));
    if (d.w) { g.setAttribute('skinIndex', new T.BufferAttribute(new Uint8Array(bytes(d.j)), 4)); g.setAttribute('skinWeight', new T.BufferAttribute(new Uint8Array(bytes(d.w)), 4, true)); }
    return g;
  }

  // ---------------- Material: Farbe, Rauheit und feine Höhen je nach Stelle ----------------
  const U = { uSt: { value: new T.Color(1, 1, 1) }, uPat: { value: 0 }, uNoi: { value: noiT }, uWind: { value: 0 }, uZeit: { value: 0 }, uBlink: { value: 0 }, uHaut: { value: new T.Color(1, 1, 1) } };
  const KOPF = `varying vec3 vB; varying vec3 vL; varying float vA; varying vec2 vK; uniform vec3 uSt; uniform float uPat; uniform sampler2D uNoi; uniform float uBlink; uniform vec3 uHaut;
    float px; float sicht(float w) { return 1.0 - smoothstep(w * 0.22, w * 0.55, px); }                 // feine Muster verschwinden in der Ferne
    float band(float x, float a, float b) { float e = max(px, 0.0004); return smoothstep(a - e, a + e, x) * (1.0 - smoothstep(b - e, b + e, x)); }
    float linie(float x, float w) { float e = max(px, 0.0004); return 1.0 - smoothstep(w - e * 0.5, w + e, abs(x)); }
    vec3 uneben(vec3 N, float h, float seite) { vec3 P = -vViewPosition, sx = dFdx(P), sy = dFdy(P), r1 = cross(sy, N), r2 = cross(N, sx); float det = dot(sx, r1) * seite;
      vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2); return normalize(abs(det) * N - g); }\n`;
  function mat(key, code, o, phys, opt) {
    opt = opt || {};
    const m = new (phys ? T.MeshPhysicalMaterial : T.MeshStandardMaterial)(Object.assign({ roughness: 0.8, metalness: 0, envMapIntensity: 0.9 }, o)); m.defines.SPIEGEL = m.envMapIntensity.toFixed(2);
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aA; attribute vec2 aK; attribute vec3 aL; varying vec3 vB; varying vec3 vL; varying float vA; varying vec2 vK; uniform float uWind; uniform float uZeit;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>\nvB = position; vL = aL; vA = aA; vK = aK;` + (opt.wind ? `\n{ float w = sin(position.y * 52.0 + uZeit * 41.0 + position.z * 17.0) * sin(position.x * 38.0 - uZeit * 29.0 + aL.x * 13.0); transformed += normal * w * uWind * ${opt.wind}; }` : ''));
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + KOPF + (opt.pre || ''))
        .replace('#include <color_fragment>', `px = length(fwidth(vB)); float ho = 0.0, ra = 1.0, me = 0.0, stoff = ${opt.stoff || '0.0'}, ao = vA; vec3 co = diffuseColor.rgb;\n${code}\ndiffuseColor.rgb = co;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(roughness * ra, 0.03, 1.0);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = clamp(metalness + me, 0.0, 1.0);')
        .replace('#include <normal_fragment_maps>', 'normal = uneben(normal, ho, gl_FrontFacing ? 1.0 : -1.0);')
        .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse *= ao; reflectedLight.indirectSpecular *= ao * ao; reflectedLight.directDiffuse *= mix(1.0, ao, 0.45); reflectedLight.directSpecular *= ao;
          { float fr = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0); reflectedLight.indirectDiffuse += (reflectedLight.indirectDiffuse * 1.6 + reflectedLight.directDiffuse * 0.5) * fr * stoff; }`);
    };
    m.customProgramCacheKey = () => 'figur-' + key; m.userData.key = key; return m;
  }
  const GEWEBE = 'float gw = sin(vB.y * 2300.0) * sin((vB.x + vB.z * 0.8) * 2300.0); ho += gw * 0.00003 * sicht(0.0030); float fl = texture2D(uNoi, vec2(vB.x + vB.z, vB.y) * 3.0).r; co *= 0.60 + 0.18 * fl;\n';
  const M = {
    jacke: mat('jacke', GEWEBE + `
      float arm = step(0.05, vL.x) * step(fwidth(vL.x), px * 9.0), rumpf = 1.0 - arm, y = vB.y, z = vB.z, x = vB.x;
      // Muster
      float s = 0.0, st = vL.x;
      if (uPat < 0.5) s = mix(band(y, 0.186, 0.232) + band(y, 0.238, 0.243) + band(y, 0.175, 0.180), band(st, 0.52, 0.72) + band(st, 0.75, 0.77) + band(st, 0.47, 0.49), arm);
      else if (uPat > 1.5 && uPat < 2.5) s = mix(band(y, 0.212, 0.238) + band(y, 0.172, 0.198), band(st, 0.50, 0.62) + band(st, 0.68, 0.80), arm);
      else if (uPat > 2.5) s = mix(band(abs(z), -1.0, 0.017) + band(abs(z), 0.023, 0.028), step(0.0, vL.y) * (band(abs(vL.z), -1.0, 0.011) + band(abs(vL.z), 0.016, 0.020)), arm) * (1.0 - band(st, 1.62, 9.0));
      s = clamp(s, 0.0, 1.0) * (1.0 - step(0.385, y) * rumpf); co = mix(co, uSt * (0.62 + 0.12 * fl), s);
      // Bündchen
      float bu = max(band(st, 1.635, 9.0) * arm, rumpf * band(-y, 0.082, 1.0)), wi = arm > 0.5 ? atan(vL.z, vL.y) * 24.0 : atan(z * 0.8, x) * 62.0; ho += bu * sin(wi) * 0.0009 * sicht(0.010); co *= 1.0 - bu * (0.14 - 0.10 * sin(wi) * sicht(0.010));
      ho -= 0.0010 * (linie(st - 1.635, 0.006) * arm + rumpf * linie(y + 0.082, 0.0016));
      // Nähte: Schulter, Seite, Bauchtasche
      float na = 0.0;
      float pk = max(max(abs(z) - mix(0.098, 0.066, smoothstep(-0.05, 0.06, y)), y - 0.062), -0.068 - y); float vo = rumpf * step(0.0, x);
      na += vo * linie(pk, 0.0012); float sti = vo * linie(pk + 0.006, 0.0008) * step(0.0, sin((y + z) * 1100.0)); co *= 1.0 - 0.45 * clamp(na, 0.0, 1.0); ho -= na * 0.0010; co *= 1.0 + 0.25 * sti * sicht(0.006);
      // Rucksack-Träger mit Schnalle
      float un = smoothstep(0.100, 0.122, y), mi = 0.092 + max(0.11 - y, 0.0) * 0.55, dz = abs(z) - mi, tb = (1.0 - step(0.12, vL.x)) * linie(dz, mix(0.0065, 0.0185, un)) * step(x > -0.02 ? 0.072 : 0.22, y) * step(y, 0.390);
      float ri = linie(abs(dz) - 0.0150, 0.0014) * un; vec3 tc = vec3(0.020, 0.021, 0.025) * (1.0 + 0.5 * sin(y * 1500.0) * sicht(0.006)) + ri * 0.05; float sc = tb * linie(y - 0.112, 0.011); tc = mix(tc, vec3(0.006), sc);
      co = mix(co, tc, tb); ho += tb * (0.0012 + sc * 0.002); ra = mix(1.0, 0.75 - 0.35 * sc, tb); stoff *= 1.0 - tb;
      float ko = smoothstep(0.48, 0.54, vK.x); co = mix(co, vec3(0.55, 0.54, 0.51), ko); ao = mix(ao, max(ao, 0.7), ko);`, { roughness: 0.94 }, false, { stoff: '0.55', wind: '1.0' }),
    hose: mat('hose', `
      vec3 w3 = abs(normalize(cross(dFdx(vB), dFdy(vB)))); float n1 = texture2D(uNoi, vec2(vB.x + vB.z, vB.y) * 2.3).r, n2 = texture2D(uNoi, vec2(vB.z - vB.x, vB.y * 0.35) * 14.0).b, t = vL.x, bein = step(0.10, t);
      float kp = sin((vB.y * 1.0 + vB.x + vB.z) * 2600.0); ho += kp * 0.00004 * sicht(0.0027);                                           // Köper-Gewebe
      float wa = bein * smoothstep(0.012, 0.050, vL.y) * (smoothstep(0.12, 0.45, t) * (1.0 - smoothstep(0.80, 1.12, t)) * 0.75 + exp(-pow((t - 1.02) / 0.11, 2.0)) * 0.55); wa *= 0.55 + 0.75 * n1;
      co *= 0.70 + 0.34 * n2 + 0.22 * n1; float he = dot(co, vec3(0.3, 0.6, 0.1)); co = mix(co, mix(co * 1.9, vec3(he) * vec3(1.9, 2.0, 2.15), 0.35) + 0.018, clamp(wa, 0.0, 1.0) * 0.62);      // ausgewaschen
      vec3 fa = mix(vec3(0.42, 0.22, 0.07), co * 1.6, 0.25); float str = step(-0.2, sin(vB.y * 1050.0)) * sicht(0.008);
      float na = bein * linie(vL.y + 0.004, 0.0013), g1 = bein * step(0.0, vL.z * sign(vB.z)) * linie(vL.y + 0.0105, 0.0008) * str; co *= 1.0 - 0.5 * na; ho -= 0.0010 * na; ho += 0.0005 * linie(vL.y + 0.009, 0.005) * bein;   // Seitennaht
      float sa = bein * step(1.93, t); ho += 0.0012 * sa; g1 += bein * linie(t - 1.935, 0.0026) * step(-0.2, sin(atan(vL.z, vL.y) * 58.0)) * sicht(0.008); co *= 1.0 - 0.25 * bein * linie(t - 1.925, 0.004);                // Saum
      if (vB.y > -0.13) { float hi = step(vB.x, 0.0); vec2 q = vec2(abs(vB.z) - 0.066, vB.y + 0.062 + abs(abs(vB.z) - 0.066) * 0.25 * step(vB.y, -0.07)); vec2 b = abs(q) - vec2(0.036, 0.040); float ta = max(b.x, b.y); float auf = hi * step(ta, 0.0); ho += auf * 0.0012; co *= 1.0 - 0.4 * hi * linie(ta, 0.0012); g1 += hi * (linie(ta + 0.004, 0.0008) + linie(ta + 0.0075, 0.0007)) * step(-0.2, sin((vB.y + vB.z) * 1050.0)) * sicht(0.008);
        float ft = (1.0 - hi) * linie(length(vec2(abs(vB.z) - 0.150, vB.y + 0.010)) - 0.062, 0.0011); co *= 1.0 - 0.45 * ft; ho -= ft * 0.0008; }
      co = mix(co, fa, clamp(g1, 0.0, 1.0) * 0.85);`, { roughness: 0.92 }, false, { stoff: '0.35', wind: '0.5' }),
    kopf: mat('kopf', `
      float az = abs(vB.z), n1 = texture2D(uNoi, vB.yz * 9.0 + vB.x * 5.0).b; co *= (0.76 + 0.09 * n1) * vec3(1.0, 0.82, 0.74);
      float ba = exp(-dot((vec3(vB.x, vB.y, az) - vec3(0.080, -0.030, 0.040)) / vec3(0.03, 0.020, 0.020), (vec3(vB.x, vB.y, az) - vec3(0.080, -0.030, 0.040)) / vec3(0.03, 0.020, 0.020))) * 0.55 + exp(-dot((vB - vec3(0.110, -0.032, 0.0)) / 0.013, (vB - vec3(0.110, -0.032, 0.0)) / 0.013)) * 0.40 + smoothstep(0.070, 0.088, az) * 0.45;
      co *= mix(vec3(1.0), vec3(1.05, 0.80, 0.76), clamp(ba, 0.0, 1.0));
      float li = 0.0050 * pow(min(az / 0.024, 1.25), 2.0), ly = vB.y - li + 0.0651, bo = 1.0 - pow(min(az / 0.0245, 1.6), 2.0), lp = step(0.06, vB.x) * smoothstep(-0.10, 0.12, bo - abs(ly) / 0.0098 * 0.9); co = mix(co, co * vec3(0.80, 0.46, 0.44), lp * 0.80); ra = mix(1.0, 0.62, lp); co *= 1.0 - 0.75 * lp * linie(ly, 0.0007);
      vec3 e = vec3(vB.x, vB.y, az) - vec3(0.0715, 0.0015, 0.0315); float r = length(e), aw = atan(e.z, e.x), eh = asin(clamp(e.y / r, -1.0, 1.0)), of = pow(clamp(1.0 - aw * aw / 0.8464, 0.0, 1.0), 0.7), nah = 1.0 - smoothstep(0.0195, 0.0225, r);
      float wi = nah * smoothstep(0.10, 0.02, abs(eh - 0.33 * of)) * step(0.02, of), wu = nah * smoothstep(0.08, 0.02, abs(eh + 0.26 * of)) * step(0.05, of); co = mix(co, vec3(0.018, 0.010, 0.008), clamp(wi * 0.95 + wu * 0.35, 0.0, 1.0)); co *= mix(vec3(1.0), vec3(0.90, 0.78, 0.76), (1.0 - smoothstep(0.018, 0.030, r)) * 0.6);
      float ba2 = smoothstep(-0.040, -0.075, vB.y) * step(0.0, vB.x + 0.03) * (1.0 - lp) * step(-0.115, vB.y); co *= 1.0 - 0.06 * ba2;`, { roughness: 0.56, envMapIntensity: 0.8 }, false, { stoff: '0.30' }),
    hand: mat('hand', `float n1 = texture2D(uNoi, vB.xz * 9.0 + vB.y * 5.0).b; co *= (0.75 + 0.10 * n1) * vec3(1.0, 0.82, 0.74); co *= mix(vec3(1.05, 0.82, 0.78), vec3(1.0), smoothstep(0.45, 0.95, vA));`, { roughness: 0.6, envMapIntensity: 0.8 }, false, { stoff: '0.25' }),
    haar: mat('haar', `float n1 = texture2D(uNoi, vec2(vB.z * 9.0, vB.y * 0.9 + vB.x * 0.6)).b, n2 = texture2D(uNoi, vec2(vB.z * 3.0 + vB.x, vB.y * 0.7)).g; co *= 0.45 + 0.7 * n1 + 0.45 * n2; ho += n1 * 0.0007 * sicht(0.010);`, { color: new T.Color(0.050, 0.026, 0.014), roughness: 0.55, envMapIntensity: 0.7 }, false, { stoff: '0.3' }),
    auge: mat('auge', `vec3 d = normalize(vB); float w = acos(clamp(d.x, -1.0, 1.0)), n1 = texture2D(uNoi, vec2(atan(d.y, d.z) * 1.6, w * 0.6)).b; float e = max(fwidth(w), 0.01);
      co = vec3(0.80, 0.76, 0.73) * (1.0 - 0.25 * smoothstep(0.5, 1.0, w)); vec3 ir = mix(vec3(0.16, 0.085, 0.030), vec3(0.055, 0.028, 0.012), smoothstep(0.24, 0.42, w)) * (0.6 + 0.9 * n1); co = mix(ir, co, smoothstep(0.43 - e, 0.43 + e, w)); co = mix(vec3(0.004), co, smoothstep(0.19 - e, 0.19 + e, w)); co *= 1.0 - 0.45 * smoothstep(0.15, 0.55, d.y);
      if (uBlink > 0.5) { co = uHaut * vec3(0.86, 0.70, 0.66); ra = 9.0; co *= 1.0 - 0.8 * linie(d.y + 0.28, 0.05); }`, { roughness: 0.07, envMapIntensity: 1.2 }, true),
    schuh: mat('schuh', `
      float so = smoothstep(0.49, 0.51, vK.x), se = smoothstep(0.47, 0.53, vK.y), x = vB.x, y = vB.y, sw = step(y, 0.03) * linie(y - 0.034 + x * 0.35 - 0.10 * (x + 0.02) * (x + 0.02) * 9.0, 0.0);
      float kap = smoothstep(0.0, 0.002, x - 0.090 - 0.10 * abs(vB.z)), fer = 1.0 - smoothstep(-0.080, -0.078, x); vec3 hell = vec3(0.56, 0.55, 0.53); co *= 0.72;
      float nz = sin(x * 1100.0) * sin(y * 1100.0 + vB.z * 1100.0); ho += (1.0 - so) * nz * 0.00008 * sicht(0.006); co *= 0.93 + 0.07 * nz * sicht(0.006); co = mix(co, co * 0.72, max(kap, fer) * (1.0 - so));
      float bz = band(x, -0.040, 0.050) * band(y - (0.004 + (x + 0.040) * 0.38), -0.0045, 0.0045) + band(x, -0.040, 0.034) * band(y - (0.020 + (x + 0.040) * 0.38), -0.0032, 0.0032); bz *= step(0.018, abs(vB.z)) * (1.0 - so); co = mix(co, dot(co, vec3(0.33)) > 0.35 ? vec3(0.03, 0.035, 0.05) : hell, clamp(bz, 0.0, 1.0)); ho += bz * 0.0008;      // Streifen
      co = mix(co, hell, se * (1.0 - so)); co = mix(co, hell * (0.93 + 0.07 * step(0.0, sin(x * 500.0))) , so); float rf = so * linie(y + 0.0285 - 0.012 * pow(clamp((x - 0.085) / 0.07, 0.0, 1.0), 1.4), 0.0012); co *= 1.0 - 0.45 * rf; ho -= rf * 0.001; co = mix(co, vec3(0.03), so * step(y, -0.0385 + 0.012 * pow(clamp((x - 0.085) / 0.07, 0.0, 1.0), 1.4))); ra = mix(1.0, 0.8, so);`, { roughness: 0.62 }, false, { stoff: '0.15' }),
    ruck: mat('ruck', `
      float fl = smoothstep(0.48, 0.52, vK.x), de = smoothstep(0.48, 0.52, vK.y), gw = sin(vB.y * 1500.0) * sin((vB.x + vB.z) * 1500.0), n1 = texture2D(uNoi, vec2(vB.x + vB.z, vB.y) * 3.0).r; ho += gw * 0.0001 * sicht(0.0045); co *= 0.85 + 0.3 * n1;
      float hi = step(vB.x, -0.215), rz = linie(vB.y - 0.196, 0.0016) * hi + linie(vB.y - 0.297, 0.0016) * hi + linie(vB.x + 0.176 + 0.02 * cos(vB.y * 9.0), 0.0018) * step(0.0, abs(vB.z) - 0.0); co = mix(co, vec3(0.16) * (0.5 + 0.8 * step(0.0, sin((vB.z + vB.y) * 1300.0))), clamp(rz, 0.0, 1.0) * 0.8); ho -= rz * 0.0008;
      float rf = hi * band(vB.y, 0.118, 0.134) * step(abs(vB.z), 0.072) ; co = mix(co, vec3(0.78, 0.80, 0.82), rf); ra = mix(1.0, 0.45, rf);
      co = mix(co, mix(vec3(0.03, 0.22, 0.42), vec3(0.03), de), fl); ra = mix(ra, 0.35, fl);`, { color: new T.Color(0.030, 0.032, 0.040), roughness: 0.85 }, false, { stoff: '0.35' }),
    dunkel: mat('dunkel', 'co *= 1.0;', { color: new T.Color(0.018, 0.019, 0.022), roughness: 0.42 }),
  };
  const HELM = `float dk = smoothstep(0.47, 0.53, vK.x), tr = smoothstep(0.47, 0.53, vK.y), x = vB.x, y = vB.y, z = vB.z, az = abs(z);\n`;
  const helmMat = (key, code) => mat(key, HELM + code + `\nco = mix(co, vec3(0.016, 0.017, 0.020), max(dk, tr)); ra = mix(1.0, 3.0, max(dk, tr)); ao = mix(ao, ao * 0.7, dk);`, { roughness: 0.26, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.0 }, true);
  M.helm0 = helmMat('helm0', `float s = band(az, 0.0180, 0.0215) * step(0.02, y); co = mix(co, co * 0.35, s); float li = step(x, -0.125) * step(abs(y - 0.012), 0.009) * step(az, 0.024); co = mix(co, vec3(1.6, 0.03, 0.02), li);`);
  M.helm1 = helmMat('helm1', `float f = y - 0.012 - x * 0.42 - 0.9 * x * x, s = band(f, -0.058, -0.034) + band(f, -0.028, -0.022); s *= step(0.045, az) * step(x, 0.075); s += band(az, -1.0, 0.012) * step(0.085, y) + band(az, 0.0165, 0.0205) * step(0.085, y); vec3 c2 = dot(uSt, vec3(0.33)) > 0.5 && dot(co, vec3(0.33)) > 0.45 ? vec3(0.03) : vec3(0.85); co = mix(co, c2, clamp(s, 0.0, 1.0)); co = mix(co, co * 0.4, band(f, -0.090, -0.064) * step(0.045, az) * step(x, 0.06));`);
  M.helm2 = helmMat('helm2', `float f = y - 0.020 + x * 0.55, s = band(f, -0.055, -0.020) + band(f, -0.012, -0.004) + band(f, 0.040, 0.058); s *= step(0.040, az); vec3 c2 = dot(co, vec3(0.33)) > 0.45 ? vec3(0.03) : vec3(0.85); co = mix(co, c2, clamp(s, 0.0, 1.0)); co = mix(co, co * 0.32, step(0.100, y) * step(0.05, x) * band(az, 0.018, 0.034) + step(0.095, x) * step(y, 0.0) * band(az, 0.026, 0.060) * 0.9);`);
  const glas = (key, op) => mat(key, 'co *= 1.0;', { roughness: 0.05, metalness: 0.75, envMapIntensity: 1.7, transparent: op < 1, opacity: op, side: T.DoubleSide }, true);
  M.brille = glas('glas', 0.80); M.visier = glas('visier', 1);
  // Schatten: Haut mit Skelett braucht "skinning"
  for (const n of ['jacke', 'hose']) M[n].skinning = true;

  // ---------------- Skelett ----------------
  const NB = 12, bones = [], inv = [], tmp = new T.Matrix4(), Y0 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const limbAx = (a, m, b, sign, ref) => {                     // Achsen für Ober- und Unterteil: z = Scharnier vom Gelenk
    const d1 = sub(m, a), d2 = sub(b, m); let h = add(mul(cross(norm(d1), norm(d2)), sign), ref, 0.12); if (len(h) < 1e-3) h = ref;
    return [axYZ(mul(d1, -1), h), axYZ(mul(d2, -1), h), len(d1), len(d2)];
  };
  const bindA = {};
  { const set = (i, A, p) => { setM(tmp, A, p, 1); inv[i] = tmp.clone().invert(); };
    set(0, Y0, [0, 0, 0]); set(1, Y0, [0, D.sy, 0]);
    for (const [n, o, l] of [['R', 2, 8], ['L', 5, 10]]) { const s = SK[n], A = limbAx(s.sh, s.el, s.ha, 1, Y0[2]), B = limbAx(s.hp, s.kn, s.an, -1, Y0[2]); bindA[n] = [A, B];
      set(o, A[0], s.sh); set(o + 1, A[0], s.sh); set(o + 2, A[1], s.el); set(l, B[0], s.hp); set(l + 1, B[1], s.kn); } }
  for (let i = 0; i < NB; i++) { const b = new T.Bone(); b.matrixAutoUpdate = false; bones.push(b); }
  const skel = new T.Skeleton(bones, inv);
  const mesh = (g, m) => { const x = new T.Mesh(g, m); x.castShadow = x.receiveShadow = true; x.matrixAutoUpdate = false; x.frustumCulled = false; group.add(x); return x; };
  const skin = (name, m) => { const x = new T.SkinnedMesh(geo(name), m); x.bindMode = 'detached'; x.bind(skel, new T.Matrix4()); x.castShadow = x.receiveShadow = true; x.frustumCulled = false; group.add(x); return x; };
  const jacke = skin('jacke', M.jacke), hose = skin('hose', M.hose);
  const kopf = new T.Group(); kopf.matrixAutoUpdate = false; group.add(kopf);
  const amKopf = (g, m, sh) => { const x = new T.Mesh(g, m); x.castShadow = sh !== false; x.receiveShadow = true; x.frustumCulled = false; kopf.add(x); return x; };
  amKopf(geo('gesicht'), M.kopf); const haare = amKopf(geo('haare'), M.haar);
  const kugel = new T.SphereGeometry(0.0158, 24, 18), nk = kugel.attributes.position.count; for (const [n, q] of [['aA', 1], ['aK', 2], ['aL', 3]]) kugel.setAttribute(n, new T.BufferAttribute(new Float32Array(nk * q).fill(n === 'aA' ? 0.95 : 0), q));
  const augen = [1, -1].map(s => { const x = amKopf(kugel, M.auge, false); x.position.set(0.0715, 0.0015, s * 0.0315); return x; });
  const H0 = [amKopf(geo('helm0'), M.helm0), amKopf(geo('gestell'), M.dunkel), amKopf(geo('sonne'), M.brille, false)], H1 = [amKopf(geo('helm1'), M.helm1), amKopf(geo('visier1'), M.visier, false)],
    H2 = [amKopf(geo('helm2'), M.helm2), amKopf(geo('brille2'), M.dunkel), amKopf(geo('glas2'), M.visier, false)];
  const griff = [mesh(geo('griff'), M.hand), mesh(geo('griff', true), M.hand)], offen = [mesh(geo('offen'), M.hand), mesh(geo('offen', true), M.hand)];
  const schuh = [mesh(geo('schuh'), M.schuh), mesh(geo('schuh', true), M.schuh)], ruck = mesh(geo('rucksack'), M.ruck);

  // Handgelenk: die Hand dreht am Griff, das Ende der Hand bleibt aber in der Richtung vom Unterarm (steckt im Ärmel)
  const GLENK = griff.map(m => { const a = m.geometry.attributes, P = a.position.array.slice(), N = a.normal.array.slice(), L = []; let y = 0, z = 0, n = 0;
    for (let i = 0; i < P.length / 3; i++) { if (P[i * 3] < -0.085) { y += P[i * 3 + 1]; z += P[i * 3 + 2]; n++; } if (P[i * 3] < -0.032) L.push(i); }
    return { P, N, L, x: -0.066, y: n ? y / n : 0, z: n ? z / n : 0, w: 0 }; });
  function biegen(i, w) {
    const g = GLENK[i]; if (Math.abs(w - g.w) < 0.004) return; g.w = w;
    const a = griff[i].geometry.attributes, p = a.position.array, q = a.normal.array;
    for (const j of g.L) { const o = j * 3, t0 = Math.max(0, Math.min(1, (-0.032 - g.P[o]) / 0.040)), t = t0 * t0 * (3 - 2 * t0), b = -w * t, c = Math.cos(b), s = Math.sin(b), eng = 1 - 0.40 * t * Math.min(1, Math.abs(w) * 1.6), x = g.P[o] - g.x, y = (g.P[o + 1] - g.y) * eng;
      p[o] = g.x + x * c - y * s; p[o + 1] = g.y + x * s + y * c; p[o + 2] = g.z + (g.P[o + 2] - g.z) * eng; q[o] = g.N[o] * c - g.N[o + 1] * s; q[o + 1] = g.N[o] * s + g.N[o + 1] * c; }
    a.position.needsUpdate = a.normal.needsUpdate = true;
  }

  let blinkT = 2, kopfDreh = 0, kopfNick = 0;
  function look(L) {
    // Farben (linear) und Auswahl aus CUSTOM
    const c = (m, v) => m.color.copy(v); c(M.kopf, L.skin); c(M.hand, L.skin); U.uHaut.value.copy(L.skin); c(M.jacke, L.shirt); c(M.hose, L.legs); c(M.schuh, L.shoe); for (const n of ['helm0', 'helm1', 'helm2']) c(M[n], L.helm);
    c(M.visier, L.visor); c(M.brille, L.visor); U.uSt.value.copy(L.stripe); U.uPat.value = L.pattern;
    for (const x of H0) x.visible = L.helmet === 0; for (const x of H1) x.visible = L.helmet === 1; for (const x of H2) x.visible = L.helmet === 2;
    haare.visible = L.helmet === 0; for (const x of augen) x.visible = L.helmet !== 1;
  }
  function pose(J, dt, wind, zeit) {
    // dreh: [rechts, links] so weit dreht die Hand am Griff (Gas geben), das Handgelenk und der Unterarm gehen mit
    // J: hip, ax (Achsen vom Oberkörper), sh/el/ha/hp/kn/an je [rechts, links], fuss [{p, ax}], head, headAx, bar (Richtung vom Lenker oder null), auf [0..1] offene Hand, blick (Richtung oder null)
    U.uWind.value = wind; U.uZeit.value = zeit;
    const [fx, fy, fz] = J.ax, bend = Math.asin(Math.max(-1, Math.min(1, J.neig || 0)));          // neig < 0: nach vorn gebeugt
    const becken = [spin(fx, fz, -bend * 0.50), spin(fy, fz, -bend * 0.50), fz], brust = [spin(fx, fz, bend * 0.16), spin(fy, fz, bend * 0.16), fz], cs = add(J.hip, fy, D.sy);
    const setB = (i, A, p, ky) => setM(bones[i].matrixWorld, A, p, ky || 1);
    setB(0, becken, J.hip); setB(1, brust, cs);
    setM(ruck.matrix, brust, add(cs, brust[1], -D.sy), 1);
    [['R', 2, 8, 0], ['L', 5, 10, 1]].forEach(([n, o, l, i]) => {
      const dr = J.dreh && J.bar && J.auf[i] < 0.4 ? J.dreh[i] : 0; let el = J.el[i], ha = J.ha[i], gx = null;
      if (J.bar) { const f0 = norm(sub(ha, el)), q0 = norm(add(f0, J.bar, -dot(f0, J.bar))); gx = spin(q0, J.bar, 0.20 + dr);
        const g = GLENK[i], x0 = spin(q0, J.bar, 0.20), ort = x => add(mul(x, g.x), cross(J.bar, x), g.y), weg = sub(ort(gx), ort(x0)); let w = 0;
        if (dr) { el = add(el, weg, 0.85); ha = add(ha, weg, 1); const q1 = add(sub(ha, el), J.bar, -dot(sub(ha, el), J.bar)); w = Math.atan2(dot(cross(q1, gx), J.bar), dot(q1, gx)) - 0.20; }
        biegen(i, w * 1.12); }
      const s = SK[n], [bA, bB] = bindA[n], A = limbAx(J.sh[i], el, ha, 1, fz), B = limbAx(J.hp[i], J.kn[i], J.an[i], -1, fz);
      // Schulter: nur schwenken, nicht verdrehen (sonst wringt sich der Stoff aus)
      const ruhe = bA[0].map(v => rotate(brust, v)), von = mul(ruhe[1], -1), nach = mul(A[0][1], -1), kl = A[2] / bA[2];
      setB(o, swing(von, nach, ruhe), J.sh[i], kl); setB(o + 1, A[0], J.sh[i], kl); setB(o + 2, A[1], el, A[3] / bA[3]);
      setB(l, B[0], J.hp[i], B[2] / bB[2]); setB(l + 1, B[1], J.kn[i], B[3] / bB[3]);
      setM(schuh[i].matrix, J.fuss[i].ax, J.fuss[i].p, 1);
      // Hand: am Griff oder offen
      const f = mul(A[1][1], -1), zu = !!J.bar && J.auf[i] < 0.4; griff[i].visible = zu; offen[i].visible = !zu;
      if (zu) setM(griff[i].matrix, axX(gx, J.bar), J.ha[i], 1);
      else { const yy = J.handY ? J.handY[i] : mix3(A[1][2], fz, 0.0); setM(offen[i].matrix, axXY(f, J.handY ? yy : mul(cross(f, fz), -1)), J.ha[i], 1); }
      griff[i].matrixWorldNeedsUpdate = offen[i].matrixWorldNeedsUpdate = schuh[i].matrixWorldNeedsUpdate = true;
    });
    // Kopf: schaut dorthin, wo etwas ist, und blinzelt
    let hA = J.headAx, zd = 0, zn = 0;
    if (J.blick) { const b = back(hA, norm(J.blick)); zd = Math.atan2(-b[2], b[0]); zd = Math.abs(zd) < 1.9 ? Math.max(-0.75, Math.min(0.75, zd * 0.75)) : 0; zn = Math.max(-0.2, Math.min(0.25, b[1] * 0.6)); }
    const kk = 1 - Math.pow(0.02, dt); kopfDreh += (zd - kopfDreh) * kk; kopfNick += (zn - kopfNick) * kk;
    hA = [spin(hA[0], hA[1], kopfDreh), hA[1], spin(hA[2], hA[1], kopfDreh)]; hA = [spin(hA[0], hA[2], kopfNick), spin(hA[1], hA[2], kopfNick), hA[2]];
    setM(kopf.matrix, hA, add(add(J.head, hA[1], -0.038), hA[0], 0.004), 1); kopf.matrixWorldNeedsUpdate = ruck.matrixWorldNeedsUpdate = true;
    blinkT -= dt; if (blinkT < 0) blinkT = 2 + Math.random() * 3.5; U.uBlink.value = blinkT < 0.13 || J.zu ? 1 : 0;
  }
  return { group, look, pose, M, H0, H1, H2, haare, kopf, v: { sub, add, mul, norm, cross, dot, spin, axYZ, axXY, axX, mix3 } };
};
