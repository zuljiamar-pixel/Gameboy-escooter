// ==================================================================
// DIE 3D-WELT, Teil 2: Miami. Strand mit Art-déco-Hotels, Innenstadt am Abend, Brücke übers Meer, Villen, Sumpf.
// Der Motor (Licht, Schatten, Materialien, Bau-Kasten) steht in welt.js. Alle Hotel- und Laden-Namen sind erfunden.
// ==================================================================
window.makeMiami = function (E) {
  'use strict';
  const { M, Bau, model, put, Pool, C, hash, mod, mix, clamp, smooth, U, F, FA, WY } = E, { sin, cos, min, max, floor, sqrt, abs, PI, hypot } = Math;
  const bauen = [], B = Bau.prototype;

  // ---------------- Bau-Helfer ----------------
  // Grundriss: Punkte [x, z] von hinten links über vorne nach hinten rechts; R = runde Ecken
  const plan = (x0, x1, t, R, z, n) => {
    z = z || 0; n = n || 5; const P = [[x0, z - t]]; if (!R) return P.concat([[x0, z], [x1, z], [x1, z - t]]);
    for (let i = 0; i <= n; i++) { const a = (i / n - 1) * PI / 2; P.push([x0 + R + sin(a) * R, z - R + cos(a) * R]); }
    for (let i = 0; i <= n; i++) { const a = i / n * PI / 2; P.push([x1 - R + sin(a) * R, z - R + cos(a) * R]); }
    return P.concat([[x1, z - t]]);
  };
  const linie = P => {
    if (P.l) return P.l; const S = [], m = [], n = P.length;
    for (let i = 0; i < n - 1; i++) { const x = P[i + 1][0] - P[i][0], z = P[i + 1][1] - P[i][1], l = hypot(x, z) || 1; S.push([-z / l, x / l, l]); }
    for (let i = 0; i < n; i++) { const a = S[max(i - 1, 0)], b = S[min(i, n - 2)], d = 1 + a[0] * b[0] + a[1] * b[1]; m.push([(a[0] + b[0]) / d, (a[1] + b[1]) / d, d > 1.75]); }
    return P.l = { S, m, no: (s, i) => { const k = m[i], l = hypot(k[0], k[1]); return k[2] ? [k[0] / l, 0, k[1] / l] : [S[s][0], 0, S[s][1]]; } };
  };
  // Streifen rund ums Haus: Wand (d = 0), Sims oder Neonröhre (d = wie weit er vorsteht)
  B.band = function (P, y0, y1, d, o) {
    o = o || {}; const { S, m, no } = linie(P), i0 = o.d0 || 0; let L = 0;
    for (let i = o.von || 0, e = o.bis === undefined ? P.length - 1 : o.bis; i < e; i++) {
      const p = P[i], q = P[i + 1], a = m[i], c = m[i + 1], f = (u, v, k) => [u[0] + v[0] * k, u[1] + v[1] * k], A = f(p, a, d), D = f(q, c, d), n0 = no(i, i), n1 = no(i, i + 1), l = S[i][2];
      this.vier([A[0], y0, A[1]], [D[0], y0, D[1]], [D[0], y1, D[1]], [A[0], y1, A[1]], [n0, n1, n1, n0], o.schein ? [[0, -1], [1, -1], [1, 1], [0, 1]] : [[L, y0], [L + l, y0], [L + l, y1], [L, y1]]); L += l;
      if (d > i0) { const a0 = f(p, a, i0), d0 = f(q, c, i0); if (!o.o) this.vier([A[0], y1, A[1]], [D[0], y1, D[1]], [d0[0], y1, d0[1]], [a0[0], y1, a0[1]], [0, 1, 0]); if (!o.u) this.vier([a0[0], y0, a0[1]], [d0[0], y0, d0[1]], [D[0], y0, D[1]], [A[0], y0, A[1]], [0, -1, 0]); }
    } return this;
  };
  B.glimm = function (P, y0, y1, d, f, k, o) { const v = [this.kl, this.f, this.um, this.s]; this.k('N', f, [k || 40, 0, 0, 1]).band(P, y0, y1, d, Object.assign({ schein: 1, d0: d }, o)); [this.kl, this.f, this.um, this.s] = v; return this; };   // Neon-Schein auf der Wand
  B.scheiben = function (P, y0, y1, d, art, von, bis, rahmen, bruest) {                                                                                   // Fenster um die runde Ecke
    const { S, m, no } = linie(P), h = y1 - y0; for (let i = von; i < bis; i++) { const p = P[i], q = P[i + 1], a = m[i], c = m[i + 1], w = S[i][2]; this.k('G', rahmen === undefined ? 0xdedbd2 : rahmen, [art, 60 + i % 3, 0, (bruest === undefined ? 0.85 : bruest) * 100]);
      this.vier([p[0] + a[0] * d, y0, p[1] + a[1] * d], [q[0] + c[0] * d, y0, q[1] + c[1] * d], [q[0] + c[0] * d, y1, q[1] + c[1] * d], [p[0] + a[0] * d, y1, p[1] + a[1] * d], no(i, i), [[0, 0], [w, 0], [w, h], [0, h]], [w, h, 1, 1]); } return this;
  };
  B.front = function (x0, x1, y0, y1, L, z) { this.wand(x0, x1, y0, y1, L, z); for (const l of L) if (!l.offen) this.glas(l.x0, l.x1, l.y0, l.y1, (z || 0) - (l.tief === undefined ? 0.16 : l.tief), l.nx, l.ny, l.art, l.rahmen, l.bruest); return this; };
  const loch = (x0, x1, y0, y1, o) => Object.assign({ x0, x1, y0, y1 }, o), spiegel = L => L.concat(L.map(l => Object.assign({}, l, { x0: -l.x1, x1: -l.x0 })));
  B.bogen = function (x0, x1, y0, y1, A, z, t) {                // Wand mit Rundbögen; A = [[links, rechts, Höhe des Bogen-Anfangs]]
    z = z || 0; let x = x0; const n = 12; for (const [a, b, ys] of A.concat([[x1, x1, 0]])) {
      if (a > x) this.vier([x, y0, z], [a, y0, z], [a, y1, z], [x, y1, z], [0, 0, 1]); x = b; if (a === b) break;
      const r = (b - a) / 2, c = (a + b) / 2, P = [...Array(n + 1)].map((_, i) => { const w = PI - i / n * PI; return [c + cos(w) * r, ys + sin(w) * r, -cos(w), -sin(w)]; });
      for (let i = 0; i < n; i++) { const p = P[i], q = P[i + 1]; this.vier([p[0], p[1], z], [q[0], q[1], z], [q[0], y1, z], [p[0], y1, z], [0, 0, 1]); this.vier([p[0], p[1], z - t], [q[0], q[1], z - t], [q[0], q[1], z], [p[0], p[1], z], [[p[2], p[3], 0], [q[2], q[3], 0], [q[2], q[3], 0], [p[2], p[3], 0]].map(v => [v[0], v[1], 0])); }
      this.vier([a, y0, z], [a, y0, z - t], [a, ys, z - t], [a, ys, z], [1, 0, 0]); this.vier([b, y0, z - t], [b, y0, z], [b, ys, z], [b, ys, z - t], [-1, 0, 0]);
    } return this;
  };
  B.treppe = function (x0, x1, h, z0, n, t) { t = t || 0.3; for (let i = 0; i < n; i++) this.kasten(x0, 0, z0 + t * i, x1, h * (n - i) / (n + 1), z0 + t * (i + 1), 'uh'); return this; };
  B.markise = function (x0, x1, z0, z1, y0, y1, f1, f2, br) {   // gestreiftes Stoffdach: oben an der Wand z0/y1, vorne z1/y0
    const n = max(1, Math.round((x1 - x0) / (br || 0.45))), w = (x1 - x0) / n, vo = 0.26;
    for (let i = 0; i < n; i++) { const a = x0 + i * w, b = a + w; this.mat('stoff', i % 2 ? f2 : f1, { dreck: 20 }); this.vier([a, y0, z1], [b, y0, z1], [b, y1, z0], [a, y1, z0]); this.vier([a, y1 - 0.02, z0], [b, y1 - 0.02, z0], [b, y0 - 0.02, z1], [a, y0 - 0.02, z1]);
      this.vier([a, y0 - vo, z1 + 0.005], [b, y0 - vo, z1 + 0.005], [b, y0, z1 + 0.005], [a, y0, z1 + 0.005]); this.vier([b, y0 - vo, z1 - 0.005], [a, y0 - vo, z1 - 0.005], [a, y0, z1 - 0.005], [b, y0, z1 - 0.005]); }
    this.mat('stoff', f1, { dreck: 20 }); for (const [x, s] of [[x0, -1], [x1, 1]]) { const i = [this.ecke([x, y0 - vo, z1], [s, 0, 0]), this.ecke([x, y0, z1], [s, 0, 0]), this.ecke([x, y1, z0], [s, 0, 0])]; this.dreieck(i[0], i[1], i[2]).dreieck(i[0], i[2], i[1]); }
    return this.mat('blech', 0xcfcfcf).rohr([[x0 + 0.03, y0 - 0.03, z1 - 0.03], [x1 - 0.03, y0 - 0.03, z1 - 0.03]], 0.018, 6);
  };
  B.gelaender = function (P, y0, h, n, f) {                     // Geländer: Pfosten und Rohre entlang [x, z]
    this.mat('blech', f === undefined ? 0xe8e8e4 : f); for (let i = 0; i < P.length - 1; i++) { const [a, b] = P[i], [c, d] = P[i + 1], l = hypot(c - a, d - b), m = max(1, Math.round(l / 1.3)); for (let j = 0; j <= m; j++) this.rohr([[a + (c - a) * j / m, y0, b + (d - b) * j / m], [a + (c - a) * j / m, y0 + h, b + (d - b) * j / m]], 0.018, 5); for (let j = 0; j < n; j++) this.rohr([[a, y0 + h * (1 - j / n), b], [c, y0 + h * (1 - j / n), d]], j ? 0.01 : 0.024, 6); } return this;
  };
  const F1 = { tuerkis: 0x3fb8b0, pink: 0xe87a9c, koralle: 0xef8368, gelb: 0xf2c45a, blau: 0x4a8bbd, mint: 0x9fd8c4, creme: 0xf2e6cc, weiss: 0xf1eee6, lila: 0xb79fd6 };
  const NE = { pink: [1, 0.07, 0.36], tuerkis: [0.05, 0.85, 0.95], lila: [0.5, 0.12, 1], orange: [1, 0.26, 0.03], gelb: [1, 0.62, 0.10], blau: [0.08, 0.28, 1], rot: [1, 0.03, 0.05], weiss: [1, 0.86, 0.68], gruen: [0.08, 1, 0.35] }, NL = Object.values(NE);
  const PAST = [0xf8f2e6, 0xf3b4bd, 0xa6dccf, 0xb2d3ee, 0xf6dc94, 0xf4bd95, 0xd2bce6, 0xffffff, 0xee9f8e, 0xf1e0c4].map(C);
  const wf = b => b.mat('putz', 0xffffff, { um: 1, dreck: 120 }), ws = b => b.mat('putz', 0xefebe2, { dreck: 60 }), dach = (b, x0, x1, t, y) => b.mat('beton', 0x8f8c86).vier([x0, y, 0], [x1, y, 0], [x1, y, -t], [x0, y, -t], [0, 1, 0]);

  // Terrasse vor dem Hotel: Terrazzo-Boden, niedrige Korallenstein-Mauer, Stufen in der Mitte
  function terrasse(b, x0, x1, t, tx, br) {
    b.mat('terrazzo', undefined, { dreck: 30 }).kasten(x0, 0, 0, x1, 0.42, t, 'uh'); b.mat('stein', undefined, { dreck: 60 });
    for (const [a, c] of [[x0, tx - br], [tx + br, x1]]) if (c - a > 0.3) { b.kasten(a, 0.42, t - 0.24, c, 0.92, t, 'u'); b.mat('putz', 0xeae4d6, { dreck: 40 }).kasten(a - 0.03, 0.92, t - 0.28, c + 0.03, 0.99, t + 0.04, 'u'); b.mat('stein', undefined, { dreck: 60 }); }
    for (const x of [x0, x1 - 0.24]) b.kasten(x, 0.42, 0, x + 0.24, 0.92, t - 0.24, 'uh'); b.mat('terrazzo', 0xc9c0b4, { dreck: 60 }).treppe(tx - br, tx + br, 0.42, t, 2);
  }

  // --- Hotel 1: Streamline (22 m): runde Ecken mit Eckfenstern, Simse mit Neon, Pylon in der Mitte ---
  const strom = (akz, n1, n2) => b => {
    const P = plan(-11, 11, 13, 2.4), Y = [0.42, 4.3, 7.5, 10.7], ob = 12.0, L = 6, R = 7, E = 13, ak = () => b.mat('putz', akz, { dreck: 50 });
    for (let f = 0; f < 3; f++) {
      const y = Y[f], y1 = Y[f + 1], u = y + (f ? 0.95 : 0.5), o = y + (f ? 2.45 : 3.0), art = f ? 0 : 1;
      wf(b); for (const [v, e] of [[0, L], [R, E]]) b.band(P, y, u, 0, { von: v, bis: e }).band(P, o, y1, 0, { von: v, bis: e }); b.band(P, u, o, 0, { von: 0, bis: 1 }).band(P, u, o, 0, { von: 12, bis: 13 });
      b.scheiben(P, u, o, -0.12, art, 1, 6, 0xf1eee6, f ? 0.95 : 0.5).scheiben(P, u, o, -0.12, art, 7, 12, 0xf1eee6, f ? 0.95 : 0.5); wf(b);
      const fe = f ? [loch(-8.2, -6.3, u, o, { nx: 2, ny: 1 }), loch(-5.9, -4.0, u, o, { nx: 2 }), loch(-3.6, -1.7, u, o, { nx: 2 })] : [loch(-8.3, -5.3, u, o, { nx: 2, art: 1, bruest: 0.5, tief: 0.2 }), loch(-4.9, -1.9, u, o, { nx: 2, art: 1, bruest: 0.5, tief: 0.2 })];
      b.front(-8.6, 8.6, y, y1, spiegel(fe).concat(f ? [] : [loch(-1.2, 1.2, y, 3.2, { nx: 2, art: 1, bruest: 0, tief: 0.3, rahmen: 0x8a7448 })]));
      if (f) { ws(b).band(P, o + 0.16, o + 0.30, 0.6); b.leucht(n1, 3.4).band(P, o + 0.205, o + 0.245, 0.625, { d0: 0.6 }); b.glimm(P, o + 0.30, o + 1.0, 0.015, n1, 34).glimm(P, u + 0.5, o + 0.16, 0.02, n1, 12); }
    }
    ws(b).band(P, 3.75, 4.02, 1.15); b.leucht(n2, 3.4).band(P, 3.86, 3.9, 1.175, { d0: 1.15 }); b.glimm(P, 4.02, 4.9, 0.015, n2, 30);
    wf(b).band(P, 10.7, ob, 0); ws(b).band(P, ob, ob + 0.14, 0.09, { d0: -0.3 }); ak(); for (let i = 0; i < 3; i++) b.band(P, 11.05 + i * 0.27, 11.16 + i * 0.27, 0.05); dach(b, -11, 11, 13, 11.4);
    ws(b).kasten(-1.35, 4.02, 0, 1.35, 14.6, 0.7, 'uh'); ak(); for (const x of [-1.02, 1.02]) b.kasten(x - 0.09, 4.02, 0.7, x + 0.09, 15.2, 0.95, 'uh'); ws(b).kasten(-1.5, 14.6, -0.1, 1.5, 14.75, 0.8);
    b.leucht(n2, 3.4); for (const x of [-0.8, 0.8]) b.rohr([[x, 4.6, 0.74], [x, 14.3, 0.74]], 0.018, 5); terrasse(b, -9.6, 9.6, 3.3, 0, 1.5);
  };
  // --- Hotel 2: Zickzack (18 m): Stufengiebel, senkrechte Rillen, Fenster mit "Augenbrauen" ---
  const zick = (akz, n1, n2) => b => {
    const P = plan(-9, 9, 13, 0), ak = () => b.mat('putz', akz, { dreck: 50 }), fe = y => spiegel([loch(-8.0, -6.3, y + 0.9, y + 2.4, { nx: 2 }), loch(-5.2, -3.5, y + 0.9, y + 2.4, { nx: 2 })]);
    wf(b); b.band(P, 0, 11.2, 0, { von: 0, bis: 1 }).band(P, 0, 11.2, 0, { von: 2, bis: 3 });
    b.front(-9, 9, 0.42, 4.2, spiegel([loch(-8.2, -5.8, 1.0, 3.3, { nx: 1, art: 1, bruest: 0.5, tief: 0.2 }), loch(-5.4, -3.0, 1.0, 3.3, { nx: 1, art: 1, bruest: 0.5, tief: 0.2 })])).front(-9, 9, 4.2, 7.4, fe(4.2)).front(-9, 9, 7.4, 11.2, fe(7.4));
    ws(b); for (const y of [4.2, 7.4]) for (const x of [-7.15, -4.35, 4.35, 7.15]) { b.kasten(x - 1.15, y + 2.52, 0, x + 1.15, y + 2.65, 0.62, 'h'); }
    ak(); for (const y of [4.45, 7.65]) for (const s of [-1, 1]) for (let i = 0; i < 2; i++) b.kasten(s > 0 ? 3.0 : -8.7, y + i * 0.24, 0, s > 0 ? 8.7 : -3.0, y + 0.1 + i * 0.24, 0.045, 'h');
    // Mitte: steht vor, drei hohe Glas-Streifen
    wf(b).front(-2.6, 2.6, 4.2, 13.4, [-1.55, 0, 1.55].map(x => loch(x - 0.42, x + 0.42, 4.9, 11.6, { nx: 1, ny: 8, tief: 0.3, rahmen: akz })), 0.5); b.vier([-2.6, 0.42, 0], [-2.6, 0.42, 0.5], [-2.6, 13.4, 0.5], [-2.6, 13.4, 0]); b.vier([2.6, 0.42, 0.5], [2.6, 0.42, 0], [2.6, 13.4, 0], [2.6, 13.4, 0.5]);
    b.front(-2.6, 2.6, 0.42, 4.2, [loch(-1.2, 1.2, 0.42, 3.1, { nx: 2, art: 1, bruest: 0, tief: 0.35, rahmen: 0x8a7448 })], 0.5);
    ak(); for (const x of [-2.33, -0.775, 0.775, 2.33]) b.kasten(x - 0.13, 4.5, 0.5, x + 0.13, 13.9, 0.72, 'uh');
    wf(b); b.kasten(-4.6, 11.2, -1.2, 4.6, 12.3, 0.02, 'u'); b.kasten(-2.6, 12.3, -1.2, 2.6, 13.4, 0.5, 'uv'); ws(b); b.kasten(-9.08, 11.2, -13, -4.6, 11.34, 0.1).kasten(4.6, 11.2, -13, 9.08, 11.34, 0.1).kasten(-4.68, 12.3, -1.2, -2.6, 12.44, 0.1).kasten(2.6, 12.3, -1.2, 4.68, 12.44, 0.1).kasten(-2.7, 13.4, -1.2, 2.7, 13.55, 0.62);
    b.leucht(n1, 3.4); for (const s of [-1, 1]) { b.rohr([[s * 9, 11.40, 0.1], [s * 4.68, 11.40, 0.1]], 0.02, 5).rohr([[s * 4.7, 11.36, 0.1], [s * 4.7, 12.50, 0.1], [s * 2.75, 12.50, 0.1]], 0.02, 5); } b.rohr([[-2.72, 13.6, 0.64], [2.72, 13.6, 0.64]], 0.02, 5);
    b.leucht(n2, 3.4); for (const x of [-2.12, -0.98, -0.57, 0.57, 0.98, 2.12]) b.rohr([[x, 4.8, 0.53], [x, 11.8, 0.53]], 0.016, 5); b.glimm([[-2.6, 0.5], [2.6, 0.5]], 11.6, 13.4, 0.012, n1, 26).glimm([[-9, 0], [-4.6, 0]], 10.4, 11.4, 0.012, n1, 30).glimm([[4.6, 0], [9, 0]], 10.4, 11.4, 0.012, n1, 30);
    ws(b).kasten(-3.4, 3.55, 0, 3.4, 3.85, 2.6, 'h'); b.leucht(n1, 3.4).rohr([[-3.42, 3.7, 0.02], [-3.42, 3.7, 2.62], [3.42, 3.7, 2.62], [3.42, 3.7, 0.02]], 0.02, 5); b.leucht(0xffd9a0, 7).kasten(-2.8, 3.535, 0.5, 2.8, 3.55, 2.2, 'ohlrv'); ws(b); for (const x of [-3.0, 3.0]) b.rund(x, 0.42, 2.3, 0.11, 0.11, 3.13, 12);
    dach(b, -9, 9, 13, 10.6); terrasse(b, -8.6, 8.6, 3.2, 0, 1.5);
  };
  // --- Hotel 3: mit Eck-Turm und Laterne (20 m) ---
  const turm = (akz, n1, n2) => b => {
    const P = plan(-10, 10, 13, 0), ak = () => b.mat('putz', akz, { dreck: 50 }), x0 = 4.4, x1 = 8.4, xm = 6.4; wf(b); b.band(P, 0, 12.4, 0, { von: 0, bis: 1 }).band(P, 0, 12.4, 0, { von: 2, bis: 3 });
    b.front(-10, x0, 0.42, 4.2, [loch(-9.2, -6.4, 0.95, 3.35, { nx: 2, art: 1, bruest: 0.5, tief: 0.2 }), loch(-5.9, -3.1, 0.95, 3.35, { nx: 2, art: 1, bruest: 0.5, tief: 0.2 }), loch(-2.5, -0.1, 0.42, 3.2, { nx: 2, art: 1, bruest: 0, tief: 0.35, rahmen: 0x8a7448 }), loch(0.5, 3.6, 0.95, 3.35, { nx: 2, art: 1, bruest: 0.5, tief: 0.2 })]).front(x1, 10, 0.42, 12.4, [4.2, 7.4].map(y => loch(8.8, 9.6, y + 1.0, y + 2.4, {})));
    for (const y of [4.2, 7.4]) { wf(b).front(-10, x0, y, y + 3.2, [-9.3, -6.9, -4.5, -2.1, 0.3].map(x => loch(x, x + 1.95, y + 0.95, y + 2.4, { nx: 2 }))); ws(b).kasten(-10.1, y + 2.55, 0, x0, y + 2.69, 0.62, 'h'); b.kasten(-10.02, y + 0.72, 0, x0, y + 0.82, 0.1, 'h'); b.leucht(n1, 3.4).rohr([[-10.1, y + 2.62, 0.64], [x0, y + 2.62, 0.64]], 0.02, 5); b.glimm([[-10, 0], [x0, 0]], y + 2.69, y + 3.4, 0.012, n1, 34); ak(); for (let i = 0; i < 5; i++) b.kasten(-9.45 + i * 2.4 + 2.12, y + 0.95, 0, -9.45 + i * 2.4 + 2.28, y + 2.4, 0.05, 'h'); }
    wf(b).front(-10, x0, 10.6, 11.8, []); ws(b).kasten(-10.08, 11.8, -13, x0, 11.94, 0.1); ak(); for (let i = 0; i < 3; i++) b.kasten(-10.03, 10.85 + i * 0.26, 0, x0, 10.95 + i * 0.26, 0.05, 'h'); dach(b, -10, 10, 13, 11.2);
    // Turm
    wf(b).front(x0, x1, 0, 16.2, [loch(x0 + 0.5, x0 + 0.95, 5, 15.2, { ny: 12, tief: 0.2, rahmen: akz }), loch(x1 - 0.95, x1 - 0.5, 5, 15.2, { ny: 12, tief: 0.2, rahmen: akz }), loch(x0 + 0.7, x1 - 0.7, 0.42, 3.3, { nx: 2, art: 1, bruest: 0, tief: 0.4 })], 0.8); b.vier([x0, 0, 0], [x0, 0, 0.8], [x0, 16.2, 0.8], [x0, 16.2, 0]); b.vier([x1, 0, 0.8], [x1, 0, 0], [x1, 16.2, 0], [x1, 16.2, 0.8]); b.kasten(x0, 11.2, -3.2, x1, 16.2, 0, 'uv');
    ws(b).kasten(x0 - 0.15, 16.2, -3.35, x1 + 0.15, 16.45, 0.95); ak().rund(xm, 16.45, -1.2, 1.55, 1.55, 0.5, 20, { deckel: 1 }); ws(b).rund(xm, 16.95, -1.2, 1.15, 1.15, 0.25, 20, { deckel: 1 }); b.leucht(0xffe2b0, 9).rund(xm, 17.2, -1.2, 0.8, 0.8, 1.3, 16); ws(b); for (let i = 0; i < 8; i++) { const a = i / 8 * 2 * PI; b.rund(xm + sin(a) * 0.9, 17.2, -1.2 + cos(a) * 0.9, 0.06, 0.06, 1.3, 6); } b.rund(xm, 18.5, -1.2, 1.2, 1.2, 0.2, 20, { deckel: 1, boden: 1 }); ak().rund(xm, 18.7, -1.2, 0.7, 0.1, 0.9, 16).rund(xm, 19.6, -1.2, 0.06, 0.02, 2.4, 6);
    b.leucht(n2, 3.4); for (const y of [16.33]) b.rohr([[x0 - 0.17, y, -3.3], [x0 - 0.17, y, 0.97], [x1 + 0.17, y, 0.97], [x1 + 0.17, y, -3.3]], 0.022, 5); for (const x of [x0 + 0.06, x1 - 0.06]) b.rohr([[x, 4.6, 0.84], [x, 16.1, 0.84]], 0.018, 5); b.glimm([[x0, 0.8], [x1, 0.8]], 14.6, 16.3, 0.012, n2, 30);
    ws(b).kasten(-3.6, 3.6, 0, 1.0, 3.9, 2.4, 'h'); b.leucht(n2, 3.4).rohr([[-3.62, 3.75, 0.02], [-3.62, 3.75, 2.42], [1.02, 3.75, 2.42], [1.02, 3.75, 0.02]], 0.02, 5); b.leucht(0xffd9a0, 7).kasten(-3.2, 3.585, 0.4, 0.6, 3.6, 2.1, 'ohlrv'); terrasse(b, -9.7, 9.7, 3.2, -1.3, 1.4);
  };
  // --- Hotel 4: mediterran (20 m): Bogengang, Balkone, Ziegeldach ---
  const bogen = () => b => {
    const P = plan(-10, 10, 13, 0), A = [-8.2, -4.1, 0, 4.1, 8.2].map(x => [x - 1.45, x + 1.45, 2.6]), holz = () => b.mat('planken', 0x4a3524); wf(b); b.band(P, 0, 11.4, 0, { von: 0, bis: 1 }).band(P, 0, 11.4, 0, { von: 2, bis: 3 }); b.bogen(-10, 10, 0.42, 4.5, A, 0, 0.45);
    b.front(-10, 10, 0.42, 4.5, [-8.2, -4.1, 0, 4.1, 8.2].map((x, i) => loch(x - 0.95, x + 0.95, i % 2 ? 1.1 : 0.42, 3.2, { nx: 2, ny: 2, art: 1, bruest: i % 2 ? 0.7 : 0, rahmen: 0x4a3524 })), -2.9); ws(b).vier([-10, 4.5, -2.9], [10, 4.5, -2.9], [10, 4.5, -0.45], [-10, 4.5, -0.45], [0, -1, 0]); b.leucht(0xffcf8a, 9); for (const x of A) b.kugel((x[0] + x[1]) / 2, 3.85, -1.6, 0.14, 0.18, 0.14, 8, 6);
    for (const [y, h] of [[4.5, 2.2], [7.8, 1.7]]) wf(b).front(-10, 10, y, y + 3.45, [-7.9, -3.95, 0, 3.95, 7.9].map((x, i) => loch(x - 0.62, x + 0.62, y + (h > 2 && i % 2 ? 0.25 : 0.75), y + 0.75 + h * 0.86, { nx: 2, ny: 3, rahmen: 0x4a3524, tief: 0.22 })));
    b.mat('siding', 0x2f5a52); for (const [y, h] of [[4.5, 2.2], [7.8, 1.7]]) for (const x of [-7.9, -3.95, 0, 3.95, 7.9]) for (const s of [-1, 1]) b.kasten(x + s * 0.98 - 0.32, y + 0.75, 0, x + s * 0.98 + 0.32, y + 0.75 + h * 0.86, 0.05, 'h');
    b.mat('stein').band(P, 4.42, 4.62, 0.09).band(P, 7.72, 7.84, 0.07); for (const x of [-3.95, 3.95]) { b.mat('beton', 0xcfc6b4).kasten(x - 1.5, 4.55, 0, x + 1.5, 4.72, 1.05, 'h'); b.gelaender([[x - 1.45, 0.05], [x - 1.45, 1.0], [x + 1.45, 1.0], [x + 1.45, 0.05]], 4.72, 0.95, 1, 0x1c1c1e); for (let i = 1; i < 22; i++) b.rohr([[x - 1.45 + i * 0.132, 4.75, 1.0], [x - 1.45 + i * 0.132, 5.65, 1.0]], 0.008, 4); }
    b.mat('dach'); for (const [y0, z0, y1, z1] of [[11.1, 0.75, 12.7, -3.2]]) { b.vier([-10.7, y0, z0], [10.7, y0, z0], [10.7, y1, z1], [-10.7, y1, z1]); b.vier([-10.7, y0, -13], [-10.7, y0, z0], [-7, y1, z1], [-7, y1, -13]); b.vier([10.7, y0, z0], [10.7, y0, -13], [7, y1, -13], [7, y1, z1]); }
    b.mat('dach', 0x9a5238).rohr([[-10.7, 11.12, -13], [-10.7, 11.12, 0.75], [10.7, 11.12, 0.75], [10.7, 11.12, -13]], 0.07, 6); holz().vier([-10.7, 11.05, 0], [10.7, 11.05, 0], [10.7, 11.05, 0.72], [-10.7, 11.05, 0.72], [0, -1, 0]); for (let x = -10; x <= 10; x += 0.8) b.kasten(x - 0.06, 10.9, 0, x + 0.06, 11.05, 0.66, 'oh');
    terrasse(b, -9.6, 9.6, 3.0, 0, 1.6);
  };
  // --- Hotel 5: Balkon-Wellen (24 m, 5 Stockwerke) ---
  const welle = (akz, n1) => b => {
    const Q = plan(-12, 12, 14, 0), ak = () => b.mat('putz', akz, { dreck: 40 }), W = [[-12, 0]]; for (let i = 0; i <= 48; i++) { const x = -12 + i * 0.5; W.push([x, 1.45 + 0.5 * sin(i / 48 * PI * 6)]); } W.push([12, 0]); wf(b); b.band(Q, 0, 21.2, 0, { von: 0, bis: 1 }).band(Q, 0, 21.2, 0, { von: 2, bis: 3 });
    b.front(-12, 12, 0.42, 4.6, [-10, -6.2, 6.2, 10].map(x => loch(x - 1.6, x + 1.6, 0.6, 3.9, { nx: 3, ny: 1, art: 1, bruest: 0.2, tief: 0.3 })).concat([loch(-3.4, 3.4, 0.42, 3.9, { nx: 5, art: 1, bruest: 0, tief: 0.6 })]));
    for (let f = 0; f < 5; f++) { const y = 4.6 + f * 3.2; wf(b).front(-12, 12, y, y + 3.2, [-10, -6, -2, 2, 6, 10].map(x => loch(x - 1.45, x + 1.45, y + 0.15, y + 2.6, { nx: 3, bruest: 0.1, tief: 0.1 }))); ws(b); for (const x of [-8, -4, 0, 4, 8]) b.kasten(x - 0.08, y + 0.15, 0, x + 0.08, y + 3.05, 1.2, 'uoh');
      ws(b); for (let i = 0; i < W.length - 1; i++) { const p = W[i], q = W[i + 1]; if (q[0] > p[0]) { b.vier([p[0], y + 0.15, p[1]], [q[0], y + 0.15, q[1]], [q[0], y + 0.15, 0], [p[0], y + 0.15, 0], [0, 1, 0]); b.vier([p[0], y - 0.05, 0], [q[0], y - 0.05, 0], [q[0], y - 0.05, q[1]], [p[0], y - 0.05, p[1]], [0, -1, 0]); } }
      ws(b).band(W, y - 0.05, y + 0.2, 0.03); (f % 2 ? ak() : ws(b)).band(W, y + 0.2, y + 0.95, 0); ws(b).band(W, y + 0.95, y + 1.03, 0.05, { d0: -0.12 }); b.leucht(n1, 3.4).band(W, y + 0.06, y + 0.10, 0.055, { d0: 0.03 }); }
    wf(b).front(-12, 12, 20.6, 21.2, []); ws(b).band(Q, 21.2, 21.4, 0.5, { d0: -0.4 }); dach(b, -12, 12, 14, 20.9); b.mat('blech', 0x9a9a98); for (const x of [-4, 0, 4]) { b.rohr([[x, 21.3, -1], [x, 24.2, -1]], 0.05, 5).rohr([[x, 21.3, -2.6], [x, 23.6, -1]], 0.04, 5); } b.rohr([[-5, 22.2, -1], [5, 22.2, -1]], 0.04, 5).rohr([[-5, 23.9, -1], [5, 23.9, -1]], 0.04, 5); terrasse(b, -11.4, 11.4, 3.1, 0, 2.2);
  };
  // --- Läden (16 m): Schaufenster, Markisen ---
  const laden = (akz, a2, og) => b => {
    const P = plan(-8, 8, 12, 0), H = og ? 8.6 : 5.6, L = [-5.35, 0, 5.35], ak = () => b.mat('putz', akz, { dreck: 60 }); wf(b); b.band(P, 0, H, 0, { von: 0, bis: 1 }).band(P, 0, H, 0, { von: 2, bis: 3 });
    b.front(-8, 8, 0, 4.2, L.flatMap(x => [loch(x - 2.3, x + 0.55, 0.55, 2.95, { nx: 2, art: 1, bruest: 0.45, tief: 0.18, rahmen: 0x2c2c2e }), loch(x + 0.85, x + 1.95, 0.05, 2.95, { art: 1, bruest: 0, tief: 0.55, rahmen: 0x2c2c2e })])); if (og) b.front(-8, 8, 4.2, 7.6, [-6.6, -4.1, -1.25, 1.25, 4.1, 6.6].map(x => loch(x - 0.75, x + 0.75, 5.0, 6.7, { nx: 2, ny: 2 })));
    wf(b).front(-8, 8, og ? 7.6 : 4.2, H, []); ws(b).kasten(-8.08, H, -12, 8.08, H + 0.14, 0.12); ak().kasten(-8.02, H - 0.45, 0, 8.02, H - 0.25, 0.06, 'h'); b.mat('stein', undefined, { dreck: 90 }); for (const x of L) b.kasten(x - 2.35, 0, 0, x + 0.6, 0.5, 0.05, 'uh');
    L.forEach((x, i) => b.markise(x - 2.45, x + 2.15, 0.02, 1.5, 2.95, 3.65, [akz, a2, akz][i], 0xf3efe6)); if (og) { ws(b); for (const x of [-6.6, -4.1, -1.25, 1.25, 4.1, 6.6]) b.kasten(x - 0.95, 6.82, 0, x + 0.95, 6.94, 0.45, 'h'); } dach(b, -8, 8, 12, H - 0.5);
  };

  // ---------------- Pflanzen: Palmen aus Foto-Wedeln, Büsche, Gras ----------------
  function wedel(b, x, y, z, a, el, L, w, lage, seg, dr, f, ao, fa) {                  // ein Palmwedel: Richtung a, Steigung el, Durchhang dr, V-Falte fa
    const ca = cos(a), sa = sin(a), ds = L / seg, k = E.PFN[lage]; let px = x, py = y, pz = z, v = null; b.k('L', f, [k, 0, 255, 0]); fa = fa === undefined ? 0.5 : fa;
    for (let i = 0; i <= seg; i++) {
      const s = i / seg, e = el - dr * Math.pow(s, 1.35), n = [-ca * sin(e), cos(e), -sa * sin(e)], t = [ca * cos(e), sin(e), sa * cos(e)], br = w * 0.5 * (s < 0.22 ? 0.35 + 0.65 * s / 0.22 : 1 - 0.55 * Math.pow((s - 0.22) / 0.78, 1.7)), q = [];
      for (const r of [-1, 1]) { const N = [n[0] * cos(fa) - sa * r * sin(fa), n[1] * cos(fa), n[2] * cos(fa) + ca * r * sin(fa)], sh = br * 0.55; b.s = [k, 255 * s, ao, 0];
        q.push(b.ecke([px, py, pz], N, [0.5, -s * L / w])); b.s = [k, 255 * min(1, s + 0.12), ao, 0]; q.push(b.ecke([px - sa * r * br * cos(fa) - n[0] * br * sin(fa) + t[0] * sh, py - n[1] * br * sin(fa) + t[1] * sh, pz + ca * r * br * cos(fa) - n[2] * br * sin(fa) + t[2] * sh], N, [0.5 + r * 0.47, -s * L / w])); }
      if (v) b.dreieck(v[0], v[1], q[1]).dreieck(v[0], q[1], q[0]).dreieck(v[2], v[3], q[3]).dreieck(v[2], q[3], q[2]); v = q; px += t[0] * ds; py += t[1] * ds; pz += t[2] * ds;
    }
  }
  function facher(b, x, y, z, a, el, L, w, lage, f, ao) {                               // Fächer-Blatt mit Stiel
    const ca = cos(a), sa = sin(a), k = E.PFN[lage], n = [-ca * sin(el), cos(el), -sa * sin(el)], t = [ca * cos(el), sin(el), sa * cos(el)], pk = (s, r, d) => [x + t[0] * L * s - sa * r * w / 2 + n[0] * d, y + t[1] * L * s + n[1] * d, z + t[2] * L * s + ca * r * w / 2 + n[2] * d]; b.k('L', f, [k, 0, ao, 0]); let v = null;
    for (const [s, d] of [[0, 0], [0.45, 0.10], [1, -0.18]]) { const q = [-1, 0, 1].map(r => { b.s = [k, 230 * s, ao, 0]; return b.ecke(pk(s, r, d * L * 0.5 - abs(r) * 0.16 * L * s), [n[0] - sa * r * 0.35, n[1], n[2] + ca * r * 0.35], [0.5 + r * 0.5, 1 - s]); }); if (v) for (let i = 0; i < 2; i++) b.dreieck(v[i], v[i + 1], q[i + 1]).dreieck(v[i], q[i + 1], q[i]); v = q; }
  }
  const bogenStamm = (h, le, kr, n) => [...Array(n + 1)].map((_, i) => { const s = i / n; return [le * Math.pow(s, 1.7) * h - kr * h * sin(s * PI) * 0.5, h * s, kr * h * 0.35 * sin(s * PI * 1.3)]; });
  function kokospalme(b, h, le, kr, fein, sd) {
    const P = bogenStamm(h, le, kr, fein ? 9 : 4), T0 = P[P.length - 1], n = fein ? 19 : 11; b.mat('palme', undefined, { dreck: 30 }).rohr(P, s => 0.115 + 0.14 * Math.pow(1 - s, 6) + 0.03 * (1 - s), fein ? 9 : 5);
    if (fein) { b.mat('putz', 0x7d6a35, { dreck: 60 }); for (let i = 0; i < 6; i++) { const a = i * 1.05 + sd; b.kugel(T0[0] + cos(a) * 0.24, T0[1] - 0.12 - 0.1 * (i % 2), T0[2] + sin(a) * 0.24, 0.12, 0.15, 0.12, 8, 6); } b.mat('palme', 0x6d5a34).kugel(T0[0], T0[1] + 0.02, T0[2], 0.2, 0.32, 0.2, 8, 6); }
    for (let i = 0; i < n; i++) { const q = i / (n - 1), a = i * 2.39996 + sd, r = hash(i, sd * 10 + 3); wedel(b, T0[0] + cos(a) * 0.08, T0[1] + 0.12, T0[2] + sin(a) * 0.08, a, mix(1.32, -0.42, Math.pow(q, 0.8)) + (r - 0.5) * 0.2, mix(3.3, 4.5, sin(q * PI) * 0.7 + 0.3 * r), fein ? 1.45 : 1.9, 'kokos', fein ? 6 : 3, mix(0.75, 1.35, q), q > 0.86 ? [0.95, 0.80, 0.42] : [0.92, 1, 0.62].map(v => v * (0.95 + r * 0.35)), 255 - 95 * q, 0.45); }
  }
  function koenigspalme(b, h, fein, sd) {                       // Königspalme: glatter grauer Stamm, grüner Schaft
    b.mat('beton', 0xa9a296, { dreck: 90 }).rohr([...Array(fein ? 9 : 4)].map((_, i, A) => [0, h * i / (A.length - 1), 0]), s => 0.20 + 0.09 * sin(clamp(s * 1.5, 0, 1) * PI) + 0.10 * Math.pow(1 - s, 9), fein ? 12 : 6); b.mat('putz', 0x7a9c46).rohr([[0, h, 0], [0, h + 0.5, 0], [0, h + 1.2, 0], [0, h + 1.7, 0]], s => 0.2 - 0.1 * s * s, fein ? 10 : 5); const n = fein ? 15 : 9;
    for (let i = 0; i < n; i++) { const q = i / (n - 1), a = i * 2.39996 + sd, r = hash(i, sd * 10 + 7); wedel(b, 0, h + 1.45, 0, a, mix(1.35, -0.1, Math.pow(q, 0.85)) + (r - 0.5) * 0.16, 3.5 + r * 0.5, fein ? 1.5 : 1.9, 'kokos', fein ? 6 : 3, mix(0.9, 1.45, q), [0.80, 1, 0.55].map(v => v * (0.95 + r * 0.3)), 255 - 80 * q, 0.7); }
  }
  function dattelpalme(b, h, fein, sd) {
    b.mat('palme', undefined, { dreck: 60 }).rohr([...Array(fein ? 8 : 3)].map((_, i, A) => [0, h * i / (A.length - 1), 0]), s => 0.25 + 0.10 * Math.pow(1 - s, 5) + 0.10 * smooth(0.82, 1, s), fein ? 11 : 6); const n = fein ? 30 : 15;
    for (let i = 0; i < n; i++) { const q = i / (n - 1), a = i * 2.39996 + sd, r = hash(i, sd * 10 + 9); wedel(b, cos(a) * 0.12, h + 0.1 - 0.2 * q, sin(a) * 0.12, a, mix(1.4, -0.75, Math.pow(q, 0.9)) + (r - 0.5) * 0.15, 2.9 + r * 0.6, fein ? 0.85 : 1.3, 'dattel', fein ? 5 : 3, mix(0.55, 0.85, q), q > 0.9 ? [0.85, 0.62, 0.36] : [0.72, 0.86, 0.60].map(v => v * (0.95 + r * 0.3)), 255 - 110 * q, 0.6); }
  }
  function sabalpalme(b, h, fein, sd) {
    b.mat('palme', 0xa3917a, { dreck: 60 }).rohr([...Array(fein ? 7 : 3)].map((_, i, A) => [0, h * i / (A.length - 1), 0]), s => 0.17 + 0.05 * Math.pow(1 - s, 5), fein ? 9 : 5); const n = fein ? 26 : 13;
    for (let i = 0; i < n; i++) { const q = i / (n - 1), a = i * 2.39996 + sd, r = hash(i, sd * 10 + 1), alt = q > 0.82; facher(b, 0, h + 0.15 - 0.25 * q, 0, a, mix(1.4, -0.7, q) + (alt ? -0.45 : 0), 1.75 + r * 0.3, fein ? 1.7 : 2.3, alt ? 'duerr' : 'faecher', alt ? [0.9, 0.8, 0.7] : [0.8, 0.95, 0.7].map(v => v * (0.95 + r * 0.3)), 255 - 110 * q); }
  }
  function busch(b, lage, w, h, n, wi, f, a0) { for (let i = 0; i < n; i++) { const a = (a0 || 0) + i / n * PI, c = cos(a) * w / 2, s = sin(a) * w / 2, k = E.PFN[lage], N = [-s / w * 0.9, 0.85, c / w * 0.9]; b.k('L', f || [1, 1, 1], [k, 0, 150, 0]); const u = b.ecke([-c, 0, -s], N, [0, 1]), v = b.ecke([c, 0, s], N, [1, 1]); b.s = [k, wi, 255, 0]; const x = b.ecke([c, h, s], N, [1, 0]), y = b.ecke([-c, h, -s], N, [0, 0]); b.dreieck(u, v, x).dreieck(u, x, y); } }
  const mitFern = (n, f, o) => { model(n, b => f(b, true), Object.assign({ lod: [38], weit: 420 }, o)); model(n + 'l', b => f(b, false)); };
  bauen.push(() => { mitFern('kokos0', (b, f) => kokospalme(b, 8.2, 0.16, 0.05, f, 0.3)); mitFern('kokos1', (b, f) => kokospalme(b, 9.8, -0.10, 0.07, f, 1.9)); },
    () => { mitFern('kokos2', (b, f) => kokospalme(b, 7.0, 0.30, -0.06, f, 3.7)); mitFern('koenig0', (b, f) => koenigspalme(b, 10.2, f, 0.7)); },
    () => { mitFern('dattel0', (b, f) => dattelpalme(b, 6.4, f, 0.2)); mitFern('sabal0', (b, f) => sabalpalme(b, 6.6, f, 0.9)); },
    () => {
      model('farn', b => { busch(b, 'farn', 1.7, 1.7, 3, 90, [0.9, 1, 0.75]); }, { weit: 70, klein: 1 }); model('gras', b => { busch(b, 'gras', 1.3, 1.1, 3, 200, [1.1, 1.05, 0.8]); }, { weit: 90, klein: 1 }); model('gras2', b => busch(b, 'gras2', 1.2, 1.2, 3, 200, [1.15, 1.05, 0.75]), { weit: 90, klein: 1 });
      model('strauch', b => busch(b, 'strauch', 2.2, 2.2, 4, 90), { weit: 120 }); model('strauch2', b => busch(b, 'strauch2', 1.9, 1.9, 4, 90), { weit: 120 });
      for (let i = 0; i < 4; i++) model('baum' + i, b => busch(b, 'baum' + i, 10, 10, 3, 60, [0.95, 1, 0.85], i), { weit: 600 });
      model('hecke', b => { b.mat('rasen', 0x1c2b0d).kasten(-5, 0, -0.32, 5, 0.95, 0.32, 'uhlr'); for (const z of [-0.42, 0.42]) b.blatt([-5, 0, z], [5, 0, z], [5, 1.12, z], [-5, 1.12, z], [0, 0.6, z > 0 ? 0.8 : -0.8], 'laub', 0, 215, [0.75, 1, 0.6], [[0, 1], [8, 1], [8, 0], [0, 0]]); b.blatt([-5, 1.04, 0.42], [5, 1.04, 0.42], [5, 1.04, -0.42], [-5, 1.04, -0.42], [0, 1, 0], 'laub', 0, 255, [0.9, 1.1, 0.6], [[0, 0.8], [8, 0.8], [8, 0], [0, 0]]); }, { weit: 220 });
    });

  // ---------------- Straßen-Möbel ----------------
  bauen.push(() => {
    model('gehweg', b => { b.mat('platten', 0xa79c90, { dreck: 60 }).vier([0, 0.15, 5.4], [10, 0.15, 5.4], [10, 0.15, 0], [0, 0.15, 0], [0, 1, 0]); b.mat('beton', 0xb9b2a6, { dreck: 80 }).kasten(0, 0, 5.4, 10, 0.155, 5.56, 'uhlr'); }, { weit: 420, lang: 30 });                      // links: Bordstein bei +z
    model('gehwegR', b => { b.mat('platten', 0xa79c90, { dreck: 60 }).vier([0, 0.15, 1.75], [10, 0.15, 1.75], [10, 0.15, 0.15], [0, 0.15, 0.15], [0, 1, 0]); b.mat('beton', 0xb9b2a6, { dreck: 80 }).kasten(0, -0.05, 0, 10, 0.155, 0.16, 'uvlr'); b.kasten(0, 0, 1.6, 10, 0.17, 1.75, 'uhlr'); }, { weit: 420, lang: 30 });
    model('korallen', b => { b.mat('stein', undefined, { dreck: 80 }).kasten(0, 0, -0.2, 10, 0.42, 0.2, 'u'); b.mat('putz', 0xe6dfcf, { dreck: 60 }).kasten(-0.02, 0.42, -0.25, 10.02, 0.5, 0.25); }, { weit: 300, lang: 30 });
    model('promenade', b => { b.mat('promenade', 0xd8b3a4, { dreck: 60 }).vier([0, 0.12, 4], [10, 0.12, 4], [10, 0.12, 0], [0, 0.12, 0], [0, 1, 0]); b.mat('beton', 0xb9b2a6).kasten(0, -0.1, -0.12, 10, 0.13, 0, 'ulr').kasten(0, -0.3, 4, 10, 0.13, 4.12, 'ulr'); }, { weit: 300, lang: 30 });
    model('zebra', b => { b.mat('beton2', 0x3b3a39, { dreck: 100 }).vier([0, 0.012, 60], [10, 0.012, 60], [10, 0.012, 0], [0, 0.012, 0], [0, 1, 0]); b.mat('putz', 0xb9b6ae, { dreck: 200 }); for (let i = 0; i < 9; i++) b.vier([0.55 + i * 1.05, 0.022, 59.2], [1.1 + i * 1.05, 0.022, 59.2], [1.1 + i * 1.05, 0.022, 56.4], [0.55 + i * 1.05, 0.022, 56.4], [0, 1, 0]); b.vier([5.4, 0.02, 55.6], [9.6, 0.02, 55.6], [9.6, 0.02, 55.2], [5.4, 0.02, 55.2], [0, 1, 0]); }, { lang: 30 });
    model('lampe', b => {                                       // Arm zeigt nach +z
      b.mat('beton', 0xb0aca4).rund(0, 0, 0, 0.17, 0.15, 0.4, 10, { deckel: 1 }); b.mat('blech', 0xd5d5d0).rohr([[0, 0.4, 0], [0, 6.6, 0], [0, 7.05, 0.16], [0, 7.25, 0.6], [0, 7.3, 1.3]], s => 0.075 - 0.035 * s, 8); b.kasten(-0.13, 7.24, 1.2, 0.13, 7.36, 1.85); b.leucht(0xffd9a8, 28).kasten(-0.1, 7.225, 1.27, 0.1, 7.24, 1.8, 'o'); b.schein(0, 7.2, 1.5, 1.5, [1, 0.62, 0.3], 1.6);
    }, { weit: 420 });
    for (const n of ['strasse1', 'strasse2']) model('t_' + n, b => { b.mat('blech', 0x9fa2a4).rund(0, 0, 0, 0.03, 0.03, 3.3, 6); b.tafel(n, 0, 3.05, 0.035, 1.15).wo(0, 0, 0, PI).tafel(n, 0, 3.05, 0.035, 1.15).zu(); }, { weit: 90, klein: 1 });
    for (const [n, w, y] of [['tempo', 0.6, 2.3], ['parken', 0.36, 2.2], ['parkverbot', 0.36, 2.2], ['gator', 0.9, 2.3]]) model('t_' + n, b => { b.mat('blech', 0x9fa2a4).rund(0, 0, 0, 0.03, 0.03, y + 0.3, 6); b.wo(0, 0, 0, -PI / 2).tafel(n, 0, y, 0.035, w); b.mat('blech', 0x8b8e90).kasten(-w / 2 * 0.98, y - w * 0.62, 0.02, w / 2 * 0.98, y + w * 0.62, 0.03, 'v').zu(); }, { weit: 120, klein: 1 });
    model('bank', b => { b.mat('beton', 0xbdb5a8, { dreck: 60 }); for (const x of [-0.75, 0.75]) b.kasten(x - 0.06, 0, -0.22, x + 0.06, 0.42, 0.22); b.mat('planken', 0x7a5a3c); for (let i = 0; i < 4; i++) b.kasten(-0.95, 0.42, -0.24 + i * 0.125, 0.95, 0.46, -0.14 + i * 0.125); for (let i = 0; i < 3; i++) b.kasten(-0.95, 0.56 + i * 0.13, -0.3, 0.95, 0.66 + i * 0.13, -0.26); }, { weit: 90, klein: 1 });
    model('tisch', b => {                                       // Café-Tisch mit Stühlen
      b.mat('putz', 0xf2efe8).rund(0, 0.71, 0, 0.42, 0.42, 0.03, 14, { deckel: 1, boden: 1 }); b.mat('blech', 0x2a2a2c).rund(0, 0, 0, 0.03, 0.03, 0.71, 6).rund(0, 0, 0, 0.24, 0.2, 0.03, 10, { deckel: 1 });
      for (let i = 0; i < 4; i++) { b.wo(0, 0, 0, i * PI / 2 + 0.3); b.mat('stoff', 0xd9d2c4).kasten(-0.21, 0.43, 0.5, 0.21, 0.47, 0.92); b.mat('blech', 0x2a2a2c); for (const [x, z] of [[-0.19, 0.52], [0.19, 0.52], [-0.19, 0.9], [0.19, 0.9]]) b.rohr([[x, 0, z], [x, z > 0.7 ? 0.86 : 0.43, z]], 0.012, 4); b.mat('stoff', 0xd9d2c4).kasten(-0.21, 0.62, 0.89, 0.21, 0.86, 0.92).zu(); }
      b.leucht(0xffb866, 10).rund(0.1, 0.74, 0.05, 0.03, 0.03, 0.07, 6, { deckel: 1 });
    }, { weit: 80, klein: 1 });
    model('schirm', b => {                                      // Café-Schirm, Farbe pro Instanz
      b.mat('planken', 0x8a6a48).rund(0, 0, 0, 0.03, 0.03, 2.75, 8); b.mat('stoff', 0xffffff, { um: 1 }); const Q = [[-1.35, -1.35], [1.35, -1.35], [1.35, 1.35], [-1.35, 1.35]]; for (let i = 0; i < 4; i++) { const p = Q[(i + 1) % 4], q = Q[i]; drei(b, [p[0], 2.25, p[1]], [0, 2.8, 0], [q[0], 2.25, q[1]]); b.vier([p[0], 2.05, p[1]], [p[0], 2.25, p[1]], [q[0], 2.25, q[1]], [q[0], 2.05, q[1]]).vier([q[0], 2.05, q[1]], [q[0], 2.25, q[1]], [p[0], 2.25, p[1]], [p[0], 2.05, p[1]]); }
    }, { weit: 110, klein: 1 });
    model('sonnenschirm', b => { b.mat('planken', 0xd8d2c6).rohr([[0, 0, 0], [0.12, 1.1, 0], [0.24, 2.15, 0]], 0.022, 6); for (let i = 0; i < 8; i++) { const a = i / 8 * 2 * PI, c = (i + 1) / 8 * 2 * PI; b.mat('stoff', i % 2 ? 0xf6f2ea : 0xffffff, { um: !(i % 2) }); drei(b, [0.24 + sin(a) * 1.05, 1.78, cos(a) * 1.05], [0.24 + sin(c) * 1.05, 1.78, cos(c) * 1.05], [0.27, 2.2, 0]); } }, { weit: 200, klein: 1 });
    model('liege', b => { b.mat('stoff', 0xffffff, { um: 1 }).vier([-0.95, 0.32, 0.31], [0.35, 0.32, 0.31], [0.35, 0.32, -0.31], [-0.95, 0.32, -0.31]).vier([0.35, 0.32, 0.31], [0.9, 0.72, 0.31], [0.9, 0.72, -0.31], [0.35, 0.32, -0.31]).vier([0.9, 0.72, 0.31], [0.35, 0.32, 0.31], [0.35, 0.32, -0.31], [0.9, 0.72, -0.31]); b.mat('planken', 0xe6e0d4); for (const z of [-0.31, 0.31]) b.rohr([[-0.95, 0.3, z], [0.36, 0.3, z], [0.92, 0.7, z]], 0.022, 5); for (const x of [-0.8, 0.45]) for (const z of [-0.3, 0.3]) b.rohr([[x, 0, z], [x, 0.3, z]], 0.02, 4); }, { weit: 140, klein: 1 });
    for (const k in F.schilder.n) model('n_' + k, b => { b.neon(k, 0, 0, 0, 1, [1, 1, 1], { um: 1 }); }, { weit: 420, lang: 14 });
  });
  function drei(b, p, q, s) { const u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], v = [s[0] - p[0], s[1] - p[1], s[2] - p[2]]; let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = hypot(...n) || 1; n = n.map(x => x / l); const m = n.map(x => -x); b.dreieck(b.ecke(p, n), b.ecke(q, n), b.ecke(s, n)); b.dreieck(b.ecke(p, m), b.ecke(s, m), b.ecke(q, m)); return 0; }

  // ---------------- Häuser anmelden ----------------
  const NAH = { weit: 420, lang: 26 };
  bauen.push(() => { model('strom0', strom(F1.tuerkis, NE.pink, NE.tuerkis), NAH); model('strom1', strom(F1.koralle, NE.tuerkis, NE.orange), NAH); }, () => { model('zick0', zick(F1.pink, NE.pink, NE.tuerkis), NAH); model('zick1', zick(F1.mint, NE.lila, NE.pink), NAH); },
    () => { model('turm0', turm(F1.blau, NE.tuerkis, NE.pink), NAH); model('turm1', turm(F1.gelb, NE.orange, NE.lila), NAH); }, () => { model('bogen0', bogen(), NAH); model('welle0', welle(F1.tuerkis, NE.tuerkis), NAH); },
    () => { model('laden0', laden(F1.tuerkis, F1.pink, 0), NAH); model('laden1', laden(F1.koralle, F1.blau, 1), NAH); });
  // Hochhaus mit Foto-Fassade: Kasten, rundherum gekachelt
  const turmF = (b, art, x0, x1, t, y0, y1, f) => { const [i, w, h] = FA[art]; b.k('F', f || [1, 1, 1], [i, 255, 0, 0], 1); const P = [[x0, -t], [x0, 0], [x1, 0], [x1, -t]]; let u = 0; for (let j = 0; j < 3; j++) { const p = P[j], q = P[j + 1], l = hypot(q[0] - p[0], q[1] - p[1]), n = Math.round(l / w * 4) / 4 || 0.25; b.vier([p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]], 0, [[u, y0 / h], [u + n, y0 / h], [u + n, y1 / h], [u, y1 / h]]); u += n; } return b.mat('beton', 0xa8a49c).vier([x0, y1, 0], [x1, y1, 0], [x1, y1, -t], [x0, y1, -t], [0, 1, 0]); };
  bauen.push(() => {
    model('condo0', b => {                                      // weißes Hochhaus mit Balkonen
      const w = 15, h = 46.5; b.mat('putz', 0xffffff, { um: 1, dreck: 40 }).kasten(-w, 0, -16, w, h, 0, 'uhv'); b.vier([-w, h, 0], [w, h, 0], [w, h, -16], [-w, h, -16], [0, 1, 0]);
      for (let f = 0; f < 15; f++) { const y = f * 3.1; b.mat('putz', 0xffffff, { um: 1 }).wand(-w, w, y, y + 3.1, [-11.2, -3.8, 3.8, 11.2].map(x => loch(x - 3.2, x + 3.2, y + 0.1, y + 2.7, { tief: 0.1 }))); for (const x of [-11.2, -3.8, 3.8, 11.2]) b.glas(x - 3.2, x + 3.2, y + 0.1, y + 2.7, -0.1, 4, 1, 0, 0xcfd3d4, 0.1);
        for (const x of [-7.5, 7.5]) { b.mat('putz', 0xf4f2ec).kasten(x - 7.3, y + 2.95, 0, x + 7.3, y + 3.15, 1.7, 'h'); b.k('G', 0xe8eceb, [2, 90, 0, 0]).vier([x - 7.25, y + 3.15, 1.62], [x + 7.25, y + 3.15, 1.62], [x + 7.25, y + 4.1, 1.62], [x - 7.25, y + 4.1, 1.62], [0, 0, 1], [[0, 0], [14.5, 0], [14.5, 0.95], [0, 0.95]], [14.5, 0.95, 6, 1]); } }
      b.mat('putz', 0xffffff, { um: 1 }).kasten(-6, h, -12, 6, h + 4, -4, 'u'); b.leucht(0xffffff, 6).kasten(-w, h + 0.02, -0.1, w, h + 0.12, 0.02, 'uh');
    }, { weit: 700, lang: 40 });
    model('condo1', b => { turmF(b, 'gitter', -14, 14, 20, 0, 56); b.mat('beton', 0xd8d4ca).kasten(-14.4, 56, -20.4, 14.4, 57.2, 0.4, 'u'); }, { weit: 700, lang: 40 }); model('condo2', b => { turmF(b, 'rippen', -16, 16, 18, 0, 69); }, { weit: 700, lang: 40 }); model('condo3', b => { turmF(b, 'glas', -13, 13, 22, 0, 60); }, { weit: 700, lang: 40 });
    model('mauer', b => { b.mat('putz', 0xffffff, { um: 1, dreck: 140 }).kasten(-0.5, 0, -0.2, 0.5, 2.3, 0, 'u'); b.mat('putz', 0xe9e4d8).kasten(-0.5, 2.3, -0.26, 0.5, 2.4, 0.06); }, { weit: 240 });
  }, () => {
    for (const [i, a, c, d] of [[0, F1.pink, F1.gelb, F1.tuerkis], [1, F1.tuerkis, F1.koralle, F1.gelb], [2, F1.gelb, F1.blau, F1.koralle]]) model('wacht' + i, b => {                  // Rettungsschwimmer-Turm
      const H = 1.7; b.mat('planken', 0xb9a88c); for (const x of [-1.5, 1.5]) for (const z of [-1.5, 1.5]) { b.rund(x, -0.5, z, 0.09, 0.09, H + 0.5, 8); } b.mat('siding', c).kasten(-2.1, H, -2.1, 2.1, H + 0.14, 2.1); b.mat('planken', 0xd9cdb6).rohr([[-1.5, 0, 1.5], [1.5, H, 1.5]], 0.04, 5).rohr([[1.5, 0, 1.5], [-1.5, H, 1.5]], 0.04, 5);
      b.mat('siding', a, { dreck: 60 }); const w = [loch(-0.8, 0.8, H + 1.15, H + 2.0, { tief: 0.1, rahmen: d, nx: 2 })]; for (let s = 0; s < 4; s++) b.wo(0, 0, 0, s * PI / 2).mat('siding', a, { dreck: 60 }).front(-1.3, 1.3, H + 0.14, H + 2.4, w, 1.3).zu(); b.mat('putz', d); for (const x of [-1, 1]) for (const z of [-1, 1]) b.kasten(x * 1.3 - 0.07, H + 0.14, z * 1.3 - 0.07, x * 1.3 + 0.07, H + 2.4, z * 1.3 + 0.07);
      b.mat('blech', d); const y0 = H + 2.35, y1 = H + 3.2; b.vier([-1.9, y0, 1.9], [1.9, y0, 1.9], [0.5, y1, 0.5], [-0.5, y1, 0.5]).vier([1.9, y0, 1.9], [1.9, y0, -1.9], [0.5, y1, -0.5], [0.5, y1, 0.5]).vier([1.9, y0, -1.9], [-1.9, y0, -1.9], [-0.5, y1, -0.5], [0.5, y1, -0.5]).vier([-1.9, y0, -1.9], [-1.9, y0, 1.9], [-0.5, y1, 0.5], [-0.5, y1, -0.5]); b.vier([-1.9, y0, -1.9], [1.9, y0, -1.9], [1.9, y0, 1.9], [-1.9, y0, 1.9], [0, -1, 0]); b.mat('putz', c).kasten(-0.55, y1, -0.55, 0.55, y1 + 0.12, 0.55);
      b.gelaender([[-2.0, -2.0], [2.0, -2.0], [2.0, 2.0], [0.6, 2.0]], H + 0.14, 0.95, 3, 0xf3efe6).gelaender([[-0.6, 2.0], [-2.0, 2.0], [-2.0, -2.0]], H + 0.14, 0.95, 3, 0xf3efe6); b.mat('planken', 0xcdbb9b); b.vier([-0.6, 0, 6.2], [0.6, 0, 6.2], [0.6, H + 0.12, 2.1], [-0.6, H + 0.12, 2.1]); b.mat('blech', 0xf3efe6); for (const x of [-0.62, 0.62]) b.rohr([[x, 0.95, 6.2], [x, H + 1.05, 2.05]], 0.025, 5); b.rohr([[0, y1, 0], [0, y1 + 2.2, 0]], 0.03, 5); b.mat('stoff', 0xd8302a); b.vier([0, y1 + 1.6, 0], [0.9, y1 + 1.55, 0.12], [0.9, y1 + 2.1, 0.1], [0, y1 + 2.15, 0]).vier([0.9, y1 + 1.55, 0.11], [0, y1 + 1.6, -0.01], [0, y1 + 2.15, -0.01], [0.9, y1 + 2.1, 0.09]);
    }, { weit: 420 });
    model('netz', b => { b.mat('planken', 0xb99b74); for (const x of [-4.5, 4.5]) b.rund(x, 0, 0, 0.05, 0.05, 2.5, 6); b.mat('blech', 0xf2f0ea); for (let i = 0; i < 6; i++) b.rohr([[-4.5, 1.45 + i * 0.2, 0], [4.5, 1.45 + i * 0.2, 0]], i % 5 ? 0.006 : 0.03, 4); for (let i = 1; i < 30; i++) b.rohr([[-4.5 + i * 0.3, 1.45, 0], [-4.5 + i * 0.3, 2.45, 0]], 0.005, 3); }, { weit: 140, klein: 1 });
    model('jacht', b => { b.mat('putz', 0xf6f5f1); const S = [[-9, 2.2], [-8, 2.4], [0, 2.5], [5, 2.0], [8, 1.0], [10, 0]]; for (let i = 0; i < S.length - 1; i++) for (const s of [-1, 1]) { const p = S[i], q = S[i + 1], a = [[p[0], -0.4, s * p[1] * 0.75], [q[0] - 0.8, -0.4, s * q[1] * 0.75], [q[0], 1.7 + i * 0.12, s * q[1]], [p[0], 1.6 + i * 0.12, s * p[1]]]; s > 0 ? b.vier(...a) : b.vier(a[1], a[0], a[3], a[2]); } b.vier([-9, 1.6, 2.2], [9, 2, 0.5], [9, 2, -0.5], [-9, 1.6, -2.2], [0, 1, 0]).kasten(-9, -0.4, -2.2, -8.9, 1.6, 2.2); b.kasten(-6, 1.7, -1.7, 3.2, 3.5, 1.7, 'u').kasten(-5, 3.5, -1.5, 1.2, 4.9, 1.5, 'u').kasten(-5.6, 4.9, -1.6, 0.4, 5.05, 1.6); b.mat('beton', 0x11161b); for (const s of [-1, 1]) { b.kasten(-5.5, 2.4, s * 1.72 - 0.02, 2.9, 3.1, s * 1.72 + 0.02); b.kasten(-4.6, 4.0, s * 1.52 - 0.02, 1.0, 4.6, s * 1.52 + 0.02); } b.kasten(3.18, 2.4, -1.5, 3.24, 3.2, 1.5); b.mat('blech', 0xe8e8e8).rohr([[-2, 5, 0], [-2.4, 7.6, 0]], 0.05, 5); }, { weit: 900 });
    model('segler', b => { b.mat('putz', 0xf6f5f1); for (const s of [-1, 1]) { const a = [[-5, -0.3, s * 1.0], [5, -0.3, s * 0.2], [6.4, 1.2, 0], [-5.4, 1.0, s * 1.5]]; s > 0 ? b.vier(...a) : b.vier(a[1], a[0], a[3], a[2]); } b.vier([-5.4, 1, 1.5], [6.4, 1.2, 0], [6.4, 1.2, 0], [-5.4, 1, -1.5], [0, 1, 0]); b.mat('blech', 0xdedede).rohr([[0.6, 1, 0], [0.6, 15, 0]], 0.08, 5); b.mat('stoff', 0xfbf8f0); drei(b, [0.4, 2.2, 0], [-5.2, 2.2, 0.5], [0.4, 14.6, 0]); drei(b, [0.8, 1.6, 0], [6.0, 1.5, 0.4], [0.7, 13.2, 0]); }, { weit: 1100 });
    model('moewe', b => { b.mat('stoff', 0xf0efec).kugel(0, 0, 0, 0.26, 0.09, 0.09, 8, 5); b.mat('stoff', 0xc9ccd0); for (const s of [-1, 1]) { b.vier([-0.09, 0, 0], [0.11, 0, 0], [0.09, 0.2, s * 0.42], [-0.08, 0.2, s * 0.42]).vier([0.11, 0, 0], [-0.09, 0, 0], [-0.08, 0.2, s * 0.42], [0.09, 0.2, s * 0.42]); b.vier([-0.08, 0.2, s * 0.42], [0.09, 0.2, s * 0.42], [-0.12, 0.10, s * 0.95], [-0.14, 0.10, s * 0.95]).vier([0.09, 0.2, s * 0.42], [-0.08, 0.2, s * 0.42], [-0.14, 0.10, s * 0.95], [-0.12, 0.10, s * 0.95]); } }, { weit: 400, klein: 1 });
  });

  // ---------------- Licht pro Gegend ----------------
  const L0 = { lampe: [30, 7.2, 4.3], lampeC: [0, 0, 0], hs: 0.5, scheibe: [0, 0, 0], tief: [0.012, 0.075, 0.10], flach: [0.07, 0.36, 0.36], g1: [0, 0, 0], g2: [0, 0, 0], sat: 1.1, ev: 1, nass: 0, licht: 0, schein: 0, dunsth: 0.012, nebel: 0.0010 };
  const LICHT = {
    strand: Object.assign({}, L0, { himmel: 'strand', sonne: [3.1, 1.55, 0.72], el: 9, az: 24, glut: [0.85, 0.36, 0.18], nebel: 0.0013, licht: 0.85, lampeC: [1.1, 0.62, 0.30], hs: 0.46, scheibe: [16, 0.55, 0.13], ev: 1.0, schein: 0.5, nass: 0.35, g1: [0.012, -0.004, 0.030], g2: [0.028, 0.002, -0.010], sat: 1.16 }),
    stadt: Object.assign({}, L0, { himmel: 'stadt', sonne: [0, 0, 0], el: 10, az: 8, glut: [0.25, 0.10, 0.12], nebel: 0.0016, licht: 1, lampeC: [2.6, 1.55, 0.78], hs: 0.7, ev: 1.55, schein: 1.4, nass: 0.95, g1: [0.004, -0.002, 0.034], g2: [0.030, -0.004, 0.012], sat: 1.18 }),
    bruecke: Object.assign({}, L0, { himmel: 'bruecke', sonne: [2.75, 2.7, 2.4], el: 48, az: 38, glut: [0.05, 0.05, 0.04], nebel: 0.0007, hs: 0.5, ev: 0.72, g1: [-0.006, 0.006, 0.018], g2: [0.016, 0.006, -0.010], sat: 1.2, tief: [0.008, 0.085, 0.115], flach: [0.06, 0.42, 0.42] }),
    villen: Object.assign({}, L0, { himmel: 'villen', sonne: [3.9, 3.1, 1.6], el: 15, az: 40, glut: [0.35, 0.26, 0.12], nebel: 0.0012, licht: 0.2, hs: 0.36, ev: 0.74, g1: [0.004, 0, 0.018], g2: [0.026, 0.010, -0.014], sat: 1.14 }),
    sumpf: Object.assign({}, L0, { himmel: 'sumpf', sonne: [2.3, 1.45, 0.85], el: 8, az: 12, glut: [0.75, 0.38, 0.16], nebel: 0.0042, dunsth: 0.05, licht: 0.25, hs: 0.5, scheibe: [16, 0.5, 0.12], ev: 0.98, schein: 0.6, nass: 0.45, g1: [0.004, 0.006, 0.020], g2: [0.026, 0.008, -0.014], sat: 1.06, tief: [0.015, 0.03, 0.025], flach: [0.05, 0.07, 0.04] }),
  };

  // ---------------- Reihenfolge der Gegenden ----------------
  const ORT = ['strand', 'stadt', 'bruecke', 'villen', 'sumpf'], LG = [1200, 900, 800, 800, 900], RUND = LG.reduce((a, b) => a + b), AB = LG.map((_, i) => LG.slice(0, i).reduce((a, b) => a + b, 0));
  const wo = x => { const p = mod(x, RUND); let i = ORT.length - 1; while (p < AB[i]) i--; return [i, p - AB[i]]; };
  function gegend(d) { const [i, q] = wo(d), e = LG[i] - q, v = ORT[(i + 4) % 5], n = ORT[(i + 1) % 5]; return q < 80 ? [v, ORT[i], 0.5 + q / 160, null] : e < 80 ? [ORT[i], n, 0.5 - e / 160, null] : [ORT[i], ORT[i], 0, e < 380 ? n : null]; }
  const misch = (x, f) => { const [i, q] = wo(x), e = LG[i] - q, w = 24; if (q < w) return [f[ORT[(i + 4) % 5]], f[ORT[i]], 0.5 + q / w / 2]; if (e < w) return [f[ORT[i]], f[ORT[(i + 1) % 5]], 0.5 - e / w / 2]; return [f[ORT[i]], null, 0]; };
  const eck = (P, v) => { if (v <= P[0][0]) return P[0][1]; for (let i = 1; i < P.length; i++) if (v < P[i][0]) return mix(P[i - 1][1], P[i][1], (v - P[i - 1][0]) / (P[i][0] - P[i - 1][0])); return P[P.length - 1][1]; };
  const well = (x, z, a, l) => a * (sin(x / l + sin(z / l * 0.7)) * sin(z / l * 1.3 + 1.7));
  // Höhe des Bodens: z > 0 rechts, z < 0 links
  const RSTR = [[2.6, -0.1], [4.2, -0.1], [4.6, 0.12], [8.6, 0.12], [9.2, -0.05], [13.2, -0.05], [14.5, 0.10], [18, 0.12], [40, -2.15], [90, -4.2], [300, -9]], LSTR = [[4.5, -0.3], [7.4, -0.3], [8.4, 0]];
  const HOEHE = {
    strand: (x, z) => z > 0 ? eck(RSTR, z) + (z > 13.5 && z < 60 ? well(x, z, 0.14, 3.1) * smooth(13.5, 17, z) * smooth(46, 34, z) + well(x, z, 0.5, 34) * smooth(24, 40, z) : 0) : eck(LSTR, -z),
    stadt: (x, z) => z > 0 ? -0.1 : eck(LSTR, -z), bruecke: () => -7,
    villen: (x, z) => z > 0 ? (z < 4 ? -0.08 : 0.10 + well(x, z, 0.10, 9) * smooth(4, 12, z)) : eck([[4.5, -0.05], [5.4, 0.06], [30, 0.2]], -z) + well(x, z, 0.12, 9) * smooth(6, 14, -z),
    sumpf: (x, z) => z > 0 ? eck([[2.6, -0.05], [3.4, 0.03], [6, -0.25], [9, -1.6], [14, -2.6], [26, -2.5], [34, -1.9], [60, -2.0], [900, -2.0]], z) + well(x, z, 0.35, 7) * smooth(20, 40, z) : eck([[4.5, -0.06], [5.4, 0.04], [9, -0.3], [12, -1.8], [16, -3], [30, -3.2], [36, -2.1], [60, -1.9], [900, -1.9]], -z) + well(x, z, 0.4, 8) * smooth(28, 42, -z),
  };
  const hoehe = (x, z) => { const [a, b, k] = misch(x, HOEHE), h = a(x, z); return b ? mix(h, b(x, z), smooth(0, 1, k)) : h; };
  // Boden-Mischung: Sand, Rasen, Wiese, Erde
  const GEW = {
    strand: (x, z) => z > 13 ? [1, 0, 0, 0] : z > 9.1 ? [1, 0, 0, 0.2] : z > 0 ? [0.05, 1, 0.1, 0] : [0.2, 0, 0, 1], stadt: () => [0, 0, 0, 1], bruecke: () => [1, 0, 0, 0],
    villen: (x, z) => [0, 1, 0.15, 0], sumpf: (x, z) => { const a = abs(z); return a < 6 ? [0, 0.1, 0.8, 0.35] : a < 30 ? [0, 0, 0.6, 0.6] : [0, 0, 1, 0.15]; } };
  function boden(x, z, W, o) { const [a, b, k] = misch(x, GEW), p = a(x, z), q = b ? b(x, z) : p, s = b ? smooth(0, 1, k) : 0; for (let i = 0; i < 4; i++) W[o + i] = mix(p[i], q[i], s); }
  // Straße: [Parkstreifen (1) / keiner (0) / Kreuzung (-1), gelbe Mitte, Risse, ausgebleicht + Sand]
  const BL = 150, quer = q => mod(q, BL) < 10;
  function strasse(x) { const [i, q] = wo(x); return [i < 2 ? (quer(q) || quer(q - 0.1) ? -1 : 1) : 0, i < 2 && quer(q) ? 0 : 1, [0.75, 0.95, 0.3, 0.55, 0.85][i], [0.55, 0, 0.6, 0.25, 0.4][i]]; }

  // ---------------- Strand: Hotels links, Palmen und Meer rechts ----------------
  const NAMEN = { vert: ['hotel_s', 'palma_s', 'turbo_s', 'volt_s'], breit: ['turbo', 'casa', 'palma', 'wheelie', 'volt', 'nohander', 'strand', 'burnout'], dach: ['watt', 'volt', 'burnout', 'palma'], laden: ['cafe', 'bar', 'tacos', 'pizza', 'surf', 'eis', 'tattoo', 'verleih', 'cocktail', 'musik', 'diner'] };
  const wahl = (L, i, k) => L[floor(hash(i, k) * L.length) % L.length], bloecke = new Map(), AUTOS = ['sedan', 'coupe', 'hatch', 'suv', 'kombi', 'sport', 'compact', 'jeep', 'pickup', 'van'];
  const LACK = [0xf4f4f2, 0x0b0c0e, 0x8d9297, 0xc9ccce, 0x9c1218, 0x123a72, 0x0f6e78, 0xf08a2a, 0xe9c22c, 0xd84f86, 0x5fc0b8, 0x3a3f45, 0x7a1f2a, 0xe8e2d2].map(C), STOFF = [0xe8432e, 0x1f8fa6, 0xf2b632, 0xe86a92, 0x2f6db5, 0xf5f1e8, 0x3aa87a].map(C);
  const HAUS = { strom: [22, 2, 13.5], zick: [18, 2, 13.5], turm: [20, 2, 13.5], bogen: [20, 1, 13.4], welle: [24, 1, 13.6], laden: [16, 2, 12.6] };
  function block(n) {                                           // Häuser in Block n (150 m, die ersten 10 m sind Querstraße)
    if (bloecke.has(n)) return bloecke.get(n); const A = []; let x = 11.5, i = 0, alt = '';
    while (x < BL - 17) { let t; for (let v = 0; v < 9; v++) { t = wahl(['strom', 'zick', 'turm', 'bogen', 'welle', 'laden', 'strom', 'zick'], n * 31 + i, 5 + v); if (t !== alt && x + HAUS[t][0] <= BL - 1) break; t = null; } if (!t) t = 'laden'; if (x + HAUS[t][0] > BL) break; A.push({ t, x: x + HAUS[t][0] / 2, w: HAUS[t][0], s: n * 131 + i * 7 }); alt = t; x += HAUS[t][0] + 1.6; i++; }
    const lu = (BL - 0.5 - (x - 1.6)) / max(A.length, 1); A.forEach((h, j) => { h.x += lu * (j + 0.5); }); if (bloecke.size > 60) bloecke.clear(); bloecke.set(n, A); return A;
  }
  const schild = (n, x, y, z, b, s) => put('n_' + n, x, y, z, 0, b, NL[floor(hash(s, 77) * NL.length)]);
  function haus(X, h) {
    const { t, s } = h, x = X + h.x, z = -HAUS[t][2], f = wahl(PAST, s, 1), v = floor(hash(s, 2) * HAUS[t][1]); put(t + v, x, 0.12, z, 0, 1, f);
    if (t === 'strom') { const q = F.schilder.n, k = wahl(NAMEN.vert, s, 3); schild(k, x, 9.6, z + 0.98, 6.4 * q[k][2] / q[k][3], s); schild(wahl(NAMEN.breit, s, 4), x, 5.0, z + 1.25, 4.6, s + 1); }
    if (t === 'zick') schild(wahl(NAMEN.breit, s, 4), x, 12.75, z + 0.68, 4.4, s); if (t === 'turm') { const k = wahl(NAMEN.vert, s, 3), q = F.schilder.n[k]; schild(k, x + 6.4, 9.8, z + 0.95, 7.6 * q[2] / q[3], s); schild(wahl(NAMEN.breit, s, 4), x - 1.3, 4.6, z + 2.3, 4.2, s + 1); }
    if (t === 'bogen') schild(wahl(['casa', 'palma', 'nohander'], s, 4), x, 7.35, z + 0.16, 4.4, s); if (t === 'welle') schild(wahl(NAMEN.dach, s, 4), x, 23.15, z - 0.85, 9.5, s); if (t === 'laden') [-5.35, 0, 5.35].forEach((d, i) => schild(NAMEN.laden[floor(hash(s, 9) * 11 + i * 3) % 11], x + d - 0.2, v ? 4.35 : 4.42, z + 0.12, 2.5, s + i));
    if (t !== 'laden') { const fa = wahl(STOFF, s, 12); for (let i = 0; i < 6; i++) { const d = (i - 2.5) * (h.w - 5) / 5; if (abs(d) < 2.4 || (t === 'turm' && abs(d + 1.3) < 2.4)) continue; put('tisch', x + d, 0.54, z + 1.75, hash(s, 20 + i) * 6, 1); if (i !== 2 && i !== 3) put('schirm', x + d, 0.54, z + 1.75, 0, 1, fa); } }
    for (const q of [-1, 1]) if (hash(s, 30 + q) > 0.3) put('farn', x + q * (h.w / 2 - 0.9), 0.15, z + 3.9, hash(s, 31) * 6, 0.75);
  }
  function auto(name, x, y, z, ry, f) { put(name, x, y, z, ry, 1, f); }
  function strand(A, von, bis) {
    const a = max(0, von - A), b = min(1200, bis - A);
    for (let i = floor(a / BL); i * BL < b; i++) { const X = A + i * BL; if (X + BL < von - 30) continue; put('zebra', X, 0, -67.7, 0, 1); if (X - org < 300) for (const h of block(X / BL)) haus(X, h); else for (const h of block(X / BL)) put(h.t + floor(hash(h.s, 2) * HAUS[h.t][1]), X + h.x, 0.12, -HAUS[h.t][2], 0, 1, wahl(PAST, h.s, 1));
      put('t_strasse1', X + 10.6, 0.15, -8.2, 0, 1); for (let j = 0; j < 4; j++) { const s = X / BL * 17 + j; if (hash(s, 40) < 0.86) put('condo' + floor(hash(s, 41) * 4), X + 28 + j * 34 + hash(s, 42) * 6, 0, -44 - hash(s, 43) * 26, 0, 1, wahl(PAST, s, 44), 0.8 + 0.5 * hash(s, 45)); } }
    for (let x = floor(a / 10) * 10; x < b; x += 10) {
      const X = A + x, s = X / 10, q = quer(x + 1); if (!q) put('gehweg', X, 0, -12.66, 0, 1); put('gehwegR', X, 0, 2.62, 0, 1); if (x % 150 !== 70) put('korallen', X, 0, 8.9, 0, 1); put('promenade', X, 0, 9.4, 0, 1);
      put('kokos' + floor(hash(s, 50) * 3), X + 3 + hash(s, 51) * 4, 0.1, 6.0 + hash(s, 52) * 1.6, hash(s, 53) * 6.28, 0.85 + 0.3 * hash(s, 54)); if (hash(s, 55) < 0.4) put('kokos' + floor(hash(s, 56) * 3), X + hash(s, 57) * 9, 0.05, 15 + hash(s, 58) * 5, hash(s, 59) * 6.28, 0.8 + 0.3 * hash(s, 60)); if (hash(s, 61) < 0.5) put('farn', X + hash(s, 62) * 9, 0.1, 7.9, hash(s, 63) * 6, 0.6 + 0.4 * hash(s, 64));
      for (let j = 0; j < 5; j++) put(j % 2 ? 'gras' : 'gras2', X + hash(s, 70 + j) * 10, 0.05, 14 + hash(s, 80 + j) * 4.5, hash(s, 90 + j) * 6, 0.7 + 0.5 * hash(s, 100 + j)); if (x % 30 === 20) put('bank', X + 5, 0.12, 12.6, 0, 1); if (hash(s, 110) < 0.35 && !q) put(wahl(['kuebel', 'hydrant', 'strom', 'kuebel'], s, 111), X + 2 + hash(s, 112) * 6, 0.15, -7.75, 0, 1);
      for (let j = 0; j < 3; j++) if (hash(s, 120 + j) < 0.5) { const f = wahl(STOFF, floor(s / 4) * 3 + j, 121), u = X + 2 + hash(s, 122 + j) * 6, w = 21 + j * 4.6, h = hoehe(u, w); put('sonnenschirm', u, h - 0.05, w, 0, 1.05, f); put('liege', u - 0.6, h, w + 0.9, 0.05, 1, f); if (hash(s, 126 + j) < 0.7) put('liege', u - 0.6, h, w - 0.8, -0.04, 1, f); }
    }
    for (let x = Math.ceil(a / 30) * 30; x < b; x += 30) { const X = A + x; if (!quer(x) && !quer(x + 2)) put('lampe', X, 0.15, -7.75, 0, 1); put('lampe', X, 0.15, 5.8, PI, 1); if (x % 60 === 30) put(x % 120 === 30 ? 't_tempo' : 't_parken', X + 12, 0.15, 3.9, 0, 1); }
    for (let i = Math.ceil(a / 6.6667); i * 6.6667 < b; i++) { const x = i * 6.6667, s = (A + x) * 0.15 | 0; if (quer(x + 7) || quer(x + 3.3) || quer(x)) continue; if (hash(s, 130) < 0.78) { const n = hash(s, 131) < 0.05 ? 'taxi' : hash(s, 131) < 0.08 ? 'plane' : wahl(AUTOS, s, 132); put(n, A + x + 3.3333 + (hash(s, 133) - 0.5) * 0.7, 0, -5.82, hash(s, 134) < 0.12 ? 0 : PI, 1, wahl(LACK, s, 135)); } if (i % 2) put(hash(s, 136) < 0.5 ? 'koenig0' : 'dattel0', A + x, 0.1, -8.05, s, 0.62 + 0.12 * hash(s, 137)); }
    for (let x = Math.ceil(a / 200) * 200 + 60; x < b; x += 200) { const s = (A + x) / 20; put('wacht' + floor(mod(s, 3)), A + x, hoehe(A + x, 31) + 0.1, 31, PI, 1); if (hash(s, 140) < 0.7) put('netz', A + x + 40, 0, 20, 0.2, 1); }
  }
  let org = 0;
  const FUELL = [strand, () => {}, () => {}, () => {}, () => {}];
  function fuellen(o, X0) { org = o; const von = o + X0 - 20, bis = o + 760; for (let x = von; x < bis;) { const [i, q] = wo(x), A = x - q; FUELL[i](A, max(von, A), min(bis, A + LG[i])); x = A + LG[i] + 0.001; } }

  // ---------------- was sich bewegt: Gegenverkehr, Möwen, Boote ----------------
  const VP = {}, lebt = (n, x, y, z, ry, s, f, sy) => { const m = M[n]; if (m.lod) { const d = hypot(x - 2, z); n = d < m.lod[0] ? n : m.lod[1] && d > m.lod[1] ? n + 'll' : n + 'l'; } (VP[n] || (VP[n] = new Pool(n, true, E.scene2))).a.push([x, y, z, ry, s, f || [1, 1, 1], sy || 0]); };
  function bewegt(dm, dt, time, menu, rx) {
    const N = 7, D = 390; for (let i = 0; i < N; i++) { const p = i * D / N + hash(i, 1) * 26 - time * (10.5 + (i % 2) * 0.01) - dm, k = floor(p / D), x = p - k * D - 50, s = k * 13 + i; if (menu && x > -14 && x < 14 && 0) continue; const n = hash(s, 2) < 0.1 ? 'taxi' : hash(s, 2) < 0.14 ? 'polizei' : hash(s, 2) < 0.18 ? 'bus' : wahl(AUTOS, s, 3); lebt(n, x, 0, -2.75, PI, smooth(340, 310, x), wahl(LACK, s, 4)); }
    const ort = wo(dm)[0]; if (ort === 0 || ort === 2) for (let i = 0; i < 9; i++) { const a = time * (0.16 + 0.05 * hash(i, 5)) + i * 0.8, r = 9 + 10 * hash(i, 6); lebt('moewe', 60 + 26 * (i % 3) + cos(a) * r, 9 + 7 * hash(i, 7) + sin(time * 0.6 + i) * 0.8, 24 + sin(a) * r, -a - PI / 2, 1.3, 0, 1.3 * (0.35 + 0.95 * sin(time * (6 + 2 * hash(i, 8)) + i) * smooth(-0.3, 0.4, sin(time * 0.5 + i * 2)))); }
    if (ort < 3) for (let i = 0; i < 5; i++) { const x = mod(i * 260 + time * 1.6 * (i % 2 ? 1 : -1) - dm, 1300) - 200; lebt(i % 2 ? 'segler' : 'jacht', x, WY - 0.1 + 0.12 * sin(time * 0.9 + i), 120 + 70 * i, i % 2 ? 0.1 : PI, smooth(1100, 1000, x)); }
    for (const n in VP) VP[n].ende();
  }
  return { bauen, LICHT, hoehe, boden, strasse, fuellen, bewegt, gegend, RUND, ORT, AB };
};
