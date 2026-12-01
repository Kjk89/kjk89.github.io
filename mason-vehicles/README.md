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

- **Fire truck** (v4, many more taps + three little stories; see below)
- **Ambulance** (v5, many more taps + three little stories; see below)
- **Police car** — lights make a speeder pull over, a lost puppy goes home, traffic light
- **Tow truck** — hooks a broken car and tows it
- **Garbage truck** — bins lift and tip

## Cache
The current cache name is in sw.js (`mason-vehicles-vN`). ship.sh bumps it on every publish. The worker also caches `kit/lock.js` and `kit/lock.css`.

## Fire truck scene (v4)
Things to tap, each with a small animation and a code-made sound: hydrant, hose, the burning window, house walls (knock + chimney puffs), chimney (smoke puffs), left window (someone peeks and waves), front door (knock knock, someone says hi), two flower beds (flowers bounce, a bee buzzes), butterfly (loop-de-loop), squirrel (runs up the tree), mailbox (flag up, a love letter flies out), puddle (splash), two traffic cones (wobble), firefighter, dalmatian, cat, truck bell (ding), three equipment lockers (shutter rolls up: helmet, axe, extinguisher), all three wheels (engine revs), lights + siren, cab door, ladder, truck body (drives). Tapping empty scenery makes a sparkle (a short swipe still changes vehicles).

Stories (any order where it makes sense, no way to fail):
1. Put out the fire: hydrant (hose line rolls out to the truck) -> hose (water sprays and keeps flowing) -> tap the fire 3 times (it shrinks each time; hose/house taps also count) -> fire out, family comes out and cheers, firefighter and dog jump. Tapping the hose first connects the hydrant for you. Tapping the window again after 4 s relights it to play again.
2. Rescue the kitty: ladder (telescopes up to the cat) -> cat (climbs down the ladder into the firefighter's arms) -> tap the cat to make it purr; after 3 purrs it scampers back up the tree. Tapping the ladder again also brings the cat down.
3. All aboard: firefighter and dog hop into the cab (either order) -> ring the bell (or tap the truck) -> lights and siren, the truck drives off and comes back, they hop out.

Hints: after about 4.5 s with no taps, a pulsing yellow ring and bouncing arrow point at the next step of the story the child was in (else the fire, then the cat, then all aboard). An out-of-order tap (fire before water, cat before ladder, bell before everyone is aboard) shows the hint sooner.

Test hooks: `__mason.chain()` returns the story state; `__mason.hint()` returns the id the hint points at. Extra fire checks (every tappable reachable by real touch, all three stories, idle hints, 7 s multi-finger mash, tablet sizes both orientations, Silk UA) live outside the repo in the box test folder `mason-vehicles-test/fire-chains.js`.

Shared fixes in v4: confetti bursts and flying birds now animate from where they are (before, a CSS animation overrode their position).

## Ambulance scene (v5)
Things to tap: teddy (cries, with tears), rear doors, stretcher, ambulance body, lights + siren, side door, both wheels (engine revs), all 12 hospital windows (a friend pops up and waves), hospital sliding doors (ding-dong), red cross sign (bounces), helipad (lights blink), helicopter, the bandaged teddy at the hospital door, paramedic (waves), doctor bag, kid on the bench, wheelchair (rolls and squeaks), balloons (one floats up and comes back), two flower beds with a bee, puddle, two cones, plus the shared sun, clouds, birds and streetlight. Tapping empty scenery sparkles.

Stories (any sensible order, no way to fail):
1. Teddy's boo-boo: rear doors (they open and the stretcher rolls out) -> teddy (hops on, the stretcher rolls in, the doors close) -> ambulance body, lights or the hospital (lights and siren, it drives to the hospital) -> the hospital doors slide open and teddy comes out with a bandage, happy. Tapping the stretcher also opens the doors. Tap the happy teddy 3 times and he goes back to play again.
2. Checkup: doctor bag (or paramedic) opens -> tap the kid 3 times: listen to the heart (heartbeat + heart), bandage on the knee (the kid smiles), lollipop (cheer). Tapping the bag again afterwards resets it.
3. Helicopter: helicopter or helipad (it flies to the roof and lands) -> helicopter (the rotor stops, a doctor waves) -> helicopter (takes off, flies away and comes back to hover).

Hints work like the fire scene: after about 4.5 s, the next step of the current story glows (else teddy, then checkup, then helicopter).
Extra checks: box test folder `mason-vehicles-test/amb-chains.js` (same coverage as the fire checks).
