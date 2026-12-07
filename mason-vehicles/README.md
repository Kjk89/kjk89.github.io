# Mason's Vehicles

**MOVED 2026-12-07:** this game is now the vehicles mode of Vehicle Play (`../vehicle-play/vehicles/index.html`, live https://kjk89.github.io/vehicle-play/). This folder only holds a tiny redirect page (index.html) that sends old home-screen icons to `/vehicle-play/vehicles/`, its own redirect worker (sw.js: network-first pages, also saves Vehicle Play so the old icon works offline; ship.sh bumps only its cache name), and a manifest renamed "Vehicle Play" with scope `/`. Do not put game code back here; edit `vehicle-play/vehicles/` and see `vehicle-play/README.md`. Everything below is the history of the standalone game, kept for reference.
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
- **Police car** — v6: lost puppy rides home, speeder gets a gold star, ducks cross at the red light (see Police scene below)
- **Tow truck** — v7: broken car towed to the repair shop and fixed, flat tire pumped up, gas station fill-up (see Tow scene below)
- **Garbage truck** — v8: empty the three bins and drive to the dump, pick up litter into the street can, a raccoon in the dumpster (see Garbage scene below)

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

## Police scene (v6)
Things to tap: police car door, car body, lights + siren, both wheels (engine revs), gold badge on the door (bounces), the lost puppy (thinks of home), the purple speeder car, police officer (whistles and waves), traffic light, stop sign (spins), crosswalk duck family, duck pond (ripples), manhole (lid pops and a mouse peeks), hot-air balloon (floats up and back), puppy house door (knock, someone says hi), puppy house window (a friend waves), flower bed with a bee, butterfly, puddle, two cones, plus the shared sun, clouds, birds and streetlight. Tapping empty scenery sparkles.

Stories (any sensible order, no way to fail):
1. Lost puppy: car door (opens) -> puppy (hops in and peeks out the window; tapping the puppy first just opens the door for him) -> car body (lights and siren, drives to the puppy's house) -> puppy runs to the kid, hearts. Tap the happy puppy 3 times and he wanders back to play again.
2. Speeder: lights or the speeder (lights and siren, the speeder stops with a sad face) -> speeder or officer (gold star, happy face) -> speeder (drives off slowly and comes back around).
3. Duck crossing: traffic light to red (or the officer, or just tap the ducks twice and the officer turns it red) -> ducks (waddle across the crosswalk, quacking, and splash into the pond). Tap the ducks in the pond 3 times and they go back to the curb. A red light also pauses the speeder.

Hints work like the other scenes: after about 4.5 s, the next step of the current story glows (else puppy, then speeder, then ducks).
Extra checks: box test folder `mason-vehicles-test/pol-chains.js` (same coverage as the fire checks).

## Tow scene (v7)
Things to tap: tow truck body, boom and hook, toolbox on the truck (lid opens), fuel cap, both wheels (engine revs), lights, cab door, the broken blue car (puffs smoke), the repair shop sign (spins), the shop tool wall (tools jiggle), the mechanic (waves), gas pump (fuel gauge), the little yellow car and its flat tire, the tire stack (boing), the oil drum (glug), a flower bed with a bee, butterfly, puddle, two cones, plus the shared sun, clouds, birds, tree and streetlight. Tapping empty scenery sparkles.

Stories (any sensible order, no way to fail):
1. Fix the broken car: boom or hook (lifts the car) -> truck body or the car (beep-beep, the truck backs the car into the repair shop, drops it and drives back) -> tap the car, mechanic or tool wall 3 times (wrench sparks, oil glug, bubble wash) -> the car is shiny and happy, hood shut, no smoke -> tap it and it drives away; another broken car shows up.
2. Flat tire: toolbox (the air pump comes out) -> pump the flat tire 3 times (it puffs up; tapping the tire first brings the pump out by itself) -> tap the happy yellow car and it drives off and comes back around. Three taps on the happy car give it another flat.
3. Fill up: gas pump (hose plugs into the truck) -> fuel cap or the pump again (glug glug, the gauge fills) -> full tank, the truck revs. Tapping the fuel cap first does both steps. Towing a car uses the gas up again.

Hints work like the other scenes: after about 4.5 s, the next step of the current story glows (else tow, then flat tire, then gas).
Extra checks: box test folder `mason-vehicles-test/tow-chains.js` (same coverage as the fire checks).

## Garbage scene (v8)
Things to tap: the three full bins (trash poking out), the truck's lift arm, truck body, recycle badge (spins), all three wheels (engine revs), lights, cab door, the street trash can, three pieces of litter (banana peel, soda can, paper), the worker in the orange vest (waves), the rattling dumpster, the raccoon, the raccoon's log, puddle, two cones, butterfly, plus the shared sun, clouds, birds, tree and streetlight. Tapping empty scenery sparkles.

Stories (any sensible order, no way to fail):
1. Trash day: tap each bin, or the lift arm, and it swings up and dumps into the truck (3 bins, any order) -> crunch! -> truck body (drives off to the dump and comes back around) -> the bins fill up again for another round.
2. Clean the street: tap the banana peel, soda can and paper (any order) and each flies into the street can -> the can is full -> tap the worker or the can and it gets dumped into the truck. Tap the empty can 3 times and a gust blows new litter in.
3. Raccoon: the dumpster lid rattles -> tap it and a raccoon peeks out -> tap the raccoon and it munches a banana -> tap again and it hops home to its log and waves. Tap it 3 times at home and it sneaks back into the dumpster.

Hints work like the other scenes: after about 4.5 s, the next step of the current story glows (else bins, then litter, then raccoon).
Extra checks: box test folder `mason-vehicles-test/gar-chains.js` (same coverage as the fire checks).
