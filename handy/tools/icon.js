#!/usr/bin/env node
// Macht das App-Icon aus dem echten Spiel (Bilder für den Play Store: tools/store_bilder.js).
//   node tools/icon.js && python3 tools/icons.py     (braucht playwright und Pillow)
// Ergebnis: tools/out/hero.png (Scooter im Wheelie, 1536 x 1536)
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright');

const WWW = 'file://' + path.join(__dirname, '..', 'www', 'index.html');
const OUT = path.join(__dirname, 'out');
const STORE = path.join(__dirname, '..', 'store');

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  fs.mkdirSync(STORE, { recursive: true });
  const browser = await chromium.launch();

  // --- Icon: Dualtron im Wheelie, ohne Anzeigen ---
  let page = await browser.newPage({ viewport: { width: 480, height: 360 }, deviceScaleFactor: 4 });
  await page.addInitScript(() => localStorage.setItem('escooter-wheelie-1',
    JSON.stringify({ scooter: 2, owned: [true, true, true], color: [0, 9, 3] })));
  await page.goto(WWW);
  await page.waitForTimeout(300);
  const box = await page.evaluate(() => {
    const { G } = window.__game;
    G.state = 1; G.photo = true; G.wmode = true; G.inWheelie = true;
    G.th = 0.70; G.ph = 0.5; G.v = 0; G.dist = 395;
    window.__game.step = () => {};
    return null;
  });
  void box;
  await page.waitForTimeout(200);
  // 1 Einheit = 3 CSS-Pixel. Hinterachse bei x = 60, Boden bei y = 92 (Einheiten)
  const u = 3, size = 96;
  await page.screenshot({ path: path.join(OUT, 'hero.png'),
    clip: { x: (60 - 34) * u, y: (92 - 76) * u, width: size * u, height: size * u } });
  await page.close();
  await browser.close();
  console.log('fertig:', OUT);
})();
