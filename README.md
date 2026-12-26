# Spacemarun

Rough playable version: three lanes, six chasers, eight deaths, one scream. He survives four hits (helmet, top, bottoms, underwear), and each stage has its own run, jump and duck. The fifth hit ends the run. Loot and close calls build one combo (up to x5) that a hit wipes out; values and steps are in `src/sim.ts`. Five temporary power-ups. Every 520 m orcs, space elves or bugs take over the station for 300 m (`invasionAt`), with only their own obstacles (`SETS`) and one living enemy each (`FOE`). Tap or F squirts, landing on a low one stomps it. Double tap anywhere or E uses the class special; so does a tap on the diamond, while a swipe that starts on or crosses it is still a swipe. A hit while it is ready sets it off instead of costing armour (`rescue` in `src/sim.. Obstacles are all Warhammer lore jokes under our own names and shapes: see the comments above each `make…` function in `src/view.ts`, and `SHAPE` in `src/sim.ts` for how each is dodged and when it first appears.

- `npm install`, then `npm run dev` to play locally, `npm run build` for one self-contained `dist/index.html`.
- `npm test` checks that every course can be beaten and that replaying the recorded moves gives the same score.
- `node tests/play.mjs` plays the built page with real keys and swipes (needs Chrome).

`src/sim.ts` holds the rules and never touches the screen or the clock, so a server can replay a run later.
`src/surface.ts` is the look: one shader for every solid thing, its textures (made in code at load), worn edges and dark corners baked once per shape. Gold rings mean grab, a red glow on the floor means dodge, blue targets mean his blaster works on it. `View.settle` steps down sharpness, then reflections, on phones that can't keep up.
`src/hero.ts` models him, once per class, from scratch. Proportions follow the Space Marine 2 armour on request (big trimmed shoulders, sunken helmet, flared shins); badges stay ours (eggs, bacon), with no eagles, skulls, chapter symbols or real names. He runs backward to watch Gulp, glances ahead every few seconds (`View.glance`), and turns round only for the Bulwark's charge.
Shooting is `View.shoot`: it blends over the running pose, turning hips, waist (`torso`), head, both arms and the gun, with a kick.
The screens: `src/style.css` holds the whole look (dark glass, brass lines, bone text, steel blue for the picked button) and the seven small class shapes, all our own drawing. Lettering is Cinzel for the name, Chakra Petch for headings and Rajdhani for the rest. The red bar is his health, and the three pale plates under it are helmet, top and bottoms. The bar on the right is how close the chaser is. `radio()` in `src/main.ts` writes the subtitles as `[NAME] line`.

The lesson: `src/tutorial.ts` has six steps. The runner has no class until the last one, where he gets the picked class and a nearly full special. The key list on the title and pause screens is `HELP` in `src/main.ts`, and is hidden on touch screens.

Classes: `Class` in `src/sim.ts` has the rules (perk, and a special that charges with loot), `CLASS` in `src/main.ts` the words. All classes are open from the start, and stand spinning on the title screen (`View.lineup` places them, `View.title` moves them). The Sniper's shots go 90 m and through every enemy in the lane (`Sim.shot`), and his cloak lets him run through anything (`Sim.cloak`, drawn by `View.ghost`). The Techmarine's shoulder gun fires into the lane on the right with every shot, or the left one when he is in the right lane, and his sentry gun (`Sim.sentry`, `makeSentry` in `src/hero.ts`) lands about three seconds ahead and clears every lane. Tactical's scan is `Sim.plan` (which lanes are safe), `Sim.steer` (he takes them himself, and a swipe takes over for a moment) and `View.lead` (the green line). `npm test` prints how the classes compare with the same clumsy player. The Vanguard's grapple drags in loot from every lane and ends in a kick that clears them. Each change of lane adds one to its charge, at most every 0.75 s (`STEP_REST`). The Heavy gets one explosive bullet every 300 m (`BOOM_EVERY`, `Sim.blow`); his next shot uses it on everything in his lane. Both came with rules 5; older runs still replay by their own. `RULES` in `src/sim.ts` is the version of the scoring rules: runs carry it, so raise it and keep the old behaviour whenever a change would alter the score of a run already played. The charge shows on the dial under Pause (`special()` in `src/main.ts`), and a gold glow at his feet means ready. Perks explain themselves in `TRY` (a card on the first run with a class, saved as `spacemarun.tried.<class>`), on the class and pause screens, and with a reaction when they kick in. Assault's five bonks are `Sim.hammer`.
`src/tutorial.ts` is the first-play lesson: a fixed course where the clock stops until the right move is made. Finishing or skipping it saves `spacemarun.learned`.
`src/cave.ts` is the hole in the floor and the cave under it. `holeFrom` in `src/sim.ts` says where. The rock and gravel in `src/scan` are Poly Haven photo scans (CC0): [Rock Face 03](https://polyhaven.com/a/rock_face_03) and [Gravelly Sand](https://polyhaven.com/a/gravelly_sand). The idea of one big drop came from [Sunfall Rapids](https://github.com/JasonMichalas/sunfall-rapids). None of its code is used, because it has no licence.
`src/view.ts` draws, `src/audio.ts` makes the sound, `src/main.ts` handles input and menus.
The name is set in `src/config.ts` (and the page title in `index.html`).

The Commander is a computer voice generated with meSpeak. All other sounds and shapes are made in code.

## Places

Every fall down the hole ends in a new place. `src/places.ts` describes the six of them (frame, scenery outside, landmark, signs, colours) and `src/order.ts` shuffles them for each run. Each has its own painted floor and loose floor markings in `src/floors.ts`. To add a place, add an entry to `PLACES`, and one to `PAINT` and `PRINTS`.

## Double jump

The Assault's second jump clears anything that stands on the floor (`OVER` in `src/sim.ts`), for a bonus. One jump never clears a tall thing, and what hangs from the roof still needs a slide.

## Who chases him
Six chasers: Gulp, Dad on the Golden Toilet, the Pile of Shame, the Blood Drive, the Heresy Inspector and the Whole WAAAGH. One is dealt per run, shuffled, all six before a repeat (`draw` in `src/main.ts`); the first run ever is always Gulp. It changes only looks, sound and lines, never the rules in `src/sim.ts`, where being caught is still called `gulp`.
- `src/hunters.ts`: names, lines, death reports, and the timing of what is said and heard in each death scene.
- `src/chasers.ts`: the models, how each closes in round the screen, and each death scene (`act`, a plain function of time).
A tap skips a scene straight to a new run. The new best is saved at the moment of death, so skipping never loses it.

## The realistic look

- **Scans.** `src/scan/tone.webp` and `bump.webp` hold 16 photo scans in one stack (`GRAINS` in `src/surface.ts` lists them in order). `python3 tools/scans.py <folder of clones>` makes them. All are CC0 (free for anyone, no credit required). From [Poly Haven](https://polyhaven.com/textures): green_metal_rust, rusty_metal_05, rusty_metal_04, concrete_floor_02, metal_plate, brown_planks_03, hessian_230, castle_brick_07, brown_mud_03, concrete_floor_worn_02. From [ambientCG](https://ambientcg.com): Metal005, Metal024, Leather014, Marble016, Asphalt012, Leather004.
- **Reflections.** `src/scan/room.webp` is Poly Haven's "Dresden Station Night" (CC0) as a mirror ball, made by `tools/mirror.py`.
- **Models.** Still described in code out of simple parts. `tools/capture.mjs` writes the parts down, `tools/forge.py` resculpts them in Blender (edges cut and worn, flesh melted together, corners darkened, a plainer copy for far away) and packs them into `src/scan/models.bin`; `src/forge.ts` opens it. **After changing any model:** build, run both tools, build again (the commands are at the top of `tools/forge.py`). A model that isn't in the pack still shows, built from its plain parts.
- **Air.** `src/air.ts`: light falling from the lamps, and dust. Off in the lighter setting.

## Names and the leaderboard

`src/board.ts` keeps the scores in the best place it can reach, and `src/names.ts` says what a player may be called:

1. **The public site**: the score service in `server/scores.ts`. It keeps the board in this repo, as `scores.json` on a branch called `scores`. It never believes a score: the page sends the seed and every key press, and the service plays the run again with the same rules (`replay` in `src/sim.ts`). So **a change to the rules must go live for the page and the service together**, which one deploy does.
2. **The Claude page** it is being tried on: that page's own storage.
3. Otherwise only the player's own device.

The page never holds a key to anything. To take someone off the board, edit `scores.json` on the `scores` branch.

### Putting it online for free (Vercel)

1. On GitHub, make a [fine-grained token](https://github.com/settings/personal-access-tokens/new) for this one repo, with **Contents: read and write** and nothing else.
2. On [Vercel](https://vercel.com/new), sign in with GitHub and import this repo. Before pressing Deploy, add an environment variable named `SCORES_TOKEN` and paste the token there. Never put it in a file here.
3. Press Deploy. Every push to `main` updates the site.

`npm run build` also writes `api/scores.js` (the service, packed into one file). It is checked in because the host looks for it before building.

## Working on it

`npm install`, then `npm run dev` to play, `npm run build` to pack it, `npm test` for the rules and the score service, and `node tests/play.mjs` to play the built page in a real browser (needs Chrome).

The opening shot: Run on the title screen plays one unbroken camera move (`src/opening.ts` has the times and the path, `View.opening` draws it), from the line-up to his face, round him, and into the first frame of the run. The rules only start counting when it ends. A tap makes it four times as fast, and running again after a death skips it, as does a device set to reduce motion.

The logo for the home screen and browser tab is in `public/`: `icon-180.png` is the iPhone's, and `app.webmanifest` lists the Android ones. They sit beside the page, so the page itself still works alone.
