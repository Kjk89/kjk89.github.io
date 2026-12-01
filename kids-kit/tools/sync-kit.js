#!/usr/bin/env node
/** Copy shared runtime files into <game>/kit/ so the game SW can cache them
    (a Pages service worker in /game/ cannot control /kids-kit/). */
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '../..');
const game = process.argv[2];
if (!game) { console.error('usage: node kids-kit/tools/sync-kit.js <game-folder>'); process.exit(2); }
const srcDir = path.join(ROOT, 'kids-kit');
const destDir = path.join(ROOT, game, 'kit');
fs.mkdirSync(destDir, { recursive: true });
for (const name of ['lock.js', 'lock.css']) {
  const src = path.join(srcDir, name);
  const dest = path.join(destDir, name);
  fs.copyFileSync(src, dest);
  console.log('synced', path.relative(ROOT, dest));
}
