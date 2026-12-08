#!/usr/bin/env node
'use strict';
/**
 * Road School tests (reuse kids-kit/tests lib + sizes + Silk UA).
 *   node road-school/tests/run.js <smoke|full> [url] [shotdir]
 * smoke: 1280x800 + 800x1280. full: every tablet + phone size the kit uses.
 * Each size: load, no errors / outside requests, voice clips decode, one full
 * sight-word round by real touch taps (with one gentle wrong tap), one letter
 * traced by touch along its road, grown-up name -> name tracing, mute, lock,
 * Back trap, 3 s unlock, multi-finger mash. v3 per size: picture pop-up, sticker, letter sounds, read-a-sentence, sticker book. Then offline, wrong-car, cache scope and the v3 word-list checks.
 */
const path = require('path');
const KIT = path.resolve(__dirname, '../../kids-kit/tests');
const { loadPlaywright, contextOpts, attach, tapAt, tapEl, holdUnlock, ensureDir, fail } = require(path.join(KIT, 'lib'));
const { ALL, SMOKE } = require(path.join(KIT, 'config'));

const mode = process.argv[2] || 'smoke';
const url = process.argv[3] || 'https://kjk89.github.io/road-school/';
const shotDir = process.argv[4] || path.join(__dirname, '..', '..', 'kids-kit', 'tests', 'shots', 'road-school-' + mode);
const TEST_NAME = { first: 'Bo', last: 'Fox' }; // made-up test name, not a real child

const st = page => page.evaluate(() => window.__rs.state());

async function traceCurrent(page, cdp) {
  // drag a finger along every stroke of the current glyph
  for (let guard = 0; guard < 6; guard++) {
    const s = await st(page);
    if (!s.t || s.t.done) return true;
    const pts = (await page.evaluate(() => window.__rs.tracePts())).slice(s.t.prog); // resume from the car
    const step = Math.max(1, Math.floor(pts.length / 40));
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: pts[0][0], y: pts[0][1] }] });
    for (let i = step; i < pts.length; i += step) {
      // a little wobble: kids are not exact
      const j = (i % 3) - 1;
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: pts[i][0] + j * 4, y: pts[i][1] - j * 4 }] });
      await page.waitForTimeout(8);
    }
    const L = pts[pts.length - 1];
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: L[0], y: L[1] }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(250);
  }
  return (await st(page)).t.done;
}


const tokId = t => { t = t.toLowerCase(); return (['car','bus','truck','train','boat','plane','dog','dogs','cat','ball','sun','house','fish'].includes(t) ? 'nw_' : 'w_') + t; };
// v3: read one sentence by tapping every word in order (a wrong-order tap first must not count)
async function readOne(page, cdp, tag, bad) {
  const vp = page.viewportSize();
  await page.waitForFunction(() => window.__rs.read().sent, null, { timeout: 4000 }).catch(() => {});
  const r0 = await page.evaluate(() => window.__rs.read());
  if (!r0.sent || r0.toks.length < 3) { bad.push(`${tag} read: no sentence (${JSON.stringify(r0)})`); return false; }
  for (let i = 0; i < r0.toks.length; i++) {
    const bb = await (await page.$(`#rToks .rtok[data-i="${i}"]`)).boundingBox();
    if (!bb || bb.width < 56 || bb.height < 56) bad.push(`${tag} read: word tile too small`);
    else if (bb.x < -1 || bb.x + bb.width > vp.width + 1 || bb.y + bb.height > vp.height + 1) bad.push(`${tag} read: word tile off screen (${Math.round(bb.x)},${Math.round(bb.width)})`);
  }
  if (!await page.$('#rPic svg')) bad.push(`${tag} read: no picture`);
  await tapEl(page, cdp, `#rToks .rtok[data-i="1"]`);
  if ((await page.evaluate(() => window.__rs.read())).tok !== 0) bad.push(`${tag} read: tapping out of order moved on`);
  for (let i = 0; i < r0.toks.length; i++) {
    await tapEl(page, cdp, `#rToks .rtok[data-i="${i}"]`);
    const r = await page.evaluate(() => window.__rs.read());
    if (r.tok !== i + 1) bad.push(`${tag} read: tap ${i} -> tok ${r.tok}`);
    const lit = await page.$$eval('#rToks .rtok.done, #rToks .rtok.lit', e => e.length);
    if (lit < i + 1) bad.push(`${tag} read: word ${i} did not light up (${lit})`);
    await page.waitForTimeout(120);
  }
  const hd = await page.evaluate(() => window.__rs.heard());
  for (const t of r0.toks) if (!hd.some(x => Array.isArray(x) && x.length === 1 && x[0] === tokId(t))) bad.push(`${tag} read: word "${t}" not spoken`);
  const whole = await page.waitForFunction(k => window.__rs.heard().some(x => Array.isArray(x) && x.length === 1 && x[0] === 's_' + k), r0.key, { timeout: 12000 }).then(() => true, () => false);
  if (!whole) bad.push(`${tag} read: whole sentence not read at the end`);
  await page.waitForFunction(() => { const r = window.__rs.read(); return !r.busy; }, null, { timeout: 12000 }).catch(() => {});
  return true;
}

async function mash(page, cdp, ms) {
  const vp = page.viewportSize(); const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    const n = 2 + Math.floor(Math.random() * 4);
    const pts = Array.from({ length: n }, () => ({ x: Math.random() * vp.width, y: Math.random() * vp.height }));
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pts });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pts.map(p => ({ x: p.x + 20, y: p.y + 15 })) });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(30);
  }
}

async function runViewport(browser, w, h, bad) {
  const tag = `${w}x${h}`;
  const ctx = await browser.newContext(contextOpts(w, h));
  const page = await ctx.newPage();
  const { errs, ext } = await attach(page, url);
  await page.goto(url, { waitUntil: 'load' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(400);
  const cdp = await ctx.newCDPSession(page);

  const cards = await page.$$eval('.card', e => e.length);
  if (cards !== 2) bad.push(`${tag} home cards=${cards}`);
  for (const id of ['#cardGarage', '#cardTrace', '#progBtn', '#lockHome', '#sndHome']) {
    const bb = await (await page.$(id)).boundingBox();
    if (!bb || bb.width < 56 || bb.height < 56) bad.push(`${tag} ${id} too small ${bb && Math.round(bb.width)}x${bb && Math.round(bb.height)}`);
    else if (bb.x < -1 || bb.y < -1 || bb.x + bb.width > w + 1 || bb.y + bb.height > h + 1) bad.push(`${tag} ${id} off screen`);
  }
  if (await page.$eval('#gearBtn', e => getComputedStyle(e).display === 'none')) bad.push(`${tag} gear hidden while unlocked`);

  // ---- Sight Word Garage: one full round by touch ----
  await tapEl(page, cdp, '#cardGarage');
  await page.waitForFunction(() => window.__rs.state().g.target, null, { timeout: 4000 }).catch(() => {});
  const clips = await page.evaluate(() => window.__rs.clips());
  let s = await st(page);
  if (s.screen !== 'garage' || !s.g.target) bad.push(`${tag} garage did not start`);
  let wrongDone = false;
  for (let k = 0; k < 5 && s.g.target; k++) {
    if (s.g.choices.length < 2 || s.g.choices.length > 4) bad.push(`${tag} choices=${s.g.choices.length}`);
    const cars = await page.$$('#gStage .car:not(.gone)');
    for (const c of cars) {
      const bb = await c.boundingBox();
      if (!bb || bb.width < 150) bad.push(`${tag} car too small ${bb && Math.round(bb.width)}`);
    }
    if (!wrongDone) {
      const wrong = s.g.choices.find(x => x !== s.g.target);
      await tapEl(page, cdp, `#gStage .car[data-word="${wrong}"]`);
      const s2 = await st(page);
      if (s2.g.tries !== 1 || s2.g.parked !== 0) bad.push(`${tag} wrong tap state tries=${s2.g.tries}`);
      wrongDone = true;
      // the right car must be tappable even while the wrong one is still bouncing over it (short screens)
      await page.waitForTimeout(300);
    }
    const before = s.g.parked;
    const tgt = s.g.target;
    await tapEl(page, cdp, `#gStage .car[data-word="${tgt}"]`);
    await page.waitForFunction(b => { const x = window.__rs.state(); return x.g.parked > b || x.win; }, before, { timeout: 5000 }).catch(() => {});
    // v3: a picture + short sentence pops up, the sight word highlighted, and the sentence is spoken
    if (k < 2 || mode === 'full') {
      const opened = await page.waitForFunction(() => window.__rs.pop().open, null, { timeout: 4000 }).then(() => true, () => false);
      const pp = await page.evaluate(() => window.__rs.pop());
      if (!opened) bad.push(`${tag} no picture pop-up after the right word "${tgt}"`);
      else {
        if (pp.pics < 1) bad.push(`${tag} pop-up has no picture`);
        if (!pp.hi.some(x => x.toLowerCase() === tgt.toLowerCase())) bad.push(`${tag} pop-up did not highlight "${tgt}" (hi=${pp.hi})`);
        if (!pp.words.some(x => x.toLowerCase() === tgt.toLowerCase()) || pp.words.length < 3) bad.push(`${tag} pop-up sentence odd: ${pp.words}`);
        const hd = await page.evaluate(() => window.__rs.heard());
        if (!hd.some(x => Array.isArray(x) && x.length === 1 && /^s_/.test(x[0]))) bad.push(`${tag} sentence clip not spoken for "${tgt}"`);
        if (w === 1280 && h === 800 && k === 0) await page.screenshot({ path: path.join(shotDir, `picture-popup-${tag}.png`) });
      }
    }
    await page.waitForFunction(() => { const x = window.__rs.state(); return x.win || !x.g.busy; }, null, { timeout: 12000 }).catch(() => {});
    s = await st(page);
    if (s.win) break;
  }
  if (!s.win || s.stars.g !== 1) bad.push(`${tag} garage round not won (parked=${s.g.parked} win=${s.win} stars=${s.stars.g})`);
  const wd = await page.evaluate(() => window.__rs.words());
  const rights = Object.values(wd.w).reduce((a, b) => a + b.r, 0);
  if (rights < 4) bad.push(`${tag} mastery not tracked (right=${rights})`);
  if (await page.evaluate(() => !localStorage.getItem('rs_words'))) bad.push(`${tag} rs_words not saved`);
  if (w === 1280 && h === 800) await page.screenshot({ path: path.join(shotDir, `garage-win-${tag}.png`) });
  if (s.win) {
    // v3: a finished round earns a truck sticker
    if (!await page.$('#winSticker svg')) bad.push(`${tag} no sticker on the win screen`);
    if ((await page.evaluate(() => window.__rs.stickers())).length !== 1) bad.push(`${tag} garage round did not earn exactly 1 sticker`);
    if (w === 1280 && h === 800) { await page.waitForTimeout(1300); await page.screenshot({ path: path.join(shotDir, `sticker-win-${tag}.png`) }); }
    await page.waitForTimeout(1300); await tapEl(page, cdp, '#winNext');
  }
  await page.waitForTimeout(500);
  if (w === 1280 && h === 800) await page.screenshot({ path: path.join(shotDir, `garage-${tag}.png`) });
  const dec = await page.evaluate(() => window.__rs.clips());
  if (dec.core < 90 || dec.coreDecoded < dec.core * 0.9) bad.push(`${tag} core voice clips decoded ${dec.coreDecoded}/${dec.core}`);
  if (dec.total < 180) bad.push(`${tag} voice2 clips not loaded (total ${dec.total})`);
  await tapEl(page, cdp, '#gHome');

  // ---- Trace the Road: trace one letter by touch ----
  await tapEl(page, cdp, '#cardTrace');
  const tabs = await page.$$eval('.tab', e => e.length);
  if (tabs !== 3) bad.push(`${tag} tabs without name=${tabs}`);
  await tapEl(page, cdp, '.tile[data-ch="A"]');
  await page.waitForTimeout(300);
  s = await st(page);
  if (s.screen !== 'trace' || s.t.ch !== 'A' || s.t.nStrokes !== 3) bad.push(`${tag} trace A did not open`);
  // touching away from the start dot must not move the car
  await tapAt(page, cdp, 20, h - 20);
  if ((await st(page)).t.prog !== 0) bad.push(`${tag} off-road touch moved the car`);
  const p0 = await page.evaluate(() => window.__rs.tracePts());
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p0[0][0], y: p0[0][1] }] });
  const mid = p0[Math.floor(p0.length / 2)];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: mid[0], y: mid[1] }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  if ((await st(page)).t.prog > p0.length * 0.4) bad.push(`${tag} jumping ahead was allowed`);
  if (w === 1280 && h === 800) {
    const half = p0.slice(0, Math.floor(p0.length * 0.6));
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: half[0][0], y: half[0][1] }] });
    for (const q of half) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: q[0], y: q[1] }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(shotDir, `trace-${tag}.png`) });
  }
  const ok = await traceCurrent(page, cdp);
  await page.waitForTimeout(900);
  s = await st(page);
  if (!ok || !s.win) bad.push(`${tag} tracing A did not finish (stroke=${s.t.stroke} prog=${s.t.prog} win=${s.win})`);
  if (s.stars.t !== 1) bad.push(`${tag} trace star=${s.stars.t}`);
  // v4: one clip "A says /a/, like apple" (the name is said once, not "A. A says...")
  { const hd = await page.evaluate(() => window.__rs.heard());
    // v5: the built-in letter sounds are off by default, so a finished A says just its name, once
    if (!hd.some(x => Array.isArray(x) && x.length === 1 && x[0] === 'l_a')) bad.push(`${tag} finished A did not say its name`);
    if (hd.some(x => Array.isArray(x) && x.some(i => /^lso?_/.test(i)))) bad.push(`${tag} a built-in letter sound played although sounds are off by default`); }
  // v4: stickers are paced (one per 3 traced letters), so the first letter earns none
  if ((await page.evaluate(() => window.__rs.stickers())).length !== 1) bad.push(`${tag} sticker pacing: first traced letter changed the sticker count`);
  if (w === 1280 && h === 800) await page.screenshot({ path: path.join(shotDir, `trace-win-${tag}.png`) });
  if (s.win) (await page.waitForTimeout(1300), await tapEl(page, cdp, '#winNext'));
  await page.waitForTimeout(300);
  if ((await st(page)).t.ch !== 'B') bad.push(`${tag} next after A is not B`);

  if (mode === 'full') {
    // every glyph traces end to end (little letter with a dot, a number)
    for (const [tab, ch] of [['L', 'i'], ['L', 'g'], ['N', '8'], ['U', 'O']]) {
      await tapEl(page, cdp, '#tBack');
      await tapEl(page, cdp, `.tab[data-tab="${tab}"]`);
      await tapEl(page, cdp, `.tile[data-ch="${ch}"]`);
      await page.waitForTimeout(250);
      if (!await traceCurrent(page, cdp)) bad.push(`${tag} could not trace ${ch}`);
      await page.waitForTimeout(800);
      if (ch === '8') {
        const hd = await page.evaluate(() => window.__rs.heard());
        if (!hd.some(x => Array.isArray(x) && x.length === 1 && x[0] === 'n_8')) bad.push(`${tag} number 8 did not just say the number`);
        if (hd.some(x => Array.isArray(x) && x.includes('ls_8'))) bad.push(`${tag} number 8 got a letter sound`);
      }
      if ((await st(page)).win) (await page.waitForTimeout(1300), await tapEl(page, cdp, '#winAgain'));
    }
  }
  await tapEl(page, cdp, '#tBack');
  await tapEl(page, cdp, '#pHome');

  // ---- grown-up name (unlocked only), then name tracing ----
  await tapEl(page, cdp, '#gearBtn');
  await page.fill('#nFirst', TEST_NAME.first);
  await page.fill('#nLast', TEST_NAME.last);
  await tapEl(page, cdp, '#nSave');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('rs_name') || 'null'));
  if (!saved || saved.first !== TEST_NAME.first) bad.push(`${tag} name not saved`);
  await tapEl(page, cdp, '#setClose');
  await tapEl(page, cdp, '#cardTrace');
  if (await page.$$eval('.tab', e => e.length) !== 4) bad.push(`${tag} name tab missing`);
  await tapEl(page, cdp, '.tab[data-tab="name"]');
  await tapEl(page, cdp, '.tile[data-name="first"]');
  await page.waitForTimeout(300);
  for (let i = 0; i < TEST_NAME.first.length; i++) {
    await traceCurrent(page, cdp);
    if (i < TEST_NAME.first.length - 1) await page.waitForFunction(n => { const t = window.__rs.state().t; return t && t.idx === n && !t.done; }, i + 1, { timeout: 12000 }).catch(() => bad.push(`${tag} name did not move to letter ${i + 2}`));
    else await page.waitForTimeout(1200);
  }
  { const hd = await page.evaluate(() => window.__rs.heard()), L = TEST_NAME.first.toLowerCase().split('');
    for (const c of L) if (!hd.some(x => Array.isArray(x) && x.includes('l_' + c))) bad.push(`${tag} name letter ${c} did not say its name`); }
  s = await st(page);
  if (!s.win) bad.push(`${tag} name trace did not finish (idx=${s.t.idx})`);
  else (await page.waitForTimeout(1300), await tapEl(page, cdp, '#winAgain'));
  await tapEl(page, cdp, '#pHome');

  // ---- v3: read-a-sentence card, one sentence, and the sticker book (seeded: 6 words learned) ----
  await page.evaluate(() => { const ws = JSON.parse(localStorage.getItem('rs_words') || '{"intro":8,"w":{}}'); ['the', 'a', 'I', 'see', 'go', 'to'].forEach(x => { ws.w[x] = { r: 3, s: 3, m: 1, n: 3 }; }); ws.intro = Math.max(ws.intro || 4, 8); localStorage.setItem('rs_words', JSON.stringify(ws)); });
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(500);
  const homeIds = await page.evaluate(() => window.__rs.home());
  for (const id of ['cardGarage', 'cardTrace', 'cardRead', 'cardBook']) if (!homeIds.includes(id)) bad.push(`${tag} home missing ${id} (${homeIds})`);
  for (const id of ['#cardRead', '#cardBook', '#bookBtn']) {
    const bb = await (await page.$(id)).boundingBox();
    if (!bb || bb.width < 56 || bb.height < 56) bad.push(`${tag} ${id} too small`);
    else if (bb.x < -1 || bb.y < -1 || bb.x + bb.width > w + 1 || bb.y + bb.height > h + 1) bad.push(`${tag} ${id} off screen`);
  }
  if (w === 1280 && h === 800) await page.screenshot({ path: path.join(shotDir, `home-4cards-${tag}.png`) });
  await tapEl(page, cdp, '#cardRead');
  await page.waitForTimeout(400);
  await readOne(page, cdp, tag, bad);
  if (w === 1280 && h === 800) await page.screenshot({ path: path.join(shotDir, `read-sentence-${tag}.png`) });
  await tapEl(page, cdp, '#rHome');
  await tapEl(page, cdp, '#bookBtn');
  await page.waitForTimeout(400);
  const nStick = await page.$$eval('.sticker', e => e.length), nGot = await page.$$eval('.sticker:not(.locked)', e => e.length);
  const have = await page.evaluate(() => window.__rs.stickers());
  if (nStick !== 14 || nGot !== new Set(have).size || nGot < 1) bad.push(`${tag} sticker book shows ${nGot}/${nStick}, stored ${have.length}`);
  if (w === 1280 && h === 800) await page.screenshot({ path: path.join(shotDir, `sticker-book-${tag}.png`) });
  await page.reload({ waitUntil: 'load' });
  if ((await page.evaluate(() => window.__rs.stickers())).length !== have.length) bad.push(`${tag} stickers not kept after reload`);
  await tapEl(page, cdp, '#cardBook');
  await tapEl(page, cdp, '#bHome');

  // ---- mute ----
  const snd0 = await page.evaluate(() => window.__rs.soundOn());
  await tapEl(page, cdp, '#sndHome');
  if (await page.evaluate(() => window.__rs.soundOn()) === snd0) bad.push(`${tag} mute failed`);
  await tapEl(page, cdp, '#sndHome');

  // ---- kid progress view (usable when locked) ----
  await tapEl(page, cdp, '#progBtn');
  if (await page.$eval('#prog', e => e.classList.contains('hidden'))) bad.push(`${tag} progress view did not open`);
  await tapEl(page, cdp, '#progClose');

  // ---- lock ----
  await tapEl(page, cdp, '#lockHome');
  if (!await page.evaluate(() => window.__rs.isLocked())) bad.push(`${tag} lock failed`);
  if (await page.$eval('#gearBtn', e => getComputedStyle(e).display !== 'none')) bad.push(`${tag} gear visible while locked`);
  await page.evaluate(() => history.back()); await page.waitForTimeout(250);
  await page.evaluate(() => history.back()); await page.waitForTimeout(250);
  if (!await page.evaluate(() => window.__rs.isLocked())) bad.push(`${tag} back cleared the lock`);
  if (!(await page.evaluate(() => location.pathname)).includes('/road-school/')) bad.push(`${tag} back left the app`);
  await mash(page, cdp, mode === 'full' ? 4000 : 2000);
  await page.evaluate(() => { document.getElementById('resume').classList.add('hidden'); });
  if (!await page.evaluate(() => window.__rs.isLocked())) bad.push(`${tag} mash unlocked`);
  await holdUnlock(page, cdp, 800);
  if (!await page.evaluate(() => window.__rs.isLocked())) bad.push(`${tag} short hold unlocked`);
  await holdUnlock(page, cdp, 3300);
  if (await page.evaluate(() => window.__rs.isLocked())) bad.push(`${tag} 3s hold did not unlock`);
  const ctxPrevented = await page.evaluate(() => { const ev = new MouseEvent('contextmenu', { bubbles: true, cancelable: true }); document.body.dispatchEvent(ev); return ev.defaultPrevented; });
  if (!ctxPrevented) bad.push(`${tag} contextmenu not prevented`);

  const realErrs = errs.filter(e => !/^Ignored attempt to cancel a touch/.test(e)); // Chrome intervention notes from the kit's multi-finger guard
  if (realErrs.length) bad.push(`${tag} errors: ${realErrs.join(' | ')}`);
  if (ext.length) bad.push(`${tag} outside requests: ${ext.join(' | ')}`);
  await page.screenshot({ path: path.join(shotDir, `home-${tag}.png`) });
  await ctx.close();
  console.log(`  ${tag} done (${bad.length} issues so far)`);
}


// center of an element, and the on-screen transform of a car
async function center(page, sel) { const bb = await (await page.$(sel)).boundingBox(); return [bb.x + bb.width / 2, bb.y + bb.height / 2, bb]; }
async function carInfo(page, word) {
  return page.evaluate(w => {
    const c = document.querySelector(`#gStage .car[data-word="${w}"]`); if (!c) return null;
    const r = c.getBoundingClientRect(), st = document.getElementById('gStage').getBoundingClientRect();
    const hx = +c.dataset.x, hy = +c.dataset.y;
    const off = Math.hypot((r.left - st.left) - hx, (r.top - st.top) - hy);
    const gr = document.getElementById('garageEl').getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const inGarage = cx > gr.left && cx < gr.right && cy > gr.top && cy < gr.bottom;
    return { off: Math.round(off), inGarage, gone: c.classList.contains('gone'), bouncing: !!c.dataset.bounce, opacity: getComputedStyle(c).opacity };
  }, word);
}
async function dragTouch(page, cdp, x1, y1, x2, y2) {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x1, y: y1 }] });
  for (let i = 1; i <= 12; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x1 + (x2 - x1) * i / 12, y: y1 + (y2 - y1) * i / 12 }] }); await page.waitForTimeout(16); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}
// v2: a wrong car (tapped, then dragged) rolls into the garage and bounces back to its spot; all cars stay
async function wrongBounceCheck(browser, bad) {
  const ctx = await browser.newContext(contextOpts(1280, 800));
  const page = await ctx.newPage();
  const { errs } = await attach(page, url);
  await page.goto(url, { waitUntil: 'load' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(400);
  const cdp = await ctx.newCDPSession(page);
  await tapEl(page, cdp, '#cardGarage');
  await page.waitForFunction(() => window.__rs.state().g.target, null, { timeout: 6000 }).catch(() => {});
  for (const how of ['tap', 'drag']) {
    const s = await st(page);
    const wrong = s.g.choices.find(x => x !== s.g.target);
    const sel = `#gStage .car[data-word="${wrong}"]`;
    const carsBefore = await page.$$eval('#gStage .car:not(.gone)', e => e.length);
    if (how === 'tap') await tapEl(page, cdp, sel);
    else {
      const [x1, y1] = await center(page, sel);
      const gb = await (await page.$('#garageEl .door')).boundingBox();
      await dragTouch(page, cdp, x1, y1, gb.x + gb.width / 2, gb.y + gb.height / 2);
    }
    await page.waitForTimeout(450);
    const mid = await carInfo(page, wrong);
    await page.waitForTimeout(1500);
    const end = await carInfo(page, wrong);
    const s2 = await st(page);
    const carsAfter = await page.$$eval('#gStage .car:not(.gone)', e => e.length);
    if (!end) { bad.push(`wrong-${how}: car disappeared`); continue; }
    if (end.inGarage) bad.push(`wrong-${how}: wrong car left in the garage`);
    if (end.off > 6) bad.push(`wrong-${how}: wrong car not back at its spot (off by ${end.off}px, mid ${mid && mid.off}px)`);
    if (end.gone || end.opacity === '0') bad.push(`wrong-${how}: wrong car hidden`);
    if (carsAfter !== carsBefore) bad.push(`wrong-${how}: cars ${carsBefore} -> ${carsAfter}`);
    if (s2.g.target !== s.g.target) bad.push(`wrong-${how}: target changed`);
    if (how === 'drag' && mid && mid.off < 20 && !mid.inGarage) bad.push(`wrong-drag: drag did not reach the garage (mid off ${mid.off}px)`);
  }
  // the right car still parks afterwards
  const s = await st(page);
  await tapEl(page, cdp, `#gStage .car[data-word="${s.g.target}"]`);
  await page.waitForFunction(() => window.__rs.state().g.parked >= 1, null, { timeout: 5000 }).catch(() => bad.push('wrong-bounce: right car did not park afterwards'));
  if (errs.length) bad.push('wrong-bounce errors: ' + errs.filter(e => !/^Ignored attempt/.test(e)).join(' | '));
  await ctx.close();
}
// v2: Road School only deletes its own old caches; other games' caches on the same site survive
async function cacheScopeCheck(browser, bad) {
  const ctx = await browser.newContext(contextOpts(1280, 800));
  const page = await ctx.newPage();
  await page.goto(url, { waitUntil: 'load' });
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.waitForTimeout(800);
  await page.evaluate(async () => {
    for (const n of ['vehicle-play-v1', 'owen-puzzles-v18', 'road-school-v0']) { const c = await caches.open(n); await c.put('./probe-' + n, new Response('x')); }
    const regs = await navigator.serviceWorker.getRegistrations();
    for (const r of regs) await r.unregister();
    await navigator.serviceWorker.register('./sw.js');
  });
  // force the worker to re-activate by reloading a couple of times
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(1500);
  const keys = await page.evaluate(() => caches.keys());
  if (!keys.includes('vehicle-play-v1')) bad.push('cache scope: vehicle-play-v1 was deleted by Road School (' + keys.join(',') + ')');
  if (!keys.includes('owen-puzzles-v18')) bad.push('cache scope: owen-puzzles-v18 was deleted (' + keys.join(',') + ')');
  if (!keys.some(k => /^road-school-v[1-9]/.test(k))) bad.push('cache scope: no road-school cache (' + keys.join(',') + ')');
  await ctx.close();
}

// v3: grown-up word list (add / on-off / reset), speech fallback, read-a-sentence round, sentence data and clips
async function v3Checks(browser, bad) {
  const ctx = await browser.newContext(contextOpts(1280, 800));
  const page = await ctx.newPage();
  const { errs, ext } = await attach(page, url);
  await page.goto(url, { waitUntil: 'load' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(400);
  const cdp = await ctx.newCDPSession(page);
  // sentence data matches the generator's list, and every clip the app can ask for exists and decodes
  const fs = require('fs');
  const disk = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'tools', 'voice', 'sentences.json'), 'utf8'));
  const app = await page.evaluate(() => window.__rs.sentences());
  if (JSON.stringify(disk.map(e => [e.k, e.t])) !== JSON.stringify(app.map(e => [e.k, e.t]))) bad.push('v3: sentences in index.html differ from tools/voice/sentences.json');
  const miss = await page.evaluate(() => window.__rs.missing());
  if (miss.length) bad.push('v3: missing voice clips: ' + miss.join(','));
  await tapEl(page, cdp, '#sndHome'); await tapEl(page, cdp, '#sndHome');
  const dec = await page.evaluate(() => window.__rs.canDecode(['ls_b', 'ls_x', 's_the', 'nw_truck', 'p_sticker']));
  if (dec.some(x => !x)) bad.push('v3: new clips do not decode ' + dec);
  // word list
  await tapEl(page, cdp, '#gearBtn');
  let rows = await page.$$eval('#wList .wrow', e => e.length);
  if (rows !== 40) bad.push(`v3 word list rows=${rows}`);
  if (!await page.$('#wList .wrow[data-w="the"] .wm')) bad.push('v3 word list shows no mastery');
  await page.fill('#wNew', 'zebra'); await tapEl(page, cdp, '#wAddBtn');
  if (!await page.$('#wList .wrow[data-w="zebra"]')) bad.push('v3 added word missing from list');
  await page.fill('#wNew', 'See'); await tapEl(page, cdp, '#wAddBtn');
  if (!/already/.test(await page.textContent('#wMsg'))) bad.push('v3 duplicate word not refused');
  for (const wd of ['the', 'a']) await tapEl(page, cdp, `#wList .wrow[data-w="${wd}"] .tgl`);
  if (await page.$$eval('#wList .wrow.off', e => e.length) !== 2) bad.push('v3 turning words off did not work');
  await page.screenshot({ path: path.join(shotDir, 'word-list-1280x800.png') });
  await tapEl(page, cdp, '#setClose');
  await page.reload({ waitUntil: 'load' });
  const wd = await page.evaluate(() => window.__rs.words());
  if (!wd.custom.includes('zebra') || !wd.off.the || !wd.off.a) bad.push('v3 word list not kept after reload: ' + JSON.stringify([wd.custom, wd.off]));
  if (await page.evaluate(() => Object.keys(localStorage).some(k => /zebra/.test(localStorage.getItem(k)) && !/^rs_/.test(k)))) bad.push('v3 word stored outside rs_ keys');
  // play: off words never come up, the added word does (said by the tablet voice or a gentle sound)
  await tapEl(page, cdp, '#cardGarage');
  await page.waitForFunction(() => window.__rs.state().g.target, null, { timeout: 6000 }).catch(() => {});
  let sawZebra = false, turns = 0;
  for (; turns < 14 && !(sawZebra && turns >= 5); turns++) {
    const s = await st(page);
    if (['the', 'a'].some(x => s.g.choices.includes(x))) bad.push(`v3 turned-off word on a car: ${s.g.choices}`);
    if (s.g.target === 'zebra') {
      sawZebra = true;
      if (!await page.$('#gStage .car[data-word="zebra"] svg')) bad.push('v3 zebra car not drawn');
      const fb = await page.waitForFunction(() => window.__rs.heard().some(x => typeof x === 'string' && /^tts:zebra/.test(x)), null, { timeout: 6000 }).then(() => true, () => false);
      if (!fb) bad.push('v3 added word had no voice fallback');
      // v4: this browser has no speech voice, so the word is spelled with the recorded letter names
      const sp = await page.waitForFunction(() => window.__rs.heard().some(x => Array.isArray(x) && ['l_z', 'l_e', 'l_b', 'l_r', 'l_a'].every(i => x.includes(i))), null, { timeout: 6000 }).then(() => true, () => false);
      if (!sp) bad.push('v4 added word with no tablet voice was not spelled with letter clips');
    }
    const before = s.g.parked;
    await tapEl(page, cdp, `#gStage .car[data-word="${s.g.target}"]`);
    await page.waitForFunction(b => { const x = window.__rs.state(); return x.g.parked > b || x.win; }, before, { timeout: 5000 }).catch(() => {});
    await page.waitForFunction(() => { const x = window.__rs.state(); return x.win || !x.g.busy; }, null, { timeout: 12000 }).catch(() => {});
    if ((await st(page)).win) break;
  }
  if (!sawZebra) bad.push('v3 added word never came up in the garage');
  await tapEl(page, cdp, (await st(page)).win ? '#winAgain' : '#gHome').catch(() => {});
  await page.evaluate(() => window.__rs.words()); 
  // settings: read mode switch, remove, reset list
  await page.reload({ waitUntil: 'load' });
  await tapEl(page, cdp, '#gearBtn');
  await page.evaluate(() => { document.querySelector('input[name=rdm][value=on]').click(); });
  await tapEl(page, cdp, '#setClose');
  if (!(await page.evaluate(() => window.__rs.home())).includes('cardRead')) bad.push('v3 grown-up "always on" did not show read card');
  await tapEl(page, cdp, '#gearBtn');
  await page.evaluate(() => { document.querySelector('input[name=rdm][value=off]').click(); });
  await tapEl(page, cdp, '#setClose');
  if ((await page.evaluate(() => window.__rs.home())).includes('cardRead')) bad.push('v3 read "off" still shows the card');
  await tapEl(page, cdp, '#gearBtn');
  await tapEl(page, cdp, '#wList .wrow[data-w="zebra"] .del');
  if (await page.$('#wList .wrow[data-w="zebra"]')) bad.push('v3 added word not removed');
  await tapEl(page, cdp, '#rList'); await tapEl(page, cdp, '#rList');
  if (await page.$$eval('#wList .wrow.off', e => e.length) !== 0) bad.push('v3 reset word list did not turn words on');
  await tapEl(page, cdp, '#rWords'); await tapEl(page, cdp, '#rWords');
  if (Object.keys((await page.evaluate(() => window.__rs.words())).w).length) bad.push('v3 reset sight words kept progress');
  await page.evaluate(() => { document.querySelector('input[name=rdm][value=on]').click(); });
  await tapEl(page, cdp, '#setClose');
  // a whole read-a-sentence round (3 sentences): star + sticker
  const sBefore = (await page.evaluate(() => window.__rs.stickers())).length;
  await tapEl(page, cdp, '#cardRead');
  for (let i = 0; i < 3; i++) { await readOne(page, cdp, 'v3 round ' + (i + 1), bad); await page.waitForTimeout(300); }
  await page.waitForFunction(() => window.__rs.state().win, null, { timeout: 6000 }).catch(() => bad.push('v3 read round did not end with a win'));
  const sx = await st(page);
  if (sx.stars.r !== 1) bad.push('v3 read round star=' + sx.stars.r);
  if ((await page.evaluate(() => window.__rs.stickers())).length !== sBefore + 1 || !await page.$('#winSticker svg')) bad.push('v3 read round sticker missing');
  await page.screenshot({ path: path.join(shotDir, 'read-win-1280x800.png') });
  // the word list is a grown-up tool: not reachable while locked
  await page.waitForTimeout(1300); await tapEl(page, cdp, '#winAgain');
  await tapEl(page, cdp, '#lockHome');
  if (await page.$eval('#gearBtn', e => getComputedStyle(e).display !== 'none')) bad.push('v3 gear (word list) visible while locked');
  const realErrs = errs.filter(e => !/^Ignored attempt to cancel a touch/.test(e));
  if (realErrs.length) bad.push('v3 errors: ' + realErrs.join(' | '));
  if (ext.length) bad.push('v3 outside requests: ' + ext.join(' | '));
  await ctx.close();
}

// v4: grown-up letter switches, Check sounds, the i/j dot, home cards fit, picker fit, speech stops on leaving,
// careful tracing, parked cars kept, sticker pacing, number dots, tap-anywhere pop-up, names with ' - and accents
async function v4Checks(browser, bad) {
  const fs = require('fs');
  const seed = () => { const ws = { intro: 8, w: {} }; ['the', 'a', 'I', 'see', 'go', 'to'].forEach(x => { ws.w[x] = { r: 3, s: 3, m: 1, n: 3 }; }); localStorage.setItem('rs_words', JSON.stringify(ws)); localStorage.setItem('rs_stickers', JSON.stringify(['pickup', 'dump', 'fire'])); };
  // home cards: the key picture fits inside every card at the four reviewed sizes
  for (const [w, h] of [[1280, 800], [800, 1280], [1024, 600], [844, 390]]) {
    const ctx = await browser.newContext(contextOpts(w, h)); const page = await ctx.newPage();
    await page.goto(url, { waitUntil: 'load' }); await page.evaluate(() => localStorage.clear()); await page.evaluate(seed);
    await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(500);
    const fit = await page.evaluate(() => [].slice.call(document.querySelectorAll('#cards .card')).map(c => {
      const sv = c.querySelector(':scope>svg'), vb = sv.viewBox.baseVal, m = sv.getScreenCTM(), r = c.getBoundingClientRect(), b = parseFloat(getComputedStyle(c).borderTopWidth);
      const p = (x, y) => { const q = sv.createSVGPoint(); q.x = x; q.y = y; return q.matrixTransform(m); };
      const a = p(vb.x, vb.y), z = p(vb.x + vb.width, vb.y + vb.height);
      return { id: c.id, ok: a.x >= r.left + b - 1.5 && a.y >= r.top + b - 1.5 && z.x <= r.right - b + 1.5 && z.y <= r.bottom - b + 1.5, par: sv.getAttribute('preserveAspectRatio') };
    }));
    if (fit.length !== 4) bad.push(`v4 ${w}x${h} home cards=${fit.length}`);
    for (const f of fit) if (!f.ok || !/meet/.test(f.par)) bad.push(`v4 ${w}x${h} home card ${f.id} picture cropped (${f.par})`);
    if ((w === 1280 && h === 800) || (w === 800 && h === 1280)) await page.screenshot({ path: path.join(shotDir, `v4-home-${w}x${h}.png`) });
    // letter picker: all 26 fit without scrolling on tablets; phones get tiles at least 64 px
    const cdp = await ctx.newCDPSession(page);
    await tapEl(page, cdp, '#cardTrace'); await page.waitForTimeout(300);
    for (const tab of ['U', 'L']) {
      await tapEl(page, cdp, `.tab[data-tab="${tab}"]`); await page.waitForTimeout(250);
      const g = await page.evaluate(() => { const g = document.getElementById('tgrid'), t = g.querySelector('.tile').getBoundingClientRect(); return { sh: g.scrollHeight, ch: g.clientHeight, tw: t.width, n: g.children.length }; });
      if (g.n !== 26) bad.push(`v4 ${w}x${h} picker ${tab} has ${g.n} tiles`);
      if (w >= 800 && h >= 600 && g.sh > g.ch + 2) bad.push(`v4 ${w}x${h} picker ${tab} needs scrolling (${g.sh}>${g.ch})`);
      if (g.tw < 63) bad.push(`v4 ${w}x${h} picker ${tab} tiles too small (${Math.round(g.tw)})`);
      if (w === 1024 && tab === 'U') await page.screenshot({ path: path.join(shotDir, `v4-picker-${w}x${h}.png`) });
    }
    await tapEl(page, cdp, '.tab[data-tab="N"]'); await page.waitForTimeout(200);
    if (await page.$$eval('.tile[data-ch="1"] .ndots i', e => e.length) !== 1 || await page.$$eval('.tile[data-ch="5"] .ndots i', e => e.length) !== 5) bad.push(`v4 ${w}x${h} number tiles missing counting dots`);
    await ctx.close();
  }
  const ctx = await browser.newContext(contextOpts(1280, 800));
  const page = await ctx.newPage();
  const { errs, ext } = await attach(page, url);
  await page.goto(url, { waitUntil: 'load' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(400);
  const cdp = await ctx.newCDPSession(page);
  const heard = () => page.evaluate(() => window.__rs.heard());
  const lastArr = async () => { const h = await heard(); for (let i = h.length - 1; i >= 0; i--) if (Array.isArray(h[i])) return h[i]; return null; };
  // ---- Check sounds screen and the switches (grown-up settings, unlocked) ----
  await tapEl(page, cdp, '#gearBtn');
  for (const k of ['lsnd', 'lname', 'trace']) if (!await page.$(`#setBody .seg[data-set="${k}"]`)) bad.push(`v4 switch ${k} missing`);
  await tapEl(page, cdp, '#chkBtn'); await page.waitForTimeout(200);
  if (await page.$$eval('#chkGrid .chk', e => e.length) !== 26) bad.push('v4 Check sounds does not list 26 letters');
  await page.$eval('#chkGrid .chk[data-c="a"] button[data-p="l_a"]', e => e.scrollIntoView());
  await tapEl(page, cdp, '#chkGrid .chk[data-c="a"] button[data-p="l_a"]');
  if (JSON.stringify(await lastArr()) !== '["l_a"]') bad.push('v4 Check sounds: Name A did not play l_a');
  await tapEl(page, cdp, '#chkGrid .chk[data-c="b"] button[data-p="ls_b"]');
  if (JSON.stringify(await lastArr()) !== '["ls_b"]') bad.push('v4 Check sounds: Sound B did not play ls_b');
  await page.$eval('#chkBtn', e => e.scrollIntoView());
  await page.screenshot({ path: path.join(shotDir, 'v4-check-sounds-1280x800.png') });
  const dec = await page.evaluate(() => { const ids = []; for (let c = 97; c < 123; c++) { const x = String.fromCharCode(c); ids.push('l_' + x, 'ls_' + x, 'lso_' + x); } return window.__rs.canDecode(ids); });
  if (dec.filter(Boolean).length !== 78) bad.push(`v4 letter clips decode ${dec.filter(Boolean).length}/78`);
  // sounds off -> just the name
  await tapEl(page, cdp, '#setBody .seg[data-set="lsnd"] button[data-v="1"]');
  if ((await page.evaluate(() => JSON.parse(localStorage.getItem('rs_set')))).lsnd !== true) bad.push('v5 letter sounds switch could not be turned on');
  await tapEl(page, cdp, '#setBody .seg[data-set="lsnd"] button[data-v="0"]');
  if ((await page.evaluate(() => JSON.parse(localStorage.getItem('rs_set')))).lsnd !== false) bad.push('v4 letter sounds switch not stored on the tablet');
  await tapEl(page, cdp, '#setBody .seg[data-set="trace"] button[data-v="careful"]');
  const tl = await page.evaluate(() => window.__rs.tol());
  if (Math.abs(tl - 28) > 0.1) bad.push('v4 careful tracing tolerance is ' + tl);
  await tapEl(page, cdp, '#setBody .seg[data-set="trace"] button[data-v="easy"]');
  if (Math.abs(await page.evaluate(() => window.__rs.tol()) - 56) > 0.1) bad.push('v4 easy tracing tolerance wrong');
  await tapEl(page, cdp, '#setClose');
  const traceOne = async (tab, ch) => {
    await tapEl(page, cdp, '#cardTrace'); await tapEl(page, cdp, `.tab[data-tab="${tab}"]`); await tapEl(page, cdp, `.tile[data-ch="${ch}"]`); await page.waitForTimeout(250);
    const ok = await traceCurrent(page, cdp); await page.waitForTimeout(700); const a = await lastArr();
    if ((await st(page)).win) { await page.waitForTimeout(1300); await tapEl(page, cdp, '#winAgain'); }
    await tapEl(page, cdp, '#tBack'); await tapEl(page, cdp, '#pHome'); return { ok, a };
  };
  let r = await traceOne('U', 'A');
  if (!r.ok || JSON.stringify(r.a) !== '["l_a"]') bad.push('v4 sounds off: A should say just its name, heard ' + JSON.stringify(r.a));
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('rs_set') || '{}'); s.lsnd = true; s.lname = false; localStorage.setItem('rs_set', JSON.stringify(s)); });
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(300);
  r = await traceOne('U', 'B');
  if (!r.ok || JSON.stringify(r.a) !== '["lso_b"]') bad.push('v4 names off: B should say just its sound, heard ' + JSON.stringify(r.a));
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('rs_set') || '{}'); s.lsnd = false; s.lname = false; localStorage.setItem('rs_set', JSON.stringify(s)); });
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(300);
  const h0 = (await heard()).length;
  r = await traceOne('U', 'C');
  if (!r.ok || (await heard()).slice(h0).some(x => Array.isArray(x) && x.some(i => /^(l|ls|lso)_/.test(i)))) bad.push('v4 both off: a letter clip still played');
  if ((await page.evaluate(() => window.__rs.stickers())).length !== 1 || (await page.evaluate(() => window.__rs.tcount())) !== 3) bad.push('v4 sticker pacing: 3 traced letters should earn exactly 1 sticker');
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('rs_set') || '{}'); s.lsnd = true; s.lname = true; localStorage.setItem('rs_set', JSON.stringify(s)); });
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(300);
  { // a letter sound marked doubtful by the build check is never played: the name only (names off: nothing but the chime)
    const d = await page.evaluate(() => { const r = window.__rs; r.doubt('ls_b', true); r.doubt('lso_b', true); const a = r.nameSound('b'); const set = JSON.parse(localStorage.getItem('rs_set') || '{}'); r.doubt('ls_b', false); r.doubt('lso_b', false); return { a, set }; });
    if (JSON.stringify(d.a) !== JSON.stringify(['l_b'])) bad.push('v4 doubtful letter sound not replaced by the name: ' + JSON.stringify(d.a));
  }
  // ---- lowercase i and j: the car waits beside the dot, the voice says "Now tap the dot" ----
  for (const ch of ['i', 'j']) {
    await tapEl(page, cdp, '#cardTrace'); await tapEl(page, cdp, '.tab[data-tab="L"]'); await tapEl(page, cdp, `.tile[data-ch="${ch}"]`); await page.waitForTimeout(300);
    const pts = await page.evaluate(() => window.__rs.tracePts());
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: pts[0][0], y: pts[0][1] }] });
    for (const q of pts) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: q[0], y: q[1] }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(400);
    const dp = await page.evaluate(() => window.__rs.dotPos());
    if (!dp) { bad.push(`v4 ${ch}: no dot step after the stem`); continue; }
    if (Math.hypot(dp.car[0] - dp.x, dp.car[1] - dp.y) < 30) bad.push(`v4 ${ch}: car parked on the dot`);
    if (!await page.$('#tSvg .dotgo')) bad.push(`v4 ${ch}: dot not drawn as a road with a green dot`);
    if (!(await heard()).some(x => Array.isArray(x) && x[0] === 'p_tapdot')) bad.push(`v4 ${ch}: "Now tap the dot" not said`);
    if (ch === 'i') await page.screenshot({ path: path.join(shotDir, 'v4-i-dot-1280x800.png') });
    await tapAt(page, cdp, dp.x, dp.y); await page.waitForTimeout(600);
    if (!(await st(page)).t.done) bad.push(`v4 ${ch}: tapping the dot did not finish`);
    if ((await st(page)).win) { await page.waitForTimeout(1300); await tapEl(page, cdp, '#winAgain'); }
    await tapEl(page, cdp, '#tBack'); await tapEl(page, cdp, '#pHome');
  }
  // ---- speech stops when the screen changes (a wrong car, then straight home) ----
  await tapEl(page, cdp, '#cardGarage');
  await page.waitForFunction(() => window.__rs.state().g.target, null, { timeout: 6000 }).catch(() => {});
  let s = await st(page);
  await tapEl(page, cdp, `#gStage .car[data-word="${s.g.choices.find(x => x !== s.g.target)}"]`);
  await page.waitForTimeout(200);
  await tapEl(page, cdp, '#gHome');
  const hLeave = (await heard()).length;
  await page.waitForTimeout(300);
  if (await page.evaluate(() => window.__rs.playing())) bad.push('v4 voice still playing after leaving the garage');
  await page.waitForTimeout(2600);
  const after = (await heard()).slice(hLeave);
  if (after.some(x => Array.isArray(x) && x.some(i => /^(p_tryagain|p_which|w_)/.test(i)))) bad.push('v4 garage kept talking after going home: ' + JSON.stringify(after));
  // ---- parked cars stay for the session when leaving mid-round ----
  await tapEl(page, cdp, '#cardGarage');
  await page.waitForFunction(() => window.__rs.state().g.target, null, { timeout: 6000 }).catch(() => {});
  for (let k = 0; k < 2; k++) {
    s = await st(page); const b = s.g.parked;
    await tapEl(page, cdp, `#gStage .car[data-word="${s.g.target}"]`);
    await page.waitForFunction(b => window.__rs.state().g.parked > b, b, { timeout: 5000 }).catch(() => {});
    if (k === 0) {
      // the picture pop-up closes with a tap anywhere (here: the screen corner, outside the card)
      const op = await page.waitForFunction(() => window.__rs.pop().open, null, { timeout: 4000 }).then(() => true, () => false);
      if (op) { await tapAt(page, cdp, 8, 790); await page.waitForTimeout(250); if ((await page.evaluate(() => window.__rs.pop())).open) bad.push('v4 pop-up did not close with a tap outside the card'); }
    }
    await page.waitForFunction(() => !window.__rs.state().g.busy, null, { timeout: 9000 }).catch(() => {});
  }
  await tapEl(page, cdp, '#gHome'); await tapEl(page, cdp, '#cardGarage'); await page.waitForTimeout(300);
  if (await page.evaluate(() => window.__rs.parked()) !== 2) bad.push('v4 parked cars not kept after leaving mid-round: ' + await page.evaluate(() => window.__rs.parked()));
  await tapEl(page, cdp, '#gHome');
  // ---- "The dog is in the car" picture ----
  await page.evaluate(() => window.__rs.showPop('in')); await page.waitForTimeout(700);
  await page.screenshot({ path: path.join(shotDir, 'v4-dog-in-car-1280x800.png') });
  if (!await page.$('#popPic clipPath')) bad.push('v4 dog-in-car picture missing');
  await tapAt(page, cdp, 640, 400); await page.waitForTimeout(200);
  await page.evaluate(() => window.__rs.showPop('one')); await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(shotDir, 'v4-one-sun-1280x800.png') });
  await tapAt(page, cdp, 640, 400); await page.waitForTimeout(200);
  // ---- names keep ' - and accents on screen; tracing uses only the letters ----
  await tapEl(page, cdp, '#gearBtn');
  await page.fill('#nFirst', 'José'); await page.fill('#nLast', "O'Brien-Lee");
  await tapEl(page, cdp, '#nSave');
  const nm = await page.evaluate(() => JSON.parse(localStorage.getItem('rs_name')));
  if (nm.first !== 'José' || nm.last !== "O'Brien-Lee") bad.push('v4 name lost accents/apostrophe/hyphen: ' + JSON.stringify(nm));
  await tapEl(page, cdp, '#setClose');
  await tapEl(page, cdp, '#cardTrace'); await tapEl(page, cdp, '.tab[data-tab="name"]');
  await tapEl(page, cdp, '.tile[data-name="last"]'); await page.waitForTimeout(300);
  s = await st(page);
  if (!s.t || s.t.len !== 9 || s.t.ch !== 'O') bad.push(`v4 name O'Brien-Lee should trace 9 letters starting O (len ${s.t && s.t.len})`);
  if (await page.$$eval('#nameStrip polyline', e => e.length) < 12) bad.push('v4 name strip missing marks');
  await page.screenshot({ path: path.join(shotDir, 'v4-name-marks-1280x800.png') });
  await tapEl(page, cdp, '#tBack'); await tapEl(page, cdp, '.tile[data-name="first"]'); await page.waitForTimeout(300);
  s = await st(page);
  if (!s.t || s.t.len !== 4 || s.t.ch !== 'J') bad.push('v4 name José should trace J o s e');
  await tapEl(page, cdp, '#tBack'); await tapEl(page, cdp, '#pHome');
  const realErrs = errs.filter(e => !/^Ignored attempt to cancel a touch/.test(e));
  if (realErrs.length) bad.push('v4 errors: ' + realErrs.join(' | '));
  if (ext.length) bad.push('v4 outside requests: ' + ext.join(' | '));
  await ctx.close();
}

/* v5: letter sounds off by default (also migrated for a v4 profile), and the grown-up voice recorder (fake microphone) */
async function v5Checks(bad) {
  const { chromium } = loadPlaywright();
  const browser = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
  const mk = async (w, h, init) => { const ctx = await browser.newContext(contextOpts(w, h)); await ctx.grantPermissions(['microphone']).catch(() => {}); if (init) await ctx.addInitScript(init); const page = await ctx.newPage(); const a = await attach(page, url); await page.goto(url, { waitUntil: 'load' }); return { ctx, page, a, cdp: await ctx.newCDPSession(page) }; };
  const scr = async (page, sel) => { await page.$eval(sel, e => e.scrollIntoView({ block: 'center' })); await page.waitForTimeout(60); };
  const tp = async (m, sel) => { await scr(m.page, sel); await tapEl(m.page, m.cdp, sel); };
  const rec = page => page.evaluate(() => window.__rs.rec());
  const waitRec = (page, id, has = true) => page.waitForFunction(([i, h]) => window.__rs.rec().ids.includes(i) === h && !window.__rs.rec().on, [id, has], { timeout: 9000 }).then(() => true, () => false);
  const lastArr = page => page.evaluate(() => { const h = window.__rs.heard(); for (let i = h.length - 1; i >= 0; i--) if (Array.isArray(h[i])) return h[i]; return null; });
  const openRec = async m => { await tp(m, '#gearBtn'); await tp(m, '#recBtn'); await m.page.waitForSelector('#recGrid'); };

  // ---- default off, and the one-time migration of a v4 profile ----
  { const m = await mk(1280, 800);
    await m.page.evaluate(() => localStorage.clear()); await m.page.reload({ waitUntil: 'load' }); await m.page.waitForTimeout(300);
    let s = await m.page.evaluate(() => window.__rs.set());
    if (s.lsnd !== false || s.lname !== true) bad.push('v5 fresh install: letter sounds should be off and names on: ' + JSON.stringify(s));
    await m.page.evaluate(() => localStorage.setItem('rs_set', JSON.stringify({ read: 'auto', lsnd: true, lname: true, trace: 'easy' }))); // what a tablet running v4 has
    await m.page.reload({ waitUntil: 'load' }); await m.page.waitForTimeout(300);
    s = await m.page.evaluate(() => window.__rs.set());
    if (s.lsnd !== false || s.lname !== true || s.v5 !== 1) bad.push('v5 v4 profile was not migrated to sounds off: ' + JSON.stringify(s));
    if (JSON.stringify(await m.page.evaluate(() => window.__rs.nameSound('b'))) !== '["l_b"]') bad.push('v5 default letter plays more than its name');
    await tp(m, '#gearBtn'); await tp(m, '#setBody .seg[data-set="lsnd"] button[data-v="1"]'); await tp(m, '#setClose');
    await m.page.reload({ waitUntil: 'load' }); await m.page.waitForTimeout(300);
    s = await m.page.evaluate(() => window.__rs.set());
    if (s.lsnd !== true) bad.push('v5 a grown-up turning sounds back on was undone by the migration on the next load');
    if (JSON.stringify(await m.page.evaluate(() => window.__rs.nameSound('b'))) !== '["ls_b"]') bad.push('v5 sounds on: letter should play the built-in sound clip');
    await m.ctx.close(); }

  // ---- the recorder ----
  const m = await mk(1280, 800); const { page, a } = m;
  await page.evaluate(() => localStorage.clear()); await page.evaluate(() => indexedDB.deleteDatabase('rs_rec')); await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(400);
  await tp(m, '#gearBtn');
  if (!await page.$('#recBtn')) bad.push('v5 settings has no "Record your own voice" button');
  await tp(m, '#recBtn'); await page.waitForTimeout(200);
  if (await page.$$eval('#recGrid .rtile', e => e.length) !== 26) bad.push('v5 recorder grid does not show 26 letters');
  if (await page.$$eval('#recEd .rrow', e => e.length) !== 2) bad.push('v5 letter editor should have a Sound row and a Name row');
  if (await page.$$eval('#recEd button:disabled', e => e.length) !== 4) bad.push('v5 nothing recorded yet: Play and Delete should be disabled');
  // record the sound of A: tap Record, a red indicator shows, tap Stop
  await tp(m, '#recEd .rrow[data-id="rs_a"] button[data-a="rec"]'); await page.waitForTimeout(700);
  if (!(await rec(page)).on || !await page.$('#recEd .rrow.live .reddot')) bad.push('v5 no red recording indicator while recording');
  if (!/Stop/.test(await page.$eval('#recEd .rrow[data-id="rs_a"] button[data-a="rec"]', e => e.textContent))) bad.push('v5 Record button did not turn into Stop');
  if (await page.$eval('#recEd .rrow[data-id="l_a"] button[data-a="rec"]', e => !e.disabled)) bad.push('v5 the other row can start a second recording');
  await page.screenshot({ path: path.join(shotDir, 'v5-recorder-recording-1280x800.png') });
  await tp(m, '#recEd .rrow[data-id="rs_a"] button[data-a="rec"]');
  if (!await waitRec(page, 'rs_a')) bad.push('v5 recording A sound was not saved');
  let r = await rec(page);
  if (!r.dec.includes('rs_a')) bad.push('v5 recording was not decoded/trimmed');
  if (!/^audio\/(webm|ogg|mp4)/.test(r.types[0] || '')) bad.push('v5 recording type was ' + r.types[0]);
  const dur = await page.evaluate(() => new Promise(ok => window.__rs.canDecode(['rs_a']).then(() => ok(1))));
  if (!dur) bad.push('v5 recording does not decode');
  if (await page.$$eval('#recGrid .rtile[data-k="a"] .d1', e => e.length) !== 1) bad.push('v5 no dot on the letter tile after recording its sound');
  // play it
  await tp(m, '#recEd .rrow[data-id="rs_a"] button[data-a="play"]'); await page.waitForTimeout(250);
  if (JSON.stringify(await lastArr(page)) !== '["rs_a"]') bad.push('v5 Play did not play the recording: ' + JSON.stringify(await lastArr(page)));
  if (!await page.evaluate(() => window.__rs.playing())) bad.push('v5 recording is not audibly playing (no audio source)');
  // 4-second cap: start the name recording and never stop it
  await tp(m, '#recEd .rrow[data-id="l_a"] button[data-a="rec"]');
  const t0 = Date.now(); const capped = await page.waitForFunction(() => !window.__rs.rec().on, null, { timeout: 7000 }).then(() => true, () => false);
  const took = Date.now() - t0;
  if (!capped || took < 3000 || took > 5500) bad.push(`v5 4-second cap: stopped after ${took} ms (capped=${capped})`);
  if (!await waitRec(page, 'l_a')) bad.push('v5 capped name recording was not saved');
  if (await page.$$eval('#recGrid .rtile[data-k="a"] i', e => e.length) !== 2) bad.push('v5 tile A should show a sound dot and a name dot');
  // add a word with no built-in voice, then record it
  await tp(m, '#recBack'); await page.fill('#wNew', 'zap'); await tp(m, '#wAddBtn'); await tp(m, '#recBtn');
  await tp(m, '#recTabs button[data-t="W"]'); await page.waitForSelector('#recGrid.words');
  if (await page.$$eval('#recGrid .rchip', e => e.length) !== 41) bad.push('v5 word recorder does not list all 40 words plus the added one');
  await tp(m, '#recGrid .rchip[data-k="zap"]'); await tp(m, '#recEd .rrow[data-id="w_zap"] button[data-a="rec"]'); await page.waitForTimeout(600); await tp(m, '#recEd .rrow[data-id="w_zap"] button[data-a="rec"]');
  if (!await waitRec(page, 'w_zap')) bad.push('v5 recording an added word failed');
  await page.screenshot({ path: path.join(shotDir, 'v5-recorder-words-1280x800.png') });
  await tp(m, '#recTabs button[data-t="L"]'); await page.waitForTimeout(150);
  await tp(m, '#recGrid .rtile[data-k="c"]'); await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(shotDir, 'v5-recorder-letters-1280x800.png') });
  // check sounds plays the recording
  await tp(m, '#recBack'); await tp(m, '#chkBtn'); await page.waitForTimeout(200);
  if (!/\u2605/.test(await page.$eval('#chkGrid .chk[data-c="a"] button.snd2', e => e.textContent))) bad.push('v5 Check sounds does not mark the recorded sound');
  await tp(m, '#chkGrid .chk[data-c="a"] button.snd2'); await page.waitForTimeout(150);
  if (JSON.stringify(await lastArr(page)) !== '["rs_a"]') bad.push('v5 Check sounds did not play the recording');
  await tp(m, '#setClose');
  // it survives a reload, and is used when tracing even though built-in sounds are off
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(500); await page.evaluate(() => window.__rs.recReady());
  r = await rec(page);
  if (!['l_a', 'rs_a', 'w_zap'].every(i => r.ids.includes(i))) bad.push('v5 recordings did not survive a reload: ' + r.ids.join(','));
  if (JSON.stringify(await page.evaluate(() => window.__rs.nameSound('a'))) !== '["l_a","rs_a"]') bad.push('v5 a recorded sound should play after the name even with built-in sounds off');
  await tp(m, '#cardTrace'); await tp(m, '.tab[data-tab="U"]'); await tp(m, '.tile[data-ch="A"]'); await page.waitForTimeout(300);
  await traceCurrent(page, m.cdp); await page.waitForTimeout(900);
  { const hd = await page.evaluate(() => window.__rs.heard()); if (!hd.some(x => Array.isArray(x) && x.length === 2 && x[0] === 'l_a' && x[1] === 'rs_a')) bad.push('v5 tracing A did not play the name then the recording'); }
  const can = await page.evaluate(() => window.__rs.canDecode(['l_a', 'rs_a', 'w_zap']));
  if (!can.every(Boolean)) bad.push('v5 recordings do not decode after reload: ' + can);
  await page.waitForTimeout(1200); await tapEl(page, m.cdp, '#winNext').catch(() => {}); await page.waitForTimeout(300);
  // an added word with no tablet voice plays the recording instead of spelling
  await page.evaluate(() => window.__rs.setVoices(() => []));
  const how = await page.evaluate(() => { const r = window.__rs.sayWord('zap'); return r; });
  if (how !== 'clip') bad.push('v5 added word with a recording was ' + how + ', expected the recording');
  if (JSON.stringify(await lastArr(page)) !== '["w_zap"]') bad.push('v5 sayWord(zap) heard ' + JSON.stringify(await lastArr(page)));
  // mute still mutes recordings
  await page.evaluate(() => window.__rs.nameSound('a'));
  if (await page.evaluate(() => window.__rs.soundOn())) { /* already on */ }
  await page.goto(url, { waitUntil: 'load' }); await page.waitForTimeout(300);
  await tp(m, '#sndHome'); await page.waitForTimeout(100);
  if (await page.evaluate(() => window.__rs.soundOn())) bad.push('v5 mute button did not mute');
  await page.evaluate(() => window.__rs.sayWord('zap')); await page.waitForTimeout(300);
  if (await page.evaluate(() => window.__rs.playing())) bad.push('v5 a recording played while muted');
  await tp(m, '#sndHome');
  // offline: the recordings are on the tablet
  await page.waitForTimeout(2500); await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(500);
  await m.ctx.setOffline(true); await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(600); await page.evaluate(() => window.__rs.recReady());
  if (!(await rec(page)).ids.includes('rs_a')) bad.push('v5 recordings missing when offline');
  await m.ctx.setOffline(false);
  // delete one, then delete all (two taps)
  await openRec(m); await tp(m, '#recEd .rrow[data-id="rs_a"] button[data-a="del"]');
  if (!await waitRec(page, 'rs_a', false)) bad.push('v5 delete did not remove the recording');
  if (await page.$$eval('#recGrid .rtile[data-k="a"] .d1', e => e.length) !== 0) bad.push('v5 dot still shown after delete');
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(400); await page.evaluate(() => window.__rs.recReady());
  if ((await rec(page)).ids.includes('rs_a')) bad.push('v5 a deleted recording came back after reload');
  await openRec(m); await tp(m, '#recAll'); await page.waitForTimeout(100);
  if ((await rec(page)).ids.length === 0) bad.push('v5 Delete all worked on the first tap (needs two)');
  await tp(m, '#recAll'); await page.waitForTimeout(500);
  if ((await rec(page)).ids.length !== 0) bad.push('v5 Delete all left recordings: ' + (await rec(page)).ids.join(','));
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(300); await page.evaluate(() => window.__rs.recReady());
  if ((await rec(page)).ids.length !== 0) bad.push('v5 Delete all came back after reload');
  // locked: no way in
  await page.evaluate(() => window.__rs.isLocked());
  const errs = a.errs.filter(e => !/^Ignored attempt to cancel a touch/.test(e));
  if (errs.length) bad.push('v5 errors: ' + errs.join(' | '));
  if (a.ext.length) bad.push('v5 outside requests: ' + a.ext.join(' | '));
  await m.ctx.close();

  // ---- microphone blocked: a picture and one line for the grown-up ----
  { const d = await mk(1280, 800, () => { navigator.mediaDevices.getUserMedia = () => Promise.reject(Object.assign(new Error('denied'), { name: 'NotAllowedError' })); });
    await d.page.evaluate(() => localStorage.clear()); await d.page.reload({ waitUntil: 'load' }); await d.page.waitForTimeout(300);
    await openRec(d); await tp(d, '#recEd .rrow[data-id="rs_a"] button[data-a="rec"]'); await d.page.waitForTimeout(300);
    const box = await d.page.$eval('#recMsg', e => ({ vis: getComputedStyle(e).display !== 'none', svg: !!e.querySelector('svg'), t: e.textContent }));
    if (!box.vis || !box.svg || !/blocked/i.test(box.t) || !/Site settings/.test(box.t)) bad.push('v5 mic denied message missing: ' + JSON.stringify(box));
    if ((await rec(d.page)).on) bad.push('v5 recording state stuck after mic denied');
    await d.page.screenshot({ path: path.join(shotDir, 'v5-recorder-mic-blocked-1280x800.png') });
    await d.ctx.close(); }

  // ---- no MediaRecorder: WebAudio PCM saved as WAV ----
  { const d = await mk(1280, 800, () => { window.__rsNoMR = true; });
    await d.page.evaluate(() => localStorage.clear()); await d.page.reload({ waitUntil: 'load' }); await d.page.waitForTimeout(300);
    await openRec(d); await tp(d, '#recEd .rrow[data-id="rs_b"] button[data-a="rec"]').catch(() => {});
    await tp(d, '#recGrid .rtile[data-k="b"]'); await tp(d, '#recEd .rrow[data-id="rs_b"] button[data-a="rec"]'); await d.page.waitForTimeout(900); await tp(d, '#recEd .rrow[data-id="rs_b"] button[data-a="rec"]');
    if (!await waitRec(d.page, 'rs_b')) bad.push('v5 WAV fallback recording was not saved');
    else { const x = await rec(d.page); if (x.types[0] !== 'audio/wav') bad.push('v5 fallback type ' + x.types[0]); if (!x.dec.includes('rs_b')) bad.push('v5 WAV recording did not decode'); }
    await d.ctx.close(); }

  // ---- narrow tablet look ----
  { const d = await mk(800, 1280); await d.page.evaluate(() => localStorage.clear()); await d.page.reload({ waitUntil: 'load' }); await d.page.waitForTimeout(300);
    await openRec(d); await tp(d, '#recGrid .rtile[data-k="m"]');
    await tp(d, '#recEd .rrow[data-id="rs_m"] button[data-a="rec"]'); await d.page.waitForTimeout(600); await tp(d, '#recEd .rrow[data-id="rs_m"] button[data-a="rec"]'); await waitRec(d.page, 'rs_m');
    await d.page.$eval('#setBody', e => { e.scrollTop = 0; }); await d.page.waitForTimeout(150);
    await d.page.screenshot({ path: path.join(shotDir, 'v5-recorder-800x1280.png') });
    const big = await d.page.$$eval('#recEd .rb', e => e.map(b => { const r = b.getBoundingClientRect(); return Math.min(r.width, r.height); }));
    if (big.some(v => v < 60)) bad.push('v5 recorder buttons too small: ' + big.join(','));
    await d.ctx.close(); }
  await browser.close();
}

async function offlineCheck(browser, bad) {
  const ctx = await browser.newContext(contextOpts(1280, 800));
  const page = await ctx.newPage();
  const { errs, ext } = await attach(page, url);
  await page.goto(url, { waitUntil: 'load' });
  try { await page.evaluate(() => navigator.serviceWorker.ready.then(() => true)); } catch (e) {}
  await page.waitForTimeout(2500);
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(800);
  await ctx.setOffline(true);
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(800);
  if (!await page.evaluate(() => !!(window.KidsKit && KidsKit.lock))) bad.push('offline: KidsKit.lock missing');
  if (await page.$$eval('.card', e => e.length) !== 2) bad.push('offline: home missing');
  const audio = await page.evaluate(() => {
    const ids = ['w_the', 'w_said', 'l_q', 'n_9', 'p_which', 'p_roundwin', 's_the', 'ls_b', 'nw_truck', 'p_sticker'];
    return ids.filter(id => window.RS_VOICE && (window.RS_VOICE[id] || '').length > 600).length + '/' + ids.length;
  });
  if (audio !== '10/10') bad.push('offline audio ' + audio);
  const cdp = await ctx.newCDPSession(page);
  await tapEl(page, cdp, '#cardGarage');
  await page.waitForTimeout(1500);
  const s = await st(page);
  if (s.screen !== 'garage' || !s.g.target) bad.push('offline garage did not start');
  const dec = await page.evaluate(() => window.__rs.clips());
  if (dec.coreDecoded < dec.core * 0.9) bad.push(`offline clips decoded ${dec.coreDecoded}/${dec.core}`);
  if (errs.length) bad.push('offline errors: ' + errs.join(' | '));
  if (ext.length) bad.push('offline outside requests: ' + ext.join(' | '));
  await ctx.close();
}

(async () => {
  const { chromium } = loadPlaywright();
  ensureDir(shotDir);
  const browser = await chromium.launch();
  console.log(`TEST road-school ${mode} ${url}`);
  const bad = [];
  if (process.env.RS_ONLY === 'v5') { await v5Checks(bad); await browser.close(); fail(bad); console.log('PASS road-school v5 only'); return; }
  for (const [w, h] of (mode === 'full' ? ALL : SMOKE)) {
    try { await runViewport(browser, w, h, bad); } catch (e) { bad.push(`${w}x${h} crashed: ${String(e && e.stack || e).split("\n").filter(l => l.includes("run.js")).concat([String(e.message)]).join(" ")}`); }
  }
  await offlineCheck(browser, bad);
  await wrongBounceCheck(browser, bad);
  await v3Checks(browser, bad);
  await v4Checks(browser, bad);
  await v5Checks(bad);
  await cacheScopeCheck(browser, bad);
  await browser.close();
  fail(bad);
  console.log(`PASS road-school ${mode}`);
})().catch(e => { console.log('FAIL', e && e.stack || e); process.exit(1); });
