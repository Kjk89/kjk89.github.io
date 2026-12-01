'use strict';
const path = require('path');
const { ALL, SMOKE } = require('./config');
const { contextOpts, attach, tapEl, holdUnlock, ensureDir } = require('./lib');

async function runViewport(browser, url, shotDir, w, h, mode, bad) {
  const tag = `${w}x${h}`;
  const ctx = await browser.newContext(contextOpts(w, h));
  const page = await ctx.newPage();
  const { errs, ext } = await attach(page, url);
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForTimeout(400);
  const cdp = await ctx.newCDPSession(page);

  const cards = await page.$$eval('.card', e => e.length).catch(() => 0);
  if (cards !== 5) bad.push(`${tag} cards=${cards} (want 5)`);

  await tapEl(page, cdp, '.card');
  const afterFirst = await page.evaluate(() => window.__mason.state());
  if (!afterFirst || afterFirst.screen !== 'play') bad.push(`${tag} did not open play`);

  // One core interaction: fire hose (or first vehicle's first act).
  await page.evaluate(() => { window.__mason.setNight(false); window.__mason.go(0); });
  await page.waitForTimeout(200);
  const id0 = await page.evaluate(() => window.__mason.state().id);
  const acts0 = await page.evaluate(() => window.__mason.acts());
  if (id0 === 'fire' && acts0.includes('hose')) {
    await page.evaluate(() => window.__mason.act('hose'));
    await page.waitForTimeout(280);
    const acted = await page.evaluate(() => window.__mason.state().acted.hose);
    if (!acted) bad.push(`${tag} hose act did not take`);
  } else if (acts0.length) {
    await page.evaluate(a => window.__mason.act(a), acts0[0]);
    await page.waitForTimeout(200);
  } else bad.push(`${tag} no acts on first vehicle`);

  if (mode === 'full') {
    const per = {};
    for (let i = 0; i < 5; i++) {
      await page.evaluate(i => window.__mason.go(i), i);
      await page.evaluate(() => window.__mason.setNight(false));
      await page.waitForTimeout(150);
      const id = await page.evaluate(() => window.__mason.state().id);
      const acts = await page.evaluate(() => [...new Set(window.__mason.acts())]);
      const acted = {};
      for (const act of acts) {
        await page.evaluate(a => window.__mason.act(a), act);
        await page.waitForTimeout(80);
        const st = await page.evaluate(() => window.__mason.state());
        acted[act] = !!st.acted[act];
      }
      per[id] = { acts, acted };
      const miss = acts.filter(a => !acted[a]);
      if (miss.length) bad.push(`${tag} ${id} missed ${miss.join(',')}`);
    }
    await page.evaluate(() => { window.__mason.setNight(false); window.__mason.go(0); });
    await page.waitForTimeout(200);
    await tapEl(page, cdp, '#nextBtn');
    const afterNext = await page.evaluate(() => window.__mason.state().id);
    if (afterNext !== 'ambulance') bad.push(`${tag} next=${afterNext}`);
    await tapEl(page, cdp, '#prevBtn');
    const afterPrev = await page.evaluate(() => window.__mason.state().id);
    if (afterPrev !== 'fire') bad.push(`${tag} prev=${afterPrev}`);
    const snd0 = await page.evaluate(() => window.__mason.soundOn());
    await tapEl(page, cdp, '#sndPlay');
    const muted = await page.evaluate(() => window.__mason.soundOn()) !== snd0;
    if (!muted) bad.push(`${tag} mute failed`);
    await tapEl(page, cdp, '#sndPlay');
  }

  await tapEl(page, cdp, '#homeBtn');
  const home = await page.evaluate(() => window.__mason.state().screen);
  if (home !== 'picker') bad.push(`${tag} home=${home}`);

  await tapEl(page, cdp, '#lockPick');
  if (!await page.evaluate(() => window.__mason.isLocked())) bad.push(`${tag} lock failed`);
  const href0 = await page.evaluate(() => location.href);
  await page.evaluate(() => history.back());
  await page.waitForTimeout(250);
  await page.evaluate(() => history.back());
  await page.waitForTimeout(250);
  const afterBack = await page.evaluate(h0 => ({
    href: location.href,
    locked: window.__mason.isLocked(),
    sameOrigin: location.origin === new URL(h0).origin
  }), href0);
  if (!afterBack.sameOrigin) bad.push(`${tag} back left the app ${afterBack.href}`);
  if (!afterBack.locked) bad.push(`${tag} back cleared the lock`);
  await holdUnlock(page, cdp, 800);
  if (!await page.evaluate(() => window.__mason.isLocked())) bad.push(`${tag} short hold unlocked`);
  await holdUnlock(page, cdp, 3300);
  if (await page.evaluate(() => window.__mason.isLocked())) bad.push(`${tag} 3s hold did not unlock`);

  const ctxPrevented = await page.evaluate(() => {
    const ev = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    document.body.dispatchEvent(ev);
    return ev.defaultPrevented;
  });
  if (!ctxPrevented) bad.push(`${tag} contextmenu not prevented`);

  if (errs.length) bad.push(`${tag} errors: ${errs.join(' | ')}`);
  if (ext.length) bad.push(`${tag} outside requests: ${ext.join(' | ')}`);
  if (shotDir) {
    ensureDir(shotDir);
    await page.screenshot({ path: path.join(shotDir, `mason-${tag}.png`) }).catch(() => {});
  }
  await ctx.close();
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
  const kitLoaded = await page.evaluate(() => typeof window.KidsKit !== 'undefined' && !!(KidsKit.lock));
  if (!kitLoaded) bad.push('offline: KidsKit.lock missing');
  const n = await page.$$eval('.card', e => e.length).catch(() => 0);
  if (n !== 5) bad.push('offline cards=' + n);
  await page.evaluate(() => window.__mason.go(0));
  await page.waitForTimeout(300);
  const id = await page.evaluate(() => window.__mason.state().id);
  const acts = await page.evaluate(() => window.__mason.acts().length);
  if (id !== 'fire' || acts < 8) bad.push(`offline play failed id=${id} acts=${acts}`);
  if (errs.length) bad.push('offline errors: ' + errs.join(' | '));
  if (ext.length) bad.push('offline outside requests: ' + ext.join(' | '));
  await ctx.close();
}

async function run(browser, url, mode, shotDir) {
  const bad = [];
  const vps = mode === 'smoke' ? SMOKE : ALL;
  for (const [w, h] of vps) await runViewport(browser, url, shotDir, w, h, mode, bad);
  await offlineCheck(browser, url, bad);
  return bad;
}

module.exports = { run };
