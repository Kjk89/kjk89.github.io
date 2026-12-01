#!/usr/bin/env node
/** Idempotently wire a game's index.html to kids-kit lock + SW registration.
    Does not change gameplay or visuals. Safe to re-run after a later game edit. */
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '../..');
const game = process.argv[2];
if (!game) { console.error('usage: node kids-kit/tools/wire-lock.js <game-folder>'); process.exit(2); }

const GAMES = {
  'owen-puzzles': {
    cssHref: 'kit/lock.css',
    jsSrc: 'kit/lock.js',
    init: `I.lockFs='<svg viewBox="0 0 48 48"><path d="M4 15 V4 H15 M33 4 H44 V15 M44 33 V44 H33 M15 44 H4 V33" fill="none" stroke="#E65100" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><rect x="15" y="22" width="18" height="14" rx="3" fill="#E65100"/><path d="M18.5 22 V18 A5.5 5.5 0 0 1 29.5 18 V22" fill="none" stroke="#E65100" stroke-width="3.5"/></svg>';
$('lockHome').innerHTML=I.lockFs;$('lockGame').innerHTML=I.lockFs;$('resumeBtn').innerHTML=I.next;
var lock=KidsKit.lock.init({
  storageKey:'op_lock',
  historyKey:'op',
  buttons:['lockHome','lockGame'],
  hideSizeButtonsWhenLocked:false,
  allowInputSelect:true,
  scrollAllow:'#pics,#who,#manage,#prog',
  preventGestures:true,
  onLockNow:function(){unlock();sfx.pick();},
  onResume:function(){unlock();},
  onUnlock:function(){sfx.snap();}
});
function isFs(){return lock.isFs();}
function setLocked(v){lock.setLocked(v);}
`,
    startLocked: 'if(lock.isLocked()){if(!lock.isFs())document.getElementById(\'resume\').classList.remove(\'hidden\');showHome();}else{showWho();}',
    sw: `KidsKit.registerSW({localhost:true});`,
    extraReplacements: [
      { from: "$('whoBtn').addEventListener('click',function(){if(locked)return;",
        to: "$('whoBtn').addEventListener('click',function(){if(lock.isLocked())return;" },
      { from: "$('manageBtn').addEventListener('click',function(){if(locked)return;",
        to: "$('manageBtn').addEventListener('click',function(){if(lock.isLocked())return;" },
      { from: 'isLocked:function(){return locked;}',
        to: 'isLocked:function(){return lock.isLocked();}' }
    ],
    dropSharedCss: true
  },
  'mason-vehicles': {
    cssHref: 'kit/lock.css',
    jsSrc: 'kit/lock.js',
    init: `$('resumeBtn').innerHTML=I.play;
var lock=KidsKit.lock.init({
  storageKey:'mv_lock',
  historyKey:'mv',
  buttons:['lockPick','lockPlay'],
  hideSizeButtonsWhenLocked:false,
  allowInputSelect:false,
  scrollAllow:'#cards,#thumbs',
  preventGestures:true,
  onLockNow:function(){armAudio();sfx.pick();},
  onResume:function(){armAudio();},
  onUnlock:function(){sfx.pick();}
});
function isFs(){return lock.isFs();}
function setLocked(v){lock.setLocked(v);}
`,
    startLocked: 'if(lock.isLocked()){if(!lock.isFs())document.getElementById(\'resume\').classList.remove(\'hidden\');}',
    sw: `KidsKit.registerSW({localhost:true});`,
    extraReplacements: [
      { from: 'isLocked:function(){return locked;}',
        to: 'isLocked:function(){return lock.isLocked();}' },
      { from: 'locked:locked,',
        to: 'locked:lock.isLocked(),' }
    ],
    dropSharedCss: true
  }
};

const cfg = GAMES[game];
if (!cfg) { console.error('unknown game', game); process.exit(2); }
const file = path.join(ROOT, game, 'index.html');
let html = fs.readFileSync(file, 'utf8');
const orig = html;

if (!html.includes('href="kit/lock.css"')) {
  html = html.replace('</style>\n</head>', '</style>\n<link rel="stylesheet" href="kit/lock.css">\n</head>');
  if (!html.includes('href="kit/lock.css"')) {
    html = html.replace('</head>', '<link rel="stylesheet" href="kit/lock.css">\n</head>');
  }
}
if (!html.includes('src="kit/lock.js"')) {
  html = html.replace('<script>\n(function(){', '<script src="kit/lock.js"></script>\n<script>\n(function(){');
  if (!html.includes('src="kit/lock.js"')) {
    html = html.replace('<script>', '<script src="kit/lock.js"></script>\n<script>');
  }
}

if (cfg.dropSharedCss) {
  // Remove exact shared overlay rules now provided by kit/lock.css. Keep game-specific body.locked rules.
  const blocks = [
    /#unlock\{position:fixed;right:6px;bottom:6px;width:52px;height:52px;z-index:300;display:none;opacity:\.45;touch-action:none\}\n/,
    /body\.locked #unlock\{display:block\}\n/,
    /#unlock svg\{width:100%;height:100%;display:block\}\n/,
    /#unlock \.ring\{fill:none;stroke:#E53935;stroke-width:5;stroke-dasharray:139;stroke-dashoffset:139;transform:rotate\(-90deg\);transform-origin:26px 26px\}\n/,
    /#unlock\.holding\{opacity:1\}\n/,
    /#unlock\.holding \.ring\{stroke-dashoffset:0;transition:stroke-dashoffset 3s linear\}\n/,
    /#resume\{position:fixed;left:0;top:0;right:0;bottom:0;z-index:250;background:rgba\(41,182,246,\.92\);display:flex;align-items:center;justify-content:center\}\n/,
    /#resume button\{width:220px;height:220px;border-radius:50%;border:12px solid #fff;background:#43A047;padding:44px;box-shadow:0 10px 0 rgba\(0,0,0,\.25\);animation:pulse 1\.2s ease-in-out infinite\}\n/,
    /#resume svg\{width:100%;height:100%;display:block\}\n/
  ];
  for (const re of blocks) html = html.replace(re, '');
}

// Replace the inline lock implementation, whether or not it has already been wired.
const startRe = /\/\* ---------- full screen \+ kid lock[^*]*---------- \*\/[\s\S]*?(?=window\.__owen=|renderCards\(\);|window\.__mason=)/;
if (!startRe.test(html)) {
  console.error('could not find lock block in', file);
  process.exit(1);
}
const replacement = `/* ---------- full screen + kid lock (kids-kit) ---------- */\n${cfg.init}${cfg.startLocked}\n`;
html = html.replace(startRe, replacement);

// Remove old inline SW registration (kit handles it after the hook object).
html = html.replace(/\nif\('serviceWorker' in navigator&&[^;]+;\n\s*window\.addEventListener\('load',function\(\)\{navigator\.serviceWorker\.register\('sw\.js'\)\.catch\(function\(\)\{\}\);\}\);\n\}(\n)?/g, '\n');
html = html.replace(/\nif\('serviceWorker' in navigator&&location\.protocol==='https:'\)\{window\.addEventListener\('load',function\(\)\{navigator\.serviceWorker\.register\('sw\.js'\)\.catch\(function\(\)\{\}\);\}\);\}(\n)?/g, '\n');

if (!html.includes('KidsKit.registerSW')) {
  // Place SW registration just before the IIFE closes.
  html = html.replace(/\n\}\)\(\);\n<\/script>\n<\/body>/, `\n${cfg.sw}\n})();\n</script>\n</body>`);
}

// Strip any leftover inline SW registration so only KidsKit.registerSW remains.
html = html.replace(/if\('serviceWorker' in navigator[\s\S]*?navigator\.serviceWorker\.register\('sw\.js'\)\.catch\(function\(\)\{\}\);\}\);\n?\}?\n?/g, '');

for (const { from, to } of (cfg.extraReplacements || [])) {
  if (html.includes(from)) html = html.split(from).join(to);
  // already wired is fine
}

if (html === orig) {
  console.log(game + ': already wired (no changes)');
} else {
  fs.writeFileSync(file, html);
  console.log('wired', path.relative(ROOT, file));
}

if (html.includes('var locked=!!load(') || /function enterFs\(\)/.test(html) || /function guard\(\)/.test(html)) {
  console.error('WARNING: leftover inline lock functions still present');
  process.exit(1);
}
if (!html.includes('KidsKit.lock.init') || !html.includes('src="kit/lock.js"') || !html.includes('href="kit/lock.css"')) {
  console.error('WARNING: kit tags or init missing after wire');
  process.exit(1);
}
