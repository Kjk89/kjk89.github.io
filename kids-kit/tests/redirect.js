'use strict';
/* The old folders (owen-puzzles/, mason-vehicles/) are now tiny pages that send old
   home-screen icons into the matching Vehicle Play mode, online and offline. */
const path = require('path');
const { ALL, SMOKE } = require('./config');
const { contextOpts, attach, ensureDir } = require('./lib');
const { V6_STARS } = require('./owen');

function targetOf(game) { return game === 'owen-puzzles' ? 'puzzles' : 'vehicles'; }
async function modeUp(page, target) {
  return page.evaluate(t => t === 'puzzles'
    ? !!window.__owen && (document.querySelectorAll('.wbtn').length > 0 || document.querySelectorAll('.setbtn').length > 0)
    : !!window.__mason && document.querySelectorAll('.card').length === 5, target).catch(() => false);
}
async function landed(page, want, target, bad, tag) {
  try { await page.waitForURL(want, { timeout: 10000 }); } catch (e) { bad.push(`${tag} did not land on ${want} (at ${page.url()})`); return false; }
  await page.waitForLoadState('load').catch(() => {});
  await page.waitForTimeout(600);
  if (!await modeUp(page, target)) { bad.push(`${tag} ${target} mode did not load after redirect`); return false; }
  return true;
}

async function run(browser, url, mode, shotDir, game) {
  const bad = [];
  if (!url.endsWith('/')) url += '/';
  const target = targetOf(game);
  const want = new URL(`../vehicle-play/${target}/`, url).href;

  { // stub + manifest: no kid names; scope covers /vehicle-play/
    const ctx = await browser.newContext();
    const html = await (await ctx.request.get(url)).text();
    if (/Owen|Mason/.test(html)) bad.push('kid name in redirect page');
    const m = await (await ctx.request.get(url + 'manifest.webmanifest')).json().catch(() => ({}));
    if (/Owen|Mason/.test(JSON.stringify({ n: m.name, s: m.short_name }))) bad.push(`kid name in old manifest: ${m.name}`);
    const scope = new URL(m.scope || './', url + 'manifest.webmanifest').href;
    if (!want.startsWith(scope)) bad.push(`old manifest scope ${scope} does not cover ${want}`);
    await ctx.close();
  }

  for (const [w, h] of (mode === 'smoke' ? SMOKE : ALL)) {
    const tag = `${game}-${w}x${h}`;
    const ctx = await browser.newContext(contextOpts(w, h));
    await ctx.addInitScript(v => {
      try { if (!localStorage.getItem('seeded')) { localStorage.setItem('op_profiles', v); localStorage.setItem('seeded', '1'); } } catch (e) {}
    }, JSON.stringify(V6_STARS));
    const page = await ctx.newPage();
    const { errs, ext } = await attach(page, url);
    await page.goto(url, { waitUntil: 'commit' });
    if (await landed(page, want, target, bad, tag)) {
      if (target === 'puzzles') {
        const n = await page.evaluate(() => window.__owen.profiles().list.length).catch(() => 0);
        if (n !== 2) bad.push(`${tag} saved kids not carried over (n=${n})`);
      }
      if (shotDir) { ensureDir(shotDir); await page.screenshot({ path: path.join(shotDir, `${tag}.png`) }).catch(() => {}); }
    }
    if (errs.length) bad.push(`${tag} errors: ${errs.join(' | ')}`);
    if (ext.length) bad.push(`${tag} outside requests: ${ext.join(' | ')}`);
    await ctx.close();
  }

  { // offline: an old icon opened with no wifi still lands in the game
    const ctx = await browser.newContext(contextOpts(1280, 800));
    const page = await ctx.newPage();
    const { errs, ext } = await attach(page, url);
    await page.goto(url, { waitUntil: 'commit' });
    await landed(page, want, target, bad, 'offline-prep');
    try { await page.evaluate(() => navigator.serviceWorker.ready.then(() => true)); } catch (e) {}
    await page.waitForTimeout(1500);
    await page.goto(url, { waitUntil: 'commit' });           // lets this folder's worker install too
    await landed(page, want, target, bad, 'offline-prep2');
    await page.waitForTimeout(1500);
    await ctx.setOffline(true);
    await page.goto(url, { waitUntil: 'commit' }).catch(e => bad.push('offline open failed: ' + e.message));
    await landed(page, want, target, bad, 'offline old icon');
    if (errs.length) bad.push('offline errors: ' + errs.join(' | '));
    if (ext.length) bad.push('offline outside requests: ' + ext.join(' | '));
    await ctx.close();
  }

  if (mode === 'full' && /^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(url)) {
    await require('./upgrade').run(browser, game, target, bad);
  }
  return bad;
}

module.exports = { run };
