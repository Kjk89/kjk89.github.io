# Road School
Live: https://kjk89.github.io/road-school/  (GitHub repo Kjk89/kjk89.github.io, user Pages site; app lives in /road-school/ only)

A learning app for a pre-K kid, with the same look and feel as Vehicle Play (big round buttons, cards, code-made sounds, the shared kids-kit lock) so it can become a mode inside Vehicle Play later. No ads, paywalls, accounts, tracking or outside requests. Works offline. No reading needed: every prompt is spoken and shown with pictures.

## Activities
**Sight Word Garage.** A voice says "Which car says ... *word*?" and 2 to 4 cars drive up, each with a word on its roof sign (drawn in ball-and-stick strokes, so the a and g look like the ones taught in school). Tap the right car, or drag it into the garage. Right: the car drives in and a parking spot lights up; 5 cars fill a round and earn a star. Wrong: the car wiggles, a soft two-note "hmm", and the voice says "Oops! That one says *word*. Let's try again!" There is no failure sound and no way to lose. After two misses, or after a long pause, the right car glows.
- Words: the 40 Dolch pre-primer words, introduced in this order: the, a, I, see, go, to, and, is, my, can, up, we, look, red, big, you, it, in, play, said, then me, here, run, jump, help, come, down, find, for, funny, little, make, not, one, three, two, where, yellow, blue, away.
- Starts with 4 words and 2 cars. A word is learned after 3 first-try right answers in a row (a miss resets that word's streak). When fewer than 3 words are still being learned, the next word is added ("Ooh, a new word!") and its car glows the first time. 3 cars once 4 words are learned, 4 cars once 10 are. About 30% of turns review learned words. "to" and "two" never appear together.
- Storage: `rs_words` ({intro, w: {word: {r right, s streak, m mastered, n seen}}}), `rs_stars` ({g: rounds}).

**Trace the Road.** Pick big letters, little letters, numbers 1-9, or the name (only shown once a grown-up sets one). Each letter is a road on handwriting-paper lines. The current stroke has a green start dot, yellow arrows for direction and a checkered finish; later strokes are faded; a white dot demonstrates the stroke at the start and again after a pause. Put a finger on the car and drive it along the road. The car only moves forward along the path (it cannot skip ahead or jump across), the tolerance is generous (about 56 px or 17 road units, whichever is bigger), and lifting the finger keeps progress, so he can rest and continue from the car. Each finished stroke dings and paints the road; the last one gives confetti, a star and "You traced it! *letter*". Next goes to the next letter.
- Stroke order is ball-and-stick (Zaner-Bloser style): straight lines top to bottom, then left to right; circles counterclockwise from the 2 o'clock spot (c, o, a, d, g, q); b and p are stick then ball; i and j end with a dot (just tap it).
- Name: the first name and last name are each a tile. They are traced one letter at a time (first letter capital, the rest lowercase), with the whole name drawn in the top bar and the current letter highlighted. At the end the voice spells it letter by letter, then says "That spells" and, only if the tablet has an on-device voice, says the name with speechSynthesis. The name is never bundled or recorded.
- Storage: `rs_trace` ({"U:A": 1, "L:a": 1, "N:3": 1, "name:first": times, "name:last": times}).

**My stars** (trophy button, usable while locked): stars for each activity, every word car (gold star = learned, blue = learning, faded = not yet), and every letter and number traced.

## Grown-up settings and the name
Gear button on the home screen, shown only when the lock is off (hold the bottom-right padlock 3 seconds to unlock). Enter the first and last name (letters only, up to 14 each) and tap Save name. It is saved only in this tablet's browser storage (`rs_name`) and never leaves the tablet. Clear name hides the name button again. Settings also show sight-word and tracing progress for grown-ups and have two reset buttons (tap twice to confirm). Never put a child's name in this repo, its code, tests or this README; the tests use a made-up name.

## Voice clips (offline)
`voice.js` holds 102 small voice clips (40 words, 26 letter names, numbers 1-9 and the prompts) as base64 MP3 text, about 480 KB, in `window.RS_VOICE`. They were made on the box with Piper TTS (voice en_US-lessac-medium, slowed a little for kids), trimmed, and encoded mono 22 kHz 40 kbps. Text is used instead of .mp3 files because the publish path (the GitHub connector) only carries text. The app decodes clips with Web Audio after the first tap, and the offline worker caches `voice.js` at install (`sw-assets.json`). A slow or silent clip never stalls the game (each clip has a time limit). Mute turns off both voice and sound effects.
To change or add a clip: make `<id>.mp3` files (`w_<word>`, `l_<letter>`, `n_<1-9>`, `p_<prompt>`) in a folder outside the repo, then run `node road-school/tools/build.js <that folder>` (or `RS_AUDIO_SRC=<folder> ./road-school/tools/ship.sh`). The generator scripts are kept on the box outside the repo (clips.py has every text; gen_audio.py runs Piper and ffmpeg).

## Kid lock and full screen
The shared kids-kit lock (copied into `kit/` at ship time so it works offline). Orange button = full screen + lock. Hold the padlock in the bottom-right corner for 3 seconds to unlock. Back stays in the app while locked. Lock state: `rs_lock`. Sound setting: `rs_snd`. For a true tablet lock, use Fire App Pinning; a web page cannot replace that. Not yet tried on a real Fire.

## Publish and test
kids-kit's ship.sh and run.js only know owen-puzzles and mason-vehicles, so Road School has its own wrappers that reuse the kit (sync-kit.js, write-sw.js, tests/lib.js, tests/config.js) and touch only this folder:
- Publish: `./road-school/tools/ship.sh` from the repo root (fetch check, sync kit, clip list, cache bump with audio in the asset list, smoke tests, commit only road-school/, push; `SHIP_NO_PUSH=1` stops after the local commit).
- Smoke: `node road-school/tests/run.js smoke http://127.0.0.1:8765/road-school/` (1280x800, 800x1280)
- Full: `node road-school/tests/run.js full https://kjk89.github.io/road-school/` (all 11 tablet and phone sizes from kids-kit/tests/config.js)
Each size checks: Silk user agent with touch, two home cards, big tap targets on screen, no page errors and no outside requests, voice clips decode, one full sight-word round by real taps (with one wrong tap first), mastery saved, tracing A by touch along its roads (an off-road touch and a jump ahead must not move the car), next letter, the grown-up name then tracing the name, mute, the progress view, lock, gear hidden while locked, Back trap, multi-finger mashing, short hold stays locked, 3-second hold unlocks. Full mode also traces i, g, 8 and O. Then an offline reload: the app, the kit and the voice clips all load from the offline cache.
Serve the repo root (`python3 -m http.server 8765`) so `kit/` loads. Playwright comes from kids-kit/tests (`npm install` there once).

## Cache
Cache name is in sw.js (`road-school-vN`); ship.sh bumps it each publish.
