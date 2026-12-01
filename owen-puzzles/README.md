# Owen's Puzzles
Live: https://kjk89.github.io/owen-puzzles/  (GitHub repo Kjk89/kjk89.github.io, user Pages site; game in /owen-puzzles/, root index.html redirects there)
Files deployed: index.html (all art inline SVG), sw.js (offline), manifest.webmanifest (icons inlined as data URLs + icon.svg), icon.svg. site-root/index.html = repo root redirect.
Update: edit here, re-push with user-GitHub-xai push_files to Kjk89/kjk89.github.io main (bump CACHE in sw.js).
Tests: /workspace/owen-puzzles-test (node test.js [url] [tag]; offline.js; small.js).
Pieces: real jigsaw shapes (per-piece SVG clipPath; shared symmetric tab curve so neighbours match; random tab/blank per internal edge each game; flat outer edges). Pre-jigsaw version kept at /tmp/index.rect.html (temporary).
Kid lock (2026-11-30): orange lock button = fullscreen + lock; hides lock button and profile switching (size buttons stay usable while locked since v13); Back kept in-page via pushState guards; lost fullscreen -> tap-to-play overlay; unlock = hold bottom-right padlock 3s. Lock state persists (op_lock).
Kid profiles: localStorage op_profiles {cur,list:[{name,av,col,stars:{pic:{'2x2':true}},finished,last}]}; picker on launch (skipped while locked); gear on picker = manage (add/rename/avatar/color/delete). Old op_done stars migrated into Owen as 2x2.
Tests: test.js, lock.js, profile.js, offline.js, small.js in /workspace/owen-puzzles-test. Cache now owen-puzzles-v17.

## v7 (2026-11-30): picture sets
- Home is now a set picker: big picture cards (set's first picture + small label). Tap = that set's pictures; orange back arrow (top-left) = back to sets. Game home button returns to the current set; Next cycles inside the set. Choosing a kid opens the set picker. Works while locked.
- Sets (SETS in index.html): Trucks & Planes (original 10, ids unchanged) and Monster Trucks (MT: mt_flame, mt_shark, mt_dino, mt_crush, mt_dog, mt_jump, mt_bus, mt_tiger, mt_dragon).
- Art source fragments: art-src/01-helpers.js, 02-monster.js (pasted into index.html before "storage"). Preview sheet: /workspace/owen-art-preview/make.sh then node shot.js <idprefix>.
- Stars are unchanged in v7 (per picture per size, shown as one star per size). Tiered stars are planned for v11.
- Fixed: kid avatar was hidden on screens narrower than 700px.
- Plan: Emergency (v8), Air (v9), Water (v10), tiered stars + migration (v11). Add a set = push to SETS + bump CACHE.
- Test: node /workspace/owen-puzzles-test/sets.js [url] [tag] (5 tablet sizes, Silk UA, touch, v6 data seeded).

## v8 (2026-11-30): Emergency set
- EM (art-src/03-emergency.js): em_ambulance, em_police, em_ladder, em_moto, em_tow, em_heli, em_chief, em_boat, em_engine. Red set card. Stars unchanged.
- Tests: SOLVE_SET=<set index> node sets.js [url] [tag] [shotdir]; SOLVE_SET=<i> node offline7.js (live URL).

## v9 (2026-11-30): Air Vehicles set
- AIR (art-src/04-air.js): air_liner, air_prop (stunt plane), air_heli, air_fighter, air_balloon, air_rocket, air_blimp, air_seaplane, air_shuttle. Teal card "Air Vehicles". Stars unchanged.

## v10 (2026-11-30): Water Vehicles set
- WAT (art-src/05-water.js): wat_sail, wat_tug, wat_sub, wat_cruise, wat_jetski, wat_kayak, wat_pirate, wat_speed, wat_cargo. Navy card "Water Vehicles". Stars unchanged.
- Set cards in landscape are sized to screen height (3 per row) so all 5 fit without scrolling at 1024x552; card labels scale with height.
- Next: v11 tiered stars (1/2/3 = hardest size finished) + display migration from per-size records.

## v11 (2026-11-30): tiered stars
- Saved data unchanged: stars[pic]['2x2'|'3x2'|'3x3']=true per profile (op_profiles). Display tier = hardest size finished (2x2=1, 3x2=2, 3x3=3) via tierOf(); all v6-v10 data maps automatically, nothing rewritten or lost. Finishing an easier size never lowers a tier.
- Thumbnails: 3 star slots (gold = earned, dashed outline = not yet). Celebration pops the stars for the size just finished (1/2/3) with a chime per star; remaining slots shown faded. Kid picker / manage counts = sum of tiers.
- Set cards: progress bar = tiers earned / (pictures x 3).
- Test: node /workspace/owen-puzzles-test/stars.js [url] [tag] [shotdir] (seeds v6-v10-style data for 2 kids, checks tiers, solves 3x2 -> 2x2 -> 3x3).

## v12 (2026-11-30): phones + bigger 3x3 pieces
- Landscape set cards: min 200px wide (phone landscape had ~110px cards with cut labels); short screens scroll. Labels 16-22px.
- 9+ piece puzzles: landscape board share 48% (was 60%), portrait 50% (was 55%); tray cells packed at cell+1.1*margin with a scaled inset so tabs stay on screen. 3x3 tray piece at 1024x552: 90px -> 114px (board cell 141px).
- Tests now also cover phones 360x740, 390x844, 430x932 both orientations: sets.js, stars.js, sizes.js (card/label fit, size buttons visible, 3x3 tray size + on-screen).
- Next: v13 4x4 + 4th star tier (starRow/setProgress still hardcode 3 -> use GRIDS.length), v14 progress tracker, v15 finish-a-set reward.

## v13 (2026-11-30): 4x4 + 4th star; sizes usable while locked
- GRIDS=[[2,2],[3,2],[3,3],[4,4]]; star tier = size index+1, so 4x4 = 4 stars. Star rows show GRIDS.length slots; set progress = tiers / (pics x GRIDS.length). Existing records keep their counts (a 3x3 is still 3 stars; bars now out of 4, so they look a bit shorter).
- 4x4 snap radius 0.62 of a cell (others 0.5). Celebration chimes per star (up to 4).
- Kid lock no longer hides the size buttons (Kade 2026-11-30); still hides lock button, gear/manage, profile switching; full screen + Back trapping unchanged.
- Topbar: portrait <=900px puts sizes on their own centered row; short landscape (<=500px tall) uses compact buttons.
- Tests: sets.js solves 2x2/3x2/3x3/4x4 and checks locked size switching; stars.js adds a 4x4 -> 4 stars step; GRID=3 node sizes.js for 4x4 tray sizes.

## v14 (2026-11-30): progress view ("trophy room")
- Gold trophy button on the set picker (hidden inside a set; works while locked) opens #prog for the current kid: big star + total + overall bar (out of pictures x sizes), then one row per set: cover picture, a tile per picture (greyed until finished) with its 4 star slots, set bar, and a dashed trophy outline.
- Tap a set row = open that set; home button = back to set picker. Short rising chime on open.
- v15 hook: setDone(pr,st) (currently always false) decides the filled trophy (I.trophy) in .prow .reward.
- Test: node prog.js [url] [tag] [shotdir].

## v15 (2026-11-30): finish-a-set trophies
- setLevel(pr,set) = min star tier across the set's pictures: 0 none, 1 silver (every picture finished at any size), 2 gold (every picture 4 stars / 4x4). Derived from stars only, nothing new stored, so earned trophies show at once and never replay on load.
- celebrate() compares level before/after saving; on a rise it opens #tw 1.7s later: trophy flies in, set cover, twinkles, 120 confetti, code-made fanfare + vibrate. Tap to close (ignored for the first 0.9s).
- Badges: .setbtn .badge on set cards (data-level on each card); progress rows show .reward.silver/.gold (dashed outline when 0).
- Hooks: __owen.setLevel(i), __owen.trophyOpen(). Test: trophy2.js [url] [tag] [shotdir] (works for any number of sets).

## v16 (2026-11-30): City Vehicles set
- CTY (9, orange #EF6C00): recycling truck, city bus, semi, taxi, street sweeper, delivery van, double-decker, streetcar, school bus. Art source art-src/06-city.js; art-src/integrate.py ARR FILE id name color adds a set.

## v17 (2026-11-30): Race Cars set
- RC (9, slate #37474F): F1, stock car #8, drag racer with parachute + start lights, rally car with mud spray, go-kart, Indy car + checkered flag, GT car #24, dune buggy, vintage racer with hay bales. Art source art-src/07-race.js.
- 7 sets: landscape screens >=1000px wide show the set picker in 4 columns (#pics.sets.many) so it fits without scrolling; narrower screens scroll as before. Progress max = 64 pictures x 4 = 256.
- Test: owen-puzzles-test/v17test.js [url] [tag] [cacheVer] (1024x600, 600x1024, 390x844; Silk UA, touch; 7 sets, race list, solve a race puzzle, seeded v16 stars/trophies kept, offline reload on https). Published with GitHub connector push_files (not kids-kit ship.sh; kids-kit migration still pending).
