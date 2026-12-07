'use strict';
const path = require('path');
const { ALL, SMOKE, DEEP } = require('./config');
const { contextOpts, attach, tapEl, tapAt, drag, holdUnlock, ensureDir } = require('./lib');

const V6_STARS = { seq: 2, cur: 'p1', list: [
  { id: 'p1', name: 'Owen', av: 1, col: 0, stars: {
    excavator: { '2x2': true }, dumptruck: { '2x2': true, '3x2': true },
    crane: { '2x2': true, '3x2': true, '3x3': true }, bulldozer: { '3x3': true },
    jet: { '3x2': true }, mt_flame: { '2x2': true }
  }, finished: 9, last: 1764500000000 },
  { id: 'p2_x', name: 'Mason', av: 3, col: 1, stars: { mixer: { '2x2': true } }, finished: 1, last: 0 }
] };
const EXPECT = { excavator: 1, dumptruck: 2, crane: 3, bulldozer: 3, mixer: 0, firetruck: 0, garbage: 0, monster: 0, jet: 2, biplane: 0 };

async function pickKid(page, cdp) {
  const who = await page.$('#who');
  const hidden = who && await who.evaluate(e => e.classList.contains('hidden'));
  if (!hidden) {
    const btns = await page.$$('.wbtn');
    if (btns[0]) await tapEl(page, cdp, btns[0]);
  }
}

async function solveCurrent(page, cdp) {
  const n = await page.evaluate(() => window.__owen.state().pieces.length);
  for (let k = 0; k < n; k++) {
    const q = await page.evaluate(k => {
      const G = window.__owen.state(), c = G.pieces[k];
      return { x1: c.x + G.ew * c.s / 2, y1: c.y + G.eh * c.s / 2, x2: G.b.x + (c.c + .5) * G.cw, y2: G.b.y + (c.r + .5) * G.ch };
    }, k);
    await drag(page, cdp, q.x1, q.y1, q.x2, q.y2);
  }
  await page.waitForTimeout(1300);
  return page.evaluate(() => ({
    over: window.__owen.state().over,
    win: !document.getElementById('win').classList.contains('hidden'),
    n: window.__owen.state().pieces.length
  }));
}

async function runViewport(browser, url, shotDir, w, h, mode, bad) {
  const tag = `${w}x${h}`;
  const ctx = await browser.newContext(contextOpts(w, h));
  await ctx.addInitScript(v => {
    if (!localStorage.getItem('seeded')) {
      localStorage.setItem('op_profiles', v);
      localStorage.setItem('seeded', '1');
    }
  }, JSON.stringify(V6_STARS));
  const page = await ctx.newPage();
  const { errs, ext } = await attach(page, url);
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForTimeout(400);
  const cdp = await ctx.newCDPSession(page);
  await pickKid(page, cdp);

  const nSets = await page.$$eval('.setbtn', e => e.length).catch(() => 0);
  if (nSets < 1) bad.push(`${tag} no set buttons`);
  const sizeOk = await page.evaluate(() => {
    const sb = [...document.querySelectorAll('.sizebtn')].map(e => {
      const r = e.getBoundingClientRect();
      return r.width > 40 && r.bottom <= innerHeight && r.right <= innerWidth && getComputedStyle(e).display !== 'none';
    });
    return sb.length >= 3 && sb.every(Boolean);
  });
  if (!sizeOk) bad.push(`${tag} size buttons not all visible (unlocked)`);

  // Core interaction: open first set, start a 2x2, place one piece (or just open pictures).
  if (nSets) await tapEl(page, cdp, (await page.$$('.setbtn'))[0]);
  const pics = await page.$$('#pics .pic');
  if (pics.length < 1) bad.push(`${tag} no pictures in set`);
  else {
    await tapEl(page, cdp, (await page.$$('.sizebtn'))[0]);
    await tapEl(page, cdp, pics[0]);
    const started = await page.evaluate(() => {
      const g = document.getElementById('game');
      return g && !g.classList.contains('hidden') && window.__owen.state().pieces.length >= 4;
    });
    if (!started) bad.push(`${tag} 2x2 did not start`);
    if (mode === 'smoke' && started) {
      const q = await page.evaluate(() => {
        const G = window.__owen.state(), c = G.pieces[0];
        return { x1: c.x + G.ew * c.s / 2, y1: c.y + G.eh * c.s / 2, x2: G.b.x + (c.c + .5) * G.cw, y2: G.b.y + (c.r + .5) * G.ch };
      });
      await drag(page, cdp, q.x1, q.y1, q.x2, q.y2);
      const placed = await page.evaluate(() => window.__owen.state().placed);
      if (placed < 1) bad.push(`${tag} could not place a piece`);
    }
    await page.evaluate(() => document.getElementById('homeBtn').click()).catch(() => {});
    await page.waitForTimeout(200);
  }

  // Lock + size buttons usable while locked (v13), then unlock.
  await tapEl(page, cdp, '#setBack').catch(() => {});
  await tapEl(page, cdp, '#lockHome');
  const locked = await page.evaluate(() => window.__owen.isLocked());
  if (!locked) bad.push(`${tag} lock failed`);
  const unlockShown = await page.evaluate(() => {
    const e = document.getElementById('unlock');
    return e && getComputedStyle(e).display !== 'none';
  });
  if (!unlockShown) bad.push(`${tag} unlock pad hidden while locked`);
  const sizesWhileLocked = await page.evaluate(() => {
    const sb = [...document.querySelectorAll('.sizebtn')].map(e => {
      const r = e.getBoundingClientRect();
      return r.width > 40 && getComputedStyle(e).display !== 'none';
    });
    return sb.length >= 3 && sb.every(Boolean);
  });
  if (!sizesWhileLocked) bad.push(`${tag} size buttons hidden while locked (should stay usable)`);
  // short hold does not unlock
  await holdUnlock(page, cdp, 800);
  if (!await page.evaluate(() => window.__owen.isLocked())) bad.push(`${tag} short hold unlocked`);
  await holdUnlock(page, cdp, 3300);
  if (await page.evaluate(() => window.__owen.isLocked())) bad.push(`${tag} 3s hold did not unlock`);

  if (mode === 'full') {
    // Migration display of seeded stars on the original set
    await tapEl(page, cdp, '#setBack').catch(() => {});
    const set0 = (await page.$$('.setbtn'))[0];
    if (set0) await tapEl(page, cdp, set0);
    const tiers = await page.$$eval('#pics .pic', e => e.map(x => [
      x.getAttribute('aria-label'),
      +x.dataset.tier,
      x.querySelectorAll('.stars svg').length,
      [...x.querySelectorAll('.stars svg path')].filter(q => q.getAttribute('fill') === '#FFD600').length
    ])).catch(() => []);
    const nSlots = tiers.length ? tiers[0][2] : 0;
    const migrationOk = tiers.length && tiers.every(([id, tr, slots, filled]) => {
      if (!(id in EXPECT)) return slots === nSlots; // newer pictures just need the right slot count
      return tr === EXPECT[id] && slots === nSlots && filled === tr;
    });
    if (!migrationOk) bad.push(`${tag} star migration display mismatch ${JSON.stringify(tiers.slice(0, 12))}`);

    const pr = await page.evaluate(() => JSON.parse(JSON.stringify(window.__owen.profiles())));
    const crane = JSON.stringify(pr.list[0].stars.crane);
    const mason = JSON.stringify(pr.list[1] && pr.list[1].stars);
    if (crane !== '{"2x2":true,"3x2":true,"3x3":true}') bad.push(`${tag} crane records changed: ${crane}`);
    if (mason !== '{"mixer":{"2x2":true}}') bad.push(`${tag} Mason profile stars changed: ${mason}`);
  }

  if (errs.length) bad.push(`${tag} errors: ${errs.join(' | ')}`);
  if (ext.length) bad.push(`${tag} outside requests: ${ext.join(' | ')}`);

  if (shotDir) {
    ensureDir(shotDir);
    await page.screenshot({ path: path.join(shotDir, `owen-${tag}.png`) }).catch(() => {});
  }
  await ctx.close();
}

async function deepChecks(browser, url, shotDir, w, h, bad) {
  const tag = `deep-${w}x${h}`;
  const ctx = await browser.newContext(contextOpts(w, h));
  const page = await ctx.newPage();
  const { errs, ext } = await attach(page, url);
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForTimeout(400);
  const cdp = await ctx.newCDPSession(page);
  await pickKid(page, cdp);
  const nSets = await page.$$eval('.setbtn', e => e.length);
  if (nSets) await tapEl(page, cdp, (await page.$$('.setbtn'))[0]);
  const grids = await page.$$('.sizebtn');
  const solveGrids = Math.min(grids.length, 4);
  const solved = [];
  for (let gi = 0; gi < solveGrids; gi++) {
    if (gi > 0) await tapEl(page, cdp, '#homeBtn');
    await tapEl(page, cdp, (await page.$$('.sizebtn'))[gi]);
    await tapEl(page, cdp, (await page.$$('#pics .pic'))[0]);
    const st = await solveCurrent(page, cdp);
    solved.push(st);
    if (!st.win && !st.over) bad.push(`${tag} grid ${gi} did not celebrate`);
  }
  if (shotDir && solved.length) {
    ensureDir(shotDir);
    await page.screenshot({ path: path.join(shotDir, `owen-${tag}-solved.png`) }).catch(() => {});
  }

  // Profiles: picker, add is behind the gear (just confirm picker + lock hides gear)
  await tapEl(page, cdp, '#homeBtn').catch(() => {});
  await tapEl(page, cdp, '#setBack').catch(() => {});
  const whoBefore = await page.evaluate(() => document.getElementById('who').classList.contains('hidden'));
  await tapEl(page, cdp, '#whoBtn');
  const whoOpen = await page.evaluate(() => !document.getElementById('who').classList.contains('hidden'));
  if (whoBefore && !whoOpen) bad.push(`${tag} profile picker did not open`);
  // close picker by choosing current kid again if open
  if (whoOpen) {
    const btns = await page.$$('.wbtn');
    if (btns[0]) await tapEl(page, cdp, btns[0]);
  }
  await tapEl(page, cdp, '#lockHome');
  await tapEl(page, cdp, '#whoBtn');
  const whoWhileLocked = await page.evaluate(() => !document.getElementById('who').classList.contains('hidden'));
  if (whoWhileLocked) bad.push(`${tag} profile picker reachable while locked`);
  const gearHidden = await page.evaluate(() => {
    const e = document.getElementById('manageBtn');
    return !e || getComputedStyle(e).display === 'none';
  });
  if (!gearHidden) bad.push(`${tag} manage gear visible while locked`);
  await holdUnlock(page, cdp, 3300);

  const hasProg = await page.$('#progBtn');
  if (hasProg) {
    await tapEl(page, cdp, '#progBtn');
    await page.waitForTimeout(600);
    const open = await page.evaluate(() => !document.getElementById('prog').classList.contains('hidden'));
    if (!open) bad.push(`${tag} progress page did not open`);
    await tapEl(page, cdp, '#progBack').catch(() => {});
  }

  if (errs.length) bad.push(`${tag} errors: ${errs.join(' | ')}`);
  if (ext.length) bad.push(`${tag} outside requests: ${ext.join(' | ')}`);
  await ctx.close();
}

async function offlineCheck(browser, url, bad) {
  const ctx = await browser.newContext(contextOpts(1280, 800));
  const page = await ctx.newPage();
  const { errs } = await attach(page, url);
  await page.goto(url, { waitUntil: 'load' });
  try { await page.evaluate(() => navigator.serviceWorker.ready.then(() => true)); } catch (e) {}
  await page.waitForTimeout(1500);
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(800);
  await ctx.setOffline(true);
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(800);
  const cdp = await ctx.newCDPSession(page);
  const kitLoaded = await page.evaluate(() => typeof window.KidsKit !== 'undefined' && !!(KidsKit.lock));
  if (!kitLoaded) bad.push('offline: KidsKit.lock missing');
  const whoOrHome = await page.evaluate(() => {
    const who = document.getElementById('who');
    const home = document.getElementById('home');
    return (who && !who.classList.contains('hidden')) || (home && !home.classList.contains('hidden'));
  });
  if (!whoOrHome) bad.push('offline: game UI did not come back');
  // Start a puzzle so we know art + logic loaded from the cache (including kit files).
  await pickKid(page, cdp).catch(() => {});
  const nSets = await page.$$eval('.setbtn', e => e.length).catch(() => 0);
  if (nSets < 1) bad.push('offline: no sets');
  else {
    await page.evaluate(() => { if (window.__owen && window.__owen.openSet) window.__owen.openSet(0); });
    await page.waitForTimeout(200);
    const n = await page.$$eval('#pics .pic', e => e.length).catch(() => 0);
    if (n < 1) bad.push('offline: no pictures');
    await page.evaluate(() => { if (window.__owen && window.__owen.start) window.__owen.start(0); });
    await page.waitForTimeout(400);
    const pieces = await page.evaluate(() => window.__owen && window.__owen.state() ? window.__owen.state().pieces.length : 0);
    if (pieces < 4) bad.push('offline: puzzle did not start, pieces=' + pieces);
  }
  if (errs.length) bad.push('offline errors: ' + errs.join(' | '));
  await ctx.close();
}

async function run(browser, url, mode, shotDir) {
  const bad = [];
  const vps = mode === 'smoke' ? SMOKE : ALL;
  for (const [w, h] of vps) {
    await runViewport(browser, url, shotDir, w, h, mode, bad);
  }
  if (mode === 'full') {
    for (const [w, h] of DEEP) await deepChecks(browser, url, shotDir, w, h, bad);
  }
  await offlineCheck(browser, url, bad);
  return bad;
}

module.exports = { run, V6_STARS };
