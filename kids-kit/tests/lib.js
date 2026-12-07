'use strict';
const path = require('path');
const fs = require('fs');
const { SILK } = require('./config');

function playwrightPath() {
  const candidates = [
    path.join(__dirname, 'node_modules/playwright'),
    path.join(__dirname, '../../../owen-puzzles-test/node_modules/playwright'),
    path.join(__dirname, '../../../../owen-puzzles-test/node_modules/playwright'),
    'playwright'
  ];
  for (const c of candidates) {
    try { return require.resolve(c); } catch (e) {}
  }
  throw new Error('playwright is not installed. From kids-kit/tests run: npm install');
}

function loadPlaywright() {
  return require(playwrightPath());
}

function ensureDir(d) { fs.mkdirSync(d, { recursive: true }); }

function contextOpts(w, h) {
  return { viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 1, userAgent: SILK };
}

async function attach(page, baseUrl) {
  const errs = [], ext = [];
  page.on('pageerror', e => errs.push(String(e.message || e)));
  page.on('console', m => {
    // about:blank is only used by tests as a stepping stone between navigations; its storage-denied note is not a game error.
    if (m.type() === 'error' && !(m.location() && m.location().url === 'about:blank' && /localStorage/.test(m.text()))) errs.push(m.text());
  });
  page.on('request', r => {
    try {
      if (new URL(r.url()).origin !== new URL(baseUrl).origin) ext.push(r.url());
    } catch (e) {}
  });
  return { errs, ext };
}

async function tapAt(page, cdp, x, y, hold = 40) {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  await page.waitForTimeout(hold);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForTimeout(350);
}

async function tapEl(page, cdp, el, hold) {
  if (typeof el === 'string') el = await page.$(el);
  if (!el) throw new Error('missing element for tap');
  await el.evaluate(e => e.scrollIntoView({ block: 'nearest' })).catch(() => {});
  const bb = await el.boundingBox();
  if (!bb || bb.width < 1) throw new Error('no box for tap');
  await tapAt(page, cdp, bb.x + bb.width / 2, bb.y + Math.min(bb.height / 2, 80), hold);
}

async function drag(page, cdp, x1, y1, x2, y2) {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x1, y: y1 }] });
  for (let i = 1; i <= 10; i++) {
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: x1 + (x2 - x1) * i / 10, y: y1 + (y2 - y1) * i / 10 }]
    });
    await page.waitForTimeout(16);
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForTimeout(450);
}

async function holdUnlock(page, cdp, ms) {
  const ub = await (await page.$('#unlock')).boundingBox();
  if (!ub) throw new Error('#unlock has no box (is the lock on?)');
  await tapAt(page, cdp, ub.x + ub.width / 2, ub.y + ub.height / 2, ms);
}

function fail(bad) {
  if (bad.length) {
    console.log('FAIL\n' + bad.map(b => b.length > 600 ? b.slice(0, 600) + ' ...' : b).join('\n'));
    process.exit(1);
  }
}

module.exports = {
  loadPlaywright, ensureDir, contextOpts, attach, tapAt, tapEl, drag, holdUnlock, fail, SILK
};
