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
  if (!(await page.evaluate(() => window.__rs.heard())).some(x => Array.isArray(x) && x[0] === 'l_a' && x[1] === 'ls_a')) bad.push(`${tag} finished A did not say its name and sound`);
  if ((await page.evaluate(() => window.__rs.stickers())).length !== 2) bad.push(`${tag} finished letter did not earn a sticker`);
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
    for (const c of L) if (!hd.some(x => Array.isArray(x) && x.includes('ls_' + c))) bad.push(`${tag} name letter ${c} did not say its sound`); }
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
  for (const [w, h] of (mode === 'full' ? ALL : SMOKE)) {
    try { await runViewport(browser, w, h, bad); } catch (e) { bad.push(`${w}x${h} crashed: ${String(e && e.stack || e).split("\n").filter(l => l.includes("run.js")).concat([String(e.message)]).join(" ")}`); }
  }
  await offlineCheck(browser, bad);
  await wrongBounceCheck(browser, bad);
  await v3Checks(browser, bad);
  await cacheScopeCheck(browser, bad);
  await browser.close();
  fail(bad);
  console.log(`PASS road-school ${mode}`);
})().catch(e => { console.log('FAIL', e && e.stack || e); process.exit(1); });
