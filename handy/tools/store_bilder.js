#!/usr/bin/env node
// Macht die Bilder für den Play Store aus dem echten Spiel (1920 x 1080, store/screenshot-*.jpg).
//   node tools/store_bilder.js [menue tuning custom stoppie wheelie bruecke ebike scrape]     (braucht playwright)
const path = require('path');
const { chromium } = require('playwright');
const BILD = {                                    // Ort (m), Zeit (dreht die Kamera im Menü), Tempo (m/s), Scooter
  menue: { nr: 1, m: 130, t: 6.2 }, tuning: { nr: 2, m: 130, t: 6.2 }, custom: { nr: 5, m: 190, t: 2 },
  stoppie: { nr: 3, m: 1408, v: 9, sc: 7 }, wheelie: { nr: 4, m: 160, v: 15 }, bruecke: { nr: 6, m: 2450, v: 24 },
  ebike: { nr: 7, m: 60, v: 14, sc: 12 },
  scrape: { nr: 8, m: 60, v: 11, sc: 15 },
};
const was = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(BILD);

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 2, hasTouch: true });
  page.setDefaultTimeout(120000);
  await page.addInitScript(() => {
    window.requestAnimationFrame = () => 1;       // das Skript bestimmt, wann gezeichnet wird
    window.__schnell = true;
    localStorage.setItem('escooter-wheelie-1', JSON.stringify({ ids: ['g3', 'x4', 'g4', 'v10', 'ww', 'ph', 'gt2', 'nami', 'dt3', 'dx'],
      owned: [1, 0, 1, 0, 1, 0, 0, 1, 0, 0], scooter: 2, view3d: true, real: true, coins: 740, best: 182.4, sbest: 46.8, tbest: 365,
      tune: [[0], [0], [2, 1, 1, 0, 0, 1]] }));
  });
  await page.goto('file://' + path.join(__dirname, '..', 'www', 'index.html'));
  await page.evaluate(() => window.__game.step(0.016));
  await page.waitForFunction(() => { const V = window.__game.V3; return !V.ok || V.k.W3.fertig || V.k.W3.fehler; }, null, { polling: 50 });
  if (!await page.evaluate(() => window.__game.V3.ok && window.__game.V3.k.W3.fertig)) throw new Error('3D läuft nicht');
  await page.touchscreen.tap(480, 3);             // danach zeigt das Spiel die Touch-Knöpfe
  for (const n of was) {
    const o = Object.assign({ n }, BILD[n]);
    await page.waitForFunction(m => {             // warten, bis der Himmel der Gegend geladen ist
      const g = window.__game, W = g.V3.k.W3, R = W.render;
      W.auto = false; W.render = () => 0; g.V3.start = m; g.G.dist = 0; g.step(0.01); W.render = R;
      return W.bereit;
    }, o.m, { polling: 50 });
    await page.evaluate(o => {
      const g = window.__game, G = g.G, k = g.V3.k, W = k.W3, R = W.render, menu = !o.v;
      W.render = () => 0;
      g.store.scooter = o.sc || 2;
      if (o.n === 'ebike') { g.store.tune[12] = [2, 3, 3, 1, 0, 0, 1, 3]; g.store.color[12] = 8; }
      g.applyTuning();
      if (o.n === 'custom') Object.assign(g.store.look, { helmet: 1, pattern: 2 });
      Object.assign(G, { tuning: o.n === 'tuning', custom: o.n === 'custom', state: menu ? 0 : 1, t: o.t || 1, dist: 0 });
      k.orbit = false; g.V3.start = o.m;
      const pose = () => {
        G.dist = 0; if (menu) { G.t = o.t; return; }
        G.v = o.v;
        if (o.n === 'stoppie') Object.assign(G, { smode: true, inStoppie: true, ps: 0.62, po: 0 });
        if (o.n === 'wheelie' || o.n === 'ebike') Object.assign(G, { wmode: true, inWheelie: true, th: 0.78, om: 0 });
        if (o.n === 'scrape') Object.assign(G, { wmode: true, inWheelie: true, th: g.car.scr + 0.03, om: 0 });      // Fender Scrape: der Kotflügel schleift
      };
      for (let i = 0; i < (menu ? 3 : 40); i++) { pose(); g.step(0.03); }
      pose(); W.render = R; g.step(0.004);
    }, o);
    await page.screenshot({ path: path.join(__dirname, '..', 'store', `screenshot-${o.nr}-${n}.jpg`), type: 'jpeg', quality: 91 });
    console.log('fertig:', n);
  }
  await browser.close();
})();
