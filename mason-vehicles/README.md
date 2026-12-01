# Mason's Vehicles
Live: https://kjk89.github.io/mason-vehicles/  (GitHub repo Kjk89/kjk89.github.io, user Pages site; game in /mason-vehicles/ only — do not change owen-puzzles/ or the root redirect)

A tap-and-play vehicle game for a two-year-old. No ads, no paywalls, no accounts, no tracking, no outside requests. Works offline. Huge tap targets, no reading needed. Gentle sounds made in code, with a mute button.

Files published: index.html (all art is inline SVG), sw.js (offline), manifest.webmanifest (icons inlined as data URLs), icon.svg, kit/lock.js, kit/lock.css.

## Publish and test
From the repo root: `./kids-kit/tools/ship.sh mason-vehicles`

That bumps the cache in sw.js, runs smoke tests, commits only this folder (plus the kit if it changed), pushes, and checks that the live page and sw.js return 200 with the new version.

Tests (from the repo root):
- Smoke: `node kids-kit/tests/run.js mason-vehicles smoke http://127.0.0.1:8765/mason-vehicles/`
- Full: `node kids-kit/tests/run.js mason-vehicles full http://127.0.0.1:8765/mason-vehicles/`

Serve the repo root (`python3 -m http.server 8765`) so `kit/` loads. Full tests use the same tablet and phone sizes as Owen's suite, with an Amazon Silk browser setting and touch.

## Kid lock and full screen
Same lock as Owen's Puzzles, from the shared kids-kit (copied into kit/ at ship time so it works offline). Orange lock button = full screen + lock. Hold the dim padlock in the bottom-right corner for 3 seconds to unlock. Back stays in the game (history trap). If full screen is lost, a tap-to-play overlay brings it back. Lock state is saved in localStorage under `mv_lock` (do not rename that key).

For a true tablet lock, use Fire App Pinning; a web page cannot replace that. Nobody has tried this on a real Fire for install mode, the hardware Back key, volume, multi-finger mashing, or performance.

## Shared scenery
Every scene shares a few taps that work together with the vehicle:
- Sun: day and night (streetlights come on at night)
- Clouds: rain, then a rainbow
- Birds
- Trees: leaves drop
- Streetlights

## Vehicles and props
Swipe or use the arrows to move between vehicles. Each one has props that go with it:

- **Fire truck** — hose and hydrant put out a house fire (the family cheers); ladder rescues a cat; lights, siren, and doors
- **Ambulance** — stretcher, teddy with a bandage, drive to the hospital
- **Police car** — lights make a speeder pull over, a lost puppy goes home, traffic light
- **Tow truck** — hooks a broken car and tows it
- **Garbage truck** — bins lift and tip

## Cache
The current cache name is in sw.js (`mason-vehicles-vN`). ship.sh bumps it on every publish. The worker also caches `kit/lock.js` and `kit/lock.css`.
