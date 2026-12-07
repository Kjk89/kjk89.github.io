'use strict';
/* Stale installed copy -> update -> redirect. Serves the last standalone version of the
   game from git, lets its offline worker install, then "publishes" the working copy and
   checks that the old icon (online) lands in Vehicle Play, the old worker updates, and
   the old icon then works offline. Local only (needs git). */
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execSync } = require('child_process');
const { contextOpts, attach } = require('./lib');
const { V6_STARS } = require('./owen');

const REPO = path.resolve(__dirname, '../..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.json': 'application/json', '.png': 'image/png' };

function exportOld(game) {
  const revs = execSync(`git rev-list HEAD -- ${game}/index.html`, { cwd: REPO }).toString().trim().split('\n');
  for (const r of revs) {
    const html = execSync(`git show ${r}:${game}/index.html`, { cwd: REPO, maxBuffer: 1e8 }).toString();
    if (!html.includes('vehicle-play')) {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-old-'));
      execSync(`git archive ${r} | tar -x -C ${dir}`, { cwd: REPO });
      return { rev: r, dir };
    }
  }
  throw new Error('no standalone version of ' + game + ' in git history');
}

function serve(getRoot) {
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let f = path.join(getRoot(), p);
    if (!f.startsWith(getRoot())) { res.writeHead(403); return res.end(); }
    try { if (fs.statSync(f).isDirectory()) { if (!p.endsWith('/')) { res.writeHead(301, { Location: p + '/' }); return res.end(); } f = path.join(f, 'index.html'); } }
    catch (e) { res.writeHead(404); return res.end('404'); }
    fs.readFile(f, (err, data) => {
      if (err) { res.writeHead(404); return res.end('404'); }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
      res.end(data);
    });
  });
  return new Promise(ok => srv.listen(0, '127.0.0.1', () => ok(srv)));
}

async function oldUp(page, game) {
  return page.evaluate(g => g === 'owen-puzzles'
    ? !!window.__owen && (document.querySelectorAll('.wbtn').length > 0 || document.querySelectorAll('.setbtn').length > 0)
    : !!window.__mason && document.querySelectorAll('.card').length === 5, game).catch(() => false);
}

async function run(browser, game, target, bad) {
  const old = exportOld(game);
  let root = old.dir;
  const srv = await serve(() => root);
  const base = `http://127.0.0.1:${srv.address().port}`;
  const oldUrl = `${base}/${game}/`;
  const want = `${base}/vehicle-play/${target}/`;
  const tag = `upgrade(${game} from ${old.rev.slice(0, 7)})`;
  const ctx = await browser.newContext(contextOpts(1280, 800));
  await ctx.addInitScript(v => { if (!localStorage.getItem('seeded')) { localStorage.setItem('op_profiles', v); localStorage.setItem('seeded', '1'); } }, JSON.stringify(V6_STARS));
  const page = await ctx.newPage();
  const { errs } = await attach(page, base);
  try {
    // 1. The tablet has the old game installed and cached.
    await page.goto(oldUrl, { waitUntil: 'load' });
    try { await page.evaluate(() => navigator.serviceWorker.ready.then(() => true)); } catch (e) {}
    await page.waitForTimeout(1500);
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(700);
    if (!await oldUp(page, game)) bad.push(`${tag}: old version did not load`);
    // 2. Offline before it has seen the update: the old cached game still opens (not a blank error).
    await ctx.setOffline(true);
    await page.reload({ waitUntil: 'load' }).catch(() => {});
    await page.waitForTimeout(700);
    if (!await oldUp(page, game)) bad.push(`${tag}: offline before update did not open the cached game`);
    await ctx.setOffline(false);
    // 3. Publish the new version; the old icon opened online lands in Vehicle Play.
    root = REPO;
    await page.goto(oldUrl, { waitUntil: 'commit' });
    try { await page.waitForURL(want, { timeout: 10000 }); } catch (e) { bad.push(`${tag}: stale copy did not redirect (at ${page.url()})`); }
    await page.waitForLoadState('load').catch(() => {});
    await page.waitForTimeout(3000);
    if (page.url() === want && !await oldUp(page, game === 'owen-puzzles' ? 'owen-puzzles' : 'mason-vehicles')) bad.push(`${tag}: mode did not load after redirect`);
    if (target === 'puzzles') {
      const n = await page.evaluate(() => window.__owen && window.__owen.profiles().list.length).catch(() => 0);
      if (n !== 2) bad.push(`${tag}: saved kids lost (n=${n})`);
    }
    const newCache = (fs.readFileSync(path.join(REPO, game, 'sw.js'), 'utf8').match(/var CACHE='([^']+)'/) || [])[1];
    const keys = await page.evaluate(() => caches.keys()).catch(() => []);
    if (!keys.includes(newCache)) bad.push(`${tag}: old worker did not update to ${newCache} (caches: ${keys.join(',')})`);
    if (!keys.some(k => k.startsWith('vehicle-play-'))) bad.push(`${tag}: Vehicle Play not saved for offline (caches: ${keys.join(',')})`);
    // 4. Old icon opened offline after the update: lands in the game from the cache.
    await ctx.setOffline(true);
    await page.goto(oldUrl, { waitUntil: 'commit' }).catch(e => bad.push(`${tag}: offline open failed ${e.message}`));
    try { await page.waitForURL(want, { timeout: 10000 }); } catch (e) { bad.push(`${tag}: offline old icon did not land in the game (at ${page.url()})`); }
    await page.waitForLoadState('load').catch(() => {});
    await page.waitForTimeout(800);
    if (!await oldUp(page, game)) bad.push(`${tag}: offline mode did not load`);
    await page.goto(`${base}/vehicle-play/`, { waitUntil: 'load' }).catch(() => {});
    await page.waitForTimeout(500);
    if (await page.$$eval('.mode', e => e.length).catch(() => 0) !== 2) bad.push(`${tag}: offline home did not load`);
    const real = errs.filter(e => !/net::ERR_INTERNET_DISCONNECTED|Failed to load resource/.test(e));
    if (real.length) bad.push(`${tag}: errors ${real.join(' | ')}`);
  } finally {
    await ctx.close();
    srv.close();
    fs.rmSync(old.dir, { recursive: true, force: true });
  }
  console.log(`upgrade check ran for ${game} (old ${old.rev.slice(0, 7)})`);
}

module.exports = { run };
