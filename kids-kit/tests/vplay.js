'use strict';
/* Vehicle Play (the combined app): home screen with two big picture buttons, both modes,
   shared lock + mute, saved stars carried over, offline, mashing; then the full
   puzzles suite (owen.js) on ./puzzles/ and the vehicles suite (mason.js) on ./vehicles/. */
const path = require('path');
const { ALL, SMOKE } = require('./config');
const { contextOpts, attach, tapEl, holdUnlock, ensureDir } = require('./lib');
const owen = require('./owen');
const mason = require('./mason');
const vfill = require('./vfill');

const homeRe = /\/vehicle-play\/(#.*)?$/;
async function settle(page) { await page.waitForLoadState('load').catch(() => {}); await page.waitForTimeout(500); }
async function visible(page, sel) {
  return page.evaluate(s => {
    const e = document.querySelector(s); if (!e) return false;
    const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
    return r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden';
  }, sel).catch(() => false);
}
async function dismissResume(page, cdp) {
  // The tap-to-play overlay can appear a moment after a page loads while locked; wait for it, then tap the play button.
  await page.waitForTimeout(700);
  if (await visible(page, '#resume')) { await tapEl(page, cdp, '#resumeBtn'); await page.waitForTimeout(300); }
}
async function appHomeSel(page) { return (await visible(page, '#appHomeWho')) ? '#appHomeWho' : '#appHome'; }
async function waitUrl(page, re, bad, what) {
  try { await page.waitForURL(re, { timeout: 8000 }); await settle(page); return true; }
  catch (e) { bad.push(`${what}: did not reach ${re} (at ${page.url()})`); return false; }
}
async function puzzlesUp(page) {
  return page.evaluate(() => !!window.__owen && (document.querySelectorAll('.wbtn').length > 0 || document.querySelectorAll('.setbtn').length > 0)).catch(() => false);
}
async function vehiclesUp(page) {
  return page.evaluate(() => !!window.__mason && document.querySelectorAll('.card').length === 5).catch(() => false);
}
async function goHomeFromMode(page, cdp, bad, tag) {
  await dismissResume(page, cdp);
  const sel = await appHomeSel(page);
  if (!await visible(page, sel)) { bad.push(`${tag} home button not visible (${sel})`); return false; }
  await tapEl(page, cdp, sel);
  return waitUrl(page, homeRe, bad, `${tag} home button`);
}

async function homeLayout(page, tag, w, h, bad) {
  const r = await page.evaluate(() => {
    const box = s => { const e = document.querySelector(s); if (!e) return null; const q = e.getBoundingClientRect(); return { x: q.left, y: q.top, r: q.right, b: q.bottom, w: q.width, h: q.height }; };
    return { p: box('#goPuzzles'), v: box('#goVehicles'), lock: box('#lockMain'), snd: box('#sndMain'),
      text: document.body.innerText.trim(), all: document.title + document.documentElement.outerHTML, W: innerWidth, H: innerHeight };
  });
  if (!r.p || !r.v) { bad.push(`${tag} home buttons missing`); return; }
  const min = Math.min(w, h) >= 600 ? 300 : 140;
  for (const [n, b] of [['puzzles', r.p], ['vehicles', r.v]]) {
    if (b.w < min || b.h < min) bad.push(`${tag} ${n} button too small ${Math.round(b.w)}x${Math.round(b.h)} (want >= ${min})`);
    if (b.x < 0 || b.y < 0 || b.r > r.W || b.b > r.H) bad.push(`${tag} ${n} button off screen`);
    for (const [cn, c] of [['lock', r.lock], ['sound', r.snd]]) {
      if (c && !(c.r <= b.x || c.x >= b.r || c.b <= b.y - 12 || c.y >= b.b)) bad.push(`${tag} ${n} button overlaps ${cn} button`);
    }
  }
  if (r.text) bad.push(`${tag} home shows words: ${r.text.slice(0, 60)}`);
  if (/Owen|Mason/.test(r.all)) bad.push(`${tag} kid name on the home page`);
}

async function runViewport(browser, url, shotDir, w, h, mode, bad) {
  const tag = `home-${w}x${h}`;
  const ctx = await browser.newContext(contextOpts(w, h));
  await ctx.addInitScript(v => {
    try { if (!localStorage.getItem('seeded')) { localStorage.setItem('op_profiles', v); localStorage.setItem('seeded', '1'); } } catch (e) {}
  }, JSON.stringify(owen.V6_STARS));
  const page = await ctx.newPage();
  const { errs, ext } = await attach(page, url);
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForTimeout(600);
  const cdp = await ctx.newCDPSession(page);
  await homeLayout(page, tag, w, h, bad);
  if (shotDir) { ensureDir(shotDir); await page.screenshot({ path: path.join(shotDir, `home-${w}x${h}.png`) }).catch(() => {}); }

  // Puzzles and back.
  await tapEl(page, cdp, '#goPuzzles');
  if (await waitUrl(page, /\/vehicle-play\/puzzles\/$/, bad, `${tag} puzzles button`)) {
    if (!await puzzlesUp(page)) bad.push(`${tag} puzzles mode did not load`);
    const kids = await page.evaluate(() => window.__owen.profiles().list.map(p => p.name)).catch(() => []);
    if (JSON.stringify(kids) !== '["Owen","Mason"]') bad.push(`${tag} saved kid profiles not carried over: ${JSON.stringify(kids)}`);
    await goHomeFromMode(page, cdp, bad, `${tag} puzzles`);
  }
  // Vehicles and back.
  await tapEl(page, cdp, '#goVehicles');
  if (await waitUrl(page, /\/vehicle-play\/vehicles\/$/, bad, `${tag} vehicles button`)) {
    if (!await vehiclesUp(page)) bad.push(`${tag} vehicles mode did not load`);
    await goHomeFromMode(page, cdp, bad, `${tag} vehicles`);
  }

  if (mode === 'full') {
    // One mute for the whole app.
    const s0 = await page.evaluate(() => window.__vplay.soundOn());
    await tapEl(page, cdp, '#sndMain');
    const s1 = await page.evaluate(() => window.__vplay.soundOn());
    if (s1 === s0) bad.push(`${tag} home mute did not toggle`);
    await tapEl(page, cdp, '#goVehicles');
    if (await waitUrl(page, /\/vehicles\/$/, bad, `${tag} vehicles (mute)`)) {
      if (await page.evaluate(() => window.__mason.soundOn()) !== s1) bad.push(`${tag} mute not shared with vehicles`);
      await goHomeFromMode(page, cdp, bad, `${tag} vehicles (mute)`);
    }
    await tapEl(page, cdp, '#sndMain');
    // Hash links (#puzzles / #vehicles) open the matching mode.
    await page.goto('about:blank');
    await page.goto(url + '#vehicles', { waitUntil: 'load' });
    if (await waitUrl(page, /\/vehicle-play\/vehicles\/$/, bad, `${tag} #vehicles link`)) {
      if (!await vehiclesUp(page)) bad.push(`${tag} #vehicles did not load`);
    }
    await page.goto('about:blank');
    await page.goto(url + '#puzzles', { waitUntil: 'load' });
    if (await waitUrl(page, /\/vehicle-play\/puzzles\/$/, bad, `${tag} #puzzles link`)) {
      if (!await puzzlesUp(page)) bad.push(`${tag} #puzzles did not load`);
    }
    await page.goto(url, { waitUntil: 'load' }); await settle(page);
  }

  // Lock on the home screen carries into both modes; size + trophy + home buttons work while locked.
  await tapEl(page, cdp, '#lockMain');
  if (!await page.evaluate(() => window.__vplay.isLocked())) bad.push(`${tag} home lock failed`);
  if (!await visible(page, '#unlock')) bad.push(`${tag} unlock pad hidden while locked`);
  if (await visible(page, '#lockMain')) bad.push(`${tag} lock button still showing while locked`);
  await tapEl(page, cdp, '#goPuzzles');
  if (await waitUrl(page, /\/puzzles\/$/, bad, `${tag} puzzles (locked)`)) {
    await dismissResume(page, cdp);
    if (!await page.evaluate(() => window.__owen.isLocked())) bad.push(`${tag} lock not carried into puzzles`);
    const sizes = await page.$$('.sizebtn');
    if (sizes.length < 4) bad.push(`${tag} size buttons missing while locked (${sizes.length})`);
    else {
      await tapEl(page, cdp, sizes[1]);
      const on = await page.evaluate(() => [...document.querySelectorAll('.sizebtn')].findIndex(e => e.classList.contains('on')));
      if (on !== 1) bad.push(`${tag} size button did not work while locked (on=${on})`);
      await tapEl(page, cdp, (await page.$$('.sizebtn'))[0]);
    }
    if (await visible(page, '#progBtn')) {
      await tapEl(page, cdp, '#progBtn');
      await page.waitForTimeout(700);
      const tot = await page.evaluate(() => document.getElementById('ptotal').innerText).catch(() => '');
      if (!/\b12\b/.test(tot)) bad.push(`${tag} carried-over star total not shown (got "${tot.trim().slice(0, 40)}", want 12)`);
      await tapEl(page, cdp, '#progBack').catch(() => {});
    } else bad.push(`${tag} trophy button hidden while locked`);
    await goHomeFromMode(page, cdp, bad, `${tag} puzzles (locked)`);
  }
  await dismissResume(page, cdp);
  if (!await page.evaluate(() => window.__vplay.isLocked())) bad.push(`${tag} lock lost going home`);
  await tapEl(page, cdp, '#goVehicles');
  if (await waitUrl(page, /\/vehicles\/$/, bad, `${tag} vehicles (locked)`)) {
    await dismissResume(page, cdp);
    if (!await page.evaluate(() => window.__mason.isLocked())) bad.push(`${tag} lock not carried into vehicles`);
    await goHomeFromMode(page, cdp, bad, `${tag} vehicles (locked)`);
  }
  await dismissResume(page, cdp);
  const href0 = page.url();
  await page.evaluate(() => history.back()); await page.waitForTimeout(300);
  await page.evaluate(() => history.back()).catch(() => {}); await page.waitForTimeout(300);
  if (new URL(page.url()).origin !== new URL(href0).origin || !homeRe.test(page.url())) bad.push(`${tag} Back left the home screen while locked (${page.url()})`);
  await dismissResume(page, cdp);
  await holdUnlock(page, cdp, 800);
  if (!await page.evaluate(() => window.__vplay.isLocked())) bad.push(`${tag} short hold unlocked`);
  await holdUnlock(page, cdp, 3300);
  if (await page.evaluate(() => window.__vplay.isLocked())) bad.push(`${tag} 3s hold did not unlock`);

  if (errs.length) bad.push(`${tag} errors: ${errs.join(' | ')}`);
  if (ext.length) bad.push(`${tag} outside requests: ${ext.join(' | ')}`);
  await ctx.close();
}

async function mash(page, cdp, ms) {
  const vp = page.viewportSize();
  const end = Date.now() + ms;
  let i = 0;
  while (Date.now() < end) {
    const n = 1 + (i % 5);
    const pts = [...Array(n)].map(() => ({ x: Math.random() * vp.width, y: Math.random() * vp.height }));
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pts }).catch(() => {});
    await page.waitForTimeout(25);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pts.map(p => ({ x: p.x + 25, y: p.y + 12 })) }).catch(() => {});
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }).catch(() => {});
    await page.waitForTimeout(35);
    i++;
  }
}

async function mashCheck(browser, url, mode, bad) {
  const ms = mode === 'full' ? 7000 : 3000;
  for (const [w, h] of (mode === 'full' ? [[1280, 800], [800, 1280], [844, 390]] : [[1280, 800]])) {
    for (const sub of ['', 'puzzles/', 'vehicles/']) {
      const tag = `mash-${w}x${h}-${sub || 'home'}`;
      const ctx = await browser.newContext(contextOpts(w, h));
      await ctx.addInitScript(() => { if (!sessionStorage.getItem('s')) { localStorage.setItem('vp_lock', 'true'); sessionStorage.setItem('s', '1'); } });
      const page = await ctx.newPage();
      const { errs, ext } = await attach(page, url);
      await page.goto(url + sub, { waitUntil: 'load' });
      await page.waitForTimeout(500);
      const cdp = await ctx.newCDPSession(page);
      await dismissResume(page, cdp);
      if (sub === 'puzzles/') await page.evaluate(() => { window.__owen.openSet(0); window.__owen.start(0); }).catch(() => {});
      await mash(page, cdp, ms);
      await page.waitForTimeout(600);
      const u = new URL(page.url());
      if (u.origin !== new URL(url).origin || !u.pathname.startsWith(new URL(url).pathname)) bad.push(`${tag} mashing left the app: ${page.url()}`);
      const st = await page.evaluate(() => ({ lock: localStorage.getItem('vp_lock'), ok: !!(window.__vplay || window.__owen || window.__mason) })).catch(() => ({}));
      if (st.lock !== 'true') bad.push(`${tag} mashing unlocked the app`);
      if (!st.ok) bad.push(`${tag} app not responding after mashing`);
      // Chrome's own note when a mashed touch was already scrolling is not a game error.
      const real = errs.filter(e => !/^Ignored attempt to cancel a touch/.test(e));
      if (real.length) bad.push(`${tag} errors: ${real.join(' | ')}`);
      if (ext.length) bad.push(`${tag} outside requests: ${ext.join(' | ')}`);
      await ctx.close();
    }
  }
}

async function offlineCheck(browser, url, bad) {
  const ctx = await browser.newContext(contextOpts(1280, 800));
  const page = await ctx.newPage();
  const { errs, ext } = await attach(page, url);
  await page.goto(url, { waitUntil: 'load' });
  try { await page.evaluate(() => navigator.serviceWorker.ready.then(() => true)); } catch (e) {}
  await page.waitForTimeout(1500);
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(800);
  await ctx.setOffline(true);
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(800);
  const cdp = await ctx.newCDPSession(page);
  const n = await page.$$eval('.mode', e => e.length).catch(() => 0);
  if (n !== 2) bad.push(`offline home: buttons=${n}`);
  if (!await page.evaluate(() => !!(window.KidsKit && KidsKit.lock)).catch(() => false)) bad.push('offline home: KidsKit.lock missing');
  await tapEl(page, cdp, '#goPuzzles').catch(() => {});
  if (await waitUrl(page, /\/puzzles\/$/, bad, 'offline puzzles')) {
    if (!await puzzlesUp(page)) bad.push('offline: puzzles mode did not load');
    await goHomeFromMode(page, cdp, bad, 'offline puzzles');
  }
  await tapEl(page, cdp, '#goVehicles').catch(() => {});
  if (await waitUrl(page, /\/vehicles\/$/, bad, 'offline vehicles')) {
    if (!await vehiclesUp(page)) bad.push('offline: vehicles mode did not load');
    await goHomeFromMode(page, cdp, bad, 'offline vehicles');
  }
  if (errs.length) bad.push('offline errors: ' + errs.join(' | '));
  if (ext.length) bad.push('offline outside requests: ' + ext.join(' | '));
  await ctx.close();
}

async function run(browser, url, mode, shotDir) {
  const bad = [];
  if (!url.endsWith('/')) url += '/';
  // Manifest: one app named Vehicle Play, no kid names.
  {
    const ctx = await browser.newContext();
    const r = await ctx.request.get(url + 'manifest.webmanifest');
    const m = r.ok() ? await r.json() : {};
    if (m.name !== 'Vehicle Play') bad.push(`manifest name=${m.name}`);
    if (/Owen|Mason/.test(JSON.stringify({ n: m.name, s: m.short_name }))) bad.push('kid name in manifest');
    if (!(m.icons || []).some(i => i.sizes === '512x512')) bad.push('manifest missing 512 icon');
    for (const sub of ['', 'puzzles/', 'vehicles/']) {
      const t = await (await ctx.request.get(url + sub)).text();
      const title = (t.match(/<title>([^<]*)<\/title>/) || [])[1];
      if (title !== 'Vehicle Play') bad.push(`${sub || 'home'} title=${title}`);
      if (/Owen|Mason/.test(t)) bad.push(`kid name in ${sub || 'home'} page`);
    }
    await ctx.close();
  }
  for (const [w, h] of (mode === 'smoke' ? SMOKE : ALL)) await runViewport(browser, url, shotDir, w, h, mode, bad);
  await mashCheck(browser, url, mode, bad);
  await offlineCheck(browser, url, bad);
  const pb = await owen.run(browser, url + 'puzzles/', mode, shotDir && path.join(shotDir, 'puzzles'));
  pb.forEach(b => bad.push('puzzles: ' + b));
  await vfill.run(browser, url, mode, shotDir && path.join(shotDir, 'fill'), bad);
  const vb = await mason.run(browser, url + 'vehicles/', mode, shotDir && path.join(shotDir, 'vehicles'));
  vb.forEach(b => bad.push('vehicles: ' + b));
  return bad;
}

module.exports = { run, runViewport };
