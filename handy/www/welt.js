// ==================================================================
// DIE 3D-WELT: Himmel, Sonne, Licht, Landschaft, Häuser, Verkehr und Film-Effekte.
// Einheiten: Meter. x = Fahrtrichtung, y = oben, z = rechts vom Fahrer. Der Scooter fährt bei z = 0,
// die Straße geht von z = -4.5 bis 2.5. Alles entsteht im Code (keine Bild-Dateien).
// ==================================================================
window.makeWelt = function (T, r, scene) {
  'use strict';
  const { sin, cos, min, max, floor, sqrt, abs, exp, PI } = Math;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;
  function hash(n, k) {
    let x = Math.imul(n | 0, 374761393) + Math.imul(k | 0, 668265263);
    x = Math.imul(x ^ (x >>> 13), 1274126177); x ^= x >>> 16;
    return (x >>> 0) / 4294967296;
  }
  const C = h => { const c = new T.Color(h).convertSRGBToLinear(); return [c.r, c.g, c.b]; };

  // ---------------- gemeinsame Werte für alle Shader ----------------
  // (einfache Objekte: three.js kopiert sie nicht, also reicht es, sie einmal pro Bild zu ändern)
  const U = {
    uBend: { x: 0, y: 0, z: 14 },               // Kurve und Kuppe der Straße, ab welcher Entfernung
    uFx: { x: 0.0011, y: 0, z: 0, w: 0 },       // Dunst, Zeit, Lichter an (0-1), Strecke modulo 10 m
    uSunD: { x: 1, y: 0.2, z: 0 }, uSunC: { x: 1, y: 1, z: 1 },
    uFogC: { x: 0.5, y: 0.6, z: 0.8 }, uFogS: { x: 0.5, y: 0.4, z: 0.2 },
    uOrg: { x: 0, y: 0, z: 0 },                 // Welt-Ursprung: damit Zufalls-Muster beim Fahren gleich bleiben
  };
  const DECL = 'uniform vec3 uBend; uniform vec4 uFx; uniform vec3 uSunD; uniform vec3 uSunC; uniform vec3 uFogC; uniform vec3 uFogS; uniform vec3 uOrg;\n';
  const BEND = '{ float bd = clamp(P.x - uBend.z, 0.0, 330.0); P.z += uBend.x * bd * bd; P.y += uBend.y * bd * bd; }\n';
  const SC = T.ShaderChunk;
  if (!SC.weltOk) {
    SC.weltOk = 'ja';
    SC.common = DECL + SC.common;
    SC.project_vertex = `
      vec4 mvPosition = vec4( transformed, 1.0 );
      #ifdef USE_INSTANCING
        mvPosition = instanceMatrix * mvPosition;
      #endif
      { float bd = clamp((modelMatrix * mvPosition).x - uBend.z, 0.0, 330.0);         // im Schatten-Durchgang ist viewMatrix leer, dort bleibt es gerade
        mvPosition = modelViewMatrix * mvPosition + vec4((viewMatrix * vec4(0.0, uBend.y * bd * bd, uBend.x * bd * bd, 0.0)).xyz, 0.0); }
      gl_Position = projectionMatrix * mvPosition;`;
    SC.worldpos_vertex = SC.worldpos_vertex.replace(/#endif\s*$/, BEND.replace(/P\./g, 'worldPosition.') + '#endif');
    // Dunst: wird mit der Entfernung stärker und leuchtet in Richtung Sonne
    SC.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vFogP;\n#endif';
    SC.fog_vertex = '#ifdef USE_FOG\n vFogP = (vec4(mvPosition.xyz, 0.0) * viewMatrix).xyz;\n#endif';
    SC.fog_pars_fragment = '#ifdef USE_FOG\n varying vec3 vFogP;\n#endif';
    SC.fog_fragment = `#ifdef USE_FOG
      float fd = length(vFogP); vec3 fdir = vFogP / fd;
      float ff = 1.0 - exp(-fd * uFx.x);
      gl_FragColor.rgb = mix(gl_FragColor.rgb, uFogC + uFogS * pow(max(dot(fdir, uSunD), 0.0), 6.0), ff);
    #endif`;
  }
  for (const k in T.ShaderLib) for (const u in U) T.ShaderLib[k].uniforms[u] = { value: U[u] };
  scene.fog = new T.Fog(0xffffff, 1, 1000);      // schaltet nur den Dunst oben ein

  // ---------------- Rauschen (nahtlos kachelbar) ----------------
  function noiseTex(n) {
    const lat = (p, s) => { const a = new Float32Array(p * p); for (let i = 0; i < a.length; i++) a[i] = hash(i, s); return a; };
    const make = (p0, oct, seed) => {
      const o = new Float32Array(n * n);
      let amp = 0.5, tot = 0;
      for (let q = 0; q < oct; q++) {
        const p = p0 << q, L = lat(p, seed + q), st = p / n;
        for (let y = 0; y < n; y++) {
          const fy = y * st, y0 = floor(fy), ty = fy - y0, sy = ty * ty * (3 - 2 * ty), r0 = (y0 % p) * p, r1 = ((y0 + 1) % p) * p;
          for (let x = 0; x < n; x++) {
            const fx = x * st, x0 = floor(fx), tx = fx - x0, sx = tx * tx * (3 - 2 * tx), a = x0 % p, b = (x0 + 1) % p;
            const u = L[r0 + a] + (L[r0 + b] - L[r0 + a]) * sx, v = L[r1 + a] + (L[r1 + b] - L[r1 + a]) * sx;
            o[y * n + x] += amp * (u + (v - u) * sy);
          }
        }
        tot += amp; amp *= 0.5;
      }
      let lo = 9, hi = -9;
      for (let i = 0; i < o.length; i++) { o[i] /= tot; lo = min(lo, o[i]); hi = max(hi, o[i]); }
      for (let i = 0; i < o.length; i++) o[i] = (o[i] - lo) / (hi - lo);
      return o;
    };
    const A = make(4, 6, 11), B = make(16, 4, 31), D = make(64, 2, 51), d = new Uint8Array(n * n * 4);
    for (let i = 0; i < n * n; i++) { d[i * 4] = A[i] * 255; d[i * 4 + 1] = B[i] * 255; d[i * 4 + 2] = D[i] * 255; d[i * 4 + 3] = 255; }
    const t = new T.DataTexture(d, n, n, T.RGBAFormat);
    t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter;
    t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
    return t;
  }
  const noiT = noiseTex(256);

  // ---------------- Tageszeit: Sonne tief (golden) bis hoch ----------------
  const KEYS = [
    { el: 8, az: 1, zen: [0.10, 0.23, 0.56], hor: [0.95, 0.58, 0.40], glow: [1.5, 0.62, 0.20], sun: [4.6, 2.5, 1.25], fogC: [0.40, 0.38, 0.48], fogS: [0.95, 0.46, 0.17],
      cl: [1.9, 1.05, 0.68], cs: [0.42, 0.36, 0.50], lit: 1, ev: 1.0 },
    { el: 20, az: 7, zen: [0.07, 0.24, 0.66], hor: [0.66, 0.74, 0.86], glow: [0.95, 0.62, 0.34], sun: [4.6, 3.5, 2.4], fogC: [0.42, 0.54, 0.74], fogS: [0.50, 0.34, 0.16],
      cl: [2.1, 1.85, 1.55], cs: [0.62, 0.68, 0.84], lit: 0.25, ev: 0.92 },
    { el: 42, az: 15, zen: [0.07, 0.24, 0.66], hor: [0.50, 0.70, 0.96], glow: [0.5, 0.48, 0.4], sun: [4.3, 4.0, 3.5], fogC: [0.44, 0.60, 0.84], fogS: [0.15, 0.14, 0.1],
      cl: [2.1, 2.1, 2.06], cs: [0.72, 0.82, 1.0], lit: 0, ev: 0.86 }];
  const sky = { uZen: { value: new T.Vector3() }, uHor: { value: new T.Vector3() }, uGlow: { value: new T.Vector3() }, uCl: { value: new T.Vector3() }, uCs: { value: new T.Vector3() },
    uSunD: { value: U.uSunD }, uSunC: { value: U.uSunC }, uFogC: { value: U.uFogC }, uFogS: { value: U.uFogS }, uNoi: { value: noiT }, uT: { value: 0 }, uDisc: { value: 1 }, uCov: { value: 0.5 } };
  let exposure = 1;
  function setSun(p) {
    // p = 0 (Abendsonne) bis 1 (Mittag)
    const el = mix(KEYS[0].el, KEYS[2].el, p), i = el < KEYS[1].el ? 0 : 1, a = KEYS[i], b = KEYS[i + 1], t = (el - a.el) / (b.el - a.el);
    const L = n => a[n].map((v, j) => mix(v, b[n][j], t)), set = (o, v) => { o.x = v[0]; o.y = v[1]; o.z = v[2]; };
    const e = el * PI / 180, az = mix(a.az, b.az, t) * PI / 180;
    set(U.uSunD, [cos(e) * cos(az), sin(e), cos(e) * sin(az)]);
    set(U.uSunC, L('sun')); set(U.uFogC, L('fogC')); set(U.uFogS, L('fogS'));
    set(sky.uZen.value, L('zen')); set(sky.uHor.value, L('hor')); set(sky.uGlow.value, L('glow')); set(sky.uCl.value, L('cl')); set(sky.uCs.value, L('cs'));
    U.uFx.z = mix(a.lit, b.lit, t); exposure = mix(a.ev, b.ev, t);
  }

  // ---------------- Himmel ----------------
  const skyMat = new T.ShaderMaterial({
    uniforms: sky, side: T.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); gl_Position = p.xyww; }',
    fragmentShader: `
      varying vec3 vD;
      uniform vec3 uZen, uHor, uGlow, uCl, uCs, uSunD, uSunC, uFogC, uFogS; uniform sampler2D uNoi; uniform float uT, uDisc, uCov;
      float wolke(vec2 p) {
        float a = texture2D(uNoi, p).r, b = texture2D(uNoi, p * 3.1 + vec2(uT * 0.002, 0.3)).r, c = texture2D(uNoi, p * 9.7).g;
        return a * 0.62 + b * 0.28 + c * 0.10;
      }
      void main() {
        vec3 d = normalize(vD);
        float y = max(d.y, 0.0), mu = max(dot(d, uSunD), 0.0);
        vec3 c = mix(uHor, uZen, 1.0 - exp(-y * 4.2));
        c = mix(c, uFogC + uFogS * pow(mu, 6.0), exp(-y * 16.0));                    // Dunst am Horizont
        c += uGlow * (pow(mu, 7.0) * 0.38 * exp(-y * 2.0) + pow(mu, 48.0) * 0.55 + pow(mu, 420.0) * 1.6);
        if (d.y > 0.015) {
          // Federwolken weit oben
          vec2 q = d.xz / (d.y + 0.25);
          float ci = texture2D(uNoi, q * vec2(0.05, 0.22) + vec2(uT * 0.0006, 0.0)).r * texture2D(uNoi, q * vec2(0.17, 0.5)).r;
          c = mix(c, uCl * 0.85, smoothstep(0.28, 0.7, ci) * 0.35 * smoothstep(0.04, 0.3, d.y));
          // Haufenwolken: Dichte, dazu ein zweiter Blick Richtung Sonne für Licht und Schatten
          vec2 p = d.xz / (d.y + 0.10) * 0.075 + vec2(uT * 0.0011, uT * 0.0004);
          float n = wolke(p), de = smoothstep(uCov, uCov + 0.16, n);
          float n2 = wolke(p + normalize(uSunD.xz) * 0.012);
          float li = clamp(0.55 + (n - n2) * 5.0 - (n - uCov) * 1.1, 0.0, 1.0);
          vec3 w = mix(uCs, uCl, li);
          w += uSunC * pow(mu, 10.0) * (1.0 - de) * 0.55;                             // leuchtender Rand vor der Sonne
          w = mix(uFogC + uFogS * pow(mu, 6.0), w, smoothstep(0.0, 0.22, d.y));
          float al = de * smoothstep(0.015, 0.09, d.y);
          c = mix(c, w, al * 0.94);
          c += uDisc * uSunC * smoothstep(0.99972, 0.99988, dot(d, uSunD)) * 14.0 * (1.0 - al * 0.93);
        } else c += uDisc * uSunC * smoothstep(0.99972, 0.99988, dot(d, uSunD)) * 14.0;
        if (d.y < 0.0) c = mix(c, vec3(0.13, 0.14, 0.09) * (uSunC * uSunD.y * 0.5 + uZen), smoothstep(0.0, -0.12, d.y));
        gl_FragColor = vec4(c, 1.0);
        #include <encodings_fragment>
      }` });
  const skyMesh = new T.Mesh(new T.SphereGeometry(50, 32, 20), skyMat);
  skyMesh.frustumCulled = false; skyMesh.renderOrder = 10;     // zuletzt: nur wo sonst nichts ist
  scene.add(skyMesh);
  const envScene = new T.Scene(), envMesh = new T.Mesh(new T.SphereGeometry(50, 24, 16), skyMat);
  envScene.add(envMesh);
  const pm = new T.PMREMGenerator(r), envs = {};
  let envI = -1;
  function setEnv(p) {
    // Spiegelungen und Himmelslicht passend zur Tageszeit (8 Stufen, werden gemerkt)
    const i = Math.round(p * 8);
    if (i === envI) return;
    envI = i;
    if (!envs[i]) { sky.uDisc.value = 0; envs[i] = pm.fromScene(envScene, 0.02, 0.1, 100).texture; sky.uDisc.value = 1; }
    scene.environment = envs[i];
  }
  const sun = new T.DirectionalLight(0xffffff, 1);
  sun.castShadow = true;
  scene.add(sun, sun.target);

  // ---------------- Bau-Kasten: viele Teile zu einem Modell zusammensetzen ----------------
  // Klassen: S = Wand/Holz/Stein (mit Muster), G = Glas, P = Auto-Lack, E = leuchtet, L = Blätter
  // Muster: 0 glatt, 1 Putz, 2 Backstein, 3 Dachziegel, 4 Holzbretter, 5 Steinblöcke, 6 Hecke/Rinde, 7 Pflaster, 8 Asphalt
  class Bau {
    constructor() { this.k = {}; this.m = new T.Matrix4(); this.st = []; this.cls = 'S'; }
    push(x, y, z, ry, rz, rx) { this.st.push(this.m.clone()); this.m.multiply(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0)).setPosition(x, y, z)); return this; }
    pop() { this.m = this.st.pop(); return this; }
    tri(a, b, c, col, ty, mk, na, nb, nc, ua, ub, uc) {
      const K = this.k[this.cls] || (this.k[this.cls] = { p: [], n: [], c: [], a: [], u: [] });
      const v = [a, b, c].map(q => new T.Vector3(q[0], q[1], q[2]).applyMatrix4(this.m));
      let n;
      if (na) n = [na, nb || na, nc || na].map(q => new T.Vector3(q[0], q[1], q[2]).transformDirection(this.m));
      else { const f = new T.Vector3().subVectors(v[1], v[0]).cross(new T.Vector3().subVectors(v[2], v[0])).normalize(); n = [f, f, f]; }
      const uv = [ua || [0, 0], ub || [0, 0], uc || [0, 0]];
      for (let i = 0; i < 3; i++) {
        K.p.push(v[i].x, v[i].y, v[i].z); K.n.push(n[i].x, n[i].y, n[i].z);
        const cc = Array.isArray(col[0]) ? col[i] : col;
        K.c.push(cc[0], cc[1], cc[2]); K.a.push(ty || 0, mk || 0); K.u.push(uv[i][0], uv[i][1]);
      }
    }
    quad(a, b, c, d, col, ty, mk) { this.tri(a, b, c, col, ty, mk); this.tri(a, c, d, col, ty, mk); }
    // Quader: Mitte x/z, Unterkante y
    box(x, y, z, w, h, d, col, ty, mk) {
      const X = w / 2, Z = d / 2, a = [x - X, y, z + Z], b = [x + X, y, z + Z], c = [x + X, y + h, z + Z], e = [x - X, y + h, z + Z];
      const a2 = [x - X, y, z - Z], b2 = [x + X, y, z - Z], c2 = [x + X, y + h, z - Z], e2 = [x - X, y + h, z - Z];
      this.quad(a, b, c, e, col, ty, mk); this.quad(b2, a2, e2, c2, col, ty, mk);
      this.quad(b, b2, c2, c, col, ty, mk); this.quad(a2, a, e, e2, col, ty, mk);
      this.quad(e, c, c2, e2, col, ty, mk); this.quad(a2, b2, b, a, col, ty, mk);
      return this;
    }
    cyl(x, y, z, r0, r1, h, col, ty, seg, mk) {
      const s = seg || 10;
      for (let i = 0; i < s; i++) {
        const a = i / s * 2 * PI, b = (i + 1) / s * 2 * PI, ca = cos(a), sa = sin(a), cb = cos(b), sb = sin(b), k = (r0 - r1) / h;
        const p = [x + ca * r0, y, z + sa * r0], q = [x + cb * r0, y, z + sb * r0], p1 = [x + ca * r1, y + h, z + sa * r1], q1 = [x + cb * r1, y + h, z + sb * r1];
        const na = [ca, k, sa], nb = [cb, k, sb];
        this.tri(p, p1, q1, col, ty, mk, na, na, nb); this.tri(p, q1, q, col, ty, mk, na, nb, nb);
        if (r1 > 0.01) this.tri(p1, [x, y + h, z], q1, col, ty, mk, [0, 1, 0]);
      }
      return this;
    }
    ball(x, y, z, rx, ry, rz, col, ty, mk, seg) {
      const s = seg || 8, t = max(4, s >> 1);
      const P = (i, j) => { const a = i / s * 2 * PI, b = j / t * PI; return [cos(a) * sin(b), cos(b), sin(a) * sin(b)]; };
      const V = n => [x + n[0] * rx, y + n[1] * ry, z + n[2] * rz], N = n => [n[0] / rx, n[1] / ry, n[2] / rz];
      for (let i = 0; i < s; i++) for (let j = 0; j < t; j++) {
        const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1);
        if (j > 0) this.tri(V(a), V(b), V(c), col, ty, mk, N(a), N(b), N(c));
        if (j < t - 1) this.tri(V(a), V(c), V(d), col, ty, mk, N(a), N(c), N(d));
      }
      return this;
    }
    // Stab von a nach b (rechteckig)
    stab(a, b, w, d, col, ty) {
      const A = new T.Vector3(...a), B = new T.Vector3(...b), L = A.distanceTo(B), q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), B.clone().sub(A).normalize());
      this.st.push(this.m.clone()); this.m.multiply(new T.Matrix4().compose(A, q, new T.Vector3(1, 1, 1)));
      this.box(0, 0, 0, w, L, d, col, ty); return this.pop();
    }
    // Giebeldach, First läuft entlang x; Breite w (x), Tiefe d (z), Dachüberstand o
    dach(x, y, z, w, h, d, o, col, wall, wty, wmk) {
      const X = w / 2, Z = d / 2, s = h / Z, Zo = Z + o, yo = y - o * s, Xo = X + o * 0.8, th = 0.16;
      this.quad([x - Xo, yo, z + Zo], [x + Xo, yo, z + Zo], [x + Xo, y + h, z], [x - Xo, y + h, z], col, 3);
      this.quad([x + Xo, yo, z - Zo], [x - Xo, yo, z - Zo], [x - Xo, y + h, z], [x + Xo, y + h, z], col, 3);
      const br = C(0x5a4433);
      for (const g of [1, -1]) {                                                // Unterseite und Stirnbretter
        const a = [x - Xo, yo - th, z + g * Zo], b = [x + Xo, yo - th, z + g * Zo], c = [x + Xo, y + h - th, z], e = [x - Xo, y + h - th, z];
        if (g > 0) this.quad(b, a, e, c, br, 4); else this.quad(a, b, c, e, br, 4);
        this.box(x, yo - th, z + g * Zo, Xo * 2, th, 0.05, br, 0);
        for (const q of [1, -1]) this.stab([x + q * Xo, yo - th / 2, z + g * Zo], [x + q * Xo, y + h - th / 2, z], 0.06, th + 0.08, br, 0);
      }
      this.box(x, y + h - 0.06, z, Xo * 2, 0.14, 0.24, col.map(v => v * 0.8), 0);           // First
      if (wall) for (const q of [1, -1]) {
        const a = [x + q * X, y, z + Z], b = [x + q * X, y, z - Z], c = [x + q * X, y + h - 0.05, z];
        if (q > 0) this.tri(a, b, c, wall, wty, wmk); else this.tri(b, a, c, wall, wty, wmk);
      }
      return this;
    }
    on(cls) { this.cls = cls; return this; }
    // Fenster auf einer Wand, die nach +z schaut (z = Wandfläche)
    win(x, y, z, w, h, o) {
      o = o || {};
      const f = o.frame || C(0xf2efe8), fr = 0.07;
      this.on('G'); this.quad([x - w / 2, y, z + 0.015], [x + w / 2, y, z + 0.015], [x + w / 2, y + h, z + 0.015], [x - w / 2, y + h, z + 0.015], [1, 1, 1], 0, 1); this.on('S');
      this.box(x - w / 2, y, z + 0.03, fr, h, 0.09, f); this.box(x + w / 2, y, z + 0.03, fr, h, 0.09, f);
      this.box(x, y + h - fr / 2, z + 0.03, w + fr, fr, 0.09, f); this.box(x, y - fr / 2, z + 0.03, w + fr, fr, 0.09, f);
      if (!o.plain) { this.box(x, y, z + 0.02, 0.05, h, 0.06, f); if (h > 1.3) this.box(x, y + h * 0.68, z + 0.02, w, 0.05, 0.06, f); }
      if (o.sill) this.box(x, y - 0.15, z + 0.1, w + 0.3, 0.1, 0.24, o.sill);
      if (o.head) { this.box(x, y + h + 0.1, z + 0.08, w + 0.34, 0.14, 0.2, o.head); if (o.trim) for (const q of [1, -1]) this.box(x + q * (w / 2 + 0.11), y, z + 0.03, 0.13, h + 0.1, 0.07, o.head); }
      if (o.shut) for (const q of [1, -1]) this.box(x + q * (w / 2 + w * 0.27), y - 0.03, z + 0.05, w * 0.48, h + 0.06, 0.06, o.shut, 4);
      if (o.flow) { this.box(x, y - 0.12, z + 0.2, w * 1.05, 0.2, 0.26, C(0x6b4a30), 4);
        for (let i = 0; i < 7; i++) this.ball(x + (i / 6 - 0.5) * w, y + 0.13 + (i % 2) * 0.05, z + 0.22 + (i % 3) * 0.04, 0.12, 0.1, 0.12, C([0xd8283c, 0x3f7a2e, 0xe8486a, 0xd8283c, 0x4c8a36, 0xf07a90, 0xd8283c][i]), 0, 0, 6); }
      return this;
    }
    geos() {
      const o = {};
      for (const c in this.k) {
        const K = this.k[c], g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(K.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(K.n, 3));
        g.setAttribute('color', new T.Float32BufferAttribute(K.c, 3)); g.setAttribute('aS', new T.Float32BufferAttribute(K.a, 2));
        g.setAttribute('uv', new T.Float32BufferAttribute(K.u, 2));
        o[c] = g;
      }
      return o;
    }
  }

  // ---------------- Materialien ----------------
  const GROW = `
    #ifdef USE_INSTANCING
      float gx = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).x;
      transformed *= smoothstep(318.0, 268.0, gx);                 // wächst weit hinten sanft aus dem Boden
    #endif`;
  const colorV = SC.color_vertex.replace('vColor.xyz *= instanceColor.xyz;', 'vColor.xyz *= mix(vec3(1.0), instanceColor.xyz, aS.y);');
  function patch(m, o) {
    m.onBeforeCompile = s => {
      s.uniforms.uNoi = { value: noiT };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aS; varying vec3 vLP; varying vec3 vLN; varying vec2 vS; varying float vId;')
        .replace('#include <color_vertex>', colorV)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vLP = position; vLN = normal; vS = aS; vId = 0.0;
          #ifdef USE_INSTANCING
            vId = fract(dot(floor((instanceMatrix[3].xz + uOrg.xy) * 0.5 + 0.27), vec2(0.1373, 0.7317)));
          #endif
          ${o.vert || ''}
          ${o.grow === false ? '' : GROW}`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
          varying vec3 vLP; varying vec3 vLN; varying vec2 vS; varying float vId; uniform sampler2D uNoi;
          float h21(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }`);
      for (const k in (o.frag || {})) s.fragmentShader = s.fragmentShader.replace(k, o.frag[k]);
    };
    m.customProgramCacheKey = () => o.key;
    return m;
  }
  const MUSTER = `#include <color_fragment>
    float rough2 = 1.0;
    {
      vec3 an = abs(vLN); vec2 uv;
      if (an.y > 0.95) uv = vLP.xz; else if (an.y > 0.2) uv = an.z > an.x ? vec2(vLP.x, vLP.z / an.y) : vec2(vLP.z, vLP.x / an.y);
      else uv = an.x > an.z ? vLP.zy : vLP.xy;
      vec3 k = vec3(1.0); float ty = vS.x;
      vec4 na = texture2D(uNoi, uv * 0.11 + vId), nb = texture2D(uNoi, uv * 0.83);
      if (ty < 0.5) k *= 0.93 + 0.12 * nb.g;
      else if (ty < 1.5) {                                          // Putz: Flecken, Regenspuren
        k *= 0.80 + 0.26 * na.r + 0.10 * nb.b;
        k *= 1.0 - 0.16 * smoothstep(0.5, 0.85, texture2D(uNoi, uv * vec2(0.43, 0.035) + vId).r);
      } else if (ty < 2.5) {                                        // Backstein
        vec2 b = uv * vec2(4.0, 12.0); b.x += 0.5 * mod(floor(b.y), 2.0);
        vec2 f = fract(b), w = fwidth(b) + 0.001; float fa = 1.0 - smoothstep(0.35, 1.2, w.y);
        float mo = min(smoothstep(0.03, 0.03 + w.x * 1.5, f.x) , smoothstep(0.10, 0.10 + w.y * 1.5, f.y));
        k *= mix(0.92, (0.72 + 0.5 * h21(floor(b))), fa); k = mix(k, mix(vec3(0.9), vec3(1.5, 1.6, 1.7), fa), (1.0 - mo) * fa * 0.65); k *= 0.75 + 0.4 * na.r;
      } else if (ty < 3.5) {                                        // Dachziegel
        vec2 b = uv * vec2(4.2, 3.4); b.x += 0.5 * mod(floor(b.y), 2.0);
        vec2 f = fract(b), w = fwidth(b) + 0.001; float fa = 1.0 - smoothstep(0.35, 1.1, max(w.x, w.y));
        float s = (0.62 + 0.5 * sin(f.x * 3.14159)) * (0.72 + 0.45 * smoothstep(0.0, 0.25, f.y));
        k *= mix(0.92, s * (0.78 + 0.42 * h21(floor(b))), fa); k *= 0.72 + 0.5 * na.r;
        k = mix(k, k * vec3(0.8, 0.95, 0.6), smoothstep(0.62, 0.85, nb.r) * 0.6);                    // Moos
      } else if (ty < 4.5) {                                        // Holzbretter
        float b = uv.x * 6.0, w = fwidth(b) + 0.001, f = fract(b), fa = 1.0 - smoothstep(0.35, 1.0, w);
        k *= mix(0.92, (0.75 + 0.4 * h21(vec2(floor(b), 3.0))) * (0.45 + 0.55 * smoothstep(0.0, 0.08 + w, f)), fa);
        k *= 0.72 + 0.5 * texture2D(uNoi, uv * vec2(1.7, 0.12)).g;
      } else if (ty < 5.5) {                                        // Steinblöcke
        vec2 b = uv * vec2(1.25, 2.4); b.x += 0.5 * mod(floor(b.y), 2.0);
        vec2 f = fract(b), w = fwidth(b) + 0.001; float fa = 1.0 - smoothstep(0.4, 1.2, w.y);
        float mo = min(smoothstep(0.02, 0.03 + w.x, f.x), smoothstep(0.04, 0.05 + w.y, f.y));
        k *= mix(1.0, (0.85 + 0.25 * h21(floor(b))) * (0.55 + 0.45 * mo), fa) * (0.78 + 0.35 * nb.r);
      } else if (ty < 6.5) { k *= 0.45 + 0.9 * nb.g; k *= 0.75 + 0.5 * texture2D(uNoi, uv * 2.7).b; }   // Hecke, Rinde
      else if (ty < 7.5) {                                          // Gehweg-Platten
        vec2 b = uv * 2.0; vec2 f = fract(b), w = fwidth(b) + 0.001; float fa = 1.0 - smoothstep(0.3, 1.0, max(w.x, w.y));
        float mo = min(smoothstep(0.015, 0.03 + w.x, f.x), smoothstep(0.015, 0.03 + w.y, f.y));
        k *= mix(1.0, (0.88 + 0.2 * h21(floor(b))) * (0.6 + 0.4 * mo), fa) * (0.72 + 0.45 * na.r);
        rough2 = 1.05 + 0.15 * nb.r;
      } else { k *= 0.72 + 0.35 * na.r; k *= 0.8 + 0.4 * texture2D(uNoi, uv * 2.0).b; }                 // Asphalt
      if (ty > 0.5 && ty < 6.5 && an.y < 0.7) k *= mix(0.62, 1.0, smoothstep(0.0, 1.3, vLP.y));        // dunkler am Boden
      diffuseColor.rgb *= k;
    }`;
  const std = o => new T.MeshStandardMaterial(Object.assign({ vertexColors: true, metalness: 0, roughness: 0.88, envMapIntensity: 0.85 }, o));
  const MAT = {
    S: patch(std({}), { key: 'S', frag: { '#include <color_fragment>': MUSTER, '#include <roughnessmap_fragment>': '#include <roughnessmap_fragment>\nroughnessFactor *= rough2;' } }),
    G: patch(std({ roughness: 0.06, metalness: 0.0, envMapIntensity: 1.5 }), { key: 'G', frag: {
      '#include <color_fragment>': `#include <color_fragment>
        vec2 wc = floor(vec2(vLP.x + vLP.z, vLP.y) * vec2(0.45, 0.33)); float wr = h21(wc + floor(vId * 97.0 + 0.5));
        diffuseColor.rgb *= mix(vec3(0.012, 0.018, 0.026), vec3(0.10, 0.095, 0.085), step(0.72, wr) * vS.y);`,
      '#include <metalnessmap_fragment>': '#include <metalnessmap_fragment>\nmetalnessFactor = 0.0;',
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        totalEmissiveRadiance += vS.y * step(0.52, fract(wr * 7.3)) * uFx.z * vec3(1.5, 0.85, 0.36) * (0.35 + 0.9 * fract(wr * 31.0));`,
      '#include <lights_physical_fragment>': '#include <lights_physical_fragment>\nmaterial.specularColor = vec3(0.16);' } }),
    P: patch(new T.MeshPhysicalMaterial({ vertexColors: true, metalness: 0.25, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.0 }), { key: 'P' }),
    E: patch(new T.MeshBasicMaterial({ vertexColors: true }), { key: 'E', frag: { '#include <color_fragment>': '#include <color_fragment>\ndiffuseColor.rgb *= mix(1.0, 0.12 + uFx.z, vS.y);' } }),
  };

  // --- Blätter, Tannenzweige, Gras und Getreide: selbst gemalt, 4 Felder nebeneinander ---
  function leafTex() {
    const N = 256, c = document.createElement('canvas'); c.width = N * 4; c.height = N;
    const x = c.getContext('2d', { willReadFrequently: true });
    let s = 1; const R = () => hash(s++, 77);
    const g = (l, w) => { const v = floor(120 + 135 * l); return 'rgb(' + floor(v * (w || 0.86)) + ',' + v + ',' + floor(v * 0.62) + ')'; };
    for (let i = 0; i < 520; i++) {                                            // Laub
      const a = R() * 2 * PI, q = sqrt(R()) * 104, l = i / 520;
      x.save(); x.translate(128 + cos(a) * q, 128 + sin(a) * q); x.rotate(R() * 2 * PI);
      x.fillStyle = g(l * 0.75 + R() * 0.25, 0.8 + R() * 0.15); x.beginPath(); x.ellipse(0, 0, 8 + R() * 4, 4 + R() * 2, 0, 0, 2 * PI); x.fill();
      x.strokeStyle = 'rgba(0,30,0,0.25)'; x.lineWidth = 1; x.beginPath(); x.moveTo(-9, 0); x.lineTo(9, 0); x.stroke(); x.restore();
    }
    x.save(); x.translate(256, 0); x.lineCap = 'round';                         // Tannenzweig (von links nach rechts)
    x.strokeStyle = '#5a4a34'; x.lineWidth = 5; x.beginPath(); x.moveTo(6, 128); x.lineTo(240, 128); x.stroke();
    for (let i = 0; i < 26; i++) for (const q of [1, -1]) {
      const px = 14 + i * 8.6, L = (1 - i / 30) * 100 + 14, ex = px + L * 0.55, ey = 128 + q * L * 0.95;
      x.strokeStyle = g(0.15 + R() * 0.3, 0.7); x.lineWidth = 3; x.beginPath(); x.moveTo(px, 128); x.lineTo(ex, ey); x.stroke();
      const m = floor(L / 4);
      for (let j = 2; j < m; j++) { const t = j / m, nx = px + (ex - px) * t, ny = 128 + (ey - 128) * t;
        x.strokeStyle = g(0.2 + R() * 0.7, 0.72); x.lineWidth = 2.6;
        x.beginPath(); x.moveTo(nx, ny); x.lineTo(nx + 11, ny + q * 1); x.stroke(); x.beginPath(); x.moveTo(nx, ny); x.lineTo(nx - 1, ny + q * 11); x.stroke(); }
    }
    x.restore();
    for (const w of [0, 1]) {                                                 // Gras und Getreide
      x.save(); x.translate(512 + w * 256, 0); x.beginPath(); x.rect(2, 0, 252, 256); x.clip();
      for (let i = 0; i < (w ? 60 : 120); i++) {
        const px = 14 + R() * 228, h = (w ? 175 : 90) + R() * (w ? 60 : 140), b = (R() - 0.5) * (w ? 40 : 90), l = 0.25 + R() * 0.7;
        x.strokeStyle = g(l, w ? 1.15 : 0.84); x.lineWidth = w ? 2.5 : 3.4; x.beginPath(); x.moveTo(px, 256); x.quadraticCurveTo(px, 256 - h * 0.6, px + b, 256 - h); x.stroke();
        if (w) { x.fillStyle = g(0.5 + l * 0.5, 1.15); for (let j = 0; j < 7; j++) { x.beginPath(); x.ellipse(px + b + (j % 2 ? 3 : -3), 256 - h + j * 6, 3, 5.5, j % 2 ? 0.5 : -0.5, 0, 2 * PI); x.fill(); } }
        else if (R() < 0.05) { x.fillStyle = ['#ffffff', '#ffe04a', '#e88ad0'][floor(R() * 3)]; x.beginPath(); x.arc(px + b, 256 - h, 6, 0, 2 * PI); x.fill(); }
      }
      x.restore();
    }
    const d = x.getImageData(0, 0, N * 4, N), o = new Uint8Array(N * N * 16), W = N * 4;
    for (let y = 0; y < N; y++) for (let i = 0; i < W; i++) {                  // umdrehen, durchsichtige Stellen grün lassen
      const a = (y * W + i) * 4, b = ((N - 1 - y) * W + i) * 4, al = d.data[a + 3];
      const fl = al < 20 ? [118, 146, 92] : [d.data[a], d.data[a + 1], d.data[a + 2]];
      o[b] = fl[0]; o[b + 1] = fl[1]; o[b + 2] = fl[2]; o[b + 3] = al;
    }
    const t = new T.DataTexture(o, W, N, T.RGBAFormat);
    t.encoding = T.sRGBEncoding; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
    return t;
  }
  const leafT = leafTex();
  const WIND = `
    #ifdef USE_INSTANCING
      { float wh = position.y * instanceMatrix[1][1], ph = (instanceMatrix[3].x + uOrg.x) * 0.35 + instanceMatrix[3].z * 0.5;
        transformed.x += (sin(uFx.y * 1.7 + ph) * 0.012 + sin(uFx.y * 4.3 + ph * 2.0 + position.y * 3.0) * 0.006) * wh * aS.x;
        transformed.z += sin(uFx.y * 1.3 + ph * 1.4) * 0.010 * wh * aS.x; }
    #endif`;
  MAT.L = patch(std({ map: leafT, side: T.DoubleSide, alphaTest: 0.35, alphaToCoverage: true, roughness: 0.9, envMapIntensity: 0.75 }), { key: 'L', vert: WIND, frag: {
    '#include <map_fragment>': `#include <map_fragment>
      diffuseColor.a = clamp((diffuseColor.a - 0.45) / max(fwidth(diffuseColor.a), 0.02) + 0.6, 0.0, 1.0);`,
    '#include <normal_fragment_begin>': 'vec3 normal = normalize(vNormal); vec3 geometryNormal = normal; float faceDirection = 1.0;',
    '#include <lights_fragment_end>': `#include <lights_fragment_end>
      { vec3 sv = normalize((viewMatrix * vec4(uSunD, 0.0)).xyz);                      // Sonne scheint durch die Blätter
        float tr = pow(max(dot(normalize(vViewPosition), -sv), 0.0), 3.0) * mix(0.34, 0.10, step(2.5, vS.x)) + 0.04;
        reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.15, 1.1, 0.5) * uSunC * tr * smoothstep(0.0, 1.0, vColor.g * 1.4); }` } });
  const leafDepth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: leafT, alphaTest: 0.5, side: T.DoubleSide });

  // ---------------- Modelle ----------------
  const M = {};
  const model = (n, f) => { const b = new Bau(); f(b); M[n] = b.geos(); };
  const white = C(0xf2efe8), stone = C(0xb9b2a4), dark = C(0x2a2c31), slate = C(0x4a4f5a), wood = C(0x7a5232), beam = C(0x4a3020), metal = C(0x5a5f68), W1 = [1, 1, 1];
  const awning = (b, x, y, z, w, d, c1) => { const n = Math.round(w / 0.45); for (let i = 0; i < n; i++) { const a = x - w / 2 + i * w / n, e = a + w / n, c = i & 1 ? white : c1;
    b.quad([a, y - 0.5, z + d], [e, y - 0.5, z + d], [e, y, z], [a, y, z], c, 0); b.quad([a, y - 0.7, z + d], [e, y - 0.7, z + d], [e, y - 0.5, z + d], [a, y - 0.5, z + d], c, 0);
    b.quad([e, y - 0.52, z + d], [a, y - 0.52, z + d], [a, y - 0.02, z], [e, y - 0.02, z], c.map(v => v * 0.6), 0); } };
  const SIGN = [0xc23a2e, 0x1f5f8a, 0x2c6e49, 0xe0a030, 0x33363f, 0x8a3b6b];
  function shop(b, w, z, v) {                                                   // Erdgeschoss mit Schaufenstern
    const c = C(SIGN[v % 6]), f = C(0x2c2e33);
    for (const q of [-1, 1]) {
      const x = q * w * 0.27;
      b.win(x, 0.55, z, w * 0.34, 2.5, { frame: f, plain: true });
      b.box(x - w * 0.057, 0.55, z + 0.03, 0.06, 2.5, 0.07, f); b.box(x + w * 0.057, 0.55, z + 0.03, 0.06, 2.5, 0.07, f);
      b.box(x, 3.25, z + 0.1, w * 0.36, 0.5, 0.14, q < 0 ? c : C(SIGN[(v + 2) % 6]), 0);
      b.on('E').box(x, 3.42, z + 0.18, w * 0.2, 0.16, 0.02, [1.6, 1.4, 1.1], 0, 1).on('S');
    }
    b.win(0, 0.15, z, 1.3, 2.7, { frame: C(0x4c3526) });
    if (v % 3 === 0) awning(b, -w * 0.27, 3.2, z + 0.1, w * 0.36, 1.3, c);
    if (v % 3 === 1) awning(b, w * 0.27, 3.2, z + 0.1, w * 0.36, 1.3, c);
  }
  for (let v = 0; v < 3; v++) model('alt' + v, b => {                             // Stadthaus (Altbau)
    const w = 14, d = 11, fl = [4, 5, 3][v], H = 4.2, fh = 3.3, top = H + fl * fh, z = d / 2, n = [5, 4, 5][v], trim = v === 1 ? stone : white;
    b.box(0, 0, 0, w, H, d, C(0xa9a196), 5); b.box(0, H, 0, w, top - H, d, W1, v === 1 ? 2 : 1, 1);
    shop(b, w, z, v);
    b.box(0, H - 0.1, 0.05, w + 0.1, 0.3, d + 0.35, trim); b.box(0, top - 0.25, 0.05, w + 0.1, 0.35, d + 0.7, trim); b.box(0, top - 0.6, 0.05, w, 0.18, d + 0.3, trim);
    if (fl > 3) b.box(0, H + fh * 2 - 0.15, 0.05, w, 0.16, d + 0.2, trim);
    for (let f = 0; f < fl; f++) for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * w / n, y = H + f * fh + 0.8;
      b.win(x, y, z, 1.25, f === fl - 1 ? 1.6 : 1.95, { sill: trim, head: f < 2 || v === 1 ? trim : null, trim: v !== 1, flow: hash(f * 9 + i, v) < 0.12 });
      if (v === 0 && f < 3 && i === 2) {                                       // Balkone in der Mitte
        b.box(x, y - 0.85, z + 0.6, 2.4, 0.16, 1.2, trim); for (let q = 0; q < 13; q++) b.box(x - 1.15 + q * 0.19, y - 0.7, z + 1.16, 0.03, 0.95, 0.03, dark);
        b.box(x, y + 0.25, z + 1.16, 2.4, 0.06, 0.06, dark); for (const q of [-1.18, 1.18]) b.box(x + q, y - 0.7, z + 0.6, 0.04, 0.95, 1.1, dark);
      }
    }
    const h = 2.8, i1 = 1.5;                                                   // Mansarddach mit Gauben
    b.quad([-w / 2, top + 0.1, z], [w / 2, top + 0.1, z], [w / 2, top + h, z - i1], [-w / 2, top + h, z - i1], slate, 3);
    b.quad([w / 2, top + 0.1, -z], [-w / 2, top + 0.1, -z], [-w / 2, top + h, -z + i1], [w / 2, top + h, -z + i1], slate, 3);
    b.quad([-w / 2, top + h, z - i1], [w / 2, top + h, z - i1], [w / 2, top + h + 0.7, 0], [-w / 2, top + h + 0.7, 0], slate, 0);
    b.quad([w / 2, top + h, -z + i1], [-w / 2, top + h, -z + i1], [-w / 2, top + h + 0.7, 0], [w / 2, top + h + 0.7, 0], slate, 0);
    for (const q of [1, -1]) { const p = [[z, 0.1], [-z, 0.1], [-z + i1, h], [0, h + 0.7], [z - i1, h]].map(e => [q * w / 2, top + e[1], e[0]]);
      for (let i = 1; i < 4; i++) q > 0 ? b.tri(p[0], p[i], p[i + 1], W1, 1, 1) : b.tri(p[0], p[i + 1], p[i], W1, 1, 1); }
    for (let i = 0; i < n - 1; i += v === 1 ? 1 : 2) { const x = (i - (n - 2) / 2) * w / n + (v === 1 ? 0 : 0); b.box(x, top + 0.5, z - 0.9, 1.5, 1.9, 1.6, white, 1); b.box(x, top + 2.4, z - 0.85, 1.8, 0.14, 1.9, slate); b.win(x, top + 0.85, z - 0.1, 1.0, 1.25); }
    b.box(-w * 0.3, top + h, -1, 1, 1.9, 0.7, C(0x8a4a3a), 2); b.box(w * 0.34, top + h, 1, 0.8, 1.5, 0.7, C(0x8a4a3a), 2);
  });
  model('loft', b => {                                                         // Backstein-Loft mit großen Sprossenfenstern
    const w = 14, d = 11, z = d / 2, H = 19;
    b.box(0, 0, 0, w, H, d, W1, 2, 1); b.box(0, 0, 0.04, w + 0.05, 0.8, d + 0.1, stone, 5); b.box(0, H, 0, w + 0.3, 0.45, d + 0.4, stone); b.box(0, H + 0.45, 0, w, 0.7, d, W1, 2, 1);
    for (let i = 0; i < 5; i++) b.box(-w / 2 + 0.35 + i * (w - 0.7) / 4, 0, z + 0.12, 0.7, H, 0.28, W1, 2, 1);
    for (let f = 0; f < 5; f++) for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * (w - 0.7) / 4, y = 1 + f * 3.65;
      b.win(x, y, z, 2.3, 2.5, { frame: dark, plain: true, sill: stone });
      for (let q = 1; q < 4; q++) b.box(x - 1.15 + q * 0.575, y, z + 0.03, 0.05, 2.5, 0.05, dark); for (let q = 1; q < 3; q++) b.box(x, y + q * 0.83, z + 0.03, 2.3, 0.05, 0.05, dark);
      b.box(x, y + 2.55, z + 0.06, 2.6, 0.3, 0.14, C(0x7a3a2c), 2);
    }
    b.cyl(3.5, H + 1, -1, 0.08, 0.08, 1.6, dark); b.cyl(3.5, H + 2.3, -1, 1.4, 1.4, 2.2, wood, 4, 14); b.cyl(3.5, H + 4.5, -1, 1.5, 0.05, 0.9, slate, 0, 14);
  });
  model('buero', b => {                                                        // Bürohaus aus Glas
    const w = 14, d = 12, z = d / 2, n = 8, fh = 3.6, H = n * fh + 1;
    b.on('G').box(0, 0, 0, w - 0.3, H, d - 0.3, W1, 0, 1).on('S');
    for (let f = 0; f <= n; f++) b.box(0, f === 0 ? 0 : 1 + f * fh - 0.45, 0, w, f === 0 ? 0.3 : 0.75, d, C(0xc9ccd0), 1, 1);
    for (let i = 0; i <= 14; i++) b.box(-w / 2 + i, 4.2, z + 0.06, 0.09, H - 4.2, 0.24, C(0x8b9097));
    for (const q of [-1, 1]) for (let i = 1; i < 8; i++) b.box(q * (w / 2 + 0.04), 4.2, -z + i * 1.5, 0.2, H - 4.2, 0.09, C(0x8b9097));
    b.box(0, 3.6, z + 1, 5, 0.22, 2.2, dark); b.box(0, H, 0, w * 0.6, 2.4, d * 0.5, C(0x8b9097), 1);
    for (const q of [-5.5, -2, 2, 5.5]) b.cyl(q, 0, z - 0.1, 0.28, 0.28, 4, C(0xc9ccd0), 1);
  });
  model('wohn', b => {                                                         // moderner Wohnblock mit Balkonen
    const w = 14, d = 11, z = d / 2, n = 6, fh = 3.1, H = n * fh + 0.6, wd = C(0xa9713f);
    b.box(0, 0, 0, w, H, d, W1, 1, 1); b.box(0, H, -1, w - 3, 2.9, d - 3, C(0x6d7278), 1); b.box(0, H, 0, w + 0.1, 0.35, d + 0.1, C(0xd8d8d6)); b.box(0, H + 2.9, -0.8, w - 2, 0.2, d - 1.6, C(0xd8d8d6));
    b.box(-4.9, 0, z + 0.03, 1.6, H, 0.12, wd, 4);
    for (let f = 0; f < n; f++) {
      const y = 0.6 + f * fh;
      for (const q of [-2.1, 2.6]) {
        b.win(q, y + 0.12, z, 2.7, 2.35, { frame: dark });
        if (f) { b.box(q + 0.1, y - 0.1, z + 0.85, 4.1, 0.18, 1.7, C(0xd8d8d6)); b.on('G').box(q + 0.1, y + 0.14, z + 1.66, 4.0, 0.92, 0.03, W1).on('S'); b.box(q + 0.1, y + 1.05, z + 1.66, 4.1, 0.05, 0.07, metal);
          if (hash(f, q > 0 ? 3 : 4) < 0.6) for (let i = 0; i < 4; i++) b.ball(q - 1.3 + i * 0.35, y + 0.55, z + 1.3, 0.26, 0.34, 0.24, C(0x3f6f2e), 6, 0, 6); }
      }
      b.win(5.9, y + 0.8, z, 1.1, 1.4, { frame: dark }); b.win(-4.9, y + 0.8, z + 0.1, 0.8, 1.4, { frame: dark, plain: true });
    }
  });
  for (let v = 0; v < 2; v++) model('turm' + v, b => {                             // Hochhaus in der zweiten Reihe
    const w = v ? 18 : 22, d = v ? 18 : 15, n = v ? 24 : 15, fh = 3.6, H = n * fh, fr = v ? C(0x6f7f92) : C(0xd6d2c8);
    b.on('G').box(0, 0, 0, w - 0.5, H, d - 0.5, W1, 0, 1).on('S');
    for (let f = 0; f <= n; f++) b.box(0, f * fh, 0, w, v ? 0.5 : 1.3, d, fr, 0, 1);
    for (let i = 0; i <= 8; i++) for (const q of [-1, 1]) { b.box(-w / 2 + i * w / 8, 0, q * d / 2, v ? 0.25 : 0.9, H, 0.4, fr, 0, 1); b.box(q * w / 2, 0, -d / 2 + i * d / 8, 0.4, H, v ? 0.25 : 0.9, fr, 0, 1); }
    b.box(0, H + 1, 0, w * 0.5, 4, d * 0.5, metal); if (v) { b.cyl(0, H + 5, 0, 0.25, 0.05, 14, C(0xc8403a)); b.on('E').ball(0, H + 19, 0, 0.35, 0.35, 0.35, [6, 0.4, 0.3], 0, 0, 6).on('S'); }
  });

  // --- Dorf ---
  const tile = C(0xa3492f), tile2 = C(0x7d3a2a);
  model('fach', b => {                                                         // Fachwerkhaus, Giebel zur Straße
    const w = 9.5, d = 12, z = d / 2, H = 5.8;
    b.box(0, 0, 0, w, 0.7, d, stone, 5); b.box(0, 0.7, 0, w, H - 0.7, d, W1, 1, 1);
    b.push(0, 0, 0, PI / 2); b.dach(0, H, 0, d, 5.2, w, 0.7, tile, W1, 1, 1); b.pop();
    const g = z + 0.04, B = (x0, y0, x1, y1) => b.stab([x0, y0, g], [x1, y1, g], 0.2, 0.12, beam, 4), hw = w / 2;
    for (const y of [0.75, 3.1, 5.8, 8.2]) { const x = y <= 5.8 ? hw : hw * (1 - (y - H) / 5.2); B(-x, y, x, y); }
    for (const x of [-hw + 0.1, -2.6, 2.6, hw - 0.1]) B(x, 0.7, x, 5.8);
    for (const x of [-0.9, 0.9]) B(x, 3.1, x, 9.9);
    for (const q of [1, -1]) { B(q * hw, 5.8, q * 0.1, 10.9); B(q * 2.6, 3.1, q * (hw - 0.1), 5.8); B(q * 2.7, 5.8, q * 0.9, 8.2); B(q * 2.6, 0.75, q * (hw - 0.1), 3.1); }
    for (const x of [-1.75, 1.75, -3.65, 3.65]) if (abs(x) < 3) { b.win(x, 1.35, z, 1.05, 1.3, { sill: beam, flow: 1, shut: null }); b.win(x, 3.75, z, 1.05, 1.35, { sill: beam, flow: 1 }); }
    b.win(0, 6.45, z, 1.1, 1.3, { sill: beam }); b.box(0, 0.1, z + 0.02, 1.25, 2.3, 0.12, C(0x3f5a3a), 4); b.box(0, 0, z + 0.5, 1.8, 0.2, 1, stone, 5);
    for (const q of [1, -1]) { b.push(q * w / 2, 0, 0, q * PI / 2); for (const x of [-3.6, 0, 3.6]) { b.win(x, 1.4, 0, 1.05, 1.3, { sill: beam }); b.win(x, 3.75, 0, 1.05, 1.35, { sill: beam }); b.box(x + 1.7, 0.7, 0.02, 0.2, H - 0.7, 0.1, beam, 4); } b.box(0, 3.05, 0.02, d, 0.2, 0.1, beam, 4); b.pop(); }
    b.box(2, H + 3.2, -2, 0.7, 2.6, 0.7, C(0x8a4a3a), 2);
  });
  for (let v = 0; v < 2; v++) model('haus' + v, b => {                             // Putzhaus mit Fensterläden, First quer
    const w = 12.5, d = 9, z = d / 2, H = 5.9, sh = v ? C(0x3f6a8a) : C(0x3f6b43);
    b.box(0, 0, 0, w, H, d, W1, 1, 1); b.box(0, 0, 0.03, w + 0.06, 0.6, d + 0.1, stone, 5);
    b.dach(0, H, 0, w, v ? 3.4 : 4.4, d, 0.65, v ? tile2 : tile, W1, 1, 1);
    for (const x of [-4.4, -1.6, 1.6, 4.4]) b.win(x, 3.65, z, 1.0, 1.4, { shut: sh, sill: stone, flow: 1 });
    for (const x of [-4.4, 1.6, 4.4]) b.win(x, 1.05, z, 1.0, 1.4, { shut: sh, sill: stone });
    b.box(-1.6, 0.25, z + 0.02, 1.15, 2.2, 0.12, C(0x5a3a26), 4); b.box(-1.6, 0, z + 0.6, 1.9, 0.25, 1.2, stone, 5); b.box(-1.6, 2.75, z + 0.6, 2.1, 0.12, 1.3, tile, 0); for (const q of [-0.9, 0.9]) b.box(-1.6 + q, 0.2, z + 1.1, 0.1, 2.6, 0.1, beam);
    for (const q of [1, -1]) { b.push(q * w / 2, 0, 0, q * PI / 2); for (const x of [-2.2, 2.2]) { b.win(x, 1.05, 0, 1, 1.4, { shut: sh, sill: stone }); b.win(x, 3.65, 0, 1, 1.4, { shut: sh, sill: stone }); } b.win(0, 6.5, 0, 0.9, 1.1, { sill: stone }); b.pop(); }
    for (const x of v ? [0] : [-2.8, 2.8]) { b.box(x, H + 0.8, z - 1.4, 1.5, 1.5, 1.8, white, 1); b.push(x, H + 2.3, z - 1.4, PI / 2); b.dach(0, 0, 0, 1.8, 0.7, 1.5, 0.2, tile, white, 1); b.pop(); b.win(x, H + 1.0, z - 0.5, 0.9, 1.05); }
    b.box(3.4, H + 2, -1.2, 0.8, 3.4, 0.8, C(0x8a4a3a), 2);
  });
  model('chalet', b => {                                                       // Chalet aus Holz
    const w = 11, d = 11, z = d / 2, H = 5.6;
    b.box(0, 0, 0, w, 2.7, d, white, 1); b.box(0, 0, 0.03, w + 0.08, 0.7, d + 0.1, stone, 5); b.box(0, 2.7, 0, w + 0.3, H - 2.7, d + 0.3, wood, 4);
    b.push(0, 0, 0, PI / 2); b.dach(0, H, 0, d + 0.3, 2.7, w + 0.3, 1.5, C(0x6a4a3a), wood, 4); b.pop();
    b.box(0, 2.6, z + 0.95, w + 1.2, 0.16, 1.7, wood, 0); b.box(0, 3.6, z + 1.72, w + 1.2, 0.12, 0.12, wood); for (let i = 0; i < 40; i++) b.box(-w / 2 - 0.5 + i * 0.307, 2.75, z + 1.72, 0.16, 0.85, 0.05, C(0x8a5e38));
    b.box(0, 3.5, z + 1.9, w + 0.8, 0.2, 0.22, C(0x5a3c26), 4); for (let i = 0; i < 74; i++) b.ball(-w / 2 - 0.3 + i * 0.158, 3.72 + hash(i, 6) * 0.12, z + 1.84 + hash(i, 7) * 0.16, 0.1, 0.09, 0.1, C(i % 3 === 1 ? 0x4c8a36 : [0xd8283c, 0xe8486a, 0xb81c30][i % 4 % 3]), 0, 0, 5);
    for (const x of [-3.6, 0, 3.6]) { b.win(x, 3.1, z + 0.15, 1.2, 1.7, { frame: white, shut: C(0x9a3a2a) }); if (x) b.win(x, 0.95, z, 1.2, 1.25, { shut: C(0x9a3a2a), sill: stone }); }
    b.win(0, 6.0, z + 0.15, 1.2, 1.1); b.box(0, 0.1, z + 0.02, 1.2, 2.2, 0.12, beam, 4);
    for (const q of [1, -1]) { b.push(q * w / 2, 0, 0, q * PI / 2); for (const x of [-3, 0, 3]) { b.win(x, 0.95, 0, 1.1, 1.2, { sill: stone }); b.win(x, 3.3, 0.15, 1.1, 1.3); } b.pop(); }
    b.box(2.6, H + 0.8, -2, 0.9, 2.6, 0.9, stone, 5); for (let i = 0; i < 5; i++) for (let j = 0; j < 8 - i; j++) b.cyl(-w / 2 + 0.6 + j * 0.27 + i * 0.13, 0.15 + i * 0.24, z + 0.1, 0.12, 0.12, 0.01, wood);
  });
  model('scheune', b => {                                                      // Scheune
    const w = 15, d = 10, H = 5, red = C(0x7a3a28);
    b.box(0, 0, 0, w, 0.8, d, stone, 5); b.box(0, 0.8, 0, w, H - 0.8, d, red, 4); b.dach(0, H, 0, w, 4.6, d, 0.8, C(0x6b5a50), red, 4);
    b.box(-1.5, 0, d / 2 + 0.04, 4.4, 4, 0.1, beam, 4); for (const q of [-1, 1]) { b.stab([-1.5, 0.1, d / 2 + 0.12], [-1.5 + q * 2.1, 3.9, d / 2 + 0.12], 0.18, 0.05, white, 0); b.box(-1.5 + q * 2.2, 0, d / 2 + 0.1, 0.18, 4.1, 0.08, white); } b.box(-1.5, 4, d / 2 + 0.1, 4.6, 0.18, 0.08, white);
    b.win(4.5, 2, d / 2, 1.2, 1.2, { frame: white });
  });
  model('kirche', b => {                                                       // Dorfkirche
    const w = 9, d = 20;
    b.box(0, 0, 0, w, 8, d, white, 1); b.box(0, 0, 0, w + 0.3, 1, d + 0.3, stone, 5); b.push(0, 0, 0, PI / 2); b.dach(0, 8, 0, d, 6, w, 0.5, tile, white, 1); b.pop();
    b.box(0, 0, d / 2 + 2, 5.4, 19, 5.4, white, 1); b.box(0, 0, d / 2 + 2, 5.7, 1.2, 5.7, stone, 5); b.box(0, 19, d / 2 + 2, 6, 0.4, 6, stone);
    const z = d / 2 + 2, e = 2.9, g = C(0x4d6a5f);
    const q = [[-e, 19.4, z + e], [e, 19.4, z + e], [e, 19.4, z - e], [-e, 19.4, z - e]]; for (let i = 0; i < 4; i++) b.tri(q[i], q[(i + 1) % 4], [0, 34, z], g, 3);
    b.box(0, 34, z, 0.1, 1.8, 0.1, C(0xd8b050)); b.box(0, 34.9, z, 0.8, 0.1, 0.1, C(0xd8b050));
    for (let i = 0; i < 4; i++) { b.push(0, 0, z, i * PI / 2); b.push(0, 13.4, 2.72, 0, 0, PI / 2); b.cyl(0, 0, 0, 1.25, 1.25, 0.08, white, 0, 20); b.cyl(0, 0.03, 0, 1.1, 1.1, 0.08, C(0x22304a), 0, 20); b.pop(); b.box(0, 13.4, 2.85, 0.1, 0.95, 0.03, C(0xe8c868)); b.stab([0, 13.4, 2.85], [0.6, 13.7, 2.85], 0.1, 0.03, C(0xe8c868)); b.win(0, 15.8, 2.7, 1.3, 2.2, { frame: beam }); b.pop(); }
    b.box(0, 0.2, z + 2.72, 2, 3.2, 0.1, beam, 4);
    for (const s of [1, -1]) { b.push(s * w / 2, 0, 0, s * PI / 2); for (let i = 0; i < 5; i++) b.win(-7.5 + i * 3.6, 2.6, 0, 1.2, 3.8, { frame: stone }); b.pop(); }
  });

  // --- Auto: Seitenansicht wird über die Breite gezogen, Kanten rund, Kabine schmaler ---
  function carBody(b, prof, hw, y0, inset, cls, col, mk) {
    const cx = prof.reduce((s, p) => s + p[0], 0) / prof.length, cy = prof.reduce((s, p) => s + p[1], 0) / prof.length, n = prof.length;
    const wid = y => hw - max(0, y - y0) * inset, sh = p => [p[0] + (cx - p[0]) * 0.02, p[1] + (cy - p[1]) * 0.07];
    const R = [-1, -0.88, 0.88, 1].map((k, i) => prof.map(p => { const q = i === 0 || i === 3 ? sh(p) : p; return [q[0], q[1], wid(q[1]) * k]; }));
    const pn = prof.map((p, i) => { const a = prof[(i + n - 1) % n], c = prof[(i + 1) % n], dx = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dx, dy); return [dy / l, -dx / l]; });
    const N = (i, j) => { const s = [-0.8, -0.25, 0.25, 0.8][j], q = sqrt(1 - s * s); return [pn[i][0] * q, pn[i][1] * q, s]; };
    b.on(cls);
    for (let j = 0; j < 3; j++) for (let i = 0; i < n; i++) { const k = (i + 1) % n;
      b.tri(R[j][i], R[j][k], R[j + 1][k], col, 0, mk, N(i, j), N(k, j), N(k, j + 1)); b.tri(R[j][i], R[j + 1][k], R[j + 1][i], col, 0, mk, N(i, j), N(k, j + 1), N(i, j + 1)); }
    const tr = T.ShapeUtils.triangulateShape(prof.map(p => new T.Vector2(p[0], p[1])), []);
    for (const t of tr) { const s = (j, z) => { const q = t.map(i => R[j][i]); const nn = p => { const l = [0, clamp((p[1] - cy) * 0.5, -0.4, 0.4), z]; return l; }; z > 0 ? b.tri(q[0], q[1], q[2], col, 0, mk, nn(q[0]), nn(q[1]), nn(q[2])) : b.tri(q[2], q[1], q[0], col, 0, mk, nn(q[2]), nn(q[1]), nn(q[0])); }; s(3, 1); s(0, -1); }
    b.on('S');
  }
  const CARS = [   // [untere Form, Scheiben, Dach, Radstand, Radius, halbe Breite]
    { low: [[-1.95, 0.32], [1.95, 0.3], [2.02, 0.55], [1.92, 0.78], [1.05, 0.95], [-1.75, 1.02], [-1.98, 0.85]], gl: [[-1.72, 0.98], [1.08, 0.93], [0.42, 1.42], [-0.2, 1.5], [-1.2, 1.46]], rf: [[-1.3, 1.44], [0.44, 1.41], [-0.15, 1.53], [-1.1, 1.52]], wb: 1.22, r: 0.31, hw: 0.88 },
    { low: [[-2.3, 0.34], [2.3, 0.3], [2.36, 0.55], [2.22, 0.76], [1.0, 0.93], [-1.6, 1.0], [-2.25, 0.98], [-2.36, 0.7]], gl: [[-1.95, 0.98], [1.15, 0.92], [0.25, 1.38], [-0.5, 1.45], [-1.15, 1.38]], rf: [[-1.2, 1.37], [0.28, 1.37], [-0.45, 1.48], [-0.9, 1.46]], wb: 1.42, r: 0.34, hw: 0.92 },
    { low: [[-2.25, 0.42], [2.2, 0.4], [2.3, 0.75], [2.15, 1.0], [1.05, 1.14], [-2.15, 1.2], [-2.32, 0.9]], gl: [[-2.1, 1.17], [1.1, 1.12], [0.4, 1.66], [-0.6, 1.74], [-1.85, 1.68]], rf: [[-1.95, 1.66], [0.42, 1.65], [-0.5, 1.79], [-1.7, 1.76]], wb: 1.4, r: 0.39, hw: 0.97 },
    { low: [[-2.6, 0.4], [2.45, 0.38], [2.55, 0.8], [2.4, 1.15], [1.85, 1.3], [-2.6, 1.32], [-2.66, 0.9]], gl: [[-2.58, 1.28], [1.9, 1.27], [1.15, 2.0], [-2.5, 2.05]], rf: [[-2.6, 1.98], [1.2, 1.96], [0.9, 2.14], [-2.5, 2.16]], wb: 1.6, r: 0.36, hw: 1.0 }];
  CARS.forEach((q, i) => model('auto' + i, b => {
    const hw = q.hw, x1 = q.low[2][0], x0 = q.low[q.low.length - 1][0];
    carBody(b, q.low, hw, 0.8, 0.04, 'P', W1, 1); carBody(b, q.gl, hw - 0.03, 0.9, 0.26, 'G', W1, 0); carBody(b, q.rf, hw - 0.05 - (q.rf[0][1] - 0.95) * 0.24, 9, 0, 'P', W1, 1);
    b.on('P'); const g = q.gl, mid = (g[2][0] + g[g.length - 1][0]) / 2, yb = g[0][1], yt = q.rf[0][1];
    for (const s of [1, -1]) { b.stab([mid, yb - 0.05, s * (hw - 0.03)], [mid - 0.03, yt, s * (hw - 0.04 - (yt - 0.9) * 0.25)], 0.09, 0.03, W1); b.box(g[1][0] - 0.32, yb + 0.04, s * (hw + 0.08), 0.16, 0.13, 0.2, W1, 0, 1); }
    b.on('S').box((x0 + x1) / 2, q.low[0][1] - 0.08, 0, x1 - x0 - 0.3, 0.2, hw * 1.9, C(0x15161a));
    for (const s of [1, -1]) for (const e of [1, -1]) {                         // Räder mit Felgen
      const x = e * q.wb + (i === 3 ? 0.1 : 0), z = s * (hw - 0.1);
      b.push(x, q.r, z, 0, 0, s * PI / 2); b.cyl(0, -0.02, 0, q.r + 0.06, q.r + 0.06, 0.112, C(0x0c0d0f), 0, 18); b.cyl(0, 0, 0, q.r, q.r, 0.13, C(0x191a1e), 0, 18); b.cyl(0, 0.02, 0, q.r * 0.68, q.r * 0.64, 0.125, C(0x9da3ab), 0, 14);
      for (let k = 0; k < 5; k++) { const a = k / 5 * 2 * PI; b.push(cos(a) * q.r * 0.38, 0.13, sin(a) * q.r * 0.38, -a); b.box(0, 0.012, q.r * 0.16, q.r * 0.34, 0.01, q.r * 0.16, C(0x15161a)); b.pop(); } b.pop();
    }
    b.on('E'); const yl = q.low[2][1] + 0.05, yr = q.low[q.low.length - 1][1] - 0.08;
    for (const s of [1, -1]) { b.box(x1 - 0.1, yl, s * hw * 0.7, 0.14, 0.13, hw * 0.42, [3.2, 3.0, 2.5]); b.box(x0 + 0.06, yr, s * hw * 0.74, 0.1, 0.13, hw * 0.4, [1.6, 0.05, 0.03]); }
    b.on('S').box(x1 - 0.04, 0.42, 0, 0.1, 0.18, hw * 1.0, C(0x101114)); b.box(x1 + 0.02, 0.4, 0, 0.03, 0.11, 0.5, white); b.box(x0 - 0.02, 0.52, 0, 0.03, 0.11, 0.5, white);
  }));

  // --- Straßenmöbel ---
  model('laterne', b => { b.cyl(0, 0, 0, 0.13, 0.1, 0.9, dark); b.cyl(0, 0.9, 0, 0.065, 0.05, 5.4, dark); b.stab([0, 6.2, 0], [0, 6.75, 0.9], 0.07, 0.07, dark); b.stab([0, 6.75, 0.9], [0, 6.8, 1.9], 0.07, 0.07, dark); b.box(0, 6.72, 2.0, 0.26, 0.12, 0.8, dark); b.on('E').box(0, 6.69, 2.0, 0.2, 0.03, 0.66, [9, 6.4, 3.2], 0, 1); });
  model('laterne2', b => { b.cyl(0, 0, 0, 0.16, 0.09, 0.7, dark); b.cyl(0, 0.7, 0, 0.055, 0.045, 2.7, dark); b.cyl(0, 3.4, 0, 0.1, 0.2, 0.08, dark); b.on('E').cyl(0, 3.48, 0, 0.13, 0.19, 0.42, [7, 4.8, 2.2], 0, 6, 1); b.on('S').cyl(0, 3.9, 0, 0.26, 0.04, 0.22, dark, 0, 6); });
  model('bank', b => { for (const x of [-0.7, 0.7]) { b.box(x, 0, 0, 0.07, 0.42, 0.45, dark); b.box(x, 0.4, -0.22, 0.07, 0.45, 0.06, dark); } for (let i = 0; i < 3; i++) { b.box(0, 0.42, -0.14 + i * 0.15, 1.7, 0.05, 0.12, wood); if (i < 2) b.box(0, 0.56 + i * 0.16, -0.2, 1.7, 0.12, 0.04, wood); } });
  model('eimer', b => { b.cyl(0, 0.1, 0, 0.2, 0.24, 0.75, C(0x3c5a44), 0, 12); b.cyl(0, 0.85, 0, 0.26, 0.22, 0.08, dark, 0, 12); });
  model('saeule', b => { b.cyl(0, 0, 0, 0.75, 0.75, 0.4, stone, 5, 18); for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * PI; b.push(cos(a) * 0.66, 0.5, sin(a) * 0.66, PI / 2 - a); b.box(0, 0.05, 0, 0.62, 1.1, 0.03, C(SIGN[i])); b.box(0, 1.25, 0, 0.62, 1.15, 0.03, C(SIGN[(i + 3) % 6])); b.box(0, 0.3, 0.02, 0.4, 0.3, 0.02, white); b.box(0, 1.6, 0.02, 0.44, 0.2, 0.02, white); b.pop(); } b.cyl(0, 0.4, 0, 0.66, 0.66, 2.6, C(0xd9d4c8), 1, 18); b.cyl(0, 3, 0, 0.9, 0.85, 0.2, C(0x35503f), 0, 18); b.cyl(0, 3.2, 0, 0.85, 0.1, 0.5, C(0x35503f), 0, 18); });
  model('zaun', b => { for (let i = 0; i < 21; i++) b.box(-4.9 + i * 0.49, 0.1, 0, 0.1, 0.85 + (i % 2) * 0.04, 0.025, white); for (const y of [0.3, 0.72]) b.box(0, y, -0.03, 10, 0.07, 0.04, white); });
  model('weidezaun', b => { for (let i = 0; i < 4; i++) b.box(-3.75 + i * 2.5, -0.3, 0, 0.12, 1.5, 0.12, C(0x7d6a55), 4); for (const y of [0.45, 0.9]) b.box(0, y, 0.07, 10, 0.1, 0.04, C(0x8d7a62), 0); });
  model('hecke', b => { b.box(0, -0.2, 0, 10, 1.4, 0.8, C(0x2f5a26), 6); });
  model('mauer', b => { b.box(0, -0.3, 0, 10, 1.05, 0.35, C(0x9a9284), 5); b.box(0, 0.75, 0, 10, 0.1, 0.46, stone, 0); });
  model('planke', b => { for (let i = 0; i < 4; i++) b.box(-3.75 + i * 2.5, -0.5, -0.1, 0.1, 1.15, 0.12, metal); const c = C(0xb4bac0); b.quad([-5, 0.4, 0], [5, 0.4, 0], [5, 0.5, 0.07], [-5, 0.5, 0.07], c); b.quad([-5, 0.5, 0.07], [5, 0.5, 0.07], [5, 0.57, 0], [-5, 0.57, 0], c); b.quad([-5, 0.57, 0], [5, 0.57, 0], [5, 0.64, 0.07], [-5, 0.64, 0.07], c); b.quad([-5, 0.64, 0.07], [5, 0.64, 0.07], [5, 0.74, 0], [-5, 0.74, 0], c); b.quad([5, 0.4, -0.01], [-5, 0.4, -0.01], [-5, 0.74, -0.01], [5, 0.74, -0.01], c); });
  model('pfosten', b => { b.box(0, 0, 0, 0.12, 0.95, 0.12, white); b.box(0, 0.62, 0, 0.125, 0.2, 0.125, dark); b.on('E').box(-0.066, 0.65, 0, 0.01, 0.14, 0.05, [1.2, 0.7, 0.2]); });
  model('mast', b => { b.cyl(0, -0.5, 0, 0.16, 0.11, 9, C(0x5e4c3a), 6, 8); b.box(0, 7.6, 0, 0.12, 0.14, 2.2, C(0x5e4c3a), 4); for (const z of [-1, 0, 1]) { b.cyl(0, 7.74, z, 0.05, 0.04, 0.2, C(0x3a5f58), 0, 6);
    for (let i = 0; i < 8; i++) { const f = t => 7.95 - 1.3 * 4 * t * (1 - t), a = i / 8, e = (i + 1) / 8; b.stab([a * 40, f(a), z], [e * 40, f(e), z], 0.025, 0.025, dark); } } });
  model('ballen', b => { b.push(0, 0.62, 0, 0, 0, PI / 2); b.cyl(0, -0.6, 0, 0.65, 0.65, 1.2, C(0xc8a458), 6, 16); b.pop(); });
  model('kuh', b => { const w = C(0xf0ebe2), k = C(0x5a3420); b.ball(0, 1.02, 0, 0.85, 0.44, 0.36, w, 0, 0, 10); b.ball(-0.25, 1.1, 0.12, 0.38, 0.32, 0.28, k, 0, 0, 8); b.ball(0.35, 1.08, -0.1, 0.34, 0.33, 0.3, k, 0, 0, 8); b.ball(0.98, 1.2, 0, 0.32, 0.18, 0.17, k, 0, 0, 8); b.ball(1.22, 1.12, 0, 0.13, 0.12, 0.12, C(0xe0b0a0), 0, 0, 6);
    for (const x of [-0.55, 0.5]) for (const z of [-0.18, 0.18]) b.cyl(x, 0, z, 0.06, 0.09, 0.85, w, 0, 6); b.stab([-0.82, 1.15, 0], [-0.95, 0.5, 0], 0.04, 0.04, k); for (const s of [1, -1]) { b.stab([0.92, 1.33, s * 0.1], [0.95, 1.5, s * 0.2], 0.04, 0.04, white); b.ball(0.85, 1.28, s * 0.2, 0.06, 0.05, 0.12, k, 0, 0, 6); } });
  model('fels', b => { b.ball(0, 0.15, 0, 0.9, 0.6, 0.7, C(0x7c786f), 5, 0, 7); b.ball(0.6, 0.05, 0.3, 0.5, 0.35, 0.45, C(0x8a857a), 5, 0, 6); });
  model('wturm', b => { b.cyl(0, -5, 0, 2, 1.1, 85, C(0xe6e8ea), 0, 14); b.box(0, 79, 0, 3, 3, 7, C(0xe6e8ea)); });
  model('wrotor', b => { b.ball(0, 0, 0, 1.4, 1.4, 1.8, C(0xe6e8ea), 0, 0, 8); for (let i = 0; i < 3; i++) { b.push(0, 0, 0, 0, i * 2 * PI / 3); b.quad([-1, 1, 0], [1.3, 1, 0], [0.25, 40, 0], [-0.25, 40, 0], C(0xe6e8ea)); b.quad([1.3, 1, -0.1], [-1, 1, -0.1], [-0.25, 40, -0.1], [0.25, 40, -0.1], C(0xe6e8ea)); b.pop(); } });
  model('schild', b => { for (const z of [-0.6, 0.6]) b.cyl(0, 0, z, 0.03, 0.03, 2.4, metal, 0, 6); });
  model('tempo', b => { b.cyl(0, 0, 0, 0.03, 0.03, 2.6, metal, 0, 6); b.push(-0.04, 2.45, 0, 0, PI / 2); b.cyl(0, 0, 0, 0.3, 0.3, 0.02, C(0xc8201c), 0, 20); b.cyl(0, 0.012, 0, 0.23, 0.23, 0.02, white, 0, 20); b.pop(); for (const z of [-0.09, 0.08]) { b.box(-0.08, 2.35, z, 0.01, 0.2, 0.12, dark); b.box(-0.085, 2.39, z, 0.01, 0.12, 0.05, white); } });
  model('segel', b => { b.ball(0, 0, 0, 3.4, 0.7, 1.0, white, 0, 0, 10); b.box(0, 0.35, 0, 4.4, 0.12, 1.2, wood, 4); b.cyl(0.3, 0.4, 0, 0.06, 0.04, 8.6, metal, 0, 6); for (const s of [0.02, -0.02]) { b.tri([0.2, 1.1, s], [-3, 1.1, s], [0.25, 8.6, s], white, 0, 0, [0, 0, s > 0 ? 1 : -1]); b.tri([0.5, 1, s], [0.4, 7.6, s], [3.2, 0.8, s], white, 0, 0, [0, 0, s > 0 ? 1 : -1]); } });
  model('gehweg', b => { b.box(0, -0.4, 0, 10, 0.54, 1, C(0xa7a39c), 7); });       // z wird passend gestreckt
  model('bord', b => { for (let i = 0; i < 10; i++) b.box(-4.5 + i, -0.3, 0, 0.98, 0.47, 0.22, C(0xb5b1a8), 1); });
  model('parken', b => { b.quad([-5, 0.005, 1.05], [5, 0.005, 1.05], [5, 0.005, -1.05], [-5, 0.005, -1.05], C(0x55555b), 8); b.box(-5, 0, 0, 0.12, 0.012, 2.1, white); });
  model('zebra', b => { for (let i = 0; i < 7; i++) b.quad([-1.5, 0.012, 2.35 - i], [1.5, 0.012, 2.35 - i], [1.5, 0.012, 1.85 - i], [-1.5, 0.012, 1.85 - i], C(0xd6d6d2), 8); });
  const markM = {};

  // --- Pflanzen ---
  const card = (b, c, u, v, cell, col, n, sw) => {      // Bildkarte: Mitte c, halbe Achsen u und v
    const p = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [0, 1, 2].map(k => c[k] + u[k] * i + v[k] * j)), t = [[0.02, 0.02], [0.98, 0.02], [0.98, 0.98], [0.02, 0.98]].map(q => [(cell + q[0]) / 4, q[1]]);
    const m = q => n(q);
    b.tri(p[0], p[1], p[2], col, sw, 1, m(p[0]), m(p[1]), m(p[2]), t[0], t[1], t[2]); b.tri(p[0], p[2], p[3], col, sw, 1, m(p[0]), m(p[2]), m(p[3]), t[0], t[2], t[3]);
  };
  function crown(b, cx, cy, cz, rx, ry, n, size, seed) {
    b.on('L');
    for (let i = 0; i < n; i++) {
      const y = 1 - 2 * (i + 0.5) / n, a = i * 2.39996 + hash(i, seed), q = sqrt(1 - y * y), rr = 0.62 + 0.34 * hash(i, seed + 1);
      const c = [cx + cos(a) * q * rx * rr, cy + y * ry * rr, cz + sin(a) * q * rx * rr], s = size * (0.8 + 0.5 * hash(i, seed + 2));
      const e = new T.Euler(hash(i, seed + 3) * 6.3, hash(i, seed + 4) * 6.3, hash(i, seed + 5) * 6.3), u = new T.Vector3(s, 0, 0).applyEuler(e), v = new T.Vector3(0, s, 0).applyEuler(e);
      const l = 0.42 + 0.38 * (y * 0.5 + 0.5) + 0.28 * (rr - 0.62) / 0.34;
      card(b, c, [u.x, u.y, u.z], [v.x, v.y, v.z], 0, [l, l, l], p => [(p[0] - cx) / rx, (p[1] - cy) / ry + 0.25, (p[2] - cz) / rx], 1);
    }
    b.on('S');
  }
  const bark = C(0x5b4a3a);
  for (const lo of [0, 1]) {
    const f = lo ? 0.34 : 1, gs = lo ? 1.6 : 1, nm = lo ? 'l' : '';
    model('baum0' + nm, b => { b.cyl(0, -0.3, 0, 0.24, 0.15, 3.2, bark, 6, 8); if (!lo) for (let i = 0; i < 5; i++) { const a = i * 1.3; b.stab([0, 2.2 + i * 0.25, 0], [cos(a) * 1.4, 4 + i * 0.3, sin(a) * 1.4], 0.1, 0.1, bark, 6); } crown(b, 0, 5, 0, 2.3, 2.2, 90 * f, 0.82 * gs, 3); crown(b, 0.8, 4.2, 0.6, 1.4, 1.2, 26 * f, 0.7 * gs, 9); });
    model('baum1' + nm, b => { b.cyl(0, -0.3, 0, 0.32, 0.18, 4, bark, 6, 8); crown(b, 0, 5.6, 0, 2.6, 2.0, 70 * f, 0.9 * gs, 21); crown(b, -1.2, 7.4, 0.5, 1.8, 1.6, 40 * f, 0.85 * gs, 31); crown(b, 1.4, 7, -0.6, 1.7, 1.5, 36 * f, 0.85 * gs, 41); });
    model('birke' + nm, b => { b.cyl(0, -0.3, 0, 0.13, 0.05, 8, C(0xd8d4ca), 1, 7); crown(b, 0, 5.6, 0, 1.35, 3.1, 80 * f, 0.6 * gs, 51); });
    model('pappel' + nm, b => { b.cyl(0, -0.3, 0, 0.2, 0.08, 8, bark, 6, 7); crown(b, 0, 7, 0, 1.25, 5.8, 100 * f, 0.75 * gs, 61); });
    model('tanne' + nm, b => {
      const H = 11, n = lo ? 7 : 13; b.cyl(0, -0.3, 0, 0.22, 0.05, H, bark, 6, 6); b.cyl(0, 1.4, 0, 1.15, 0.05, H - 1.8, C(0x1f3518), 6, 7); b.on('L');
      for (let i = 0; i < n; i++) { const t = i / n, y = 1.3 + t * (H - 1.6), L = (1 - t) * 2.5 + 0.35, m = lo ? 5 : 8; for (let j = 0; j < m; j++) { const a = (j + hash(i, j) * 0.5) / m * 2 * PI + i, ca = cos(a), sa = sin(a), dr = 0.42, w = L * (lo ? 0.75 : 0.5), k = 0.5 + 0.5 * t;
        card(b, [ca * L * 0.5, y - L * dr * 0.3, sa * L * 0.5], [ca * L * 0.55, -L * dr * 0.5, sa * L * 0.55], [-sa * w, 0.05, ca * w], 1, [k, k, k], p => [p[0] * 0.8, 0.9, p[2] * 0.8], 0.6); } }
      b.on('S'); });
    model('busch' + nm, b => crown(b, 0, 0.6, 0, 0.95, 0.75, 34 * f, 0.5 * gs, 71));
  }
  const up = () => [0.1, 1, 0.1];
  model('gras', b => { b.on('L'); for (let i = 0; i < 3; i++) { const a = i * PI / 3 + 0.2, s = 0.42; card(b, [0, 0.2, 0], [cos(a) * s, 0, sin(a) * s], [0, 0.22, 0], 2, [0.8, 0.8, 0.8], up, 4); } });
  model('korn', b => { b.on('L'); for (let i = 0; i < 4; i++) card(b, [0, 0.42, (i - 1.5) * 0.45], [1.05, 0, (i % 2 - 0.5) * 0.2], [0, 0.46, 0], 3, [1, 1, 1], up, 3); });

  // ---------------- Instanzen: jedes Modell wird mit einem Befehl viele Male gezeichnet ----------------
  const welt = new T.Group(); scene.add(welt);
  const pools = {};
  class Pool {
    constructor(name, near, parent) { this.geo = M[name]; this.near = near; this.cap = 0; this.n = 0; this.ms = []; this.parent = parent || welt; this.a = []; }
    grow(c) {
      for (const m of this.ms) { this.parent.remove(m); m.dispose(); }
      this.cap = c; this.ms = []; this.mat = new Float32Array(c * 16); this.col = new Float32Array(c * 3);
      const im = new T.InstancedBufferAttribute(this.mat, 16), ic = new T.InstancedBufferAttribute(this.col, 3);
      im.setUsage(T.DynamicDrawUsage); ic.setUsage(T.DynamicDrawUsage);
      for (const k in this.geo) {
        const m = new T.InstancedMesh(this.geo[k], MAT[k], 1);
        m.instanceMatrix = im; if (k !== 'E' && k !== 'G') m.instanceColor = ic;
        m.frustumCulled = false; m.receiveShadow = k !== 'E' && k !== 'G'; m.castShadow = this.near && k !== 'E' && k !== 'G';
        if (k === 'L') m.customDepthMaterial = leafDepth;
        this.parent.add(m); this.ms.push(m);
      }
    }
    end() {
      const n = this.a.length;
      if (n > this.cap) this.grow(max(8, Math.ceil(n * 1.5)));
      for (let i = 0; i < n; i++) {
        const [x, y, z, ry, s, c, sy, sz] = this.a[i], co = cos(ry), si = sin(ry), o = i * 16, m = this.mat, zz = sz || s;
        m[o] = co * s; m[o + 1] = 0; m[o + 2] = -si * s; m[o + 3] = 0; m[o + 4] = 0; m[o + 5] = sy || s; m[o + 6] = 0; m[o + 7] = 0;
        m[o + 8] = si * zz; m[o + 9] = 0; m[o + 10] = co * zz; m[o + 11] = 0; m[o + 12] = x; m[o + 13] = y; m[o + 14] = z; m[o + 15] = 1;
        this.col[i * 3] = c[0]; this.col[i * 3 + 1] = c[1]; this.col[i * 3 + 2] = c[2];
      }
      for (const m of this.ms) { m.count = n; m.visible = n > 0; }
      if (this.cap) { this.ms[0].instanceMatrix.needsUpdate = true; for (const m of this.ms) if (m.instanceColor) m.instanceColor.needsUpdate = true; }
      this.a.length = 0;
    }
  }
  let org = 0, X0 = -14, X1 = 318;                    // Welt-Ursprung (m), sichtbarer Bereich
  function put(name, x, y, z, ry, s, c, sy, sz) {
    const rel = x - org;
    if (rel < X0 - 12 || rel > X1) return;
    const near = rel > -48 && rel < 70 && abs(z) < 60;
    if (!near && M[name + 'l']) name += 'l';
    const k = name + (near ? '+' : '-');
    (pools[k] || (pools[k] = new Pool(name, near))).a.push([rel, y, z, ry || 0, s || 1, c || W1, sy, sz]);
  }

  // ---------------- Gegenden ----------------
  const STADT = 0, WALD = 1, DORF = 2, SEE = 3, LAND = 4, LEN = 600, ORDER = [STADT, LAND, DORF, SEE, WALD, LAND, STADT, WALD, DORF, LAND, SEE, DORF];
  const mod = (a, b) => ((a % b) + b) % b;
  const regI = x => floor(x / LEN), regT = i => ORDER[mod(i, ORDER.length)], typ = x => regT(regI(x));
  function gew(x) { // Mischung am Übergang: [Gegend hier, Nachbar, Anteil Nachbar]
    const i = regI(x), f = x - i * LEN;
    if (f < 30) return [regT(i), regT(i - 1), 0.5 - f / 60];
    if (f > LEN - 30) return [regT(i), regT(i + 1), 0.5 - (LEN - f) / 60];
    return [regT(i), 0, 0];
  }
  const AMP = [0, 0.55, 0.35, 0.8, 1];
  const ph = (k, x) => (k * x) % (2 * PI);
  const hMerk = new Map();
  function hoch(x, z) {                              // gemerkte Höhe für Dinge, die immer am gleichen Ort stehen
    const k = Math.round(x * 100) * 65536 + Math.round(z * 100); let h = hMerk.get(k);
    if (h === undefined) { if (hMerk.size > 30000) hMerk.clear(); h = hoehe(x, z); hMerk.set(k, h); }
    return h;
  }
  function hoehe(x, z) {
    // Höhe vom Boden: neben der Straße flach, dann Hügel; beim See fällt es links ab
    const g = gew(x), a = AMP[g[0]] + (AMP[g[1]] - AMP[g[0]]) * g[2], az = abs(z + 1), s = smooth(9, 50, az);
    let h = a * s * (1.9 * sin(ph(0.021, x) + z * 0.013) + 1.4 * sin(ph(0.047, x) - z * 0.031 + 1.7) + 1.4) + a * max(0, az - 45) * 0.07;
    if (z < 0) { const k = (g[0] === SEE ? 1 - g[2] : 0) + (g[1] === SEE ? g[2] : 0); if (k > 0) h = mix(h, -3.2 * smooth(7, 17, az), smooth(0, 1, k)); }
    return h - 0.03;
  }
  const FELD = [[0xc9a04a, 1], [0x5d8a34, 0], [0xd6c23a, 2], [0x6f5238, 0], [0x6f9440, 0], [0xc2a052, 1], [0x7fa048, 0]];
  const feld = (x, z) => { const s = z < -1 ? 0 : 1, n = floor(x / 60), row = abs(z + 1) < 62 ? 0 : 1; return FELD[floor(hash(n * 4 + s * 2 + row, 88) * FELD.length)]; };
  const GRUEN = C(0x64843a), WGRUND = C(0x4a5a2c), PLATZ = C(0x8d8a83), SAND = C(0x9a8f6e), cache = new Map();
  const lin = h => { if (!cache.has(h)) cache.set(h, C(h)); return cache.get(h); };
  function bodenF(t, x, z) {
    const az = abs(z + 1);
    if (t === STADT) return az < 60 ? PLATZ : GRUEN;
    if (t === WALD) return az < 7 ? GRUEN : WGRUND;
    if (t === SEE && z < 0) return az < 8 ? GRUEN : SAND;
    if (t === LAND && az > 9) return lin(feld(x, z)[0]);
    return GRUEN;
  }

  // --- Gelände ---
  const ROWS = [2.5, 4, 5.5, 7.5, 10, 13, 17, 22, 28, 36, 46, 62, 63, 90, 130, 190, 280], NX = 94, DX = 5;
  const noiF = key => ({ key, grow: false, frag: { '#include <color_fragment>': `#include <color_fragment>
      { vec2 p = vLP.xz; vec4 a = texture2D(uNoi, p * 0.1), b = texture2D(uNoi, p * 0.7);
        diffuseColor.rgb *= (0.62 + 0.55 * a.r) * (0.72 + 0.55 * b.g);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.25, 1.12, 0.7), smoothstep(0.5, 0.8, a.g) * 0.5);
        float fu = p.y * 1.3, fw = fwidth(fu); diffuseColor.rgb *= 1.0 - vS.x * 0.35 * smoothstep(0.35, 0.65, abs(fract(fu) - 0.5) * 2.0) * (1.0 - smoothstep(0.25, 0.8, fw)); }` } });
  const terrM = patch(std({ roughness: 1, envMapIntensity: 0.7 }), noiF('T')), terr = [];
  for (const s of [-1, 1]) {
    const g = new T.BufferGeometry(), n = NX * ROWS.length, ix = [];
    for (const [a, k] of [['position', 3], ['normal', 3], ['color', 3], ['aS', 2]]) g.setAttribute(a, new T.BufferAttribute(new Float32Array(n * k), k).setUsage(T.DynamicDrawUsage));
    for (let j = 0; j < ROWS.length - 1; j++) for (let i = 0; i < NX - 1; i++) { const a = j * NX + i, b = a + 1, c = a + NX, d = c + 1; s > 0 ? ix.push(a, c, b, b, c, d) : ix.push(a, b, c, b, d, c); }
    g.setIndex(ix);
    const m = new T.Mesh(g, terrM); m.frustumCulled = false; m.receiveShadow = true; welt.add(m); terr.push({ s, g });
  }
  let terrO = null;
  function gelaende() {
    // Nur neue Spalten rechnen, der Rest wird verschoben (der Ursprung springt immer um 10 m = 2 Spalten)
    const sh = terrO === null ? NX : (org - terrO) / DX, neu = sh > 0 && sh < NX ? NX - sh : 0; terrO = org;
    if (sh === 0) return;
    for (const { s, g } of terr) {
      const at = g.attributes, P = at.position.array, N = at.normal.array, Co = at.color.array, A = at.aS.array;
      for (let j = 0; j < ROWS.length; j++) {
        const v0 = j * NX;
        if (neu) { for (let i = 0; i < neu; i++) P[(v0 + i) * 3 + 1] = P[(v0 + i + sh) * 3 + 1];
          for (const [a, k] of [[N, 3], [Co, 3], [A, 2]]) a.copyWithin(v0 * k, (v0 + sh) * k, (v0 + NX) * k); }
        for (let i = neu; i < NX; i++) {
          const v = v0 + i, rx = -140 + i * DX, x = org + rx, z = s > 0 ? ROWS[j] : -2 - ROWS[j], y = hoehe(x, z), e = 1.5;
          P[v * 3] = rx; P[v * 3 + 1] = y; P[v * 3 + 2] = z;
          const dx = (hoehe(x + e, z) - y) / e, dz = (hoehe(x, z + e) - y) / e, l = 1 / sqrt(dx * dx + dz * dz + 1);
          N[v * 3] = -dx * l; N[v * 3 + 1] = l; N[v * 3 + 2] = -dz * l;
          const w = gew(x), c = bodenF(w[0], x, z), d = w[2] ? bodenF(w[1], x, z) : c, gr = 0.92 + 0.13 * sin(ph(0.052, x) + z * 0.061) + 0.1 * sin(ph(0.023, x) - z * 0.11 + 2);
          for (let k = 0; k < 3; k++) Co[v * 3 + k] = mix(c[k], d[k], w[2]) * gr;
          A[v * 2] = w[0] === LAND && abs(z + 1) > 9 ? 1 : 0;
        }
      }
      for (const a in at) at[a].needsUpdate = true;
    }
  }
  // --- See ---
  const waterN = (() => {                              // Wellen als Normalen-Bild, aus dem Rauschen gerechnet
    const n = 256, s = noiT.image.data, d = new Uint8Array(n * n * 4), h = (x, y) => { const i = (mod(y, n) * n + mod(x, n)) * 4; return s[i] * 0.5 + s[i + 1] * 0.35 + s[i + 2] * 0.15; };
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = (h(x - 1, y) - h(x + 1, y)) / 10, b = (h(x, y - 1) - h(x, y + 1)) / 10, l = 1 / sqrt(a * a + b * b + 1), i = (y * n + x) * 4; d[i] = (a * l * 0.5 + 0.5) * 255; d[i + 1] = (b * l * 0.5 + 0.5) * 255; d[i + 2] = (l * 0.5 + 0.5) * 255; d[i + 3] = 255; }
    const t = new T.DataTexture(d, n, n, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
  })();
  const waterM = new T.MeshStandardMaterial({ color: new T.Color(0.012, 0.045, 0.06), roughness: 0.10, metalness: 0, normalMap: waterN, normalScale: new T.Vector2(0.16, 0.16), envMapIntensity: 1.25 });
  waterM.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `
      { vec3 w1 = texture2D(normalMap, vUv + uFx.y * vec2(0.006, 0.004)).xyz * 2.0 - 1.0, w2 = texture2D(normalMap, vUv * 2.7 - uFx.y * vec2(0.009, -0.011)).xyz * 2.0 - 1.0, w3 = texture2D(normalMap, vUv * 0.31 + uFx.y * 0.002).xyz * 2.0 - 1.0;
        vec2 w = (w1.xy + w2.xy * 0.7 + w3.xy) * normalScale; w /= 1.0 + length(vViewPosition) * 0.012; normal = normalize((viewMatrix * vec4(normalize(vec3(w.x, 1.0, w.y)), 0.0)).xyz); }`)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor = vec3(0.05);');
  };
  waterM.customProgramCacheKey = () => 'wasser';
  const wG = new T.PlaneGeometry(1, 1, 60, 1); wG.rotateX(-PI / 2);
  const waters = [0, 1].map(() => { const m = new T.Mesh(wG.clone(), waterM); m.frustumCulled = false; m.visible = false; welt.add(m); return m; });

  // --- Straße ---
  const TILE = 12, roadT = (() => {
    const w = 1024, h = 512, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
    x.fillStyle = '#57575c'; x.fillRect(0, 0, w, h); let s = 1; const R = () => hash(s++, 5);
    for (let i = 0; i < 5; i++) { x.fillStyle = 'rgba(20,20,24,' + (0.10 + R() * 0.12) + ')'; const px = R() * 700, py = 30 + R() * 380; x.fillRect(px, py, 90 + R() * 200, 36 + R() * 60); x.strokeStyle = 'rgba(10,10,12,0.4)'; x.lineWidth = 2; x.strokeRect(px, py, 90, 40); }
    for (const y of [0.13, 0.33, 0.62, 0.86]) { const g = x.createLinearGradient(0, h * (y - 0.07), 0, h * (y + 0.07)); g.addColorStop(0, 'rgba(12,12,15,0)'); g.addColorStop(0.5, 'rgba(12,12,15,0.3)'); g.addColorStop(1, 'rgba(12,12,15,0)'); x.fillStyle = g; x.fillRect(0, h * (y - 0.07), w, h * 0.14); }
    x.lineCap = 'round'; for (let i = 0; i < 8; i++) { x.strokeStyle = 'rgba(12,12,14,0.42)'; x.lineWidth = 0.7 + R() * 0.9; let a = R() * w, b = R() * h; x.beginPath(); x.moveTo(a, b); for (let q = 0; q < 16; q++) { a += 6 + R() * 12; b += (R() - 0.5) * 15; x.lineTo(a, b); } x.stroke(); }
    const lin = (px, py, pw, phh) => { x.fillStyle = '#e4e2da'; x.fillRect(px, py, pw, phh); x.fillStyle = 'rgba(70,70,74,0.5)'; for (let i = 0; i < pw * phh / 60; i++) x.fillRect(px + R() * pw, py + R() * phh, 1 + R() * 4, 1 + R() * 2); };
    lin(0, h / 2 - 5, w * 0.5, 10); lin(0, 20, w, 9); lin(0, h - 29, w, 9);
    x.fillStyle = '#34343a'; x.beginPath(); x.ellipse(800, 380, 28, 26, 0, 0, 2 * PI); x.fill(); x.strokeStyle = '#6d6d74'; x.lineWidth = 3; x.stroke(); x.lineWidth = 2; for (let i = -2; i < 3; i++) { x.beginPath(); x.moveTo(782, 380 + i * 8); x.lineTo(818, 380 + i * 8); x.stroke(); }
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = r.capabilities.getMaxAnisotropy(); t.encoding = T.sRGBEncoding; t.repeat.set(480 / TILE, 1); return t;
  })();
  const roadM = new T.MeshStandardMaterial({ map: roadT, roughness: 0.7, metalness: 0, envMapIntensity: 0.8 });
  roadM.onBeforeCompile = s => {
    s.uniforms.uNoi = { value: noiT };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vRP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRP = vec2(position.x + uFx.w, position.z);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vRP; uniform sampler2D uNoi; float rn;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        rn = texture2D(uNoi, vRP * 1.3).b; float rl = texture2D(uNoi, vRP * 0.1).r;
        diffuseColor.rgb *= (0.55 + 0.75 * rn) * (0.78 + 0.4 * rl);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = min(1.0, roughness * (0.95 + 0.4 * rn) * (0.95 + 0.2 * rl));')
      .replace('#include <normal_fragment_maps>', `{ float fa = 1.0 / (1.0 + length(vViewPosition) * 0.12);
        vec2 q = vRP * 1.3; float e = 0.004; vec2 gd = vec2(texture2D(uNoi, q + vec2(e, 0.0)).b - rn, texture2D(uNoi, q + vec2(0.0, e)).b - rn);
        normal = normalize(normal + (viewMatrix * vec4(-gd.x, 0.0, -gd.y, 0.0)).xyz * 0.9 * fa); }`);
  };
  roadM.customProgramCacheKey = () => 'strasse';
  const rG = new T.PlaneGeometry(480, 7, 120, 1); rG.rotateX(-PI / 2); rG.translate(100, 0, -1);
  const road = new T.Mesh(rG, roadM); road.frustumCulled = false; road.receiveShadow = true; scene.add(road);

  // --- Berge rundherum (Alpen mit Schnee) und Boden bis zum Horizont ---
  const berge = (() => {
    const vn = (x, y, s) => { const xi = floor(x), yi = floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), h = (a, b) => hash(a * 157 + b, s); return mix(mix(h(xi, yi), h(xi + 1, yi), u), mix(h(xi, yi + 1), h(xi + 1, yi + 1), u), v); };
    const NA = 420, RR = [420, 520, 640, 760, 860, 930, 990, 1050, 1110, 1170, 1230, 1290, 1350, 1410, 1470, 1540, 1620, 1720, 1850, 2000], b = [], c = [], ix = [];
    const col3 = [C(0x4c6a2e), C(0x2f4a28), C(0x6e7a4a), C(0x7a756e), C(0xf4f7fb)];
    RR.forEach((R, j) => { for (let i = 0; i < NA; i++) {
      const a = i / NA * 2 * PI, x = cos(a) * R, z = sin(a) * R;
      let rd = 0, am = 1, f = 0.0021; for (let o = 0; o < 5; o++) { rd += am * (1 - abs(vn(x * f + 9, z * f + 5, o + 200) * 2 - 1)); am *= 0.48; f *= 2.1; } rd = Math.pow(rd / 1.95, 1.7);
      const tal = 1 - 0.72 * exp(-Math.pow((((a + PI) % (2 * PI)) - PI - 0.02) / 0.40, 2)), hi = smooth(880, 1650, R), lo = smooth(420, 760, R);
      const y = -6 + lo * (16 + 60 * vn(x * 0.004, z * 0.004, 300)) * mix(0.6, 1, tal) + hi * rd * 560 * tal, n = vn(x * 0.012, z * 0.012, 310);
      const sl = y / 300 + (n - 0.5) * 0.35; let k = sl < 0.12 ? 0 : sl < 0.32 ? 1 : sl < 0.5 ? 2 : sl < 0.72 ? 3 : 4; if (k === 0 && n > 0.45) k = 1;
      b.push(x, y, z); c.push(...col3[k].map(v => v * (0.8 + 0.4 * n)));
      if (j < RR.length - 1) { const q = (i + 1) % NA, A = j * NA + i, B = j * NA + q, D = A + NA, E = B + NA; ix.push(A, B, D, B, E, D); }
    } });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(b, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals();
    const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, envMapIntensity: 0.7, side: T.DoubleSide });
    m.onBeforeCompile = s => { s.uniforms.uNoi = { value: noiT };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBP = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBP; uniform sampler2D uNoi;').replace('#include <fog_fragment>', SC.fog_fragment.replace('-fd * uFx.x', '-fd * uFx.x * 0.62')).replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= 0.55 + 0.9 * texture2D(uNoi, vBP.xz * 0.006 + vBP.y * 0.004).r * (0.6 + 0.7 * texture2D(uNoi, vBP.xz * 0.03).g);'); };
    m.customProgramCacheKey = () => 'berge';
    const o = new T.Mesh(g, m); o.frustumCulled = false; scene.add(o); return o;
  })();
  const fern = new T.Mesh(new T.CircleGeometry(600, 40), new T.MeshStandardMaterial({ color: new T.Color(...GRUEN.map(v => v * 0.7)), roughness: 1, envMapIntensity: 0.7 }));
  fern.rotation.x = -PI / 2; fern.position.y = -5; scene.add(fern);

  // --- Ortsschilder ---
  const NAMEN = ['WHEELINGEN', 'STOPPIEDORF', 'BURNOUTWIL', 'GASHAUSEN', 'ROLLERIKON', 'TURBOLIKON'];
  const schildT = NAMEN.map(n => { const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#f4f4f0'; x.fillRect(0, 0, 512, 256); x.fillStyle = '#1d4f9c'; x.fillRect(12, 12, 488, 232);
    x.fillStyle = '#ffffff'; x.textAlign = 'center'; x.font = '700 62px Arial, sans-serif'; x.fillText(n, 256, 130, 460); x.font = '700 34px Arial, sans-serif'; x.fillText('Kt. Vollgas', 256, 195); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t; });
  const tafel = new T.Mesh(new T.PlaneGeometry(1.7, 0.85), new T.MeshStandardMaterial({ map: schildT[0], roughness: 0.5 })); tafel.rotation.y = -PI / 2; tafel.visible = false; welt.add(tafel);

  // ---------------- Alles an seinen Platz stellen ----------------
  const LEAF = [0x6f9a3c, 0x5c8a34, 0x86a544, 0x4f7d35, 0x9aa83e, 0xb59a3a].map(C), FIR = [0x6d9a55, 0x5f8f58, 0x82a860].map(C), WANDS = [0xe9dcc0, 0xd9b48a, 0xc9cfc4, 0xe6c9b0, 0xd8d3c9, 0xb9c4cc, 0xe8d9a8, 0xc99a7a, 0xf0ece2].map(C), ZIEG = [0xa8583f, 0x8f4a38, 0xb87a55, 0x7a4a3c].map(C),
    DORFW = [0xf4eedd, 0xf0dcae, 0xe8c9a6, 0xf6f2ea, 0xdfe3d6, 0xf2d2c0].map(C), LACK = [0xb8201c, 0x1f4f9a, 0xe8e8ea, 0x1a1b1f, 0x8a9098, 0xd8a020, 0x2f6a4a, 0x5a6470, 0xc8ccd0, 0x3a2f5a].map(C);
  const pick = (a, h) => a[min(a.length - 1, floor(h * a.length))];
  let q = 2, lite = false;                               // Qualität (2 hoch, 1 mittel, 0 niedrig)
  const slots = (w, a, b, f) => { for (let n = Math.ceil((org + a) / w); n * w < org + b; n++) f(n, n * w); };
  const baum = (n, x, z, near) => { const h = hash(n, 41), k = h < 0.42 ? 'baum0' : h < 0.72 ? 'baum1' : h < 0.88 ? 'birke' : 'pappel'; put(k, x, hoch(x, z), z, h * 40, 0.8 + hash(n, 42) * 0.5, pick(LEAF, hash(n, 43) * hash(n, 44))); };
  function fuellen() {
    welt.position.x = 0;
    gelaende();
    const a = X0, b = X1;
    // Gehwege, Randstein, Parkstreifen, Zäune, Hecken (Stücke von 10 m)
    slots(10, a, b, (n, x) => {
      const t = typ(x + 5), m = x + 5, h = hash(n, 3);
      if (t === STADT) {
        put('parken', m, 0, -5.6); put('bord', m, 0, -6.72); put('gehweg', m, 0.02, -8.7, 0, 1, W1, 1, 3.8); put('bord', m, 0, 2.62); put('gehweg', m, 0.02, 5.6, 0, 1, W1, 1, 5.8);
        if (n % 9 === 4) put('zebra', m, 0, 0); if (h < 0.18) put('saeule', m, 0.15, -9.8); else if (h < 0.4) put('bank', m, 0.15, -10.1); if (h > 0.45 && h < 0.7) put('eimer', m + 2, 0.15, -7.4); if (h > 0.8) put('bank', m, 0.15, 7.9, PI);
      } else if (t === DORF) {
        put('bord', m, 0, -4.62); put('gehweg', m, 0.02, -5.6, 0, 1, W1, 1, 1.8); put('bord', m, 0, 2.62); put('gehweg', m, 0.02, 3.6, 0, 1, W1, 1, 1.8);
        const f = i => ['zaun', 'hecke', 'mauer', 'zaun'][floor(hash(n >> 1, i) * 4)]; if (hash(n, 6) < 0.8) put(f(7), m, 0, -7.1); if (hash(n, 9) < 0.8) put(f(8), m, 0, 5.4);
        if (n % 14 === 6) put('zebra', m, 0, 0);
      } else if (t === LAND) { if (hash(n >> 3, 5) < 0.5) put('weidezaun', m, hoch(m, -9.3), -9.3); if (hash(n >> 3, 15) < 0.35) put('weidezaun', m, hoch(m, 7.6), 7.6); if (hash(n >> 2, 16) < 0.2) put('hecke', m, hoch(m, -10.6), -10.6, 0, 1, W1, 1.4, 1.6); }
      else if (t === SEE) { put('planke', m, 0, -5.5); if (h < 0.4) put('fels', m, hoch(m, -11.5) + 0.1, -11.5, h * 20, 1 + h * 2); }
      else if (hash(n >> 4, 5) < 0.4) put('planke', m, 0, 3.6, PI);
    });
    // Häuser
    slots(14.02, a - 10, b, (n, x) => {
      if (typ(x) !== STADT || typ(x + 14) !== STADT) return;
      for (const s of [-1, 1]) {
        const h = hash(n * 2 + (s > 0 ? 1 : 0), 21), c = hash(n * 2 + (s > 0 ? 1 : 0), 22), z = s < 0 ? -16.4 : 14.4, ry = s < 0 ? 0 : PI, X = x + 7;
        if (h < 0.09) { for (let i = 0; i < 4; i++) baum(n * 9 + i, X - 5 + i * 3.4, s < 0 ? -13 - (i % 2) * 5 : 11 + (i % 2) * 5); put('hecke', X, 0.1, s < 0 ? -10.9 : 9, 0, 1.3); continue; }
        if (h < 0.24) put('buero', X, 0, z, ry, 1, pick([[0.9, 0.92, 0.95], [0.55, 0.57, 0.6], [1, 0.95, 0.85]], c)); else if (h < 0.4) put('wohn', X, 0, z, ry, 1, pick([[0.9, 0.9, 0.88], [0.85, 0.75, 0.6], [0.6, 0.65, 0.7]], c));
        else if (h < 0.54) put('loft', X, 0, z, ry, 1, pick(ZIEG, c)); else if (h < 0.7) put('alt1', X, 0, z, ry, 1, pick(ZIEG, c)); else put(h < 0.85 ? 'alt0' : 'alt2', X, 0, z, ry, 1, pick(WANDS, c), 0.94 + c * 0.14);
      }
    });
    slots(27, a, b, (n, x) => { if (typ(x) === STADT && typ(x + 20) === STADT && typ(x - 14) === STADT) for (const s of [-1, 1]) for (const z of [42, 74]) { const h = hash(n * 4 + s + z, 31); if (h < 0.7) put(h < 0.3 ? 'turm1' : 'turm0', x + 13 + h * 6, 0, s * z, 0, 1, pick([[1, 1, 1], [0.8, 0.85, 0.95], [1, 0.9, 0.8], [0.6, 0.65, 0.72]], hash(n, 32)), 0.55 + 0.7 * hash(n + s, 33)); } });
    slots(17, a - 10, b, (n, x) => {
      if (typ(x) !== DORF || typ(x + 17) !== DORF) return;
      const mitte = abs(mod(x, LEN) - LEN / 2) < 17;
      for (const s of [-1, 1]) {
        const i = n * 2 + (s > 0 ? 1 : 0), h = hash(i, 24), c = hash(i, 25), zo = 14.2 + hash(i, 26) * 2.5, z = s < 0 ? -zo - 1.5 : zo, X = x + 8.5, ry = (s < 0 ? 0 : PI) + (c - 0.5) * 0.12;
        if (mitte && s < 0) { if (n % 2) put('kirche', X, 0, -27, 0); continue; }
        put(h < 0.3 ? 'fach' : h < 0.52 ? 'haus0' : h < 0.72 ? 'haus1' : h < 0.9 ? 'chalet' : 'scheune', X, 0, z, ry, 1, pick(DORFW, c));
        if (c > 0.35) baum(i + 900, X + 8, s * (11.5 + h * 3)); if (c < 0.6) put('busch', X - 5, 0, s < 0 ? -9.3 : 8, h * 9, 1, pick(LEAF, c)); put('busch', X + 4, 0, s < 0 ? -9 : 7.6, c * 9, 0.8, pick(LEAF, h));
        if (hash(i, 27) < 0.75) { const j = hash(i, 28); put(j < 0.4 ? 'haus0' : j < 0.7 ? 'fach' : j < 0.85 ? 'chalet' : 'scheune', X + 6, hoch(X + 6, s * 36), s * 36, j * 7, 1, pick(DORFW, j)); }
        baum(i + 1300, X + 2, s * (26 + h * 6)); baum(i + 1700, X - 6, s * (48 + c * 20));
      }
    });
    // Laternen, Straßenbäume, geparkte Autos
    slots(28, a, b, (n, x) => { const t = typ(x); if (t === STADT) { put('laterne', x, 0.15, -7.1); put('laterne', x + 14, 0.15, 5.9, PI); } if (t === DORF) { put('laterne2', x, 0.15, -6.3); put('laterne2', x + 14, 0.15, 4.3); } });
    slots(14, a, b, (n, x) => { if (typ(x) === STADT && hash(n, 44) < 0.75) { put(hash(n >> 4, 45) < 0.5 ? 'baum0' : 'birke', x + 7, 0.1, -7.6, n, 0.9 + hash(n, 46) * 0.25, pick(LEAF, hash(n, 47))); if (n % 2) put('baum0', x + 1, 0.1, 6.9, n, 0.85, pick(LEAF, hash(n, 48))); } });
    slots(6.4, a, b, (n, x) => { const t = typ(x), h = hash(n, 51); if (t === STADT && h < 0.6 && mod(floor(x / 10), 9) !== 4) put('auto' + floor(hash(n, 52) * 4), x + 3, 0, -5.65, hash(n, 53) < 0.85 ? PI : 0, 1, pick(LACK, hash(n, 54))); });
    // Landstraße: Felder, Heuballen, Kühe, Bäume, Strommasten, Leitpfosten
    slots(25, a, b, (n, x) => { const t = typ(x); if (t === LAND || t === WALD || t === SEE) { if (t !== SEE) put('pfosten', x, 0, -5.1); put('pfosten', x, 0, 3.7); } });
    slots(40, a - 40, b, (n, x) => { if (typ(x) === LAND && typ(x + 40) === LAND) put('mast', x, hoch(x, 11.5), 11.5); });
    slots(12, a, b, (n, x) => {
      const t = typ(x);
      if (t === LAND) for (const s of [-1, 1]) {
        const i = n * 2 + (s > 0 ? 1 : 0), h = hash(i, 61), z = s * (14 + hash(i, 62) * 42), f = feld(x, z)[1];
        if (h < 0.10) baum(i, x, z); if (h > 0.86) baum(i, x + 3, s * (62 + 0.5)); if (h > 0.4 && h < 0.62) { baum(i + 5, x, s * 63); put('busch', x + 5, hoch(x + 5, s * 62), s * 62, h, 1.8, pick(LEAF, h)); }
        if (f === 1 && h > 0.62 && h < 0.72) put('ballen', x, hoch(x, z) + 0.05, z, h * 30); if (f === 0 && h > 0.72 && h < 0.86) for (let k = 0; k < 2; k++) { const X = x + k * 4, Z = z + k * 3; put('kuh', X, hoch(X, Z), Z, h * 60 + k * 2); }
        if (hash(n >> 5, 64) < 0.4 && s < 0 && n % 1 === 0) put('pappel', x, hoch(x, -8), -8, n, 0.8, LEAF[3]);
        if (h > 0.97) { put('scheune', x, hoch(x, s * 48), s * 48, h * 90); put('chalet', x + 18, hoch(x + 18, s * 46), s * 46, s < 0 ? 0 : PI); }
      }
      if (t === SEE) { const h = hash(n, 65), z = 11 + h * 40; baum(n, x, z); baum(n + 777, x + 5, 10 + hash(n, 66) * 14); if (h < 0.16) put('chalet', x, hoch(x, 24), 24, PI, 1, W1); if (h > 0.6) put('busch', x + 2, hoch(x + 2, -8.2), -8.2, h * 9, 0.9, pick(LEAF, h)); }
    });
    slots(4.2, a, b, (n, x) => {                          // Wald
      const g = typ(x) === WALD, rel = x - org;
      if (!g && !(typ(x + 24) === WALD || typ(x - 24) === WALD)) return;
      for (const s of [-1, 1]) for (let k = 0; k < (q ? 5 : 3); k++) {
        const i = n * 16 + k * 2 + (s > 0 ? 1 : 0), h = hash(i, 71), z = s * (8.2 + k * (4.5 + k * 1.2) + hash(i, 72) * 3.5) - (s < 0 ? 1.5 : 0), X = x + hash(i, 73) * 4;
        if (h < 0.12 || (!g && h < 0.6) || (rel > 170 && k > 2 && n % 2)) continue;
        if (h < 0.62) put('tanne', X, hoch(X, z), z, h * 50, 0.75 + hash(i, 74) * 0.75, pick(FIR, hash(i, 75))); else baum(i, X, z);
      }
      if (g && rel < 90) for (const s of [-1, 1]) { const h = hash(n * 2 + s, 76), z = s * (6.5 + h * 3) - (s < 0 ? 1 : 0); put(h < 0.75 ? 'busch' : 'fels', x, hoch(x, z), z, h * 50, 0.4 + h * 0.6, h < 0.75 ? pick(LEAF, h) : W1); }
    });
    // Gras am Rand und Getreide auf den Feldern (nur in der Nähe)
    if (q) {
      const gc = GRUEN.map(v => v * 1.55);
      slots(q > 1 ? 0.5 : 1, max(a, -30), 42, (n, x) => {
        const t = typ(x); if (t === STADT) return;
        for (let k = 0; k < 6; k++) { const h = hash(n * 6 + k, 81), s = k & 1 ? 1 : -1, w = k < 2 ? 1.2 : 5, z = s < 0 ? (t === DORF ? -7.4 : -4.75) - h * w : (t === DORF ? 5.7 : 2.75) + h * w; if (t === LAND && abs(z + 1) > 9) continue; const l = 0.7 + hash(n, k) * 0.7; put('gras', x + h, hoch(x, z), z, h * 40, 0.7 + h * 0.6, [gc[0] * l, gc[1] * l, gc[2] * l], (0.6 + hash(n + k, 82) * 0.9)); }
      });
      slots(1.9, max(a, -20), q > 1 ? 80 : 45, (n, x) => { if (typ(x) !== LAND) return; for (const s of [-1, 1]) for (let k = 0; k < 7; k++) { const z = s * (9.6 + k * 1.75) - (s < 0 ? 1.2 : 0), f = feld(x, z)[1]; if (f) { const l = 0.85 + 0.3 * hash(n, k); put('korn', x, hoch(x, z), z, 0, 1, f === 1 ? [1.5 * l, 1.02 * l, 0.42 * l] : [1.5 * l, 1.4 * l, 0.18 * l], 1.1); } } });
    }
    // See, Boote, Schilder, Windräder
    let w = 0; for (const m of waters) m.visible = false; tafel.visible = false;
    for (let i = regI(org - 150); i <= regI(org + 320); i++) {
      const s = i * LEN, t = regT(i);
      if (t === SEE && w < 2) { const m = waters[w++], xa = max(s - 24, org - 150), xb = min(s + LEN + 24, org + 332); m.visible = xb > xa; m.scale.set(xb - xa, 1, 700); m.position.set((xa + xb) / 2 - org, -1.15, -358);
        const uv = m.geometry.attributes.uv, po = m.geometry.attributes.position; for (let v = 0; v < uv.count; v++) uv.setXY(v, mod(xa, 520) / 26 + (po.getX(v) + 0.5) * (xb - xa) / 26, po.getZ(v) * 700 / 26); uv.needsUpdate = true;
        for (let k = 0; k < 6; k++) put('segel', s + 60 + k * 95, -1.1, -45 - hash(i * 7 + k, 91) * 110, hash(i + k, 92) * 6, 1.2); }
      if (t === DORF) { put('schild', s + 4, 0, 4.0); if (s + 4 > org - 20 && s < org + 200) { tafel.visible = true; tafel.position.set(s + 3.95 - org, 1.9, 4.0); tafel.material.map = schildT[mod(i, 6)]; } put('tempo', s + 20, 0, 3.8); }
      if (t === STADT) put('tempo', s + 3, 0.1, 3.8);
    }
    rot.length = 0;
    slots(150, a, b, (n, x) => { if (typ(x) === LAND && hash(n, 95) < 0.8) { const z = -150 - hash(n, 96) * 70, y = hoch(x, z); put('wturm', x, y, z, 0.6); rot.push([x, y + 80, z, hash(n, 97) * 6]); } });
    for (const k in pools) pools[k].end();
  }
  const rot = [], rotor = [0, 1, 2, 3].map(() => { const m = new T.Mesh(M.wrotor.S, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, side: T.DoubleSide })); m.visible = false; m.frustumCulled = false; scene.add(m); return m; });
  const verkehr = [0, 1, 2, 3].map(i => new Pool('auto' + i, true, scene));

  // ---------------- Film-Effekte: Leuchten, Sonnenstrahlen, Linsenflecken, Farben ----------------
  const qS = new T.Scene(), qC = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), qM = new T.Mesh(new T.PlaneGeometry(2, 2)); qM.frustumCulled = false; qS.add(qM);
  const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const pass = (f, u) => new T.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 vUv;\n' + f, uniforms: u, depthTest: false, depthWrite: false, fog: false });
  const V2 = () => ({ value: new T.Vector2() });
  const P1 = pass(`uniform sampler2D t; uniform vec2 px; void main(){ vec3 c = vec3(0.0); for (int i = 0; i < 4; i++) { vec2 o = vec2(i < 2 ? -1.0 : 1.0, (i == 0 || i == 2) ? -1.0 : 1.0); vec3 s = min(texture2D(t, vUv + o * px).rgb, vec3(30.0)); float l = max(s.r, max(s.g, s.b)); c += s * smoothstep(1.0, 2.6, l) / (1.0 + l * 0.05); } gl_FragColor = vec4(c * 0.25, 1.0); }`, { t: { value: null }, px: V2() });
  const P2 = pass(`uniform sampler2D t; uniform vec2 px; void main(){ vec3 c = texture2D(t, vUv).rgb * 4.0; c += texture2D(t, vUv + px).rgb + texture2D(t, vUv - px).rgb + texture2D(t, vUv + vec2(px.x, -px.y)).rgb + texture2D(t, vUv + vec2(-px.x, px.y)).rgb; gl_FragColor = vec4(c / 8.0, 1.0); }`, { t: { value: null }, px: V2() });
  const P3 = pass(`uniform sampler2D t, b; uniform vec2 px; void main(){ vec3 c = texture2D(t, vUv + vec2(px.x * 2.0, 0.0)).rgb + texture2D(t, vUv - vec2(px.x * 2.0, 0.0)).rgb + texture2D(t, vUv + vec2(0.0, px.y * 2.0)).rgb + texture2D(t, vUv - vec2(0.0, px.y * 2.0)).rgb; c += 2.0 * (texture2D(t, vUv + px).rgb + texture2D(t, vUv - px).rgb + texture2D(t, vUv + vec2(px.x, -px.y)).rgb + texture2D(t, vUv + vec2(-px.x, px.y)).rgb); gl_FragColor = vec4(c / 12.0 + texture2D(b, vUv).rgb, 1.0); }`, { t: { value: null }, b: { value: null }, px: V2() });
  const P4 = pass(`uniform sampler2D t; uniform vec2 s; uniform float len; void main(){ vec2 d = (s - vUv) * len / 10.0, p = vUv; vec3 c = vec3(0.0); float w = 1.0, n = 0.0; for (int i = 0; i < 10; i++) { c += texture2D(t, p).rgb * w; n += w; w *= 0.93; p += d; } gl_FragColor = vec4(c / n, 1.0); }`, { t: { value: null }, s: V2(), len: { value: 1 } });
  const PF = pass(`uniform sampler2D t, b, g; uniform vec2 sun, res; uniform float vis, ev, asp, sp, tm; uniform vec3 sc;
    vec3 aces(vec3 c) { c = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777) * c; vec3 a = c * (c + 0.0245786) - 0.000090537, d = c * (0.983729 * c + 0.4329510) + 0.238081; c = a / d;
      return clamp(mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602) * c, 0.0, 1.0); }
    float ring(vec2 p, vec2 c, float r, float w) { float d = length((p - c) * vec2(asp, 1.0)); return smoothstep(r, r - w, d) * (0.35 + 0.65 * smoothstep(r - w * 3.0, r, d)); }
    void main(){
      vec2 m = vUv - vec2(0.5, 0.55); vec3 c = texture2D(t, vUv).rgb;
      if (sp > 0.01) { float k = smoothstep(0.18, 0.75, length(m)) * sp * 0.05; vec3 s = c; for (int i = 1; i < 6; i++) s += texture2D(t, vUv - m * k * float(i) / 5.0).rgb; c = s / 6.0; }   // Tempo-Unschärfe am Rand
      c = min(c, vec3(40.0));
      c += texture2D(b, vUv).rgb * 0.045 + texture2D(g, vUv).rgb * 0.20;
      if (vis > 0.0) {                                                         // Linsenflecken gegenüber der Sonne
        float v = vis * clamp(dot(texture2D(b, sun).rgb, vec3(0.05)), 0.0, 1.0); vec2 a = vec2(0.5) - sun;
        c += v * sc * (vec3(0.03, 0.022, 0.05) * ring(vUv, sun + a * 1.45, 0.07, 0.03) + vec3(0.02, 0.045, 0.03) * ring(vUv, sun + a * 1.75, 0.035, 0.015) + vec3(0.05, 0.025, 0.012) * ring(vUv, sun + a * 2.3, 0.13, 0.05) + vec3(0.018, 0.024, 0.045) * ring(vUv, sun + a * 0.7, 0.025, 0.01));
        vec2 e = (vUv - sun) * vec2(asp, 1.0); c += v * sc * vec3(0.10, 0.075, 0.05) * exp(-abs(e.y) * 160.0) * exp(-abs(e.x) * 2.6);
      }
      c = aces(c * ev * 1.12);
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(vec3(l), c, 1.13);
      c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c));
      c = mix(c, c * c * (3.0 - 2.0 * c), 0.18);
      c *= 1.0 - 0.30 * smoothstep(0.45, 0.95, length(m * vec2(1.0, 0.9)) * 1.15);
      c += (fract(sin(dot(gl_FragCoord.xy + tm, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 160.0;
      gl_FragColor = vec4(c, 1.0); }`, { t: { value: null }, b: { value: null }, g: { value: null }, sun: V2(), res: V2(), vis: { value: 0 }, ev: { value: 1 }, asp: { value: 2 }, sp: { value: 0 }, tm: { value: 0 }, sc: { value: U.uSunC } });
  const gl2 = r.capabilities.isWebGL2, hdr = gl2 && !!(r.extensions.get('EXT_color_buffer_float') || r.extensions.get('EXT_color_buffer_half_float'));
  let main = null, D = [], ray = [], VW = 1, VH = 1;
  const opt = { minFilter: T.LinearFilter, magFilter: T.LinearFilter, format: T.RGBAFormat, type: hdr ? T.HalfFloatType : T.UnsignedByteType, generateMipmaps: false };
  function resize(w, h) {
    VW = w; VH = h;
    const pr = min(window.devicePixelRatio || 1, [0.8, 1.15, 1.6][q]) * (w * h > 1.3e6 ? 0.75 : 1), pw = max(8, floor(w * pr)), phh = max(8, floor(h * pr));
    r.setPixelRatio(1); r.setSize(pw, phh, false);
    for (const t of [main, ...D, ...ray]) if (t) t.dispose();
    const o = Object.assign({ stencilBuffer: true }, opt);
    if (gl2 && q) { main = new T.WebGLMultisampleRenderTarget(pw, phh, o); main.samples = 4; } else main = new T.WebGLRenderTarget(pw, phh, o);
    D = []; for (let i = 0; i < 6; i++) D.push(new T.WebGLRenderTarget(max(2, pw >> (i + 1)), max(2, phh >> (i + 1)), Object.assign({ depthBuffer: false }, opt)));
    D.up = []; for (let i = 0; i < 5; i++) { const t = new T.WebGLRenderTarget(D[i].width, D[i].height, Object.assign({ depthBuffer: false }, opt)); D.up.push(t); }
    ray = [0, 1].map(() => new T.WebGLRenderTarget(max(2, pw >> 2), max(2, phh >> 2), Object.assign({ depthBuffer: false }, opt)));
    ray.push(...D.up);
    PF.uniforms.asp.value = w / h;
  }
  function draw(m, to) { qM.material = m; r.setRenderTarget(to); r.render(qS, qC); }
  const sv = new T.Vector3();
  function render(cam, speed) {
    r.setRenderTarget(main); r.render(scene, cam);
    P1.uniforms.t.value = main.texture; P1.uniforms.px.value.set(0.5 / main.width, 0.5 / main.height); draw(P1, D[0]);
    for (let i = 1; i < 6; i++) { P2.uniforms.t.value = D[i - 1].texture; P2.uniforms.px.value.set(1 / D[i - 1].width, 1 / D[i - 1].height); draw(P2, D[i]); }
    let last = D[5];
    for (let i = 4; i >= 0; i--) { P3.uniforms.t.value = last.texture; P3.uniforms.b.value = D[i].texture; P3.uniforms.px.value.set(0.5 / last.width, 0.5 / last.height); draw(P3, D.up[i]); last = D.up[i]; }
    // Sonne auf dem Bildschirm?
    sv.set(U.uSunD.x, U.uSunD.y, U.uSunD.z).multiplyScalar(100).add(cam.position); const front = sv.clone().applyMatrix4(cam.matrixWorldInverse).z < 0; sv.project(cam);
    const sx = sv.x * 0.5 + 0.5, sy = sv.y * 0.5 + 0.5, vis = front ? smooth(0.45, 0, max(0, -sx, sx - 1, -sy, sy - 1)) : 0;
    PF.uniforms.sun.value.set(sx, sy); PF.uniforms.vis.value = vis;
    if (vis > 0 && q) {
      P4.uniforms.s.value.set(sx, sy); P4.uniforms.t.value = D[1].texture; P4.uniforms.len.value = 0.75; draw(P4, ray[0]);
      P4.uniforms.t.value = ray[0].texture; P4.uniforms.len.value = 0.12; draw(P4, ray[1]);
      PF.uniforms.g.value = ray[1].texture;
    } else { r.setRenderTarget(ray[1]); r.clear(); PF.uniforms.g.value = ray[1].texture; }
    PF.uniforms.t.value = main.texture; PF.uniforms.b.value = last.texture; PF.uniforms.ev.value = exposure; PF.uniforms.sp.value = q > 1 ? speed : 0; PF.uniforms.tm.value = floor(U.uFx.y * 30) % 97;
    draw(PF, null);
  }

  // ---------------- Qualität: läuft das Handy zu langsam, wird das Bild einfacher ----------------
  let slowT = 0, slowN = 0, slowK = 0;     // erst nach 2 langsamen Messungen hintereinander
  function setQ(n) {
    q = n; const s = [1024, 1536, 2048][q]; sun.shadow.mapSize.set(s, s); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    const e = SH = [18, 24, 27][q]; Object.assign(sun.shadow.camera, { left: -e, right: e, top: e, bottom: -e, near: 1, far: 160 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.035;
    lastC = null; resize(VW, VH);
  }
  let SH = 27, lastC = null, lastM = null, yaw = 0, tag = 0.10, auto = true;

  // ---------------- ein Bild: Strecke dm (m), Tempo v (m/s), dt ----------------
  function update(dm, dt, rx, time, menu, cam) {
    if (auto && dt < 0.25) { slowT += dt; slowN++; if (slowT > 2.5) { slowK = slowN / slowT < 34 ? slowK + 1 : 0; if (slowK > 1 && q > 0) { setQ(q - 1); slowK = 0; } slowT = 0; slowN = 0; } }
    tag = (tag + dt / 210) % 1;                                              // ein "Tag" dauert 3,5 Minuten
    const p = Math.pow(0.5 - 0.5 * cos(tag * 2 * PI), 1.3); setSun(p); setEnv(p);
    U.uFx.y = time; U.uFx.w = mod(dm, 10); sky.uT.value = time + dm * 0.01; sky.uCov.value = 0.565 + 0.05 * sin(tag * 4 * PI + 1);
    // Kurven und Kuppen (die Berge drehen sich passend mit)
    U.uBend.x = 1.9e-4 * sin(ph(0.0037, dm)) + 0.7e-4 * sin(ph(0.0091, dm)); U.uBend.y = 3.2e-5 * sin(ph(0.0052, dm) + 1) - 1.2e-5;
    yaw = -(2 * 1.9e-4 / 0.0037 * cos(ph(0.0037, dm)) + 2 * 0.7e-4 / 0.0091 * cos(ph(0.0091, dm)));
    berge.rotation.y = yaw * 0.8; berge.position.set(cam.position.x, 0, 0); fern.position.x = cam.position.x;
    const c = floor(dm / 10);
    if (c !== lastC || menu !== lastM) { lastC = c; lastM = menu; org = c * 10; U.uOrg.x = org % 9000; X0 = menu ? -120 : -16; fuellen(); }
    welt.position.x = org - dm; roadT.offset.x = mod(dm - 140, TILE) / TILE;
    // Windräder und Gegenverkehr
    rotor.forEach((m, i) => { const w = rot[i]; m.visible = !!w && w[0] - dm < 290; if (w) { m.position.set(w[0] - dm - 1.5, w[1], w[2] + 4); m.rotation.set(0, 0.6, time * 1.3 + w[3], 'YXZ'); } });
    for (let i = 0; i < 6; i++) { const x = mod(i * 58 + hash(i, 5) * 20 - dm - time * 14, 350) - 40; verkehr[floor(hash(i, 101) * 4)].a.push([x, 0, -2.75, PI, 1, LACK[(i * 3 + 1) % 10]]); }
    for (const v of verkehr) v.end();
    // Sonne: Schatten am Raster einrasten, damit die Kanten nicht flimmern
    const d = new T.Vector3(U.uSunD.x, U.uSunD.y, U.uSunD.z), m = max(U.uSunC.x, U.uSunC.y, U.uSunC.z), tx = 2 * SH / sun.shadow.mapSize.x;
    sun.color.setRGB(U.uSunC.x / m, U.uSunC.y / m, U.uSunC.z / m); sun.intensity = m;
    const ax = new T.Vector3().crossVectors(new T.Vector3(0, 1, 0), d).normalize(), ay = new T.Vector3().crossVectors(d, ax), mid = new T.Vector3(rx + (menu ? 0 : SH * 0.52), 0, -1), w0 = new T.Vector3(-mod(dm, 4096), 0, 0).sub(mid);
    const ex = mod(w0.dot(ax), tx), ey = mod(w0.dot(ay), tx); mid.addScaledVector(ax, ex).addScaledVector(ay, ey);
    sun.target.position.copy(mid); sun.position.copy(mid).addScaledVector(d, 80); sun.target.updateMatrixWorld();
  }
  setSun(0.1); setEnv(0.1);
  return { update, render, resize, setQ, U, hoehe: (x, z) => hoehe(x, z), LEN, typ, Bau, MAT, noiT,
    get q() { return q; }, set auto(v) { auto = v; }, set tag(v) { tag = v; }, get tag() { return tag; }, get tris() { return r.info.render; } };
};
