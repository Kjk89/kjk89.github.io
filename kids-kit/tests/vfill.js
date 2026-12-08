'use strict';
/* Vehicle scenes fill the screen (Vehicle Play, vehicles mode).
   - Short landscape screens (height <= 620): scene area >= 85% of the screen height, thumbnail row hidden, brought back
     by the scenes button (auto-hides, or hides after a pick), big arrows switch scenes, corner buttons sit on screen.
   - Portrait and tablet landscape: thumbnail row visible below the scene, scene never smaller than before.
   - Everywhere: every scene tappable is on screen and not covered by a button, and real touches still land after
     resizing / rotating. Screenshots per size. */
const path = require('path');
const { contextOpts, attach, tapEl, tapAt, ensureDir } = require('./lib');

const SHORT = [[844, 390], [740, 360], [932, 430], [1024, 552]];
const PORTRAIT = [[800, 1280], [600, 1024], [390, 844], [360, 740]];
const LAND = [[1280, 800], [1024, 600]];
const SHOT_SIZES = new Set(['844x390', '740x360', '800x1280', '390x844', '1280x800']);

async function measure(page) {
  return page.evaluate(() => {
    const vw = innerWidth, vh = innerHeight;
    const box = s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return { x: r.x, y: r.y, r: r.right, b: r.bottom, w: r.width, h: r.height, shown: cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 && r.height > 0 }; };
    const st = box('#stage');
    const k = Math.min(st.w / 1600, st.h / 900);
    const covered = [], off = [];
    document.querySelectorAll('#stage svg [data-act]').forEach(el => {
      const bb = el.getBoundingClientRect();
      if (bb.width < 2 || bb.height < 2) return;
      const cx = bb.x + bb.width / 2, cy = bb.y + bb.height / 2;
      const name = el.getAttribute('data-act');
      if (cx < 0 || cy < 0 || cx > vw || cy > vh) { off.push(name); return; }
      const t = document.elementFromPoint(cx, cy);
      if (t && !t.closest('#stage')) covered.push(name + ' under ' + (t.id || t.className || t.tagName));
    });
    return {
      vw, vh, stage: st, sceneW: 1600 * k, sceneH: 900 * k, covered, off,
      thumbs: box('#thumbs'), nav: box('#nav'), scenesBtn: box('#sceneBtn'), prev: box('#prevBtn'), next: box('#nextBtn'),
      home: box('#homeBtn'), snd: box('#sndPlay'), lock: box('#lockPlay'), idx: window.__mason.state().idx
    };
  });
}
const inView = (b, vw, vh) => b && b.x >= -1 && b.y >= -1 && b.r <= vw + 1 && b.b <= vh + 1;

async function checkSize(page, cdp, w, h, mode, bad, shotDir) {
  const tag = `fill-${w}x${h}`;
  const short = h <= 620 && w > h;
  const portrait = h > w;
  const ids = mode === 'full' ? [0, 1, 2, 3, 4] : [0, 3];
  for (const i of ids) {
    await page.evaluate(i => { window.__mason.setNight(false); window.__mason.go(i); }, i);
    await page.waitForTimeout(250);
    const m = await measure(page);
    const id = await page.evaluate(() => window.__mason.state().id);
    if (m.covered.length) bad.push(`${tag} ${id}: tappables under a button: ${m.covered.join(', ')}`);
    if (m.off.length) bad.push(`${tag} ${id}: tappables off screen: ${m.off.join(', ')}`);
    for (const [n, b] of [['previous arrow', m.prev], ['next arrow', m.next], ['home', m.home], ['sound', m.snd], ['lock', m.lock]]) {
      if (!b || !b.shown) bad.push(`${tag} ${n} not shown`);
      else if (!inView(b, m.vw, m.vh)) bad.push(`${tag} ${n} off screen`);
      else if (b.w < 44 || b.h < 44) bad.push(`${tag} ${n} too small ${Math.round(b.w)}x${Math.round(b.h)}`);
    }
    if (short) {
      if (m.stage.h < m.vh * 0.85) bad.push(`${tag} ${id}: scene area is ${Math.round(100 * m.stage.h / m.vh)}% of the height (want >= 85%)`);
      if (m.sceneH < m.vh * 0.85) bad.push(`${tag} ${id}: drawn scene is ${Math.round(100 * m.sceneH / m.vh)}% of the height`);
      if (m.thumbs && m.thumbs.shown) bad.push(`${tag} thumbnail row not hidden`);
      if (!m.scenesBtn || !m.scenesBtn.shown) bad.push(`${tag} scenes button not shown`);
    } else {
      if (!m.thumbs || !m.thumbs.shown) bad.push(`${tag} thumbnail row hidden`);
      if (m.scenesBtn && m.scenesBtn.shown) bad.push(`${tag} scenes button shown on a big screen`);
      if (portrait && m.sceneW < m.vw * 0.97) bad.push(`${tag} scene only ${Math.round(100 * m.sceneW / m.vw)}% of the width`);
      if (!portrait && m.sceneH < (m.vh - 92 - 120) * 0.97) bad.push(`${tag} scene shrank to ${Math.round(m.sceneH)}px tall`);
    }
  }
  // Arrows switch scenes (real touches), wrapping around.
  await page.evaluate(() => window.__mason.go(0));
  await page.waitForTimeout(200);
  await tapEl(page, cdp, '#nextBtn');
  let id = await page.evaluate(() => window.__mason.state().id);
  if (id !== 'ambulance') bad.push(`${tag} next arrow went to ${id}`);
  await tapEl(page, cdp, '#prevBtn');
  id = await page.evaluate(() => window.__mason.state().id);
  if (id !== 'fire') bad.push(`${tag} previous arrow went to ${id}`);
  await tapEl(page, cdp, '#prevBtn');
  id = await page.evaluate(() => window.__mason.state().id);
  if (id !== 'garbage') bad.push(`${tag} previous arrow did not wrap (${id})`);
  await tapEl(page, cdp, '#nextBtn');

  if (short) {
    // Bring the thumbnail row back, pick a scene, row hides.
    await tapEl(page, cdp, '#sceneBtn');
    let m = await measure(page);
    if (!m.thumbs.shown) bad.push(`${tag} scenes button did not bring the thumbnails back`);
    else if (!inView(m.thumbs, m.vw, m.vh)) bad.push(`${tag} thumbnail overlay runs off screen`);
    // The scene must stay visible behind the overlay: the row's holder paints nothing over it, and the sky pixel is still sky.
    const bg = await page.evaluate(() => getComputedStyle(document.querySelector('#nav')).backgroundColor);
    if (!/rgba\(0, 0, 0, 0\)|transparent/.test(bg)) bad.push(`${tag} thumbnail overlay holder paints over the scene (${bg})`);
    const sky = await page.evaluate(async () => { const r = document.querySelector('#stage svg').getBoundingClientRect(); return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + 6) }; });
    const shot = await page.screenshot({ clip: { x: sky.x, y: sky.y, width: 1, height: 1 } });
    const px = await page.evaluate(async b64 => { const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode(); const c = document.createElement('canvas'); c.width = c.height = 1; const x = c.getContext('2d'); x.drawImage(im, 0, 0); return Array.from(x.getImageData(0, 0, 1, 1).data); }, shot.toString('base64'));
    if (Math.abs(px[0] - 129) + Math.abs(px[1] - 212) + Math.abs(px[2] - 250) > 12) bad.push(`${tag} scene hidden behind the thumbnail row (top pixel ${px.slice(0, 3)})`);
    if (shotDir && SHOT_SIZES.has(`${w}x${h}`)) await page.screenshot({ path: path.join(shotDir, `${tag}-thumbs.png`) }).catch(() => {});
    const thumbs = await page.$$('#thumbs .thumb');
    if (thumbs.length !== 5) bad.push(`${tag} ${thumbs.length} thumbnails`);
    else {
      await tapEl(page, cdp, thumbs[2]);
      id = await page.evaluate(() => window.__mason.state().id);
      if (id !== 'police') bad.push(`${tag} thumbnail pick went to ${id}`);
      m = await measure(page);
      if (m.thumbs.shown) bad.push(`${tag} thumbnail row stayed open after a pick`);
    }
    // Scenes button toggles; row hides by itself after a few seconds.
    await tapEl(page, cdp, '#sceneBtn');
    m = await measure(page);
    if (!m.thumbs.shown) bad.push(`${tag} second scenes tap did not open`);
    await tapEl(page, cdp, '#sceneBtn');
    m = await measure(page);
    if (m.thumbs.shown) bad.push(`${tag} scenes button did not close the row`);
    if (w === 844) {
      await tapEl(page, cdp, '#sceneBtn');
      await page.waitForTimeout(5600);
      m = await measure(page);
      if (m.thumbs.shown) bad.push(`${tag} thumbnail row did not hide by itself`);
    }
  }
  if (shotDir && SHOT_SIZES.has(`${w}x${h}`)) {
    await page.evaluate(() => { window.__mason.setNight(false); window.__mason.go(3); });
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(shotDir, `${tag}.png`) }).catch(() => {});
  }
}

// Real touch on a scene object still works after the screen changes shape.
async function tapSun(page, cdp, tag, bad) {
  await page.evaluate(() => { window.__mason.setNight(false); window.__mason.go(0); });
  await page.waitForTimeout(350);
  const n0 = await page.evaluate(() => window.__mason.state().night);
  const pt = await page.evaluate(() => { const b = document.querySelector('#stage svg [data-act="sun"]').getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; });
  await tapAt(page, cdp, pt.x, pt.y);
  const n1 = await page.evaluate(() => window.__mason.state().night);
  if (n1 === n0) bad.push(`${tag} touch on the sun did not register`);
  await page.evaluate(() => window.__mason.setNight(false));
}

async function run(browser, url, mode, shotDir, bad) {
  const vurl = url + 'vehicles/';
  if (shotDir) ensureDir(shotDir);
  const sizes = mode === 'smoke' ? [[844, 390], [800, 1280], [1280, 800]] : [...SHORT, ...PORTRAIT, ...LAND];
  for (const [w, h] of sizes) {
    const ctx = await browser.newContext(contextOpts(w, h));
    const page = await ctx.newPage();
    const { errs, ext } = await attach(page, vurl);
    await page.goto(vurl, { waitUntil: 'load' });
    await page.waitForTimeout(500);
    const cdp = await ctx.newCDPSession(page);
    await page.evaluate(() => window.__mason.go(0));
    await checkSize(page, cdp, w, h, mode, bad, shotDir);
    if (errs.length) bad.push(`fill-${w}x${h} errors: ${errs.join(' | ')}`);
    if (ext.length) bad.push(`fill-${w}x${h} outside requests: ${ext.join(' | ')}`);
    await ctx.close();
  }
  // Rotate / resize while playing: layout flips, taps still land.
  {
    const ctx = await browser.newContext(contextOpts(844, 390));
    const page = await ctx.newPage();
    const { errs } = await attach(page, vurl);
    await page.goto(vurl, { waitUntil: 'load' });
    await page.waitForTimeout(500);
    const cdp = await ctx.newCDPSession(page);
    for (const [w, h] of [[844, 390], [390, 844], [1280, 800], [740, 360], [800, 1280], [932, 430]]) {
      await page.setViewportSize({ width: w, height: h });
      await page.waitForTimeout(400);
      const tag = `rotate-${w}x${h}`;
      await tapSun(page, cdp, tag, bad);
      const m = await measure(page);
      const short = h <= 620 && w > h;
      if (short && m.stage.h < m.vh * 0.85) bad.push(`${tag} scene not full height after rotating (${Math.round(m.stage.h)}/${m.vh})`);
      if (short && m.thumbs.shown) bad.push(`${tag} thumbnail row showing after rotating`);
      if (!short && !m.thumbs.shown) bad.push(`${tag} thumbnail row missing after rotating`);
      if (m.covered.length) bad.push(`${tag} tappables under a button: ${m.covered.join(', ')}`);
    }
    if (errs.length) bad.push('rotate errors: ' + errs.join(' | '));
    await ctx.close();
  }
}

module.exports = { run };
