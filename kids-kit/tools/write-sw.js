#!/usr/bin/env node
/** Write a game's sw.js from kids-kit/sw-template.js. */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '../..');
const game = process.argv[2];
const cache = process.argv[3]; // e.g. owen-puzzles-v16
if (!game || !cache) {
  console.error('usage: node kids-kit/tools/write-sw.js <game-folder> <cache-name>');
  process.exit(2);
}
const assets = process.argv[4]
  ? JSON.parse(process.argv[4])
  : ['./', './index.html', './manifest.webmanifest', './icon.svg', './kit/lock.js', './kit/lock.css'];

const tpl = fs.readFileSync(path.join(ROOT, 'kids-kit/sw-template.js'), 'utf8');
if (!tpl.includes('__CACHE__') || !tpl.includes('__ASSETS__')) {
  console.error('sw-template.js is missing placeholders');
  process.exit(1);
}
const out = tpl.replace('__CACHE__', cache).replace('__ASSETS__', JSON.stringify(assets));
const dest = path.join(ROOT, game, 'sw.js');
fs.writeFileSync(dest, out);
console.log('wrote', path.relative(ROOT, dest), 'CACHE=' + cache);
