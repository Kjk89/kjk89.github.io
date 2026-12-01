/* Shared full-screen + kid lock for Kade's kids' games.
   Each game passes its own localStorage key, history flag, buttons, and sounds. */
(function (root) {
  'use strict';
  var Kit = root.KidsKit = root.KidsKit || {};

  function defaultLoad(k, d) {
    try { var v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; }
  }
  function defaultSave(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {}
  }
  function $(id) { return document.getElementById(id); }

  Kit.lock = {
    init: function (opts) {
      opts = opts || {};
      var storageKey = opts.storageKey;
      var historyKey = opts.historyKey || 'kit';
      var holdMs = opts.holdMs || 3000;
      var buttons = opts.buttons || [];
      var resumeId = opts.resumeId || 'resume';
      var resumeBtnId = opts.resumeBtnId || 'resumeBtn';
      var unlockId = opts.unlockId || 'unlock';
      var scrollAllow = opts.scrollAllow || '';
      var allowInputSelect = !!opts.allowInputSelect;
      var hideSizes = !!opts.hideSizeButtonsWhenLocked;
      var preventGestures = opts.preventGestures !== false;
      var load = opts.load || defaultLoad;
      var save = opts.save || defaultSave;

      var locked = !!load(storageKey, false);
      var guards = 0;
      var resumeEl = $(resumeId);
      var ub = $(unlockId);
      var hold = null;
      var listeners = [];

      if (hideSizes) document.body.classList.add('kit-hide-sizes-when-locked');

      function fsEl() { return document.fullscreenElement || document.webkitFullscreenElement || null; }
      function appFs() { try { return matchMedia('(display-mode: fullscreen)').matches; } catch (e) { return false; } }
      function isFs() { return !!fsEl() || appFs(); }
      function enterFs() {
        if (isFs()) return;
        var d = document.documentElement;
        var f = d.requestFullscreen || d.webkitRequestFullscreen || d.webkitRequestFullScreen;
        if (!f) return;
        try {
          var r = f.call(d, { navigationUI: 'hide' });
          if (r && r.catch) r.catch(function () {});
        } catch (e) {
          try { f.call(d); } catch (_) {}
        }
      }
      function guard() {
        if (!locked || guards >= 3) return;
        try {
          var st = { n: Date.now() };
          st[historyKey] = 'lock';
          history.pushState(st, '');
          guards++;
        } catch (e) {}
      }
      function setLocked(v) {
        locked = !!v;
        save(storageKey, locked);
        document.body.classList.toggle('locked', locked);
        if (locked) guard();
        else if (resumeEl) resumeEl.classList.add('hidden');
        listeners.forEach(function (fn) { try { fn(locked); } catch (e) {} });
      }
      function lockNow() {
        if (opts.onLockNow) opts.onLockNow();
        enterFs();
        setLocked(true);
      }

      buttons.forEach(function (id) {
        var el = $(id);
        if (el) el.addEventListener('click', lockNow);
      });
      window.addEventListener('popstate', function () {
        if (!locked) return;
        guards = Math.max(0, guards - 1);
        guard();
      });
      document.addEventListener('click', function () { if (locked) guard(); }, true);
      document.addEventListener('pointerup', function () { if (locked) guard(); }, true);
      function onFsChange() { if (locked && resumeEl && !isFs()) resumeEl.classList.remove('hidden'); }
      document.addEventListener('fullscreenchange', onFsChange);
      document.addEventListener('webkitfullscreenchange', onFsChange);

      var resumeBtn = $(resumeBtnId);
      if (resumeBtn) {
        resumeBtn.addEventListener('click', function (e) {
          e.stopPropagation();
          if (opts.onResume) opts.onResume();
          enterFs();
          if (resumeEl) resumeEl.classList.add('hidden');
          guard();
        });
      }

      if (ub) {
        ub.addEventListener('pointerdown', function (e) {
          e.preventDefault();
          e.stopPropagation();
          try { ub.setPointerCapture(e.pointerId); } catch (_) {}
          ub.classList.add('holding');
          clearTimeout(hold);
          hold = setTimeout(function () {
            hold = null;
            ub.classList.remove('holding');
            setLocked(false);
            if (opts.onUnlock) opts.onUnlock();
          }, holdMs);
        });
        function cancelHold() {
          if (hold) { clearTimeout(hold); hold = null; }
          ub.classList.remove('holding');
        }
        ub.addEventListener('pointerup', cancelHold);
        ub.addEventListener('pointercancel', cancelHold);
        ub.addEventListener('lostpointercapture', cancelHold);
        ub.addEventListener('click', function (e) { e.stopPropagation(); });
      }

      if (preventGestures) {
        document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
        document.addEventListener('dblclick', function (e) { e.preventDefault(); });
        document.addEventListener('contextmenu', function (e) { e.preventDefault(); });
        document.addEventListener('selectstart', function (e) {
          if (allowInputSelect && e.target && e.target.closest && e.target.closest('input')) return;
          e.preventDefault();
        });
        document.addEventListener('touchstart', function (e) {
          if (e.touches.length > 1) e.preventDefault();
        }, { passive: false });
        document.addEventListener('touchmove', function (e) {
          if (e.touches.length > 1) { e.preventDefault(); return; }
          var t = e.target;
          if (!(t && t.closest && scrollAllow && t.closest(scrollAllow))) e.preventDefault();
        }, { passive: false });
      }
      document.addEventListener('keydown', function (e) {
        if (locked && (e.ctrlKey || e.metaKey) && /^[=+\-0]$/.test(e.key)) e.preventDefault();
      });

      if (locked) {
        document.body.classList.add('locked');
        if (resumeEl && !isFs()) resumeEl.classList.remove('hidden');
      }

      var api = {
        isLocked: function () { return locked; },
        isFs: isFs,
        enterFs: enterFs,
        setLocked: setLocked,
        lockNow: lockNow,
        onChange: function (fn) { listeners.push(fn); return api; }
      };
      Kit.lock.api = api;
      return api;
    }
  };

  Kit.registerSW = function (opts) {
    opts = opts || {};
    var allowLocal = opts.localhost !== false;
    var ok = 'serviceWorker' in navigator && (
      location.protocol === 'https:' ||
      (allowLocal && (location.hostname === 'localhost' || location.hostname === '127.0.0.1'))
    );
    if (ok) {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register(opts.src || 'sw.js').catch(function () {});
      });
    }
  };
})(this);
