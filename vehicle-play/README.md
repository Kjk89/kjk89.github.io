# Vehicle Play

Live: https://kjk89.github.io/vehicle-play/ (repo Kjk89/kjk89.github.io, GitHub Pages; the site root redirects here)

One kids' app for the family's Fire tablets, made 2026-12-07 by combining the old Owen's Puzzles (v18) and Mason's Vehicles (v8) as two modes, at Kade's request ("combining them will make it easier to access/share everything"; no app named after a kid). No ads, no paywalls, no accounts, no tracking, no outside requests. Works offline. Huge tap targets, no reading needed. Gentle sounds made in code, with a mute button.

## Screens
- **Home** (`index.html`): two huge picture buttons, a jigsaw puzzle (puzzles) and a fire truck on a road (vehicles). Top-right: the orange full-screen + lock button and the mute button. No words on screen.
- **Puzzles mode** (`puzzles/index.html`): the whole former Owen's Puzzles v18: 7 picture sets, 4 sizes (2x2, 3x2, 3x3, 4x4), tiered stars, the progress (trophy) page, finish-a-set trophies, kid profiles. History of that game: `../owen-puzzles/README.md`.
- **Vehicles mode** (`vehicles/index.html`): the whole former Mason's Vehicles v8: 5 scenes (fire, ambulance, police, tow, garbage) with their tap stories and idle hints. History: `../mason-vehicles/README.md`.
- **Scene fills the screen** (since the 2026-12-07 update, Kade: the scene got tiny on a phone held sideways). On short landscape screens (height up to 620px: phones sideways, 1024x552 tablets) the scene uses the whole screen height and as much width as its shape allows; the thumbnail row is hidden. The big left/right arrows sit on the sides and wrap around. A small round "scenes" button (four colored squares, bottom-left) shows the thumbnail row as an overlay; it hides after 5 seconds, after a pick, or when the button is tapped again. Home sits top-left; lock and mute stack top-right, shrinking to 44px on the narrowest screens so they stay out of the scene. Tapping the scene background does not open the row (a 2 year old would keep covering the road); swipe sideways on empty scenery still switches scenes. Portrait and tablet landscape keep the thumbnail row below the scene. In portrait the scene is as wide as the screen, which is as big as its shape allows (it is 16:9, so a phone held upright always shows a wide strip); the sky and road now continue past the scene's edges so the screen looks full instead of a small picture on a blank page. Implementation: the `WORLD` rectangles inserted at the start of every scene svg; media query `(max-height:620px) and (orientation:landscape)` in `vehicles/index.html`.
- A purple button (puzzle piece + truck) at the top-left of each mode's first screen (and on the puzzles kid picker) goes back to Home. It works while locked.
- `#puzzles` / `#vehicles` on the home URL open that mode straight away.

## Saved data (on the tablet only, localStorage, same origin as before)
- `op_profiles` (kids, stars, trophies) and `op_grid` (last size): read and written exactly as before, so stars and trophies carry over unchanged. Never rename or delete these.
- `vp_lock`: one lock for the whole app. `vp_snd`: one mute for the whole app. On first run each page copies the old settings (`op_lock`/`mv_lock`, `op_snd`/`mv_snd`) into these. The old keys are left in place.
- A brand-new tablet with no saved kids gets one profile named "1" (it used to be named after a kid). Saved profiles keep their names.

## Kid lock and full screen
Shared kids-kit lock (`kit/lock.js`, `kit/lock.css`, copied in by ship.sh; the modes load `../kit/`). Orange button = full screen + lock. Locked: lock buttons and the puzzles profile switch and gear are hidden; size buttons, the trophy page and the Home button stay usable; Back stays in the app. Unlock: hold the dim padlock at the bottom-right for 3 seconds. Moving between Home and a mode loads a new page, so in a plain browser tab full screen drops and the tap-to-play overlay shows once; installed on the home screen (display fullscreen) it stays full screen. For a true tablet lock use Fire App Pinning.

## Offline
One service worker, `sw.js` (scope `/vehicle-play/`), caches Home, both modes, the kit, manifest and icon. Navigation is network-first, so updates show when online; each page is cached under its own address. ship.sh bumps `vehicle-play-vN` on every publish. Since 2026-12-07 a worker only clears its own older caches (same name prefix), not other games' caches.

## Old links
`/owen-puzzles/` and `/mason-vehicles/` are now tiny pages that send old home-screen icons to `/vehicle-play/puzzles/` and `/vehicle-play/vehicles/` (their workers were bumped so stale copies update). Their manifests are renamed "Vehicle Play" with scope `/` so the hop stays inside an installed app. Offline, the old icon goes straight in if Vehicle Play is already saved on the tablet; otherwise it shows a big green play button to try again. A tablet that has not been online since the change still opens its old cached copy of the game.

## Publish and test (from the repo root)
- Publish: `SHIP_NO_PUSH=1 ./kids-kit/tools/ship.sh vehicle-play` (box has no push login; then push the committed files with the GitHub connector and check live matches local).
- Smoke: `node kids-kit/tests/run.js vehicle-play smoke http://127.0.0.1:8765/vehicle-play/` (serve the repo root with `python3 -m http.server 8765`).
- Full: `node kids-kit/tests/run.js vehicle-play full <url>`: home layout at 11 tablet/phone sizes (both buttons big, on screen, no words, no kid names), both modes and back, shared mute, `#puzzles`/`#vehicles`, lock carried across pages with sizes + trophy page usable while locked, carried-over stars (seeded `op_profiles` shows the right total), Back while locked, 3 s unlock, multi-finger mashing on all three pages, offline, then the full puzzles suite on `puzzles/` and the full vehicles suite on `vehicles/`.
- Scene fill tests (`kids-kit/tests/vfill.js`, run by vplay.js): at 844x390, 740x360, 932x430, 1024x552 the scene area is at least 85% of the height, the thumbnail row is hidden, the scenes button brings it back (and it hides itself), the arrows work and wrap; at portrait and tablet sizes the row shows and the scene is not smaller than before; at every size no scene tappable is off screen or under a button; and rotating between sizes keeps real touches working. Screenshots go to `<shotdir>/fill/`.
- Old links: `node kids-kit/tests/run.js owen-puzzles full <url>` and `mason-vehicles full` check the redirects online and offline; on a local URL they also replay a stale installed copy updating (upgrade.js).
- Edit the modes here (`puzzles/index.html`, `vehicles/index.html`). They were first built from the old folders by a one-time script; the old folders no longer hold game code.
