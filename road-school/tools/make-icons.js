#!/usr/bin/env node
/* Render icon.svg to 192/512 PNGs and write manifest.webmanifest with them inlined
   (same style as the other games). Needs the kids-kit test Playwright install. */
'use strict';
const fs = require('fs'), path = require('path');
const DIR = path.resolve(__dirname, '..');
const { loadPlaywright } = require(path.join(DIR, '../kids-kit/tests/lib'));
(async () => {
  const { chromium } = loadPlaywright();
  const b = await chromium.launch();
  const svg = fs.readFileSync(path.join(DIR, 'icon.svg'), 'utf8');
  const icons = [];
  for (const n of [192, 512]) {
    const p = await b.newPage({ viewport: { width: n, height: n } });
    await p.setContent(`<html><body style="margin:0">${svg.replace('width="512" height="512"', `width="${n}" height="${n}"`)}</body></html>`);
    const png = await p.screenshot({ clip: { x: 0, y: 0, width: n, height: n } });
    icons.push({ src: 'data:image/png;base64,' + png.toString('base64'), sizes: `${n}x${n}`, type: 'image/png', purpose: 'any maskable' });
  }
  await b.close();
  icons.push({ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml' });
  const m = { name: 'Road School', short_name: 'Road School', start_url: './index.html', scope: './', display: 'fullscreen', orientation: 'any', background_color: '#81D4FA', theme_color: '#43A047', icons };
  fs.writeFileSync(path.join(DIR, 'manifest.webmanifest'), JSON.stringify(m, null, 1) + '\n');
  console.log('manifest written');
})();
