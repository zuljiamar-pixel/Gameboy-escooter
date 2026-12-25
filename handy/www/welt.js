// ==================================================================
// DIE 3D-WELT, Teil 1 (Motor): Fotos laden, Himmel, Licht, Schatten und Film-Effekte.
// Die Gegenden selbst (Miami) stehen in miami.js, die Bilder und Modelle in foto_*.js.
// Einheiten: Meter. x = Fahrtrichtung, y = oben, z = rechts vom Fahrer. Der Scooter fährt bei z = 0,
// die Straße geht von z = -4.5 bis 2.5.
// ==================================================================
window.makeWelt = function (T, r, scene) {
  'use strict';
  const { sin, cos, min, max, floor, sqrt, abs, exp, PI } = Math, gl = r.getContext(), F = window.FOTO;
  if (!r.capabilities.isWebGL2 || !F || !F.himmel) throw new Error('3D braucht WebGL 2 und die Foto-Dateien');
  if (!r.extensions.get('EXT_color_buffer_float') && !r.extensions.get('EXT_color_buffer_half_float')) throw new Error('3D braucht HDR-Bilder');
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t, mod = (a, b) => ((a % b) + b) % b;
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  function hash(n, k) {
    let x = Math.imul(n | 0, 374761393) + Math.imul(k | 0, 668265263);
    x = Math.imul(x ^ (x >>> 13), 1274126177); x ^= x >>> 16;
    return (x >>> 0) / 4294967296;
  }
  const C = h => { const c = new T.Color(h).convertSRGBToLinear(); return [c.r, c.g, c.b]; };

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
    const A = make(4, 6, 11), B = make(16, 4, 31), D = make(64, 2, 51), E = make(8, 5, 71), d = new Uint8Array(n * n * 4);
    for (let i = 0; i < n * n; i++) { d[i * 4] = A[i] * 255; d[i * 4 + 1] = B[i] * 255; d[i * 4 + 2] = D[i] * 255; d[i * 4 + 3] = E[i] * 255; }
    const t = new T.DataTexture(d, n, n, T.RGBAFormat);
    t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter;
    t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
    return t;
  }
  const noiT = noiseTex(256);

  // ---------------- gemeinsame Werte für alle Shader (ein Objekt pro Wert, alle Materialien teilen es) ----------------
  const U = {
    uBend: { x: 0, y: 0, z: 14 },                 // Kurve und Kuppe der Straße, ab welcher Entfernung
    uFx: { x: 0.0011, y: 0, z: 0, w: 0 },         // Dunst, Zeit, Lichter an (0-1), Nässe (0-1)
    uOrg: { x: 0, y: 8, z: 0.012, w: 2 },         // Strecke modulo 120 m (damit Fotos beim Fahren liegen bleiben), Dunst ab, Dunst-Höhe, Qualität
    uSunD: { x: 1, y: 0.2, z: 0 }, uSunV: { x: 0, y: 0, z: -1 }, uSunC: { x: 1, y: 1, z: 1 }, uFogS: { x: 0, y: 0, z: 0 },
    uSchO: { x: 0, y: 0, z: 0.001, w: 0.001 },    // Schatten: Strecke seit dem letzten Zeichnen (nah, fern), Weichheit (nah, fern)
    uLamp: { x: 30, y: 0, z: 7, w: 4 }, uLampC: { x: 0, y: 0, z: 0 },            // Straßenlampen: Abstand, Versatz, Höhe, Seite; Farbe
    uSchein: { x: 0, y: 1, z: 0, w: 0 }, uScheinD: { x: 1, y: 0, z: 0 },          // Scheinwerfer vom Scooter
  };
  const G = {}; for (const k in U) G[k] = { value: U[k] }; G.uIns = { value: 0 };                    // uIns: Ursprung der Instanzen (für Zufall, der liegen bleibt)
  const roh = (tx, K) => { const t = new (K || T.DataTexture2DArray)(); t.version = 0; const p = r.properties.get(t); p.__webglTexture = tx; p.__webglInit = true; return t; };      // GL-Textur für three.js verpacken
  G.uRau = { value: noiT }; G.uSH = { value: new Float32Array(27) }; G.uFog = { value: new Float32Array(15) };
  G.uEnv = { value: null }; G.uSch1 = { value: null }; G.uSch2 = { value: null }; G.uSchM1 = { value: null }; G.uSchM2 = { value: null };
  const SC = T.ShaderChunk;
  SC.common = `precision highp sampler2DShadow; precision highp samplerCube; precision highp sampler2DArray;
    uniform vec3 uBend; uniform vec4 uFx; uniform vec4 uOrg; uniform vec3 uSunD; uniform vec3 uSunV; uniform vec3 uSunC; uniform vec3 uFogS; uniform vec4 uSchO; uniform vec4 uLamp; uniform vec3 uLampC; uniform vec4 uSchein; uniform vec3 uScheinD; uniform float uIns;
    uniform highp sampler2D uRau; uniform vec3 uSH[9]; uniform vec3 uFog[5]; uniform samplerCube uEnv; uniform sampler2DShadow uSch1; uniform sampler2DShadow uSch2; uniform mat4 uSchM1; uniform mat4 uSchM2;
    varying highp vec3 vWP;                                                     // Ort in der Welt (ohne Kurve)
    vec3 dunstF(vec3 d) { vec2 h = normalize(d.xz + 1e-5); vec3 c = uFog[0] + uFog[1] * h.x + uFog[2] * h.y + uFog[3] * (h.x * h.x - h.y * h.y) + uFog[4] * (2.0 * h.x * h.y); return c * c + uFogS * pow(max(dot(d, uSunD), 0.0), 8.0); }
    float dunstA(vec3 q) { return 1.0 - exp(-max(length(q) - uOrg.y, 0.0) * uFx.x * (0.3 + 0.7 * exp(-max(cameraPosition.y + q.y * 0.5, 0.0) * uOrg.z))); }
    ` + SC.common;
  SC.project_vertex = `
    #define WP_DA
    vec4 mvPosition = vec4( transformed, 1.0 );
    #ifdef USE_INSTANCING
      mvPosition = instanceMatrix * mvPosition;
    #endif
    vWP = (modelMatrix * mvPosition).xyz;
    { float bd = clamp(vWP.x - uBend.z, 0.0, 700.0);                              // im Schatten-Durchgang ist viewMatrix leer, dort bleibt es gerade
      mvPosition = modelViewMatrix * mvPosition + vec4((viewMatrix * vec4(0.0, uBend.y * bd * bd, uBend.x * bd * bd, 0.0)).xyz, 0.0); }
    gl_Position = projectionMatrix * mvPosition;`;
  SC.worldpos_vertex = SC.shadowmap_pars_vertex = SC.shadowmap_vertex = SC.shadowmap_pars_fragment = SC.shadowmask_pars_fragment = '';
  SC.fog_pars_vertex = SC.fog_pars_fragment = '';
  SC.fog_vertex = '#ifndef WP_DA\n vWP = cameraPosition + (vec4(mvPosition.xyz, 0.0) * viewMatrix).xyz;\n#endif';
  SC.fog_fragment = '#ifdef USE_FOG\n { vec3 fq = vWP - cameraPosition; if (dot(fq, fq) > 1e-6) gl_FragColor.rgb = mix(gl_FragColor.rgb, dunstF(normalize(fq)), dunstA(fq)); }\n#endif';
  SC.welt_licht = `
    vec3 shE(vec3 n) { return max(uSH[0] * 0.282095 + uSH[1] * (0.488603 * n.y) + uSH[2] * (0.488603 * n.z) + uSH[3] * (0.488603 * n.x) + uSH[4] * (1.092548 * n.x * n.y) + uSH[5] * (1.092548 * n.y * n.z)
      + uSH[6] * (0.315392 * (3.0 * n.z * n.z - 1.0)) + uSH[7] * (1.092548 * n.x * n.z) + uSH[8] * (0.546274 * (n.x * n.x - n.y * n.y)), vec3(0.0)); }           // weiches Himmelslicht
    vec3 envR(vec3 d, float ro) { return textureLod(uEnv, d, 6.0 * pow(ro, 0.66667)).rgb; }                                                                       // Spiegelung vom Himmel
    const vec2 PO[8] = vec2[8](vec2(0.25, 0.0), vec2(-0.319, 0.292), vec2(0.049, -0.557), vec2(0.402, 0.525), vec2(-0.739, -0.131), vec2(0.700, -0.445), vec2(-0.234, 0.870), vec2(-0.446, -0.859));
    float pcf(sampler2DShadow s, vec3 p, float e) { float a = 0.0; if (uOrg.w > 1.5) { for (int i = 0; i < 8; i++) a += texture(s, vec3(p.xy + PO[i] * e, p.z)); return a * 0.125; }
      for (int i = 4; i < 8; i++) a += texture(s, vec3(p.xy + PO[i] * e, p.z)); return a * 0.25; }
    float schatten(vec3 P, vec3 N) {
      if (uSunC.r + uSunC.g + uSunC.b < 0.02) return 1.0;
      float sn = clamp(dot(N, uSunD), 0.0, 1.0), nb = sqrt(1.0 - sn * sn); vec3 q = P + N * (0.006 + 0.022 * nb) + uSunD * 0.01; q.x += uSchO.x;
      vec3 a = (uSchM1 * vec4(q, 1.0)).xyz; vec2 d = abs(a.xy - 0.5);
      if (max(d.x, d.y) < 0.49) return pcf(uSch1, a, uSchO.z);
      q = P + N * (0.05 + 0.16 * nb); q.x += uSchO.y; a = (uSchM2 * vec4(q, 1.0)).xyz; d = abs(a.xy - 0.5); float m = max(d.x, d.y);
      if (m > 0.499 || a.z > 0.999) return 1.0;
      return mix(pcf(uSch2, a, uSchO.w), 1.0, smoothstep(0.42, 0.495, m));
    }
    vec4 lampe(vec3 P, float z) {                                                 // nächste Straßenlampe: Richtung, Stärke
      float x = P.x + uLamp.y; x -= uLamp.x * floor(x / uLamp.x + 0.5); vec3 l = vec3(-x, uLamp.z - P.y, z - P.z); float d = max(dot(l, l), 1.0); l /= sqrt(d);
      return vec4(l, smoothstep(0.12, 0.75, l.y) * uLamp.z * uLamp.z / d); }
    float schein(vec3 P, out vec3 l) { l = uSchein.xyz - P; float d = length(l); l /= d; float c = dot(-l, uScheinD); return uSchein.w * smoothstep(0.86, 0.985, c) / (1.0 + d * d * 0.06) * smoothstep(0.15, 0.6, d); }
  `;
  SC.lights_pars_begin = SC.lights_pars_begin + SC.welt_licht;
  SC.lights_fragment_begin = `
    GeometricContext geometry;
    geometry.position = - vViewPosition; geometry.normal = normal; geometry.viewDir = normalize( vViewPosition );
    #ifdef CLEARCOAT
      geometry.clearcoatNormal = clearcoatNormal;
    #endif
    IncidentLight directLight; directLight.visible = true;
    vec3 nWelt = (vec4(normal, 0.0) * viewMatrix).xyz;
    #ifndef SONNE_AO
      #define SONNE_AO 1.0
    #endif
    #if defined( RE_Direct )
      vec3 directSonne = uSunC * (schatten(vWP, nWelt) * SONNE_AO); directLight.direction = uSunV; directLight.color = directSonne;
      RE_Direct( directLight, geometry, material, reflectedLight );
      if (uLampC.r > 0.001) for (int li = 0; li < 2; li++) { vec4 la = lampe(vWP, li == 0 ? uLamp.w : -2.0 - uLamp.w);
        directLight.direction = (viewMatrix * vec4(la.xyz, 0.0)).xyz; directLight.color = uLampC * la.w; RE_Direct( directLight, geometry, material, reflectedLight ); }
      if (uSchein.w > 0.001) { vec3 sl; float sk = schein(vWP, sl); if (sk > 0.002) { directLight.direction = (viewMatrix * vec4(sl, 0.0)).xyz; directLight.color = vec3(1.0, 0.95, 0.86) * sk; RE_Direct( directLight, geometry, material, reflectedLight ); } }
    #endif
    #if defined( RE_IndirectDiffuse )
      vec3 iblIrradiance = vec3( 0.0 ); vec3 irradiance = vec3( 0.0 );
    #endif
    #if defined( RE_IndirectSpecular )
      vec3 radiance = vec3( 0.0 ); vec3 clearcoatRadiance = vec3( 0.0 );
    #endif`;
  SC.lights_fragment_maps = `
    #ifndef SPIEGEL
      #define SPIEGEL 1.0
    #endif
    #if defined( RE_IndirectDiffuse )
      iblIrradiance += PI * shE(nWelt);
    #endif
    #if defined( RE_IndirectSpecular )
      radiance += envR((vec4(reflect(-geometry.viewDir, geometry.normal), 0.0) * viewMatrix).xyz, material.specularRoughness) * SPIEGEL;
      #ifdef CLEARCOAT
        clearcoatRadiance += envR((vec4(reflect(-geometry.viewDir, geometry.clearcoatNormal), 0.0) * viewMatrix).xyz, material.clearcoatRoughness);
      #endif
    #endif`;
  const klon = T.UniformsUtils.clone;
  T.UniformsUtils.clone = u => { const o = klon(u); for (const k in G) if (k in u) o[k] = G[k]; return o; };       // gemeinsame Werte nicht kopieren
  for (const k in T.ShaderLib) Object.assign(T.ShaderLib[k].uniforms, G);
  scene.fog = new T.Fog(0xffffff, 1, 1000);        // schaltet nur den Dunst oben ein

  // ---------------- Bilder laden (stecken als Text in den foto_*.js-Dateien) ----------------
  const schwach = (navigator.deviceMemory || 8) <= 4, aniso = r.extensions.get('EXT_texture_filter_anisotropic'), anisoN = aniso ? min(schwach ? 4 : 8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) : 1;
  let getan = 0, soll = 100, fertig = false, fehler = null;
  const zahlen = s => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; };
  const flaeche2d = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d', { willReadFrequently: true }); };
  async function bild(s, w, h) {
    const bl = new Blob([zahlen(s)], { type: 'image/webp' }), o = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }; let b;
    if (w) { o.resizeWidth = w; o.resizeHeight = h; o.resizeQuality = 'medium'; }
    try { b = await createImageBitmap(bl, o); } catch (e) {                                  // ältere Handys: über ein normales Bild
      const im = new Image(), u = URL.createObjectURL(bl); im.src = u; await im.decode(); const x = flaeche2d(w || im.naturalWidth, h || im.naturalHeight); x.drawImage(im, 0, 0, x.canvas.width, x.canvas.height); URL.revokeObjectURL(u); b = x.canvas; }
    getan++; return b;
  }
  const lager = () => { for (const [k, v] of [[gl.UNPACK_FLIP_Y_WEBGL, false], [gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false], [gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE], [gl.UNPACK_ALIGNMENT, 4]]) gl.pixelStorei(k, v); gl.activeTexture(gl.TEXTURE0); };
  function feld(w, h, n, srgb) {                              // Stapel von gleich großen Bildern (Texture-Array)
    const Z = gl.TEXTURE_2D_ARRAY, tx = gl.createTexture(); lager(); gl.bindTexture(Z, tx);
    gl.texStorage3D(Z, floor(Math.log2(max(w, h))) + 1, srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, w, h, n);
    gl.texParameteri(Z, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(Z, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(Z, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(Z, gl.TEXTURE_WRAP_T, gl.REPEAT);
    if (aniso) gl.texParameterf(Z, aniso.TEXTURE_MAX_ANISOTROPY_EXT, anisoN);
    return { t: roh(tx), w, h, n,
      set(i, b) { lager(); gl.bindTexture(Z, tx); if (b.data) gl.texSubImage3D(Z, 0, 0, 0, i, w, h, 1, gl.RGBA, gl.UNSIGNED_BYTE, b.data); else gl.texSubImage3D(Z, 0, 0, 0, i, w, h, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); if (b.close) b.close(); },
      ende() { lager(); gl.bindTexture(Z, tx); gl.generateMipmap(Z); r.resetState(); } };
  }
  function bild2d(b, opt) {                                   // einzelnes Bild als Textur
    const o = Object.assign({ min: gl.LINEAR, mag: gl.LINEAR, s: gl.CLAMP_TO_EDGE, t: gl.CLAMP_TO_EDGE }, opt), Z = gl.TEXTURE_2D, tx = gl.createTexture(), w = b.width, h = b.height; lager(); gl.bindTexture(Z, tx);
    gl.texStorage2D(Z, o.mip ? floor(Math.log2(max(w, h))) + 1 : 1, o.srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, w, h); gl.texSubImage2D(Z, 0, 0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, b.data ? b.data : b);
    gl.texParameteri(Z, gl.TEXTURE_MIN_FILTER, o.mip ? gl.LINEAR_MIPMAP_LINEAR : o.min); gl.texParameteri(Z, gl.TEXTURE_MAG_FILTER, o.mag); gl.texParameteri(Z, gl.TEXTURE_WRAP_S, o.s); gl.texParameteri(Z, gl.TEXTURE_WRAP_T, o.t);
    if (o.mip) { gl.generateMipmap(Z); if (aniso) gl.texParameterf(Z, aniso.TEXTURE_MAX_ANISOTROPY_EXT, anisoN); }
    if (b.close) b.close(); r.resetState(); const t = roh(tx, T.Texture); t.weg = () => gl.deleteTexture(tx); t.breite = w; t.hoehe = h; return t;
  }

  // ---------------- gepackte 3D-Modelle auspacken (deflate) ----------------
  function auspacken(s, n) {
    const o = new Uint8Array(n), LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LX = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
    const DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577], DX = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
    let p = 0, b = 0, k = 0, q = 0;
    const voll = c => { while (k < c) { b |= s[p++] << k; k += 8; } }, bits = c => { voll(c); const v = b & ((1 << c) - 1); b >>>= c; k -= c; return v; };
    const tab = L => {                                       // Codelängen -> Tabelle (Zeichen * 16 + Länge)
      const n = new Uint16Array(17), nx = new Uint16Array(17); let mx = 1; for (const l of L) { n[l]++; if (l > mx) mx = l; } n[0] = 0;
      for (let i = 1, c = 0; i < 16; i++) { c = (c + n[i - 1]) << 1; nx[i] = c; }
      const t = new Uint16Array(1 << mx); for (let y = 0; y < L.length; y++) { const l = L[y]; if (!l) continue; let c = nx[l]++, v = 0; for (let i = 0; i < l; i++) { v = v << 1 | c & 1; c >>= 1; } for (let i = v; i < t.length; i += 1 << l) t[i] = y << 4 | l; }
      return t; };
    const lies = t => { voll(15); const e = t[b & (t.length - 1)]; b >>>= e & 15; k -= e & 15; return e >> 4; };
    const fest = [...Array(288)].map((_, i) => i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8), fT = tab(fest), fD = tab(Array(30).fill(5));
    for (let letzt = 0; !letzt;) {
      letzt = bits(1); const art = bits(2);
      if (art === 0) { bits(k & 7); const l = bits(16); bits(16); for (let i = 0; i < l; i++) o[q++] = bits(8); continue; }
      let A = fT, D = fD;
      if (art === 2) {
        const nl = bits(5) + 257, nd = bits(5) + 1, nc = bits(4) + 4, cl = new Uint8Array(19), L = new Uint8Array(nl + nd); [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15].forEach((c, i) => { if (i < nc) cl[c] = bits(3); });
        const t = tab(cl); for (let i = 0; i < nl + nd;) { const c = lies(t); if (c < 16) L[i++] = c; else { const w = c === 16 ? L[i - 1] : 0; let m = c === 16 ? 3 + bits(2) : c === 17 ? 3 + bits(3) : 11 + bits(7); while (m--) L[i++] = w; } }
        A = tab(L.subarray(0, nl)); D = tab(L.subarray(nl));
      }
      for (;;) { const c = lies(A); if (c < 256) { o[q++] = c; continue; } if (c === 256) break; const l = LB[c - 257] + bits(LX[c - 257]), d = lies(D), w = DB[d] + bits(DX[d]); for (let i = 0; i < l; i++, q++) o[q] = o[q - w]; }
    }
    return o;
  }
  function modelle() {                                        // -> { name: [Netz fein, Netz mittel, Netz grob] }
    const J = F.modelle, M = {}; let tot = 0; for (const k in J.m) for (const [n, t] of J.m[k].l) tot += n * 18 + t * 9;
    const D = auspacken(zahlen(J.z), tot); let p = 0;
    for (const k in J.m) { const m = J.m[k]; M[k] = m.l.map(([n, t]) => {
      const P = new Float32Array(n * 3), N = new Int8Array(n * 4), W = new Uint16Array(n * 2), K = new Uint16Array(n);
      for (let c = 0; c < 9; c++) for (let i = 0, v = 0, a = p + c * n, b = a + 9 * n; i < n; i++) { v = (v + (D[a + i] | D[b + i] << 8)) & 65535;
        if (c < 3) P[i * 3 + c] = m.mn[c] + (v << 16 >> 16) / 4095 * (m.mx[c] - m.mn[c]); else if (c < 6) N[i * 4 + c - 3] = clamp(v - 128, -127, 127); else if (c < 8) W[i * 2 + c - 6] = v * 32.0151; else K[i] = v; }
      p += 18 * n; const I = new (n > 65535 ? Uint32Array : Uint16Array)(t * 3); for (let i = 0, v = 0, a = p, L = t * 3; i < L; i++) { v += (D[a + i] | D[a + L + i] << 8 | D[a + 2 * L + i] << 16) << 8 >> 8; I[i] = v; } p += 9 * t;
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 4, true)); g.setAttribute('aUv', new T.BufferAttribute(W, 2, true)); g.setAttribute('aK', new T.BufferAttribute(K, 1)); g.setIndex(new T.BufferAttribute(I, 1));
      g.mass = [m.mn, m.mx]; return g; }); }
    return M;
  }

  // ---------------- Umgebungslicht: zwei Gegenden werden gemischt und in einen Würfel gezeichnet ----------------
  const ENV = {}, DEK = 'vec3 dek(vec3 v) { v *= v; return v / max(1.0 - v, 0.02); }\n';
  const wuerfel = gl.createTexture(), fb = gl.createFramebuffer(), leer = gl.createVertexArray(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_CUBE_MAP, wuerfel); gl.texStorage2D(gl.TEXTURE_CUBE_MAP, 7, gl.RGBA16F, 256, 256);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MAX_LEVEL, 6]]) gl.texParameteri(gl.TEXTURE_CUBE_MAP, k, v);
  G.uEnv.value = roh(wuerfel, T.CubeTexture);
  const envP = (() => {
    const P = gl.createProgram(), sh = (t, q) => { const o = gl.createShader(t); gl.shaderSource(o, '#version 300 es\n' + q); gl.compileShader(o); gl.attachShader(P, o); };
    sh(gl.VERTEX_SHADER, 'void main() { gl_Position = vec4(vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2.0 - 1.0, 0.0, 1.0); }');
    sh(gl.FRAGMENT_SHADER, 'precision highp float; uniform highp sampler2D A, B; uniform float k; uniform ivec2 o; out vec4 c;\n' + DEK + 'void main() { ivec2 p = o + ivec2(gl_FragCoord.xy); c = vec4(mix(dek(texelFetch(A, p, 0).rgb), dek(texelFetch(B, p, 0).rgb), k), 1.0); }');
    gl.linkProgram(P); if (!gl.getProgramParameter(P, gl.LINK_STATUS)) throw new Error('Umgebung: ' + gl.getProgramInfoLog(P)); return P;
  })(), envL = n => gl.getUniformLocation(envP, n);
  r.resetState();
  function umgebung(a, b, k, ha, hb) {
    const A = ENV[a], B = ENV[b], tx = t => r.properties.get(t).__webglTexture; r.resetState(); gl.useProgram(envP); gl.bindVertexArray(leer);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tx(A.t)); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tx(B.t)); gl.uniform1i(envL('A'), 0); gl.uniform1i(envL('B'), 1); gl.uniform1f(envL('k'), k); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    for (let l = 0, y = 0; l < 7; y += 256 >> l, l++) for (let f = 0; f < 6; f++) { const n = 256 >> l; gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, wuerfel, l); gl.viewport(0, 0, n, n); gl.uniform2i(envL('o'), f * n, y); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    gl.bindVertexArray(null); gl.bindFramebuffer(gl.FRAMEBUFFER, null); r.resetState();
    for (let i = 0; i < 27; i++) G.uSH.value[i] = mix(A.sh[i], B.sh[i], k); for (let i = 0; i < 15; i++) G.uFog.value[i] = mix(A.fog[i] * sqrt(ha), B.fog[i] * sqrt(hb), k);
  }
  function dunstKurve(hor) {                                  // Farbe am Horizont rundherum: 5 Zahlen pro Farbe (Wurzel, damit nichts negativ wird)
    const P = [-0.9, -0.55, -0.3, 0, 0.3, 0.55, 0.9].map(g => { const q = abs(g), a = Math.sign(g) * PI * q / (2 - q); return [1, cos(a), sin(a), cos(2 * a), sin(2 * a)]; }), o = new Array(15);
    for (let c = 0; c < 3; c++) {
      const M = [...Array(5)].map((_, i) => [...Array(6)].map((_, j) => { let v = i === j && i ? 0.25 : 0; P.forEach((p, n) => { v += p[i] * (j < 5 ? p[j] : sqrt(min(hor[n][c], 1.7))); }); return v; }));
      for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) if (j !== i) { const f = M[j][i] / M[i][i]; for (let q = i; q < 6; q++) M[j][q] -= f * M[i][q]; }
      for (let i = 0; i < 5; i++) o[i * 3 + c] = M[i][5] / M[i][i];
    }
    return o;
  }

  // ---------------- Himmel ----------------
  const HB = {}, himU = Object.assign({}, G, { uA: { value: null }, uB: { value: null }, uK: { value: 0 }, uHS: { value: { x: 1, y: 1 } }, uSonne: { value: { x: 0, y: 0, z: 0 } } });
  const himM = new T.ShaderMaterial({ uniforms: himU, side: T.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); gl_Position = p.xyww; }',
    fragmentShader: `#include <common>
      varying vec3 vD; uniform highp sampler2D uA; uniform highp sampler2D uB; uniform float uK; uniform vec2 uHS; uniform vec3 uSonne;\n` + DEK + `
      void main() {
        vec3 d = normalize(vD); float s = abs(atan(d.z, d.x)) / PI, e = asin(clamp(d.y, 0.0, 1.0)) / (PI * 0.5); vec2 u = vec2(0.5 + 0.5 * sign(d.z) * 2.0 * s / (1.0 + s), 2.5 * e / (1.0 + 1.5 * e));
        vec3 c = dek(textureLod(uA, u, 0.0).rgb) * uHS.x; if (uK > 0.001) c = mix(c, dek(textureLod(uB, u, 0.0).rgb) * uHS.y, uK);
        c = mix(c, dunstF(normalize(vec3(d.x, 0.0, d.z))), exp(-max(d.y, 0.0) * 26.0) * 0.9);                 // unten in den Dunst
        float mu = max(dot(d, uSunD), 0.0); c += uSunC * (uSonne.x * smoothstep(0.99990, 0.99996, mu) + uSonne.y * pow(mu, 900.0) + uSonne.z * pow(mu, 40.0));
        gl_FragColor = vec4(min(c, vec3(60.0)), 1.0);
      }` });
  const himmel = new T.Mesh(new T.SphereGeometry(50, 32, 20), himM); himmel.frustumCulled = false; himmel.renderOrder = 50; himmel.userData.welt = true; scene.add(himmel);
  async function himmelBild(n) { if (!HB[n]) { HB[n] = 1; const b = await bild(F.himmel[n].sky, ...(schwach ? [2048, 512] : [])); HB[n] = bild2d(b); } return HB[n]; }

  // ---------------- Sonne mit 2 Schatten-Karten: scharf rund um den Scooter, grob bis weit nach vorne ----------------
  r.shadowMap.enabled = true; r.shadowMap.type = T.BasicShadowMap;
  const SO = [0, 1].map(i => { const l = new T.DirectionalLight(0xffffff, 1); l.castShadow = true; l.userData.welt = l.target.userData.welt = true; scene.add(l, l.target); G['uSchM' + (i + 1)].value = l.shadow.matrix; return l; });
  let halb = [8.5, 55], schN = 0, versteckt = [];
  SO[1].shadow.autoUpdate = false;
  SO.forEach((l, i) => { const alt = l.shadow.updateMatrices; l.shadow.updateMatrices = function (li) {                      // vor dem Zeichnen der fernen Karte: alles Kleine weglassen
    if (i) { for (const o of scene.children) if (!o.userData.welt && o.visible) { o.visible = false; versteckt.push(o); } for (const o of nurNah) if (o.visible) { o.visible = false; versteckt.push(o); } }
    alt.call(this, li); }; });
  const nurNah = new Set();
  function schattenKarten(n1, n2) {
    SO.forEach((l, i) => {
      const n = i ? n2 : n1, m0 = l.shadow.map; if (m0) { m0.depthTexture.dispose(); m0.dispose(); }
      const d = new T.DepthTexture(n, n, T.UnsignedIntType); d.minFilter = d.magFilter = T.LinearFilter;
      const m = l.shadow.map = new T.WebGLRenderTarget(n, n, { minFilter: T.NearestFilter, magFilter: T.NearestFilter, format: T.RGBAFormat, depthTexture: d }); l.shadow.mapSize.set(n, n);
      r.setRenderTarget(m); r.clear(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, r.properties.get(d).__webglTexture); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
      r.setRenderTarget(null); r.resetState(); G['uSch' + (i + 1)].value = d;
      const e = halb[i]; Object.assign(l.shadow.camera, { left: -e, right: e, top: e, bottom: -e, near: 1, far: i ? 420 : 160 }); l.shadow.camera.updateProjectionMatrix();
    });
    schN = 0; U.uSchO.z = 1.7 / n1; U.uSchO.w = 1.5 / n2;
  }
  const vX = new T.Vector3(), vY = new T.Vector3(), vM = new T.Vector3(), vD = new T.Vector3(), vW = new T.Vector3(), OBEN = new T.Vector3(0, 1, 0);
  function schattenRichten(dm, rx, menu) {
    vD.set(U.uSunD.x, U.uSunD.y, U.uSunD.z); vX.crossVectors(OBEN, vD).normalize(); vY.crossVectors(vD, vX);
    SO.forEach((l, i) => {
      if (i && schN % (q > 1 ? 2 : 3)) { U.uSchO.y = dm - l.userData.dm; return; }
      const tx = 2 * halb[i] / l.shadow.mapSize.x; if (i) vM.set(rx + (menu ? 0 : 38), 2, -7); else vM.set(rx + (menu ? 0.5 : 4), 0.5, menu ? 0 : -1.5);
      vW.set(-mod(dm, 4096), 0, 0).sub(vM); vM.addScaledVector(vX, mod(vW.dot(vX), tx)).addScaledVector(vY, mod(vW.dot(vY), tx));           // am Raster einrasten, damit die Kanten nicht flimmern
      l.target.position.copy(vM); l.position.copy(vM).addScaledVector(vD, i ? 230 : 90); l.updateMatrixWorld(); l.target.updateMatrixWorld(); l.userData.dm = dm; if (i) { l.shadow.needsUpdate = true; U.uSchO.y = 0; }
    });
    schN++;
  }

  // ---------------- Film-Effekte ----------------
  const qS = new T.Scene(), qC = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), qM = new T.Mesh(new T.PlaneGeometry(2, 2)); qM.frustumCulled = false; qS.add(qM);
  const VS = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const pass = (f, u) => new T.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 vUv;\n' + f, uniforms: u, depthTest: false, depthWrite: false, fog: false });
  const V2 = () => ({ value: new T.Vector2() }), tex = () => ({ value: null });
  const tiefe = { tD: tex(), uP: { value: new T.Vector4() }, uNF: V2(), uVM: { value: new T.Matrix4() }, uVI: { value: new T.Matrix4() }, uPx: V2() };        // Tiefe -> Ort
  const TIEF = `uniform highp sampler2D tD; uniform vec4 uP; uniform vec2 uNF; uniform mat4 uVM; uniform mat4 uVI; uniform vec2 uPx;
    float lz(vec2 u) { float z = textureLod(tD, u, 0.0).r * 2.0 - 1.0; return 2.0 * uNF.x * uNF.y / (uNF.x + uNF.y - z * (uNF.y - uNF.x)); }
    vec3 ort(vec2 u, float z) { return vec3((u * 2.0 - 1.0 + uP.zw) * z / uP.xy, -z); }
    vec2 bild(vec3 p) { return (p.xy * uP.xy / max(-p.z, 0.01) - uP.zw) * 0.5 + 0.5; }
    float korn(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }\n`;
  // Ecken und Ritzen dunkler (Umgebungs-Verdeckung aus der Tiefe)
  const PA = pass(TIEF + `void main() {
      float z = lz(vUv); if (z > 60.0) { gl_FragColor = vec4(1.0, min(z / 100.0, 1.0), 0.0, 1.0); return; }
      vec3 p = ort(vUv, z); vec2 ex = vec2(uPx.x, 0.0), ey = vec2(0.0, uPx.y); float a = lz(vUv - ex), b = lz(vUv + ex), c = lz(vUv - ey), d = lz(vUv + ey);
      vec3 dx = abs(a - z) < abs(b - z) ? p - ort(vUv - ex, a) : ort(vUv + ex, b) - p, dy = abs(c - z) < abs(d - z) ? p - ort(vUv - ey, c) : ort(vUv + ey, d) - p, n = normalize(cross(dx, dy));
      float rad = 0.35 + z * 0.045, R = min(rad * uP.y * 0.5 / z, 0.22), no = korn(gl_FragCoord.xy), ao = 0.0, as = uPx.x / uPx.y;
      for (int i = 0; i < 10; i++) { float f = (float(i) + 0.5) / 10.0, w = 6.28318 * (no + float(i) * 0.61803); vec2 u = vUv + vec2(cos(w) * as, sin(w)) * R * f; vec3 q = ort(u, lz(u)) - p; float l = dot(q, q);
        ao += max(dot(q, n) / sqrt(l + 1e-5) - 0.10, 0.0) * max(1.0 - l / (rad * rad), 0.0); }
      gl_FragColor = vec4(mix(clamp(1.0 - ao * 0.26, 0.0, 1.0), 1.0, smoothstep(35.0, 60.0, z)), min(z / 100.0, 1.0), 0.0, 1.0); }`, tiefe);
  const PB = pass(`uniform sampler2D t; uniform vec2 px; void main() { vec2 m = texture2D(t, vUv).rg; float s = m.r, w = 1.0; for (int i = 0; i < 8; i++) { float a = float(i) * 0.785398; vec2 q = texture2D(t, vUv + vec2(cos(a), sin(a)) * px * (i % 2 == 0 ? 1.6 : 2.6)).rg; float k = max(0.0, 1.0 - abs(q.g - m.g) / (m.g * 0.06 + 0.0008)); s += q.r * k; w += k; } gl_FragColor = vec4(s / w, 0.0, 0.0, 1.0); }`, { t: tex(), px: V2() });
  // Spiegelung auf nasser Straße: Strahl durch das fertige Bild verfolgen
  const PS = pass('#include <common>\n' + TIEF + `uniform sampler2D t; void main() {
      float w = texture2D(t, vUv).a - 1.0; if (w < 0.02) { gl_FragColor = vec4(0.0); return; }
      float z = lz(vUv); vec3 p = ort(vUv, z), P = (uVI * vec4(p, 1.0)).xyz; vec2 rp = vec2(P.x + uOrg.x, P.z); vec2 rn = (texture2D(uRau, rp * 0.35).ba + texture2D(uRau, rp * 1.4).bg - 1.0) * 0.035 / (1.0 + z * 0.05);
      vec3 n = normalize((uVM * vec4(rn.x, 1.0, rn.y, 0.0)).xyz), v = normalize(p), rd = reflect(v, n), rw = (uVI * vec4(rd, 0.0)).xyz; float t1 = 0.06 + 0.05 * korn(gl_FragCoord.xy), t0 = 0.0, hit = 0.0; vec2 uh = vUv;
      for (int i = 0; i < 20; i++) { t0 = t1; t1 = t1 * 1.33 + 0.04; vec3 q = p + rd * t1; if (q.z > -0.15) break; vec2 u = bild(q); if (u.x < 0.0 || u.x > 1.0 || u.y > 1.0 || u.y < 0.0) break; float dz = -q.z - lz(u);
        if (dz > 0.0 && dz < 0.35 + t1 * 0.35) { float a = t0, b = t1; for (int j = 0; j < 5; j++) { float m = (a + b) * 0.5; vec3 qm = p + rd * m; if (-qm.z - lz(bild(qm)) > 0.0) b = m; else a = m; } uh = bild(p + rd * b); vec2 e = smoothstep(vec2(0.0), vec2(0.08), uh) * smoothstep(vec2(0.0), vec2(0.08), 1.0 - uh); hit = e.x * e.y; break; } }
      vec3 en = textureLod(uEnv, rw, 1.6).rgb; float f = 0.03 + 0.97 * pow(1.0 - max(dot(-v, n), 0.0), 5.0);
      gl_FragColor = vec4(mix(en, min(texture2D(t, uh).rgb, vec3(16.0)), hit) * f, 1.0); }`, Object.assign({}, G, tiefe, { t: tex() }));
  // Bewegungs-Unschärfe beim Fahren (Scooter bleibt scharf), Tiefen-Unschärfe im Startbildschirm
  const PM = pass(TIEF + `uniform sampler2D t; uniform vec4 uMo; uniform vec3 uKi;
      void main() { float z = lz(vUv), no = korn(gl_FragCoord.xy); vec3 p = ort(vUv, z); float as = uPx.x / uPx.y;
        if (uMo.y > 0.0) {
          float c0 = min(abs(1.0 / z - 1.0 / uMo.z) * uMo.y, uMo.w); vec3 s = texture2D(t, vUv).rgb * 0.05; float w = 0.05;
          for (int i = 0; i < 26; i++) { float rr = sqrt((float(i) + 0.5) / 26.0) * uMo.w, a = float(i) * 2.39996 + no * 0.8; vec2 u = vUv + vec2(cos(a) * as, sin(a)) * rr; float zs = lz(u), cs = min(abs(1.0 / zs - 1.0 / uMo.z) * uMo.y, uMo.w); if (zs > z) cs = min(cs, c0);
            float k = smoothstep(rr - uPx.y * 1.5, rr + uPx.y * 0.5, cs); vec3 q = min(texture2D(t, u).rgb, vec3(24.0)); s += q * k; w += k; }
          gl_FragColor = vec4(s / w, smoothstep(uPx.y * 0.9, uPx.y * 2.2, c0)); return; }
        vec3 P = (uVI * vec4(p, 1.0)).xyz - uKi; if (P.x > -1.0 && P.x < 2.2 && abs(P.z) < 0.62 && P.y > 0.012 && P.y < 2.6) { gl_FragColor = vec4(0.0); return; }
        vec2 v = vUv - bild(p + (uVM * vec4(uMo.x, 0.0, 0.0, 0.0)).xyz); float l = length(v * vec2(1.0 / as, 1.0)); v *= min(1.0, uMo.w / max(l, 1e-5)); l = min(l, uMo.w);
        vec3 s = vec3(0.0); float w = 0.0; for (int i = 0; i < 9; i++) { vec2 u = vUv + v * ((float(i) + no) / 9.0 - 0.5); float zs = lz(u); float k = zs < z * 0.62 && z > 1.4 ? 0.0 : 1.0; s += min(texture2D(t, u).rgb, vec3(24.0)) * k; w += k; }
        gl_FragColor = vec4(s / max(w, 1.0), smoothstep(uPx.y * 0.8, uPx.y * 3.0, l) * step(0.5, w)); }`, Object.assign({}, tiefe, { t: tex(), uMo: { value: new T.Vector4() }, uKi: { value: new T.Vector3() } }));
  // Leuchten (Bloom), Sonnenstrahlen
  const P1 = pass(`uniform sampler2D t; uniform vec2 px; void main() { vec3 c = vec3(0.0); float n = 0.0; for (int i = 0; i < 4; i++) { vec2 o = vec2(i < 2 ? -1.0 : 1.0, (i == 0 || i == 2) ? -1.0 : 1.0); vec3 s = min(texture2D(t, vUv + o * px).rgb, vec3(40.0)); if (!(s.r + s.g + s.b < 200.0)) s = vec3(0.0); float l = max(s.r, max(s.g, s.b)), w = 1.0 / (1.0 + l * 0.25); c += s * w; n += w; } gl_FragColor = vec4(c / n, 1.0); }`, { t: tex(), px: V2() });
  const P2 = pass(`uniform sampler2D t; uniform vec2 px; void main() { vec3 c = texture2D(t, vUv).rgb * 4.0; c += texture2D(t, vUv + px).rgb + texture2D(t, vUv - px).rgb + texture2D(t, vUv + vec2(px.x, -px.y)).rgb + texture2D(t, vUv + vec2(-px.x, px.y)).rgb; gl_FragColor = vec4(c / 8.0, 1.0); }`, { t: tex(), px: V2() });
  const P3 = pass(`uniform sampler2D t, b; uniform vec2 px; void main() { vec3 c = texture2D(t, vUv + vec2(px.x * 2.0, 0.0)).rgb + texture2D(t, vUv - vec2(px.x * 2.0, 0.0)).rgb + texture2D(t, vUv + vec2(0.0, px.y * 2.0)).rgb + texture2D(t, vUv - vec2(0.0, px.y * 2.0)).rgb; c += 2.0 * (texture2D(t, vUv + px).rgb + texture2D(t, vUv - px).rgb + texture2D(t, vUv + vec2(px.x, -px.y)).rgb + texture2D(t, vUv + vec2(-px.x, px.y)).rgb); gl_FragColor = vec4(mix(texture2D(b, vUv).rgb, c / 12.0, 0.62), 1.0); }`, { t: tex(), b: tex(), px: V2() });
  const PR = pass(TIEF + 'uniform sampler2D t; void main() { gl_FragColor = vec4(lz(vUv) > 1500.0 ? min(texture2D(t, vUv).rgb, vec3(9.0)) : vec3(0.0), 1.0); }', Object.assign({}, tiefe, { t: tex() }));
  const P4 = pass(`uniform sampler2D t; uniform vec2 s; uniform float len; void main() { vec2 d = (s - vUv) * len / 12.0, p = vUv; vec3 c = vec3(0.0); float w = 1.0, n = 0.0; for (int i = 0; i < 12; i++) { c += texture2D(t, p).rgb * w; n += w; w *= 0.94; p += d; } gl_FragColor = vec4(c / n, 1.0); }`, { t: tex(), s: V2(), len: { value: 1 } });
  const PF = pass(`uniform sampler2D t, b, g, tA, tS, tM; uniform vec2 sun, px2; uniform float vis, ev, asp, sp, tm, sat; uniform vec3 an, sc, g1, g2;
    vec3 aces(vec3 c) { c = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777) * c; vec3 a = c * (c + 0.0245786) - 0.000090537, d = c * (0.983729 * c + 0.4329510) + 0.238081; c = a / d;
      return clamp(mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602) * c, 0.0, 1.0); }
    float ring(vec2 p, vec2 c, float r, float w) { float d = length((p - c) * vec2(asp, 1.0)); return smoothstep(r, r - w, d) * (0.35 + 0.65 * smoothstep(r - w * 3.0, r, d)); }
    void main() {
      vec2 m = vUv - vec2(0.5, 0.5); vec4 c4 = texture2D(t, vUv); vec3 c = min(c4.rgb, vec3(60.0));
      if (an.x > 0.5) { float a = texture2D(tA, vUv).r; c *= mix(vec3(1.0), a / (a * (1.0 - min(c * 0.35, 0.6)) + min(c * 0.35, 0.6)), 0.92); }
      if (an.y > 0.5 && c4.a > 1.01) { vec2 e = vec2(0.0, px2.y * 1.6); c += (texture2D(tS, vUv).rgb * 0.4 + texture2D(tS, vUv + e).rgb * 0.3 + texture2D(tS, vUv - e).rgb * 0.3) * (c4.a - 1.0); }
      if (an.z > 0.5) { vec4 q = texture2D(tM, vUv); c = mix(c, q.rgb, clamp(q.a, 0.0, 1.0)); }
      c = mix(c, texture2D(b, vUv).rgb, 0.075) + texture2D(g, vUv).rgb * 0.16 * vis;
      if (vis > 0.0) {                                                         // Linsenflecken gegenüber der Sonne
        float v = vis * clamp(dot(texture2D(b, clamp(sun, 0.0, 1.0)).rgb, vec3(0.05)), 0.0, 1.0); vec2 a = vec2(0.5) - sun;
        c += v * sc * (vec3(0.03, 0.018, 0.05) * ring(vUv, sun + a * 1.45, 0.07, 0.03) + vec3(0.02, 0.04, 0.04) * ring(vUv, sun + a * 1.75, 0.035, 0.015) + vec3(0.05, 0.02, 0.03) * ring(vUv, sun + a * 2.3, 0.13, 0.05) + vec3(0.018, 0.024, 0.045) * ring(vUv, sun + a * 0.7, 0.025, 0.01));
        vec2 e = (vUv - sun) * vec2(asp, 1.0); c += v * sc * vec3(0.08, 0.05, 0.06) * exp(-abs(e.y) * 160.0) * exp(-abs(e.x) * 2.6);
      }
      c = aces(c * ev);
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = max(mix(vec3(l), c, sat), 0.0);
      c = mix(c * 12.92, 1.055 * pow(c, vec3(0.41666)) - 0.055, step(0.0031308, c)); l = dot(c, vec3(0.3, 0.59, 0.11));
      c += g1 * (1.0 - l) * (1.0 - l) + g2 * l * l * (1.0 - l) * 4.0;                                     // Film-Farben: Schatten und helle Stellen getrennt
      c = clamp(c, 0.0, 1.0); c = mix(c, c * c * (3.0 - 2.0 * c), 0.20);
      c *= 1.0 - 0.34 * smoothstep(0.42, 0.95, length(m * vec2(1.0, 0.9)) * 1.18);
      c += (fract(sin(dot(gl_FragCoord.xy + tm, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 110.0;
      gl_FragColor = vec4(c, 1.0); }`, { t: tex(), b: tex(), g: tex(), tA: tex(), tS: tex(), tM: tex(), sun: V2(), px2: V2(), vis: { value: 0 }, ev: { value: 1 }, asp: { value: 2 }, sp: { value: 0 }, tm: { value: 0 }, sat: { value: 1.1 }, an: { value: { x: 0, y: 0, z: 0 } }, sc: { value: U.uSunC }, g1: { value: { x: 0, y: 0, z: 0 } }, g2: { value: { x: 0, y: 0, z: 0 } } });
  let main = null, D = [], alle = [], RA = null, RB = null, RS = null, RM = null, ray = [], VW = 1, VH = 1, q = 2, fein = 1, stufe = 5;
  const opt = { minFilter: T.LinearFilter, magFilter: T.LinearFilter, format: T.RGBAFormat, type: T.HalfFloatType, generateMipmaps: false }, ohne = Object.assign({ depthBuffer: false }, opt);
  let klein = true; const mess = [];
  function resize(w, h) {
    VW = w; VH = h;
    const pr = klein ? 0.12 : min(window.devicePixelRatio || 1, [0.85, 1.2, 1.6][q]) * fein * (w * h > 1.3e6 ? 0.8 : 1), pw = max(8, floor(w * pr)), ph = max(8, floor(h * pr));
    r.setPixelRatio(1); r.setSize(pw, ph, false);
    for (const t of alle) { if (t.depthTexture) t.depthTexture.dispose(); t.dispose(); }
    const o = Object.assign({ depthTexture: new T.DepthTexture(pw, ph, T.UnsignedIntType) }, opt), neu = (a, b, k) => { const t = new T.WebGLRenderTarget(max(2, a), max(2, b), k || ohne); alle.push(t); return t; }; alle = [];
    if (q) { main = new T.WebGLMultisampleRenderTarget(pw, ph, o); main.samples = 4; } else main = new T.WebGLRenderTarget(pw, ph, o);
    alle.push(main); const hw = pw >> 1, hh = ph >> 1, b8 = Object.assign({}, ohne, { type: T.UnsignedByteType });
    if (q) { RM = neu(hw, hh); RA = neu(hw, hh, b8); RB = neu(hw, hh, b8); } RS = q > 1 ? neu(hw, hh) : null;
    D = []; for (let i = 0; i < 6; i++) D.push(neu(pw >> (i + 1), ph >> (i + 1))); D.up = []; for (let i = 0; i < 5; i++) D.up.push(neu(D[i].width, D[i].height));
    ray = [0, 1, 2].map(() => neu(pw >> 2, ph >> 2)); PF.uniforms.asp.value = w / h;
  }
  function draw(m, to) { qM.material = m; r.setRenderTarget(to); r.render(qS, qC); }
  const sv = new T.Vector3(), film = { ev: 1, sat: 1.1, dof: 0, fokus: 4, shut: 0 };
  // Vorwärmen: hinter dem Lade-Bild kommen pro Bild nur zwei Materialien neu dazu, so steht das Handy nie lange still
  let warm = false, schritt = 0, warmA = 0;
  function teil() {
    const S = new Map(), Z = [], bis = schritt * 2 + 2; let i = 0; scene.traverse(o => { if (!o.material) return; const k = o.isSprite ? 1 : o.material, A = S.get(k); if (A) A.push(o); else S.set(k, [o]); });
    for (const A of S.values()) { const j = i++; if (j >= bis) { for (const o of A) if (o.visible) { Z.push([o, true, o.frustumCulled]); o.visible = false; } } else if (j >= bis - 2 && !A.some(o => o.visible)) { const o = A[0]; Z.push([o, false, o.frustumCulled]); o.visible = true; o.frustumCulled = false; } }
    const N = Math.ceil(S.size / 2); warmA = min(1, ++schritt / (N + 2));
    return () => { for (const [o, v, f] of Z) { o.visible = v; o.frustumCulled = f; } };
  }
  function render(cam) {
    if (!fertig) return;
    if (!warm) {
      if (warmA < 1) { messen(cam); if (warmA >= 1) { klein = false; resize(VW, VH); } return; }       // Häppchen: winziges Bild, aber jedes wirklich fertig gemalt
      const t = messen(cam); mess.push(t); if (mess.length < 3 || (mess.length < 5 && t < 400)) return;     // alles übersetzt: messen, wie schnell das Handy ein ganzes Bild malt
      const m = mess.slice(2).sort((a, b) => a - b)[mess.length > 4 ? 1 : 0], s = [22, 30, 42, 60, 85].findIndex(g => m < g); warm = true; setStufe(s < 0 ? 0 : 5 - s); return;
    }
    bildMalen(cam);
  }
  function bildMalen(cam) {
    const kalt = !warm, zurueck = kalt && warmA < 1 ? teil() : null;
    const E = cam.projectionMatrix.elements; vD.set(U.uSunD.x, U.uSunD.y, U.uSunD.z).transformDirection(cam.matrixWorldInverse); U.uSunV.x = vD.x; U.uSunV.y = vD.y; U.uSunV.z = vD.z;
    r.setRenderTarget(main); r.render(scene, cam);
    for (const o of versteckt) o.visible = true; versteckt.length = 0; if (zurueck) zurueck();
    tiefe.tD.value = main.depthTexture; tiefe.uP.value.set(E[0], E[5], E[8], E[9]); tiefe.uNF.value.set(cam.near, cam.far); tiefe.uVM.value.copy(cam.matrixWorldInverse); tiefe.uVI.value.copy(cam.matrixWorld); tiefe.uPx.value.set(1 / main.width, 1 / main.height);
    const f = PF.uniforms, an = f.an.value; an.x = q ? 1 : 0; an.y = q > 1 && U.uFx.w > 0.02 ? 1 : 0; an.z = q && (film.dof > 0 || film.shut > 0.04) ? 1 : 0;
    if (an.x) { draw(PA, RA); PB.uniforms.t.value = RA.texture; PB.uniforms.px.value.set(1 / RA.width, 1 / RA.height); draw(PB, RB); f.tA.value = RB.texture; }
    if (an.y) { PS.uniforms.t.value = main.texture; draw(PS, RS); f.tS.value = RS.texture; f.px2.value.set(1 / RS.width, 1 / RS.height); }
    if (an.z) { PM.uniforms.t.value = main.texture; PM.uniforms.uMo.value.set(film.shut, film.dof, film.fokus, film.dof > 0 ? 0.020 : 0.05); draw(PM, RM); f.tM.value = RM.texture; }
    P1.uniforms.t.value = main.texture; P1.uniforms.px.value.set(0.5 / main.width, 0.5 / main.height); draw(P1, D[0]);
    for (let i = 1; i < 6; i++) { P2.uniforms.t.value = D[i - 1].texture; P2.uniforms.px.value.set(1 / D[i - 1].width, 1 / D[i - 1].height); draw(P2, D[i]); }
    let last = D[5];
    for (let i = 4; i >= 0; i--) { P3.uniforms.t.value = last.texture; P3.uniforms.b.value = D[i].texture; P3.uniforms.px.value.set(0.5 / last.width, 0.5 / last.height); draw(P3, D.up[i]); last = D.up[i]; }
    // Sonne auf dem Bildschirm?
    sv.set(U.uSunD.x, U.uSunD.y, U.uSunD.z).multiplyScalar(100).add(cam.position); const front = sv.clone().applyMatrix4(cam.matrixWorldInverse).z < 0; sv.project(cam);
    const sx = sv.x * 0.5 + 0.5, sy = sv.y * 0.5 + 0.5, vis = front && himU.uSonne.value.y > 0 ? smooth(0.4, 0, max(0, -sx, sx - 1, -sy, sy - 1)) : kalt ? 0.01 : 0;
    f.sun.value.set(sx, sy); f.vis.value = q ? vis : 0;
    if (vis > 0 && q) { PR.uniforms.t.value = D[0].texture; draw(PR, ray[0]); P4.uniforms.s.value.set(sx, sy); P4.uniforms.t.value = ray[0].texture; P4.uniforms.len.value = 0.8; draw(P4, ray[1]); P4.uniforms.t.value = ray[1].texture; P4.uniforms.len.value = 0.12; draw(P4, ray[2]); }
    f.g.value = ray[2].texture; f.t.value = main.texture; f.b.value = last.texture; f.ev.value = film.ev; f.sat.value = film.sat; f.tm.value = floor(U.uFx.y * 30) % 97;
    draw(PF, null);
  }

  // ---------------- Qualität: läuft das Handy zu langsam, wird das Bild Schritt für Schritt einfacher ----------------
  // Qualität passt sich an: beim Laden gemessen, danach alle 2 Sekunden geprüft (Stufe 0 ... 5)
  let slowT = 0, slowN = 0, slowK = 0, gutK = 0, deckel = 5, vorher = 0, auto = true;
  function tempo(dt) {
    slowT += dt; slowN++; if (slowT < 2) return; const f = slowN / slowT, a = vorher; slowT = slowN = vorher = 0;
    if (a > 26 && f < a * 1.07) { setStufe(stufe + 1); auto = false; return; }                     // weniger Grafik bringt nichts: das Handy begrenzt selber (Stromsparen)
    if (f < 33) { gutK = 0; slowK += f < 22 ? 2 : 1; if (slowK > 1 && stufe > 0) { vorher = f; deckel = stufe - 1; setStufe(deckel); slowK = 0; } }
    else { slowK = 0; gutK = f > 55 ? gutK + 1 : 0; if (gutK > 3 && stufe < deckel) { setStufe(stufe + 1); gutK = 0; } }
  }
  const px1 = new Uint8Array(4), messen = cam => { const t = performance.now(); bildMalen(cam); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px1); return performance.now() - t; };
  function setStufe(n) {
    stufe = clamp(n, 0, 5); q = stufe >> 1; fein = stufe & 1 ? 1 : 0.8; U.uOrg.w = q; halb = [[7, 36], [8, 45], [8.5, 55]][q];
    schattenKarten([1024, 1536, 2048][q], [1024, 1536, 2048][q]); resize(VW, VH);
  }
  const setQ = n => setStufe(n * 2 + 1);

  // ---------------- Materialien ----------------
  // S = Wand, Boden, Holz ... (Foto-Oberflächen)   G = Fensterglas mit Zimmer dahinter   E = leuchtet   N = Neon-Schrift   L = Blätter   F = Hochhaus-Fassade
  // A = Foto-Modelle (Autos ...)   T = Tafeln und Plakate   H = Lichtschein (immer zur Kamera gedreht)
  // Jede Ecke hat: aC Farbe (Wurzel) + umfärbbar?, aS vier Zahlen je nach Material, aUv, bei G noch aG
  const BILDER = {}; for (const k of ['uFC', 'uFR', 'uKC', 'uKR', 'uKE', 'uMC', 'uMP', 'uPf', 'uIn', 'uSC', 'uSR', 'uNeon', 'uTaf']) BILDER[k] = { value: null };
  const fl = F.flaechen.fl, FLN = {}, FSk = fl.map(q => Math.round(120 / q.m) / 120), FM = []; FLN.glatt = 30; FLN.metall = 31; fl.forEach((q, i) => { FLN[q.n] = i; const m = (q.f[0] + q.f[1] + q.f[2]) / 3; FM.push(...q.f.map(v => 1 / v)); });
  const WERTE = { uFS: { value: new Float32Array(FSk) }, uFM: { value: new Float32Array(FM) } };
  const KV = `#include <common>
    attribute vec4 aC; attribute vec4 aS; attribute vec2 aUv; varying vec3 vC; varying vec4 vS; varying vec3 vNW; varying vec2 vUvS; varying float vId;`;
  const VV = `#include <begin_vertex>
    vC = aC.rgb * aC.rgb; vS = aS; vUvS = aUv; vId = 0.37;
    #ifdef USE_INSTANCING
      vNW = mat3(modelMatrix) * (mat3(instanceMatrix) * normal); vId = fract(dot(floor(vec2(instanceMatrix[3].x + uIns, instanceMatrix[3].z) * 0.5 + 0.27), vec2(0.1373, 0.7317)));
      #ifdef USE_INSTANCING_COLOR
        vC *= mix(vec3(1.0), instanceColor, aC.a);
      #endif
    #else
      vNW = mat3(modelMatrix) * normal;
    #endif`;
  const KF = `#include <common>
    varying vec3 vC; varying vec4 vS; varying vec3 vNW; varying vec2 vUvS; varying float vId; uniform sampler2DArray uFC; uniform sampler2DArray uFR; uniform float uFS[${fl.length}]; uniform vec3 uFM[${fl.length}];
    float h21(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
    float hAO = 1.0, hRau = 0.8, hNass = 0.0; vec3 hN;`;
  function patch(m, key, o) {
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, BILDER, WERTE, o.werte || {});
      s.vertexShader = s.vertexShader.replace('#include <common>', KV + (o.vkopf || '')).replace('#include <color_vertex>', '').replace('#include <begin_vertex>', VV + (o.vert || ''));
      s.fragmentShader = s.fragmentShader.replace('#include <common>', KF + (o.kopf || ''));
      for (const k in (o.frag || {})) s.fragmentShader = s.fragmentShader.replace(k.startsWith('#') ? k : '#include <' + k + '>', o.frag[k]);
    };
    m.defines = Object.assign(m.defines || {}, o.def || {}); m.customProgramCacheKey = () => key; return m;
  }
  const std = o => new T.MeshStandardMaterial(Object.assign({ metalness: 0, roughness: 1 }, o));
  const NOR = 'normal = normalize((viewMatrix * vec4(hN, 0.0)).xyz);', RAUH = 'float roughnessFactor = clamp(hRau, 0.03, 1.0);', AO = '{ float mt = smoothstep(0.42, 0.85, hRau); reflectedLight.directSpecular *= mix(1.0, 0.16, mt); reflectedLight.indirectSpecular *= mix(1.0, 0.55, mt); } reflectedLight.indirectDiffuse *= hAO; reflectedLight.indirectSpecular *= hAO; reflectedLight.directDiffuse *= mix(1.0, hAO, 0.35);';
  const NASS = `{ float nz = smoothstep(0.62, 0.95, hN.y) * uFx.w; if (nz > 0.01) { float pf = smoothstep(0.42, 0.66, texture2D(uRau, vec2(vWP.x + uOrg.x, vWP.z) * 0.1).r) * nz; hNass = pf; diffuseColor.rgb *= 1.0 - 0.45 * max(nz * 0.6, pf); hRau = mix(hRau, 0.10, max(nz * 0.45, pf)); } }`;
  const NASS2 = 'if (uOrg.w > 1.5) radiance *= 1.0 - hNass;\n#include <lights_fragment_end>', NASS3 = 'gl_FragColor.a = 1.0 + hNass;';      // nasse Stellen: Spiegelung kommt aus dem Bild (Alpha > 1 heißt nass)
  const MAT = {
    S: patch(std({}), 'S', { frag: {
      color_fragment: `
        { vec3 g = normalize(vNW) * (gl_FrontFacing ? 1.0 : -1.0), a = abs(g), wp = vec3(vWP.x + uOrg.x, vWP.yz), tX = vec3(1.0, 0.0, 0.0), tY = vec3(0.0, 1.0, 0.0); vec2 u = vec2(wp.x, -wp.y); float la = floor(vS.x + 0.5); bool gla = la > 29.5; int li = gla ? 0 : int(la);
          if (vS.w > 0.5) { u = vec2(vUvS.x, -vUvS.y); tX = normalize(cross(vec3(0.0, 1.0, 0.001), g)); tY = cross(g, tX); }
          else if (a.y > 0.64) { u = wp.xz; tY = vec3(0.0, 0.0, -1.0); } else if (a.x > a.z) { u = vec2(wp.z, -wp.y); tX = vec3(0.0, 0.0, 1.0); }
          vec3 q = vec3(u * uFS[li], la), c = texture(uFC, q).rgb * uFM[li], n = texture(uFR, q).rgb; if (gla) { c = vec3(1.0); n = vec3(0.5, 0.5, la > 30.5 ? 0.34 : 0.55); } vec4 m = texture2D(uRau, u * 0.05), m2 = texture2D(uRau, u * vec2(0.5, 0.0333));
          float dr = vS.z / 255.0; c *= 1.0 + (m.r - 0.5) * 0.34 * (0.35 + dr);
          if (a.y < 0.64) c *= (1.0 - dr * 0.42 * smoothstep(0.50, 0.86, m2.r)) * mix(1.0 - 0.45 * dr, 1.0, smoothstep(0.05, 1.3, wp.y + m.a * 0.7));              // Regenspuren, Spritzer am Boden
          diffuseColor.rgb = c * vC; n.xy = n.xy * 2.0 - 1.0; hN = normalize(g + (tX * n.x + tY * n.y) * 1.1); hRau = n.z; hAO = vS.y / 255.0; }
        ` + NASS, normal_fragment_maps: NOR, roughnessmap_fragment: RAUH, aomap_fragment: AO , lights_fragment_end: NASS2, dithering_fragment: NASS3 } }),
    F: patch(std({}), 'F', { kopf: 'uniform sampler2DArray uKC; uniform sampler2DArray uKR; uniform sampler2DArray uKE;\n', frag: {
      color_fragment: `
        vec3 kE; { vec3 g = normalize(vNW), tX = normalize(cross(vec3(0.0, 1.0, 0.0), g)); vec3 q = vec3(vUvS.x + floor(vId * 7.0) * 0.125, -vUvS.y, floor(vS.x + 0.5)), c = texture(uKC, q).rgb, n = texture(uKR, q).rgb; kE = texture(uKE, q).rgb;
          n.xy = n.xy * 2.0 - 1.0; hN = normalize(g + (tX * n.x + vec3(0.0, n.y, 0.0)) * 0.8); hRau = n.z; diffuseColor.rgb = c * vC; hAO = vS.y / 255.0; }`,
      normal_fragment_maps: NOR, roughnessmap_fragment: RAUH, aomap_fragment: AO, emissivemap_fragment: 'totalEmissiveRadiance += kE * kE * uFx.z * 3.2;', lights_physical_fragment: '#include <lights_physical_fragment>\nmaterial.specularColor = mix(vec3(0.14), vec3(0.04), smoothstep(0.15, 0.4, hRau));' } }),
    G: patch(std({}), 'G', { vkopf: 'attribute vec4 aG; varying vec4 vG;\n', vert: '\nvG = aG;', kopf: 'varying vec4 vG; uniform sampler2DArray uIn; vec3 gE, gF;\n', frag: {
      color_fragment: `
        { vec3 N = normalize(vNW), X = normalize(vec3(N.z, 0.0, -N.x)), V = normalize(vWP - cameraPosition), rd = vec3(dot(V, X), V.y, max(-dot(V, N), 0.02)); vec2 u = vUvS, g = vG.xy, ze = floor(u / g * max(vG.zw, 1.0)), fz = fract(u / g * max(vG.zw, 1.0)) * g / max(vG.zw, 1.0);
          float zu = fract(vId * 91.7 + vS.y * 0.1371), z1 = fract(zu * 57.3), z2 = fract(zu * 113.9), z3 = fract(zu * 211.7), art = vS.x, fw = max(length(fwidth(u)), 0.001);
          vec2 rk = min(fz, g / max(vG.zw, 1.0) - fz), ra = min(u, g - u); float ste = art > 1.5 ? 0.028 : 0.022; float rah = 1.0 - smoothstep(ste - fw * 0.5, ste + fw * 0.5, min(rk.x, rk.y)); rah = max(rah, 1.0 - smoothstep(0.055 - fw * 0.5, 0.055 + fw * 0.5, min(ra.x, ra.y)));
          // Zimmer: Strahl bis zur Wand, dort das Rundum-Foto lesen
          float tie = art > 0.5 ? 6.0 : 4.2, hh = art > 0.5 ? max(g.y + 0.6, 3.2) : 2.9, bb = max(g.x + (art > 0.5 ? 0.2 : 1.6), 3.4); vec3 p = vec3(u.x - g.x * 0.5, u.y + vS.w * 0.01, 0.0), sr = sign(rd);
          float t = min(min((sr.x * bb * 0.5 - p.x) / (abs(rd.x) < 1e-4 ? 1e-4 : rd.x), ((rd.y > 0.0 ? hh : 0.0) - p.y) / (abs(rd.y) < 1e-4 ? 1e-4 : rd.y)), tie / rd.z); vec3 h = p + rd * max(t, 0.0), c = h - vec3(0.0, 1.35, tie * 0.45);
          float w = floor(z1 * 4.0) * 1.5708; float la = floor(z2 * 5.99) + (art > 0.5 ? 6.0 : 0.0); vec3 cn = normalize(c); vec2 e = vec2((atan(cn.x, cn.z) + w) / 6.28319 + 0.5, 0.5 - asin(clamp(cn.y, -1.0, 1.0)) / PI);
          vec3 zi = textureLod(uIn, vec3(e, la), clamp(log2(fw * 42.0), 0.0, 6.0)).rgb; zi *= zi; zi = zi / max(1.0 - zi, 0.03);
          float an = art > 0.5 ? 1.0 : step(0.42, z3), hell = dot(uSH[0], vec3(0.0940)) * 0.55; zi *= mix(vec3(hell), mix(vec3(1.0), vec3(1.15, 0.92, 0.66), 0.7) * (art > 0.5 ? 0.85 : 0.95), an * uFx.z) * exp(-h.z * 0.05);
          if (art < 0.5) { float zv = min(u.x, g.x - u.x) / g.x, vo = 0.10 + 0.34 * fract(zu * 17.7) * step(0.35, z2); if (zv < vo && p.y > 0.0) { float fa = 0.72 + 0.28 * sin(u.x * 46.0 + sin(u.y * 1.7) * 1.5); vec3 vh = mix(vec3(0.80, 0.74, 0.64), vec3(0.62, 0.70, 0.72), step(0.6, z1)) * fa; zi = vh * (hell * 0.85 + an * uFx.z * vec3(0.95, 0.62, 0.34) * 0.75); } }   // Vorhang
          float sb = 1.0 - rah; gE = zi * sb * (1.0 - 0.45 * pow(1.0 - rd.z, 3.0)); diffuseColor.rgb = vC * rah; hRau = mix(0.035, 0.5, rah); gF = mix(vec3(0.075), vec3(0.04), rah);
          hN = normalize(N + (vec3(z1, z2, z3) - 0.5) * 0.016 * sb); hAO = 1.0; }`,
      normal_fragment_maps: NOR, roughnessmap_fragment: RAUH, aomap_fragment: '', emissivemap_fragment: 'totalEmissiveRadiance += gE;', lights_physical_fragment: '#include <lights_physical_fragment>\nmaterial.specularColor = gF;' } }),
    E: patch(new T.MeshBasicMaterial(), 'E', { frag: { color_fragment: 'diffuseColor.rgb = vC * vS.x * 0.125 * mix(1.0, 0.03 + uFx.z, vS.y / 255.0);' } }),
    N: patch(new T.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, side: T.DoubleSide, fog: false }), 'N', { kopf: 'uniform sampler2D uNeon;\n', frag: {
      color_fragment: `
        { vec2 n = texture2D(uNeon, vUvS).rg, w = textureLod(uNeon, vUvS, 3.4).rg, w2 = textureLod(uNeon, vUvS, 5.0).rg; float an = 0.25 + 0.75 * uFx.z, fl = vS.z > 0.5 ? step(0.08, fract(sin(floor(uFx.y * 9.0) * 12.9898 + vId * 40.0) * 43758.5)) : 1.0; vec3 fa = vC;
          float ro = vS.y > 0.5 ? n.g : n.r; vec3 c = (mix(fa, vec3(1.0), 0.16) * ro * vS.x * 0.30 + fa * (w.r * 2.6 + w2.r * 2.2 + w2.g * 0.15)) * an * fl; if (vS.w > 0.5) { float gy = 1.0 - abs(vUvS.y); c = fa * vS.x * 0.012 * gy * gy * an; } diffuseColor.rgb = c * (1.0 - dunstA(vWP - cameraPosition)); }` } }),
    L: patch(std({ side: T.DoubleSide, alphaToCoverage: true }), 'L', { kopf: 'uniform sampler2DArray uPf;\n', vert: '', frag: {
      map_fragment: `{ vec4 lc = texture(uPf, vec3(vUvS, floor(vS.x + 0.5))); vec2 lx = dFdx(vUvS) * 512.0, ly = dFdy(vUvS) * 512.0; lc.a *= 1.0 + 0.34 * clamp(0.5 * log2(max(dot(lx, lx), dot(ly, ly)) + 1e-6), 0.0, 6.0); float al = clamp((lc.a - 0.40) / max(fwidth(lc.a), 0.05) + 0.5, 0.0, 1.0); if (al < 0.08) discard; diffuseColor = vec4(lc.rgb * vC, al); hAO = vS.z / 255.0; hRau = 0.62; hN = normalize(vNW); }`,
      color_fragment: '', normal_fragment_begin: 'vec3 normal = normalize((viewMatrix * vec4(hN, 0.0)).xyz); vec3 geometryNormal = normal; float faceDirection = 1.0;', normal_fragment_maps: '', roughnessmap_fragment: RAUH, aomap_fragment: AO,
      lights_fragment_end: `#include <lights_fragment_end>
        { float ge = max(dot(normalize(vViewPosition), -uSunV), 0.0), tr = (0.32 * max(-dot(normal, uSunV), 0.0) + 0.30 * pow(ge, 3.0) + 0.08) * hAO; reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.25, 1.15, 0.45) * directSonne * tr; reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(1.1, 1.05, 0.6) * shE(-hN) * 0.35 * hAO; }` } }),
    A: patch(new T.MeshPhysicalMaterial({ clearcoat: 1, clearcoatRoughness: 0.05 }), 'A', { vkopf: 'attribute float aK; varying float vK;\n', vert: '\nvK = aK;', kopf: 'varying float vK; uniform sampler2DArray uMC; uniform sampler2DArray uMP; float aCC = 0.0, aMe = 0.0; vec3 aE = vec3(0.0), aF = vec3(0.04);\n', frag: {
      color_fragment: `
        { float k = floor(vK + 0.5), art = floor(k / 32.0), la = k - art * 32.0; vec3 c = texture(uMC, vec3(vUvS, la)).rgb, p = texture(uMP, vec3(vUvS, la)).rgb; hN = normalize(vNW); hRau = p.g; aMe = p.b;
          if (art < 0.5) { c = mix(c, c * 1.65 * vC, p.r); aCC = p.r; hRau = mix(p.g, 0.45, p.r); }
          else if (art < 1.5) { c = vec3(0.012, 0.014, 0.016); hRau = 0.03; aMe = 0.0; aF = vec3(0.09); aE = vec3(0.10, 0.075, 0.05) * uFx.z * 0.12; }
          else if (art < 2.5) { float rot = smoothstep(0.10, 0.35, c.r - c.g); aE = c * c * mix(9.0, 3.4, rot) * uFx.z; c *= 0.8; hRau = 0.12; aMe = 0.0; aF = vec3(0.06); }
          else if (art < 3.5) { if (p.r < 0.5) discard; hRau = 0.5; }
          else { float an = step(0.62, texture2D(uRau, vUvS * vec2(9.0, 7.0) + vId).b); hRau = mix(p.g, 0.06, p.r); aF = mix(vec3(0.04), vec3(0.12), p.r); aE = p.r * an * vec3(1.0, 0.78, 0.5) * uFx.z * 1.3; }
          diffuseColor.rgb = c; }`,
      normal_fragment_maps: NOR, clearcoat_normal_fragment_begin: 'vec3 clearcoatNormal = normal;', roughnessmap_fragment: RAUH, metalnessmap_fragment: 'float metalnessFactor = aMe;', emissivemap_fragment: 'totalEmissiveRadiance += aE;',
      lights_physical_fragment: '#include <lights_physical_fragment>\nmaterial.clearcoat = aCC; material.specularColor = mix(aF, diffuseColor.rgb, metalnessFactor);' } }),
    T: patch(std({}), 'T', { kopf: 'uniform sampler2D uTaf;\n', frag: { color_fragment: 'diffuseColor.rgb = texture2D(uTaf, vUvS).rgb * vC; hN = normalize(vNW); hRau = 0.42;', normal_fragment_maps: NOR, roughnessmap_fragment: RAUH, emissivemap_fragment: 'totalEmissiveRadiance += diffuseColor.rgb * uFx.z * vS.x * 0.01;' } }),
    H: patch(new T.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, fog: false }), 'H', { frag: {
      color_fragment: 'float hl = length(vUvS); if (hl > 1.0) discard; diffuseColor.rgb = vC * vS.x * 0.02 * uFx.z * (pow(1.0 - hl, 3.0) + 2.0 * exp(-hl * hl * 90.0)) * (1.0 - dunstA(vWP - cameraPosition));' } }),
  };
  // Blätter bewegen sich im Wind (auch im Schatten)
  const WIND = `
    #ifdef USE_INSTANCING
      { float wf = aS.y / 255.0, wp = (instanceMatrix[3].x + uIns) * 0.35 + instanceMatrix[3].z * 0.5; wf *= wf; float a = sin(uFx.y * 1.1 + wp) + 0.5 * sin(uFx.y * 2.7 + wp * 2.3 + position.y);
        transformed += vec3(0.16 * a, 0.05 * sin(uFx.y * 3.1 + wp + position.x * 2.0), 0.12 * sin(uFx.y * 1.4 + wp * 1.7)) * wf; transformed.y += 0.05 * sin(uFx.y * 6.3 + position.x * 5.0 + position.z * 4.0) * wf; }
    #endif`;
  { const alt = MAT.L.onBeforeCompile; MAT.L.onBeforeCompile = s => { alt(s); s.vertexShader = s.vertexShader.replace('vId = 0.37;', 'vId = 0.37;' + WIND); }; }
  // Lichtschein: Viereck immer zur Kamera
  { const alt = MAT.H.onBeforeCompile; MAT.H.onBeforeCompile = s => { alt(s); s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n{ float g = aS.y * 0.02; mvPosition.xy += aUv * g; mvPosition.xyz *= 1.0 - 0.3 / max(length(mvPosition.xyz), 1.0); gl_Position = projectionMatrix * mvPosition; }'); }; }
  const blattTiefe = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide });
  blattTiefe.onBeforeCompile = s => { s.uniforms.uPf = BILDER.uPf;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aS; attribute vec2 aUv; varying vec3 vPf;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPf = vec3(aUv, aS.x);' + WIND);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPf; uniform sampler2DArray uPf;').replace('#include <map_fragment>', 'if (texture(uPf, vec3(vPf.xy, floor(vPf.z + 0.5))).a < 0.45) discard;'); };
  blattTiefe.customProgramCacheKey = () => 'blatt';

  // ---------------- Straße, Boden und Wasser: Netze, die mitwandern; miami.js sagt, wie es an jeder Stelle aussieht ----------------
  const welt = new T.Group(), frei = new T.Group(); welt.userData.welt = frei.userData.welt = true; scene.add(welt, frei);       // welt wandert mit der Strecke, frei bleibt beim Scooter
  const netz = (at, ix, m, ro) => { const g = new T.BufferGeometry(); for (const k in at) g.setAttribute(k, new T.BufferAttribute(at[k][0], at[k][1]).setUsage(T.DynamicDrawUsage)); g.setIndex(ix); const o = new T.Mesh(g, m); o.frustumCulled = false; o.receiveShadow = true; o.renderOrder = ro; welt.add(o); return g; };
  const RX = []; for (let x = -160; x < 340; x += 5) RX.push(x); for (let x = 340; x <= 900; x += 20) RX.push(x);
  const strM = patch(std({}), 'strasse', { vkopf: 'attribute vec4 aR; varying vec4 vR;\n', vert: '\nvR = aR;', kopf: 'varying vec4 vR; uniform sampler2DArray uSC; uniform sampler2DArray uSR; uniform vec3 uSM[2]; float nah;\n', werte: { uSM: { value: new Float32Array([...F.flaechen.str.f, ...F.flaechen.str.f2].map(v => 1 / v)) } }, frag: {
    color_fragment: `
      { vec2 p = vec2(vWP.x + uOrg.x, vWP.z); float z = p.y, aa = max(fwidth(z), 0.0006), ax = max(fwidth(p.x), 0.0006); nah = 1.0 / (1.0 + dot(vWP - cameraPosition, vWP - cameraPosition) * 0.004);
        vec3 c1 = texture(uSC, vec3(p * 0.4333333, 0.0)).rgb * uSM[0], n1 = texture(uSR, vec3(p * 0.4333333, 0.0)).rgb, c2 = texture(uSC, vec3(p.yx * 0.125, 1.0)).rgb * uSM[1], n2 = texture(uSR, vec3(p.yx * 0.125, 1.0)).rgb;
        vec4 g = texture2D(uRau, p * 0.025), m = texture2D(uRau, p * 0.1333333), fe = texture2D(uRau, p * 1.2);
        #define SPUR(q) exp(-(z - (q)) * (z - (q)) * 12.0)
        #define STRICH(q, w) (1.0 - smoothstep((w) * 0.5 - aa * 0.5, (w) * 0.5 + aa * 0.5, abs(z - (q))))
        float tr = SPUR(-0.05) + SPUR(1.55) + SPUR(-3.55) + SPUR(-1.95), oel = (SPUR(0.75) + SPUR(-2.75)) * smoothstep(0.35, 0.75, m.r);
        vec3 c = mix(vec3(0.088, 0.086, 0.086), vec3(0.125, 0.117, 0.107), vR.w) * mix(vec3(1.0), c1, 0.95) * mix(vec3(1.0), c2, vR.z) * (0.76 + 0.48 * g.r); hRau = clamp(n1.z * 1.02 - 0.12 * tr, 0.2, 1.0);
        // Flicken im Belag, Teer-Nähte
        vec2 ze = vec2(mod(floor(p.x / 12.0), 10.0), floor((z + 8.0) / 3.5)), lo = vec2(fract(p.x / 12.0) * 12.0, fract((z + 8.0) / 3.5) * 3.5); float h = h21(ze + 3.7);
        if (h < 0.30 * vR.z) { vec2 a0 = vec2(0.6 + h * 9.0, 0.35), a1 = a0 + vec2(1.6 + 7.0 * fract(h * 71.0), 1.0 + 1.6 * fract(h * 37.0)), d = max(a0 - lo, lo - a1); float k = max(d.x, d.y), inn = 1.0 - smoothstep(-aa, aa, k); c *= mix(1.0, 0.66 + 0.5 * fract(h * 97.0), inn); float ra = 1.0 - smoothstep(0.02, 0.035 + aa, abs(k)); c = mix(c, vec3(0.022), ra * 0.75); hRau = mix(hRau, 0.45, ra); }
        float te = 1.0 - smoothstep(0.004, 0.010, abs(texture2D(uRau, p * vec2(0.0166667, 0.05)).a - 0.52)); te *= vR.z * smoothstep(0.45, 0.6, g.g); c = mix(c, vec3(0.020), te * 0.85); hRau = mix(hRau, 0.35, te);
        c *= 1.0 - 0.17 * tr - 0.22 * oel;
        // Rinne aus Beton am Rand
        float pa = clamp(vR.x, 0.0, 1.0), ri = max(smoothstep(2.20 - aa, 2.20 + aa, z), pa * (1.0 - smoothstep(-7.12 - aa, -7.12 + aa, z))); float fu = 1.0 - smoothstep(0.006, 0.012 + ax, abs(fract(p.x / 3.0) - 0.5) * 3.0 - 1.488); fu = 1.0 - fu; c = mix(c, vec3(0.27, 0.255, 0.235) * (0.55 + 0.45 * c1.g) * (0.75 + 0.4 * m.g) * (1.0 - 0.5 * fu), ri); hRau = mix(hRau, 0.85, ri);
        // Farbe: doppelte gelbe Mitte, weiße Randlinien, Parkplätze
        float ab = smoothstep(0.10, 0.52, fe.b * 0.45 + n1.z * 0.25 + m.b * 0.45 - 0.10 * tr) * (0.90 - 0.35 * smoothstep(0.55, 0.9, g.a)), ge = STRICH(-1.10, 0.105) + STRICH(-0.90, 0.105), we = STRICH(2.08, 0.115);
        float pk = abs(mod(p.x + 3.3333, 6.6666667) - 3.3333), pl = 1.0 - smoothstep(0.052 - ax * 0.5, 0.052 + ax * 0.5, pk); we += pa * (STRICH(-4.56, 0.105) + pl * smoothstep(-7.05 - aa, -7.05 + aa, z) * (1.0 - smoothstep(-4.56 - aa, -4.56 + aa, z))) + (1.0 - min(abs(vR.x), 1.0)) * STRICH(-4.10, 0.115); ge *= vR.y;
        c = mix(c, vec3(0.62, 0.33, 0.035) * (0.70 + 0.30 * c1.g), clamp(ge, 0.0, 1.0) * ab); c = mix(c, vec3(0.62, 0.61, 0.58) * (0.70 + 0.30 * c1.g), clamp(we, 0.0, 1.0) * ab); hRau = mix(hRau, 0.55, clamp(ge + we, 0.0, 1.0) * ab);
        // Sand vom Strand am rechten Rand
        float sa = vR.w * smoothstep(0.9, 2.5, z + (m.r - 0.5) * 1.6) * smoothstep(0.42, 0.72, fe.g * 0.35 + m.a * 0.75); c = mix(c, vec3(0.40, 0.31, 0.20) * (0.7 + 0.3 * c1.g), sa * 0.75);
        n1.xy = (n1.xy * 2.0 - 1.0) * (1.0 - te) + (n2.xy * 2.0 - 1.0) * vR.z; hN = normalize(vec3(n1.x * 1.1, 1.0, -n1.y * 1.1)); diffuseColor.rgb = c; hAO = 1.0 - 0.35 * pa * (1.0 - smoothstep(-7.3, -6.9, z)); }
      ` + NASS + ' hN = normalize(mix(hN, vec3(0.0, 1.0, 0.0), hNass * 0.92));', normal_fragment_maps: NOR, roughnessmap_fragment: RAUH, aomap_fragment: AO, lights_fragment_end: NASS2, dithering_fragment: NASS3 } });
  const strA = { position: [new Float32Array(RX.length * 6), 3], normal: [new Float32Array(RX.length * 6), 3], aR: [new Float32Array(RX.length * 8), 4], aC: [new Float32Array(RX.length * 8), 4], aS: [new Float32Array(RX.length * 8), 4], aUv: [new Float32Array(RX.length * 4), 2] };
  const strI = []; RX.forEach((x, i) => { strA.position[0].set([x, 0, -7.72, x, 0, 2.62], i * 6); strA.normal[0].set([0, 1, 0, 0, 1, 0], i * 6); if (i) { const b = i * 2, a = b - 2; strI.push(a, a + 1, b, b, a + 1, b + 1); } });
  const strG = netz(strA, strI, strM, 20);

  // --- Boden: Sand, Rasen, Wiese, Erde nach Gewicht gemischt ---
  const bodM = patch(std({}), 'boden', { vkopf: 'attribute vec4 aW; varying vec4 vW;\n', vert: '\nvW = aW;', kopf: 'varying vec4 vW;\n', frag: {
    color_fragment: `
      { vec2 u = vec2(vWP.x + uOrg.x, vWP.z), ux = dFdx(u), uy = dFdy(u); vec3 g = normalize(vNW), c = vec3(0.0), n = vec3(0.0); vec4 m = texture2D(uRau, u * 0.025), m2 = texture2D(uRau, u * 0.2); float su = 0.0;
        #define LAGE(w, i, fa) if (w > 0.01) { float f = uFS[i]; c += w * (fa) * textureGrad(uFC, vec3(u * f, float(i)), ux * f, uy * f).rgb * uFM[i]; n += w * textureGrad(uFR, vec3(u * f, float(i)), ux * f, uy * f).rgb; su += w; }
        LAGE(vW.x, ${FLN.sand}, vec3(0.60, 0.49, 0.35) * (0.80 + 0.35 * m.r) * (0.88 + 0.24 * m2.a))
        LAGE(vW.y, ${FLN.rasen}, vec3(0.085, 0.150, 0.030) * (0.65 + 0.6 * m.r))
        LAGE(vW.z, ${FLN.wiese}, mix(vec3(0.11, 0.15, 0.040), vec3(0.24, 0.20, 0.085), smoothstep(0.35, 0.75, m.g)) * (0.65 + 0.6 * m.r))
        LAGE(vW.w, ${FLN.erde}, vec3(0.30, 0.225, 0.15) * (0.65 + 0.6 * m.r))
        c /= max(su, 0.01); n /= max(su, 0.01); float na = smoothstep(-1.15, -1.95, vWP.y + (m2.r - 0.5) * 0.5); c *= 1.0 - 0.52 * na; hRau = mix(0.66 + 0.34 * n.z, 0.16, na * 0.9);         // Boden ist rau, nur der nasse Rand am Wasser glänzt
        n.xy = (n.xy * 2.0 - 1.0) * (1.0 - 0.8 * na); hN = normalize(g + vec3(n.x, 0.0, -n.y) * 1.2 + vec3(m.a - 0.5, 0.0, m.b - 0.5) * 0.25 * vW.x * (1.0 - na)); diffuseColor.rgb = c; hAO = 1.0; }`, normal_fragment_maps: NOR, roughnessmap_fragment: RAUH, aomap_fragment: AO } });
  const ZR = [2.6, 4, 6, 8, 9.5, 10.5, 12, 14, 17, 21, 26, 32, 38, 44, 50, 58, 70, 90, 120, 170, 240, 340, 520, 900], ZL = ZR.map(z => -z - (z < 10 ? 2 : 2)), BX = RX, NB = BX.length;
  const bod = [ZR, ZL].map(Z => { const n = NB * Z.length, at = { position: [new Float32Array(n * 3), 3], normal: [new Float32Array(n * 3), 3], aW: [new Float32Array(n * 4), 4], aC: [new Float32Array(n * 4), 4], aS: [new Float32Array(n * 4), 4], aUv: [new Float32Array(n * 2), 2] }, ix = [];
    for (let j = 0; j < Z.length - 1; j++) for (let i = 0; i < NB - 1; i++) { const a = j * NB + i, b = a + 1, c = a + NB, d = c + 1; Z === ZR ? ix.push(a, c, b, b, c, d) : ix.push(a, b, c, b, d, c); }
    return { Z, g: netz(at, ix, bodM, 22) }; });

  // --- Wasser: Tiefe kommt vom Boden darunter ---
  const WY = -2.2, wasN = (() => {                            // Wellen als Normalen-Bild, aus dem Rauschen gerechnet
    const n = 256, s = noiT.image.data, d = new Uint8Array(n * n * 4), h = (x, y) => { const i = (mod(y, n) * n + mod(x, n)) * 4; return s[i] * 0.4 + s[i + 1] * 0.4 + s[i + 2] * 0.2; };
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = (h(x - 1, y) - h(x + 1, y)) / 12, b = (h(x, y - 1) - h(x, y + 1)) / 12, l = 1 / sqrt(a * a + b * b + 1), i = (y * n + x) * 4; d[i] = (a * l * 0.5 + 0.5) * 255; d[i + 1] = (b * l * 0.5 + 0.5) * 255; d[i + 2] = (l * 0.5 + 0.5) * 255; d[i + 3] = 255; }
    const t = new T.DataTexture(d, n, n, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
  })();
  const wasM = new T.ShaderMaterial({ uniforms: Object.assign({}, G, { uW: { value: wasN }, uTief: { value: { x: 0.02, y: 0.10, z: 0.13 } }, uFlach: { value: { x: 0.10, y: 0.42, z: 0.42 } }, uWell: { value: 1 } }), fog: false,
    vertexShader: `#include <common>
      attribute float aT; varying float vT; void main() { vec3 transformed = position; vT = aT;\n#include <project_vertex>\n}`,
    fragmentShader: '#include <common>\n' + SC.welt_licht + `
      varying float vT; uniform sampler2D uW; uniform vec3 uTief, uFlach; uniform float uWell;
      void main() {
        vec3 q = vWP - cameraPosition; float d = length(q); vec3 V = -q / d; vec2 p = vec2(vWP.x + uOrg.x, vWP.z); float t = uFx.y;
        vec2 w = (texture2D(uW, p * 0.025 + t * vec2(0.004, -0.007)).xy + texture2D(uW, p * 0.1 + t * vec2(-0.013, -0.018)).xy + texture2D(uW, p * 0.4 + t * vec2(0.03, -0.045)).xy * 0.8 + texture2D(uW, p.yx * 1.1 + t * vec2(0.06, 0.05)).xy * 0.5) * 2.0 - 3.3;
        float fl = 1.0 / (1.0 + d * 0.006), ti = max(vT, 0.0); w *= 0.42 * uWell * fl * mix(0.35, 1.0, smoothstep(0.0, 1.0, ti)); vec3 N = normalize(vec3(w.x, 1.0, w.y));
        float f = 0.02 + 0.98 * pow(1.0 - max(dot(N, V), 0.0), 5.0); f *= mix(1.0, 0.72, smoothstep(80.0, 900.0, d)); vec3 R = reflect(-V, N); R.y = abs(R.y) + 0.02; float ro = 0.10 + 0.25 * (1.0 - fl);
        vec3 sch = uSunC * schatten(vWP, vec3(0.0, 1.0, 0.0)), li = shE(vec3(0.0, 1.0, 0.0)) + sch * max(uSunD.y, 0.0);
        float k = exp(-ti * 0.42), al = smoothstep(0.52, 0.74, texture2D(uRau, p * 0.0166667).r) * smoothstep(0.8, 2.2, ti); vec3 bo = mix(uTief, uFlach, k); bo = mix(bo, uTief * vec3(0.7, 0.8, 0.75), al * 0.55);
        bo = mix(bo, vec3(0.52, 0.45, 0.34), exp(-ti * 2.4) * 0.75); float ka = texture2D(uRau, p * 0.4 + t * 0.02).a * texture2D(uRau, p * 0.45 - t * 0.017).a; bo *= 1.0 + 1.6 * smoothstep(0.22, 0.42, ka) * exp(-ti * 0.7) * fl;              // Licht-Muster im flachen Wasser
        vec3 c = bo * li * (1.0 - f) + envR(R, ro) * f; vec3 H = normalize(V + uSunD); float a2 = pow(0.10 + 0.10 * (1.0 - fl), 4.0), nh = max(dot(N, H), 0.0), dn = nh * nh * (a2 - 1.0) + 1.0; c += sch * f * min(a2 / (dn * dn) * 0.25 / max(0.15, uSunD.y + 0.1), 60.0) * 0.6;
        // Schaum: Wellen, die an den Strand laufen
        float sn = texture2D(uRau, p * vec2(0.05, 0.2)).r, ph = ti * 1.55 + t * 0.32 + sn * 1.6, wl = pow(0.5 + 0.5 * sin(ph * 6.28318 * 0.5), 14.0) * smoothstep(1.9, 0.25, ti), rd = smoothstep(0.30, 0.02, ti + 0.12 * sin(t * 0.8 + sn * 9.0)); float s2 = texture2D(uRau, p * 0.5 + t * 0.01).a * 0.6 + texture2D(uRau, p * 1.3).g * 0.5;
        float sm = uWell * clamp((wl + rd) * smoothstep(0.30, 0.62, s2 + 0.35 * (wl + rd)), 0.0, 1.0); c = mix(c, vec3(0.82) * li, sm * 0.92);
        c = mix(c, dunstF(normalize(q)), dunstA(q)); gl_FragColor = vec4(c, 1.0); }` });
  const WZ = [-1500, -900, -500, -300, -180, -110, -80, -60, -48, -40, -33, -27, -22, -18, -15, -12.5, -10.5, -9, 9, 10.5, 12.5, 15, 18, 22, 27, 32, 36, 40, 44, 48, 52, 56, 62, 70, 80, 110, 180, 300, 500, 900, 1500];
  const wasA = { position: [new Float32Array(NB * WZ.length * 3), 3], aT: [new Float32Array(NB * WZ.length), 1] }, wasI = []; for (let j = 0; j < WZ.length - 1; j++) for (let i = 0; i < NB - 1; i++) { const a = j * NB + i, b = a + 1, c = a + NB, d = c + 1; wasI.push(a, c, b, b, c, d); }
  const wasG = netz(wasA, wasI, wasM, 24), wasO = welt.children[welt.children.length - 1]; wasO.receiveShadow = false;

  // ---------------- Bau-Kasten: viele Teile zu einem Modell zusammensetzen (Vorne = +z) ----------------
  class Bau {
    constructor() { this.t = {}; this.A = [0, 0, 0, 1, 0, 1]; this.st = []; this.kl = 'S'; this.f = [1, 1, 1]; this.um = 0; this.s = [0, 255, 0, 0]; }
    k(kl, f, s, um) { this.kl = kl; if (f !== undefined) this.f = typeof f === 'number' ? C(f) : f; if (s) this.s = s; this.um = um ? 255 : 0; return this; }
    mat(n, f, o) { o = o || {}; return this.k('S', f === undefined ? (fl[FLN[n]] || fl[2]).f : f, [FLN[n], o.ao === undefined ? 255 : o.ao, o.dreck || 0, 0], o.um); }        // Foto-Oberfläche n, Farbe f (sonst natürlich), um = pro Haus umfärbbar
    wo(x, y, z, ry, s) { const [a, b, c, k, d, g] = this.A, e = cos(ry || 0), h = sin(ry || 0); this.st.push(this.A); this.A = [a + (x * k + z * d) * g, b + y * g, c + (-x * d + z * k) * g, k * e - d * h, k * h + d * e, g * (s || 1)]; return this; }
    zu() { this.A = this.st.pop(); return this; }
    ecke(p, n, u, g) {
      const [a, b, c, k, d, q] = this.A, t = this.t[this.kl] || (this.t[this.kl] = { p: [], n: [], c: [], s: [], u: [], g: [], i: [] });
      t.p.push(a + (p[0] * k + p[2] * d) * q, b + p[1] * q, c + (-p[0] * d + p[2] * k) * q); t.n.push(n[0] * k + n[2] * d, n[1], -n[0] * d + n[2] * k);
      t.c.push(...this.f.map(v => sqrt(clamp(v, 0, 1)) * 255), this.um); t.s.push(...this.s); t.u.push(u ? u[0] : 0, u ? u[1] : 0); if (g) t.g.push(...g);
      return t.p.length / 3 - 1;
    }
    dreieck(a, b, c) { this.t[this.kl].i.push(a, b, c); return this; }
    vier(a, b, c, d, n, u, g) {                                // Viereck gegen den Uhrzeiger, von außen gesehen
      if (!n) { const x = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], y = [d[0] - a[0], d[1] - a[1], d[2] - a[2]]; n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]]; const l = Math.hypot(...n) || 1; n = n.map(v => v / l); }
      const N = Array.isArray(n[0]) ? n : [n, n, n, n], e = [a, b, c, d].map((p, i) => this.ecke(p, N[i], u && u[i], g)); return this.dreieck(e[0], e[1], e[2]).dreieck(e[0], e[2], e[3]);
    }
    kasten(x0, y0, z0, x1, y1, z1, weg) {                      // weg: Seiten, die man nicht sieht (u unten, o oben, v vorne, h hinten, l links, r rechts)
      weg = weg || ''; const w = c => weg.indexOf(c) < 0;
      if (w('v')) this.vier([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]); if (w('h')) this.vier([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]);
      if (w('r')) this.vier([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]); if (w('l')) this.vier([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]);
      if (w('o')) this.vier([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]); if (w('u')) this.vier([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]); return this;
    }
    rund(x, y, z, r0, r1, h, n, o) {                           // stehender Zylinder oder Kegel; o: { deckel, boden, a0, a1 (Winkel) }
      o = o || {}; const a0 = o.a0 || 0, a1 = o.a1 === undefined ? 2 * PI : o.a1, s3 = this.s[3], ny = (r0 - r1) / (Math.hypot(h, r0 - r1) || 1), nh = sqrt(1 - ny * ny); if (this.kl === 'S') this.s = [this.s[0], this.s[1], this.s[2], 1]; let v = null;
      for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, c = sin(a), d = cos(a), u = a * max(r0, r1), N = [c * nh, ny, d * nh], e = [this.ecke([x + c * r0, y, z + d * r0], N, [u, y]), this.ecke([x + c * r1, y + h, z + d * r1], N, [u, y + h])]; if (v) this.dreieck(v[0], e[0], e[1]).dreieck(v[0], e[1], v[1]); v = e; }
      this.s = [this.s[0], this.s[1], this.s[2], s3];
      for (const [q, yy, r, ny2] of [[o.deckel, y + h, r1, 1], [o.boden, y, r0, -1]]) if (q) { const m = this.ecke([x, yy, z], [0, ny2, 0]); let p = null; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, e = this.ecke([x + sin(a) * r, yy, z + cos(a) * r], [0, ny2, 0]); if (p !== null) ny2 > 0 ? this.dreieck(m, p, e) : this.dreieck(m, e, p); p = e; } }
      return this;
    }
    rohr(P, r, n, o) {                                         // Rohr entlang von Punkten; r: Zahl oder Funktion(0..1)
      o = o || {}; const R = typeof r === 'function' ? r : () => r, s3 = this.s[3]; if (this.kl === 'S') this.s = [this.s[0], this.s[1], this.s[2], 1]; let v = null, L = 0, bx = null;
      const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], nor = a => { const l = Math.hypot(...a) || 1; return a.map(q => q / l); }, kr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
      P.forEach((p, i) => { const t = nor(sub(P[min(i + 1, P.length - 1)], P[max(i - 1, 0)])); if (i) L += Math.hypot(...sub(p, P[i - 1])); if (!bx) bx = nor(kr(abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], t)); const by = nor(kr(t, bx)); bx = nor(kr(by, t)); const rr = R(i / (P.length - 1)), e = [];
        for (let j = 0; j <= n; j++) { const a = j / n * 2 * PI, c = cos(a), d = sin(a), N = [bx[0] * c + by[0] * d, bx[1] * c + by[1] * d, bx[2] * c + by[2] * d]; e.push(this.ecke([p[0] + N[0] * rr, p[1] + N[1] * rr, p[2] + N[2] * rr], N, [a * rr, L])); }
        if (v) for (let j = 0; j < n; j++) this.dreieck(v[j], v[j + 1], e[j + 1]).dreieck(v[j], e[j + 1], e[j]); v = e; });
      this.s = [this.s[0], this.s[1], this.s[2], s3]; return this;
    }
    kugel(x, y, z, a, b, c, n, m, o) {
      o = o || {}; const t0 = o.t0 || 0, t1 = o.t1 === undefined ? PI : o.t1, E = [];
      for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const t = t0 + (t1 - t0) * j / m, w = i / n * 2 * PI, q = [sin(t) * sin(w), cos(t), sin(t) * cos(w)], l = Math.hypot(q[0] / a, q[1] / b, q[2] / c); E.push(this.ecke([x + q[0] * a, y + q[1] * b, z + q[2] * c], [q[0] / a / l, q[1] / b / l, q[2] / c / l], [w * a, t * b])); }
      for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const p = j * (n + 1) + i, q = p + n + 1; this.dreieck(E[p], E[q], E[q + 1]).dreieck(E[p], E[q + 1], E[p + 1]); } return this;
    }
    zug(P, x0, x1, glatt) {                                    // Querschnitt [z, y] entlang x ziehen (von oben her im Uhrzeiger: Oberseite zuerst nach +z)
      for (let i = 0; i < P.length - 1; i++) { const [z0, y0] = P[i], [z1, y1] = P[i + 1], l = Math.hypot(z1 - z0, y1 - y0) || 1, n = [0, (z1 - z0) / l, -(y1 - y0) / l]; this.vier([x0, y0, z0], [x0, y1, z1], [x1, y1, z1], [x1, y0, z0], n); } return this;
    }
    wand(x0, x1, y0, y1, L, z) {                               // Wand nach vorne (+z) mit Löchern L = [{x0, x1, y0, y1, tief}]
      z = z || 0; const X = [...new Set([x0, x1, ...L.flatMap(l => [l.x0, l.x1])])].sort((a, b) => a - b), Y = [...new Set([y0, y1, ...L.flatMap(l => [l.y0, l.y1])])].sort((a, b) => a - b);
      for (let j = 0; j < Y.length - 1; j++) for (let i = 0, a = null; i < X.length; i++) {      // nebeneinander liegende Stücke zusammenfassen
        const cx = i < X.length - 1 ? (X[i] + X[i + 1]) / 2 : 1e9, cy = (Y[j] + Y[j + 1]) / 2, frei = i < X.length - 1 && !L.some(l => cx > l.x0 && cx < l.x1 && cy > l.y0 && cy < l.y1);
        if (frei && a === null) a = X[i]; if (!frei && a !== null) { this.vier([a, Y[j], z], [X[i], Y[j], z], [X[i], Y[j + 1], z], [a, Y[j + 1], z], [0, 0, 1]); a = null; } }
      for (const l of L) { const t = z - (l.tief === undefined ? 0.16 : l.tief), ao = this.s[1]; this.s = [this.s[0], ao * 0.72, this.s[2], this.s[3]];
        this.vier([l.x0, l.y1, t], [l.x1, l.y1, t], [l.x1, l.y1, z], [l.x0, l.y1, z], [0, -1, 0]); this.vier([l.x0, l.y0, z], [l.x1, l.y0, z], [l.x1, l.y0, t], [l.x0, l.y0, t], [0, 1, 0]); this.vier([l.x0, l.y0, z], [l.x0, l.y0, t], [l.x0, l.y1, t], [l.x0, l.y1, z], [1, 0, 0]); this.vier([l.x1, l.y0, t], [l.x1, l.y0, z], [l.x1, l.y1, z], [l.x1, l.y1, t], [-1, 0, 0]); this.s = [this.s[0], ao, this.s[2], this.s[3]]; }
      return this;
    }
    glas(x0, x1, y0, y1, z, nx, ny, art, rahmen, bruest) {      // Fenster mit Zimmer: art 0 Hotelzimmer, 1 Laden, 2 Büro; bruest = Höhe über dem Zimmerboden (m)
      const v = [this.kl, this.f, this.um, this.s], w = x1 - x0, h = y1 - y0; this.k('G', rahmen === undefined ? 0xdedbd2 : rahmen, [art || 0, floor(hash(x0 * 97 + y0 * 31, floor(z * 10) + 5) * 255), 0, (bruest === undefined ? 0.85 : bruest) * 100]);
      this.vier([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], [0, 0, 1], [[0, 0], [w, 0], [w, h], [0, h]], [w, h, nx || 1, ny || 1]); [this.kl, this.f, this.um, this.s] = v; return this;
    }
    leucht(f, kraft, immer) { return this.k('E', f, [min(255, (kraft || 4) * 8), immer ? 0 : 255, 0, 0]); }                                                   // selbst leuchtend; danach kasten, rohr ...
    neon(n, x, y, z, b, f, o) {                                // Neon-Schrift aus dem Atlas, Breite b (Mitte bei x, y)
      o = o || {}; const q = F.schilder.n[n], W = F.schilder.W, H = F.schilder.H, h = b * q[3] / q[2], u0 = q[0] / W, u1 = (q[0] + q[2]) / W, v0 = q[1] / H, v1 = (q[1] + q[3]) / H, v = [this.kl, this.f, this.um, this.s];
      this.k('N', f, [o.kraft || 12, o.voll ? 1 : 0, o.flackern ? 1 : 0, 0], o.um).vier([x - b / 2, y - h / 2, z], [x + b / 2, y - h / 2, z], [x + b / 2, y + h / 2, z], [x - b / 2, y + h / 2, z], [0, 0, 1], [[u0, v1], [u1, v1], [u1, v0], [u0, v0]]); [this.kl, this.f, this.um, this.s] = v; return this;
    }
    tafel(n, x, y, z, b, hell) {                               // Strassentafel oder Plakat aus dem Bilder-Atlas
      const q = F.schilder.tn[n], h = b * q[3] / q[2], u0 = (q[0] + 0.5) / 1024, u1 = (q[0] + q[2] - 0.5) / 1024, v0 = (q[1] + 0.5) / 512, v1 = (q[1] + q[3] - 0.5) / 512, v = [this.kl, this.f, this.um, this.s];
      this.k('T', [1, 1, 1], [hell || 0, 0, 0, 0]).vier([x - b / 2, y - h / 2, z], [x + b / 2, y - h / 2, z], [x + b / 2, y + h / 2, z], [x - b / 2, y + h / 2, z], [0, 0, 1], [[u0, v1], [u1, v1], [u1, v0], [u0, v0]]); [this.kl, this.f, this.um, this.s] = v; return this;
    }
    schein(x, y, z, g, f, kraft) { const v = [this.kl, this.f, this.um, this.s]; this.k('H', f, [min(255, (kraft || 1) * 50), min(255, g * 50), 0, 0]); const p = [x, y, z], n = [0, 1, 0]; this.vier(p, p, p, p, n, [[-1, -1], [1, -1], [1, 1], [-1, 1]]); [this.kl, this.f, this.um, this.s] = v; return this; }
    blatt(a, b, c, d, n, lage, wind, ao, f, uv) { this.k('L', f || [1, 1, 1], [PFN[lage], wind === undefined ? 60 : wind, ao === undefined ? 255 : ao, 0], this.lum); return this.vier(a, b, c, d, n, uv || [[0, 1], [1, 1], [1, 0], [0, 0]]); }
    netze() {
      const o = {}; for (const k in this.t) { const t = this.t[k], g = new T.BufferGeometry(), n = t.p.length / 3; if (!n) continue; const N = new Int8Array(n * 4); for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) N[i * 4 + j] = Math.round(clamp(t.n[i * 3 + j], -1, 1) * 127);
        g.setAttribute('position', new T.BufferAttribute(new Float32Array(t.p), 3)); g.setAttribute('normal', new T.BufferAttribute(N, 4, true)); g.setAttribute('aC', new T.BufferAttribute(new Uint8Array(t.c), 4, true)); g.setAttribute('aS', new T.BufferAttribute(new Uint8Array(t.s), 4)); g.setAttribute('aUv', new T.BufferAttribute(new Float32Array(t.u), 2));
        if (k === 'G') g.setAttribute('aG', new T.BufferAttribute(new Float32Array(t.g), 4)); g.setIndex(new T.BufferAttribute(new (n > 65535 ? Uint32Array : Uint16Array)(t.i), 1)); o[k] = g; } return o;
    }
  }
  const PFN = {}; F.flaechen.pf.forEach((q, i) => { PFN[q.n] = i; });

  // ---------------- Instanzen: jedes Modell wird mit einem Befehl viele Male gezeichnet ----------------
  const M = {}, pools = {}, W1 = [1, 1, 1];
  const model = (n, f, o) => { const b = new Bau(); f(b); M[n] = Object.assign({ g: b.netze() }, o || {}); };                                                    // o: { weit: sichtbar bis (m), klein: Schatten nur nah, lod: [n1, n2] }
  class Pool {
    constructor(name, nah, eltern) { this.m = M[name]; this.nah = nah; this.cap = 0; this.ms = []; this.eltern = eltern || welt; this.a = []; }
    grow(c) {
      for (const m of this.ms) { this.eltern.remove(m); nurNah.delete(m); m.dispose(); }
      this.cap = c; this.ms = []; this.mat = new Float32Array(c * 16); this.col = new Float32Array(c * 3);
      const im = new T.InstancedBufferAttribute(this.mat, 16), ic = new T.InstancedBufferAttribute(this.col, 3); im.setUsage(T.DynamicDrawUsage); ic.setUsage(T.DynamicDrawUsage);
      for (const k in this.m.g) {
        const m = new T.InstancedMesh(this.m.g[k], MAT[k], 1), licht = k === 'E' || k === 'N' || k === 'H';
        m.instanceMatrix = im; m.instanceColor = ic; m.frustumCulled = false; m.castShadow = this.nah && !licht && k !== 'T'; m.renderOrder = { S: 5, G: 6, F: 7, A: 3, L: 9, E: 8, T: 8, N: 60, H: 61 }[k];
        if (k === 'L') m.customDepthMaterial = blattTiefe; if (m.castShadow && this.m.klein) nurNah.add(m); this.eltern.add(m); this.ms.push(m);
      }
    }
    ende() {
      const n = this.a.length; if (n > this.cap) this.grow(max(8, Math.ceil(n * 1.5)));
      for (let i = 0; i < n; i++) {
        const [x, y, z, ry, s, c, sy, sz] = this.a[i], co = cos(ry), si = sin(ry), o = i * 16, m = this.mat, zz = sz || s;
        m[o] = co * s; m[o + 1] = 0; m[o + 2] = -si * s; m[o + 3] = 0; m[o + 4] = 0; m[o + 5] = sy || s; m[o + 6] = 0; m[o + 7] = 0;
        m[o + 8] = si * zz; m[o + 9] = 0; m[o + 10] = co * zz; m[o + 11] = 0; m[o + 12] = x; m[o + 13] = y; m[o + 14] = z; m[o + 15] = 1;
        this.col[i * 3] = c[0]; this.col[i * 3 + 1] = c[1]; this.col[i * 3 + 2] = c[2];
      }
      for (const m of this.ms) { m.count = n; m.visible = n > 0; }
      if (this.cap) { this.ms[0].instanceMatrix.needsUpdate = true; this.ms[0].instanceColor.needsUpdate = true; }
      this.a.length = 0;
    }
  }
  let org = 0, X0 = -16;                                      // Welt-Ursprung (m), sichtbar ab
  function put(name, x, y, z, ry, s, c, sy, sz) {
    const rel = x - org, m = M[name], w = m.weit || 300; if (rel < X0 - (m.lang || 14) || rel > w) return;
    const d = Math.hypot(rel, z), f = rel > w - 30 && !m.weit ? smooth(w, w - 30, rel) : 1; s = (s || 1) * f; if (f < 0.02) return;
    if (m.lod) name = d < m.lod[0] ? name : m.lod[1] && d > m.lod[1] ? name + 'll' : name + 'l';
    const nah = rel > -70 && rel < 105 && abs(z) < 75, k = name + (nah ? '+' : '-'); (pools[k] || (pools[k] = new Pool(name, nah))).a.push([rel, y || 0, z, ry || 0, s, c || W1, sy ? sy * f : 0, sz]);
  }

  // ---------------- Netze an die neue Stelle schieben ----------------
  let MI = null, netzO = null, LE = null;
  function netzeNeu() {
    const sh = netzO === null ? 1e9 : (org - netzO) / 5, fein5 = 100, neu = sh > 0 && sh < fein5 ? fein5 - sh : 0; netzO = org; if (sh === 0) return;
    { const a = strG.attributes.aR; RX.forEach((x, i) => { const v = MI.strasse(org + x); a.array.set(v, i * 8); a.array.set(v, i * 8 + 4); }); a.needsUpdate = true; }
    const H = netzeNeu.H || (netzeNeu.H = bod.map(b => new Float32Array(NB * b.Z.length)));
    bod.forEach((b, bi) => {
      const P = b.g.attributes.position.array, N = b.g.attributes.normal.array, W = b.g.attributes.aW.array, h = H[bi], nz = b.Z.length;
      for (let j = 0; j < nz; j++) { const v0 = j * NB; if (neu) { h.copyWithin(v0, v0 + sh, v0 + fein5); W.copyWithin(v0 * 4, (v0 + sh) * 4, (v0 + fein5) * 4); }
        for (let i = neu; i < NB; i++) { const v = v0 + i, x = org + BX[i], z = b.Z[j]; h[v] = MI.hoehe(x, z); MI.boden(x, z, W, v * 4); } }
      for (let j = 0; j < nz; j++) for (let i = 0; i < NB; i++) { const v = j * NB + i, a = i ? v - 1 : v, c = i < NB - 1 ? v + 1 : v, d = j ? v - NB : v, e = j < nz - 1 ? v + NB : v; P[v * 3] = BX[i]; P[v * 3 + 1] = h[v]; P[v * 3 + 2] = b.Z[j];
        const dx = (h[c] - h[a]) / (BX[min(i + 1, NB - 1)] - BX[max(i - 1, 0)]), dz = (h[e] - h[d]) / (b.Z[min(j + 1, nz - 1)] - b.Z[max(j - 1, 0)]), l = 1 / sqrt(dx * dx + dz * dz + 1); N[v * 3] = -dx * l; N[v * 3 + 1] = l; N[v * 3 + 2] = -dz * l; }
      for (const k of ['position', 'normal', 'aW']) b.g.attributes[k].needsUpdate = true;
    });
    { const P = wasG.attributes.position.array, A = wasG.attributes.aT.array, nz = WZ.length; let da = false;
      for (let j = 0; j < nz; j++) { const v0 = j * NB; if (neu) A.copyWithin(v0, v0 + sh, v0 + fein5); for (let i = 0; i < NB; i++) { const v = v0 + i; if (i >= neu) A[v] = WY - MI.hoehe(org + BX[i], WZ[j]); if (A[v] > 0) da = true; P[v * 3] = BX[i]; P[v * 3 + 1] = WY; P[v * 3 + 2] = WZ[j]; } }
      wasO.visible = da; for (const k of ['position', 'aT']) wasG.attributes[k].needsUpdate = true; }
  }

  // ---------------- Licht der Gegenden mischen ----------------
  let envK = null;
  function lichtSetzen(A, B, k) {
    if (!HB[A.himmel] || HB[A.himmel] === 1) return; if (!HB[B.himmel] || HB[B.himmel] === 1) { B = A; k = 0; }
    const m = n => mix(A[n], B[n], k), v = (o, n, f) => { const a = A[n], b = B[n]; f = f === undefined ? 1 : f; o.x = mix(a[0], b[0], k) * f; o.y = mix(a[1], b[1], k) * f; o.z = mix(a[2], b[2], k) * f; }, e = m('el') * PI / 180, a = m('az') * PI / 180;
    U.uSunD.x = cos(e) * cos(a); U.uSunD.y = sin(e); U.uSunD.z = cos(e) * sin(a); v(U.uSunC, 'sonne'); v(U.uFogS, 'glut'); U.uFx.x = m('nebel'); U.uFx.z = m('licht'); U.uFx.w = m('nass'); U.uOrg.z = m('dunsth');
    const L = k < 0.5 ? A : B, lk = abs(k - 0.5) * 2; Object.assign(U.uLamp, { x: L.lampe[0], z: L.lampe[1], w: L.lampe[2] }); for (const [i, c] of [[0, 'x'], [1, 'y'], [2, 'z']]) U.uLampC[c] = L.lampeC[i] * (k ? lk : 1); U.uSchein.w = m('schein');
    himU.uA.value = HB[A.himmel]; himU.uB.value = HB[B.himmel]; himU.uK.value = k; himU.uHS.value.x = A.hs; himU.uHS.value.y = B.hs; v(himU.uSonne.value, 'scheibe'); v(wasM.uniforms.uTief.value, 'tief'); v(wasM.uniforms.uFlach.value, 'flach'); wasM.uniforms.uWell.value = m('welle');
    film.ev = m('ev'); film.sat = m('sat'); v(PF.uniforms.g1.value, 'g1'); v(PF.uniforms.g2.value, 'g2');
    const kk = A.himmel + B.himmel + Math.round(k * 40); if (kk !== envK) { envK = kk; umgebung(A.himmel, B.himmel, k, A.hs * 1.15, B.hs * 1.15); }
  }

  // ---------------- ein Bild: Strecke dm (m), dt, Scooter bei rx ----------------
  let lastC = null, lastM = null, fest = null;
  function update(dm, dt, rx, time, menu, cam, v, jubel) {
    if (!fertig) return;
    if (auto && warm && dt < 0.25) tempo(dt);
    U.uFx.y = time; U.uOrg.x = mod(dm, 120); U.uLamp.y = mod(dm, U.uLamp.x);
    const ph = (k, x) => (k * x) % (2 * PI); U.uBend.x = 1.5e-4 * sin(ph(0.0037, dm)) + 0.6e-4 * sin(ph(0.0091, dm)); U.uBend.y = 1.6e-5 * sin(ph(0.0052, dm) + 1) - 0.8e-5;                                                                    // Kurven und Kuppen
    const c = floor(dm / 10); if (c !== lastC || menu !== lastM) { lastC = c; lastM = menu; org = c * 10; G.uIns.value = org % 9000; X0 = menu ? -130 : -16; netzeNeu(); MI.fuellen(org, X0); for (const k in pools) pools[k].ende(); }
    welt.position.x = org - dm; MI.bewegt(dm, dt, time, menu, rx); LE.update(dm, dt, time, menu, rx, jubel, stufe);
    const [a, b, k, dann] = MI.gegend(dm); lichtSetzen(MI.LICHT[a], MI.LICHT[b], fest === null ? k : fest); const hn = [a, b, dann].filter(n => n).map(n => MI.LICHT[n].himmel); for (const n of hn) if (!HB[n]) himmelBild(n); for (const n in HB) if (HB[n] !== 1 && !hn.includes(n)) { HB[n].dispose(); delete HB[n]; }                 // alte Himmel wieder freigeben
    schattenRichten(dm, rx, menu);
    film.dof = menu ? 0.05 : 0; film.fokus = cam ? Math.hypot(cam.position.x - rx - 0.55, cam.position.y - 0.9, cam.position.z) : 4; film.shut = menu ? 0 : (v || 0) * 0.0105; PM.uniforms.uKi.value.set(rx, 0, 0);
  }

  // ---------------- alles laden (im Hintergrund, das Spiel zeigt so lange einen Balken) ----------------
  const pause = () => new Promise(f => setTimeout(f, 0));
  async function reihe(L, n) { let i = 0; await Promise.all([...Array(n)].map(async () => { while (i < L.length) await L[i++](); })); }
  async function laden(startOrt) {
    const T1 = schwach ? 256 : 512, T2 = schwach ? 512 : 1024, Q = F.flaechen, J = F.modelle, S = F.schilder, L = [], ende = [], stapel = (ziel, w, h, B, srgb) => { const f = feld(w, h, B.length, srgb); ziel.value = f.t; B.forEach((b, i) => L.push(async () => f.set(i, await bild(b, w, h)))); ende.push(() => f.ende()); };
    stapel(BILDER.uFC, T1, T1, Q.fl.map(q => q.c), true); stapel(BILDER.uFR, T1, T1, Q.fl.map(q => q.r)); stapel(BILDER.uKC, T2, T2, Q.fa.map(q => q.c), true); stapel(BILDER.uKR, 512, 512, Q.fa.map(q => q.r)); stapel(BILDER.uKE, T1, T1, Q.fa.map(q => q.e), true);
    stapel(BILDER.uSC, T2, T2, [Q.str.c, Q.str.c2], true); stapel(BILDER.uSR, T2, T2, [Q.str.r, Q.str.r2]); stapel(BILDER.uMC, T1, T1, J.c, true); stapel(BILDER.uMP, 256, 256, J.p); stapel(BILDER.uIn, 512, 256, F.innen);
    { const f = feld(T1, T1, Q.pf.length, true); BILDER.uPf.value = f.t; ende.push(() => f.ende());                                    // Pflanzen: Farbe und Deckkraft wieder zusammensetzen
      Q.pf.forEach((q, i) => L.push(async () => { const [a, b] = await Promise.all([bild(q.c, T1, T1), bild(q.a, T1, T1)]), x = flaeche2d(T1, T1); x.drawImage(a, 0, 0); const d = x.getImageData(0, 0, T1, T1); x.drawImage(b, 0, 0); const e = x.getImageData(0, 0, T1, T1).data; for (let j = 0; j < e.length; j += 4) d.data[j + 3] = e[j]; f.set(i, d); })); }
    L.push(async () => { const [a, b] = await Promise.all([bild(S.r), bild(S.f)]), x = flaeche2d(a.width, a.height); S.W = a.width; S.H = a.height; x.drawImage(a, 0, 0); const d = x.getImageData(0, 0, S.W, S.H); x.drawImage(b, 0, 0); const e = x.getImageData(0, 0, S.W, S.H).data; for (let j = 0; j < e.length; j += 4) { d.data[j + 1] = e[j]; d.data[j + 2] = 0; } BILDER.uNeon.value = bild2d({ width: S.W, height: S.H, data: d.data }, { mip: true }); });
    L.push(async () => { BILDER.uTaf.value = bild2d(await bild(S.t), { mip: true, srgb: true }); });
    for (const n in F.himmel) L.push(async () => { const h = F.himmel[n]; ENV[n] = { t: bild2d(await bild(h.env), { min: gl.NEAREST, mag: gl.NEAREST }), sh: h.sh.flat(), fog: dunstKurve(h.hor), E: h.E }; h.env = null; });
    MI = window.makeMiami(E); L.push(() => himmelBild(startOrt)); soll = L.length + 5 + MI.bauen.length; await reihe(L, 6); for (const f of ende) { f(); await pause(); }
    LE = window.makeLeute(E, MI.wo); await pause();
    const mo = modelle(); for (const k in mo) { mo[k].forEach((g, i) => { const n = g.attributes.position.count; g.setAttribute('aC', new T.BufferAttribute(new Uint8Array(n * 4).fill(255), 4, true)); g.setAttribute('aS', new T.BufferAttribute(new Uint8Array(n * 4), 4)); M[k + ['', 'l', 'll'][i]] = { g: { A: g }, mass: g.mass }; }); M[k].lod = mo[k].length > 2 ? [16, 60] : [30]; } getan += 5; await pause();
    for (const f of MI.bauen) { f(); getan++; await pause(); }
    F.flaechen = F.modelle = F.innen = null; if (window.__schnell) { warm = true; klein = false; } setQ(2); fertig = true;      // __schnell: nur für die Tests
  }
  const E = { patch, std, NOR, RAUH, AO, auspacken, zahlen, nurNah, T, r, scene, welt, scene2: frei, M, Bau, model, put, Pool, pools, C, hash, mod, mix, clamp, smooth, U, MAT, PFN, FLN, FA: Object.fromEntries(F.flaechen.fa.map((q, i) => [q.n, [i, q.w, q.h]])), F, WY };
  return { get leute() { return LE; }, update, render, resize(w, h) { VW = w; VH = h; if (fertig) resize(w, h); }, setQ(n) { if (fertig) setQ(n); }, laden(ort) { laden(ort || 'strand').catch(e => { fehler = String(e && e.stack || e); }); }, U, E, MAT, noiT, SPIEGEL: 1,
    get fertig() { return fertig && warm; }, get probe() { return fertig && !warm; }, get fehler() { return fehler; }, get bereit() { return fertig && warm && !!himU.uA.value && Object.values(HB).every(h => h !== 1); }, get anteil() { return min(1, getan / soll) * 0.75 + warmA * 0.25; }, get q() { return q; }, get stufe() { return stufe; }, get mess() { return mess; }, set auto(v) { auto = v; }, get auto() { return auto; }, get film() { return film; }, set mischung(v) { fest = v; }, get tris() { return r.info.render; } };
};
