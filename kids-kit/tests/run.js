#!/usr/bin/env node
'use strict';
/**
 * Run kids-game tests.
 *
 *   node kids-kit/tests/run.js <vehicle-play|owen-puzzles|mason-vehicles> <smoke|full> [url] [shotdir]
 *
 * vehicle-play runs the home-screen checks plus owen.js (url+'puzzles/') and mason.js (url+'vehicles/').
 * owen-puzzles / mason-vehicles run redirect.js (old icons land in the right mode, online and offline;
 * full mode on a local URL also runs upgrade.js: a stale installed copy updates and redirects).
 *
 * smoke: 2 tablet sizes (1280x800, 800x1280), Silk UA + touch; load, lock/unlock,
 *        one core interaction, offline reload. Used by ship.sh.
 * full:  all tablet/phone sizes the Owen suite uses, plus the deeper checks
 *        (stars/profiles/solves for Owen; every vehicle act, swipe, mute for Mason).
 *
 * If url is omitted, looks at https://kjk89.github.io/<game>/ — pass a local
 * http://127.0.0.1:PORT/<game>/ URL when testing a working copy (repo root served).
 */
const path = require('path');
const { loadPlaywright, fail, ensureDir } = require('./lib');

const game = process.argv[2];
const mode = process.argv[3] || 'smoke';
if (!game || !['vehicle-play', 'owen-puzzles', 'mason-vehicles'].includes(game) || !['smoke', 'full'].includes(mode)) {
  console.error('usage: node kids-kit/tests/run.js <vehicle-play|owen-puzzles|mason-vehicles> <smoke|full> [url] [shotdir]');
  process.exit(2);
}
const url = process.argv[4] || `https://kjk89.github.io/${game}/`;
const shotDir = process.argv[5] || path.join(__dirname, 'shots', `${game}-${mode}`);

(async () => {
  const { chromium } = loadPlaywright();
  // vehicle-play = the combined app (home + both modes); the old folders are now redirects into it.
  const suite = game === 'vehicle-play' ? require('./vplay') : require('./redirect');
  ensureDir(shotDir);
  const browser = await chromium.launch();
  console.log(`TEST ${game} ${mode} ${url}`);
  const bad = await suite.run(browser, url, mode, shotDir, game);
  await browser.close();
  if (bad.length) fail(bad);
  console.log(`PASS ${game} ${mode}`);
})().catch(e => {
  console.log('FAIL', e && e.stack || e);
  process.exit(1);
});
