# kids-kit

Shared pieces for Vehicle Play (and the old owen-puzzles / mason-vehicles redirect folders): the kid lock and full-screen helper, the offline service-worker template, tests, and the one-command publish script.

The canonical files live here. At ship time, `lock.js` and `lock.css` are copied into each game's `kit/` folder. Games load `./kit/lock.js` so the game's own service worker can cache them. (A GitHub Pages worker in `/owen-puzzles/` or `/mason-vehicles/` cannot control `/kids-kit/`, so the games do not load this folder at runtime.)

## Since 2026-12-07

The two games are one app, `vehicle-play/` (home + `puzzles/` + `vehicles/` modes). `owen-puzzles/` and `mason-vehicles/` only redirect old icons. ship.sh accepts `vehicle-play`, `owen-puzzles`, `mason-vehicles` and stages the whole game folder (so mode subfolders ship). write-sw.js also caches every subfolder that has an index.html. The worker template now caches each page under its own address and only clears older caches with its own name prefix (it used to clear every other cache on the site, including the other game's). Tests: `run.js vehicle-play` runs vplay.js (home, lock across pages, carry-over, mashing, offline) plus owen.js on `puzzles/` and mason.js on `vehicles/`; `run.js owen-puzzles|mason-vehicles` runs redirect.js (and upgrade.js on a local URL in full mode).

## Commands (from the repo root)

Smoke tests (2 tablet sizes, Silk browser setting, touch; load, lock/unlock, one core interaction, offline reload):

```
node kids-kit/tests/run.js owen-puzzles smoke http://127.0.0.1:8765/owen-puzzles/
node kids-kit/tests/run.js mason-vehicles smoke http://127.0.0.1:8765/mason-vehicles/
```

Full tests (all tablet and phone sizes the Owen suite uses, plus stars/profiles/solves for Owen and every vehicle action for Mason):

```
node kids-kit/tests/run.js owen-puzzles full http://127.0.0.1:8765/owen-puzzles/
node kids-kit/tests/run.js mason-vehicles full http://127.0.0.1:8765/mason-vehicles/
```

Serve the repo root first (`python3 -m http.server 8765`) so each game can see its `kit/` files. First time: `cd kids-kit/tests && npm install`.

Publish one game (bumps that game's cache, runs smoke tests, commits only that game plus the kit if it changed, pushes, and checks the live page and sw.js):

```
./kids-kit/tools/ship.sh owen-puzzles
./kids-kit/tools/ship.sh mason-vehicles
```

If smoke tests fail, the script stops and does not commit or push.

## Lock module

`KidsKit.lock.init({...})` in each game. Keep each game's localStorage keys (`op_lock`, `mv_lock`, `op_profiles`, and so on) so saved stars and profiles survive. Owen passes `hideSizeButtonsWhenLocked: false` so size buttons stay usable while locked (v13). The lock still hides grown-up controls and keeps Back inside the game. Unlock is a 3-second hold on the bottom-right padlock. Full screen uses the standard API with a webkit fallback.

After editing `lock.js` or `lock.css`, run `node kids-kit/tools/sync-kit.js <game>` (ship.sh does this) and publish both games so they stay in sync.

## Wiring a game

`node kids-kit/tools/wire-lock.js <game>` is safe to re-run after later game edits. It points the page at `kit/lock.css` and `kit/lock.js` and replaces the old inline lock with a `KidsKit.lock.init` call. Do not change gameplay or visuals when you wire it.

## Service worker

`kids-kit/sw-template.js` is the template. `write-sw.js` fills in the cache name and the asset list, including `./kit/lock.js` and `./kit/lock.css`. ship.sh bumps `owen-puzzles-vN` / `mason-vehicles-vN` by one on every publish.
