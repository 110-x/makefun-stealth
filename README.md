# THE QUIET ORRERY — A Nocturne in Three Rooms

[![make.fun · best-stealth-game-20261216-1200](https://make.fun/badge/best-stealth-game-20261216-1200.svg)](https://make.fun/bounty/best-stealth-game-20261216-1200?utm_source=github&utm_medium=readme&utm_campaign=best-stealth-game-20261216-1200)
[![rank](https://make.fun/badge/best-stealth-game-20261216-1200/110-x/makefun-stealth/rank.svg)](https://make.fun/bounty/best-stealth-game-20261216-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-stealth-game-20261216-1200)
[![reward](https://make.fun/badge/best-stealth-game-20261216-1200/110-x/makefun-stealth/reward.svg)](https://make.fun/bounty/best-stealth-game-20261216-1200?utm_source=github&utm_medium=readme&utm_campaign=best-stealth-game-20261216-1200)

**THE QUIET ORRERY** is an original top-down stealth game set in a sleeping museum of time. You are a small hooded thief with a teal scarf and a pouch of echo pearls. The clockwork wardens have lanterns for eyes. Slip between their amber vision cones, use glass cabinets and plinths as cover, vanish into velvet drapes, pull brass levers to douse the chandeliers, recover three escapement keys in each room, and reach its moon gate before the night is out.

It runs entirely in a desktop browser from static files. **No network requests, no external assets, no libraries, no fonts to download:** every tile, gear, pendulum, moth, drape, note and sound is made by the code in this repository.

![The Quiet Orrery — The Meridian Chamber, cover frame](screenshots/01-meridian-chamber.jpg)

## The Night's Work

Each room asks for the same deceptively simple thing in its own way: **find three escapement keys, then enter the glowing moon gate**. Keys leap to your hand as you pass. The gate stays sealed until all three are wound.

| Room | The wardens | The twist | Par | Echoes |
|---|---|---|---|---|
| **I · The Vestibule of Seconds** | The Lantern Warden circles the central armillary; the East Sentinel turns its long cone before the gate. | A clean first lesson in reading cones and timing a ring: three velvet drapes, two wardens, one quiet way through. | 01:45 | 4 |
| **II · The Gallery of Pendulums** | The Long Hand and the Short Hand pace the two long aisles in opposite directions; the Pendulum Eye holds the east wing. | A brass lever by the western drapes douses the gallery chandeliers. In the dark, a lantern takes far longer to recognise you. | 02:15 | 5 |
| **III · The Meridian Chamber** | The tireless Meridian Warden circles the whole twin-plinth chamber; the Counterweight walks the east aisle; the Axle Eye sweeps two wide beams from the centre. | Two levers kill the west and east chandelier banks independently. Four drapes, three moving cones and the longest route in the museum. | 02:30 | 5 |

### How stealth works

- **Vision cones are real light.** Guard cones are ray-cast against every solid cabinet, plinth and screen; if a cone is cut off by cover, the warden cannot see through that cover either. A warden's lantern is amber on patrol, shifts through orange while suspicious, and burns red when hunting.
- **Being noticed is gradual.** A ring fills around a warden while you stand in its light, and another closes around your thief. A `?` means a warden is listening or searching; a `!` means it has raised the alarm. Suspicion is not yet an alarm — slip out of the light and the search can fade. The instant a warden starts hunting, the **Unseen** star is lost, even if you escape.
- **Wardens have moods.** Each one runs a readable state machine: `patrol → suspicious → investigate → search → return`, with `hunt` when the ring closes. A suspicious warden turns its lantern toward you. An investigator walks to the last noise or sighting. A searcher sweeps the spot left and right, then walks back to its round. A hunter chases your last known position and gives up into a search if you break line of sight.
- **The dark is your friend.** A lit floor feeds detection faster; shadows slow it markedly. Pull a lever with `E` to switch that chandelier bank off. Each lever is labelled `ON` / `OFF` and the floor visibly deepens into blue gloom when its lights die. Some sconces in the east wing stay lit so the moon gate never disappears.
- **Creep or hurry, never both.** `Ctrl` (or `C`) makes you a smaller, slower silhouette that feeds lanterns only two-thirds as fast. `Shift` sprints and drains your breath bar; quick heels on bare parquet also carry to any warden within earshot. Rugs soften footsteps.
- **Echo pearls are for misdirection.** Left-click casts a pearl toward the cursor. It rings where it lands; every warden within the chime's radius (250 px) turns and walks toward that noise, then sweeps the spot. Pearls are limited, so pick your moment. You can throw from inside a drape.
- **Velvet drapes hide you completely.** Stand by a teal drape and press `E` to vanish inside it. While hidden no lantern can see you and no hunt can catch you. Press `E` again, or try to move, to slip back out.
- **Solid cover shapes every route.** Glass exhibition cabinets and brass plinths stop both feet and lantern rays. Some rooms have narrow passages behind furniture that are safe from a sweeping eye but slow to enter.

### Stars & progress

Every room is graded on three patient virtues:

| Star | How to earn it |
|---|---|
| **Unseen** | Never let a warden enter the hunting state or raise the alarm. |
| **Swift** | Finish within the room's par time. |
| **Stargazer** | Recover all three optional star seals scattered through the room. |

The best star count and fastest time per room are kept in `localStorage`; finishing a room opens the next one on the title shelf. The title parlour keeps a quiet gilt tally — `7 / 9 STARS GATHERED` — and when every room has a record, the final ledger reads **Museum restored** with the total. Stars are independent, so a cautious ghost who misses the time can return for a faster route, and a speed-runner can come back for the seals.

## Controls

| Input | Action |
|---|---|
| `W` `A` `S` `D` or arrow keys | Move quietly |
| `Shift` | Hurry — faster, noisier, burns your breath |
| `Ctrl` (or `C`) | Creep — smaller silhouette, slower, harder to see |
| Left mouse button | Cast an echo pearl toward the cursor |
| `E` | Hide in / leave a velvet drape, pull a brass lever to douse or relight its lamps |
| `Esc` or `P` | Pause / resume |
| `R` | Retry immediately from pause or a result screen |
| `M` | Sound on / off |
| `Enter` / `Space` | Begin / continue from title, or advance from a result screen |

The entire game can be played with one hand on the keyboard and one on the mouse. Menus, chapter cards, pause, how-to-play, caught and victory screens are all mouse-clickable; the primary button is always the warm brass one.

## Screenshots

All four are real gameplay frames captured from the browser build at 1280×800, with no compositing or retouching beyond JPEG compression.

| | |
|---|---|
| ![The Gallery of Pendulums, lamps lit](screenshots/02-gallery-of-pendulums.jpg) **The Gallery of Pendulums** — all lamps lit. The thief has just lifted the Brass Escapement at the top-left; HUD reads `1/3` keys, `1/3` star seals, `UNSEEN`. Three wardens and their cones are visible across the two long aisles. | ![An echo pearl distracts a warden in the Vestibule](screenshots/03-echo-in-the-vestibule.jpg) **The Vestibule of Seconds** — an echo pearl rings out beside the Lantern Warden. Its `?` and filling awareness arc show it turning to investigate the teal disturbance; the HUD reads `SEARCHING`. |
| ![The Meridian Chamber — three stars](screenshots/04-three-stars.jpg) **The Meridian Chamber** — the result ledger from the final run of a complete three-room keyboard playthrough in `00:27.7`: Unseen, Swift and Stargazer all earned, three keys wound, three star seals recovered, zero alarms, and the museum-wide closing line **“Museum restored — 7 of 9 stars. The city’s clocks remember their time.”** | ![Cover — The Meridian Chamber](screenshots/01-meridian-chamber.jpg) **Cover: The Meridian Chamber** at `00:03.1`. The master chamber seen from above: twin armillary and astrolabe plinths, the Axle Eye in the central aisle, the orbiting Meridian Warden and eastern Counterweight, both chandelier levers, four velvet drapes, three keys, three seals and the sealed moon gate top-right. |

## How it is built

- **Canvas 2D, zero dependencies.** The 1280×800 stage scales as a crisp 16:10 image inside the window. The title parlour, astrolabe artwork, HUD and every sprite are vector paths drawn at runtime.
- **Two-layer painting.** `game/src/art.js` paints each room once into a cached offscreen static layer: individually tinted parquet tiles, a monumental inlaid astrolabe floor, woven rugs with fringe and three motif styles (`orrery`, `diamonds`, `stars`), velvet drape booths with pelmets and tassels, and glass cabinets with twelve distinct hand-coded exhibit emblems — pocket watches, an orrery, an armillary sphere, an hourglass, clockwork moths, a celestial globe, an astrolabe, a music box, a pendulum long-case clock, a telescope, a frozen comet and a clockwork crown. `game/src/renderer.js` adds animated light pools, drifting dust, translucent cones with scanning pulses, characters, particles and prompts.
- **Deterministic art.** All procedural fleck, star, grain and tile-tint placement comes from a seeded PRNG, so every room paints the same way each run.
- **Readable clockwork wardens.** `game/src/game.js` implements the per-warden perception and state machine. Vision uses a segment-vs-rectangle line-of-sight test; a fan of 34 ray casts against the room's solids builds each visible cone polygon, so drawn light and actual detection geometry are the same thing. Echo pearls and sprint steps emit typed noise events that nearby non-hunting wardens investigate.
- **Audio entirely synthesised.** `game/src/audio.js` creates a slow midnight drone, clock tick that quickens with tension, a two-beat heart pulse while hunted, carpet-damped footsteps, bell-like key chimes, star-seal sparkles, echo pearl throws and chimes, lever groans, suspicion blips, the alarm fanfare, the caught thud and a rising victory chord — all with WebAudio oscillators, filters and generated noise. Audio starts lazily on the first click or key press.
- **No dead-end states.** Every screen has a pointer button and a keyboard route; pause, caught, victory and how-to-play were laid out together so buttons never overlap text. Best scores save silently when storage is unavailable.
- **Accessible by default.** The canvas carries a full text label; a polite live region announces rooms, recoveries, suspicion, alarms and results; all interactions work by keyboard or pointer; the shell respects `prefers-reduced-motion`.
- **Tested rules.** Pure geometry, scoring and room-blueprint tests run under Node's built-in test runner. Blueprint checks catch items inside furniture, pather paths through solids, missing keys/seals or malformed wardens before a build is entered.

### Repository map

```
game/
  index.html          static shell, canvas and fallback text
  styles.css          dark gallery surround and responsive 16:10 stage
  favicon.svg         original little orrery mark
  src/
    config.js         palette, fonts, constants
    utils.js          pure vector maths, ray casting, collision, scoring
    levels.js         three room blueprints: props, drapes, keys, seals, levers, lamps, wardens
    art.js            procedural painting of every static object and exhibit
    renderer.js       light, darkness, cones, wardens, thief, collectibles, particles
    ui.js             title astrolabe, how-to-play, HUD, toasts, pause/caught/victory
    audio.js          WebAudio synthesis
    game.js           simulation, input actions, warden AI, noise, saving
    main.js           boot, pointer/keyboard mapping, animation loop
test/orrery.test.mjs  pure-rule and blueprint regression tests
screenshots/          four browser-captured JPEG frames (1280x800, each under 256 KiB)
main.ts serve.ts      deterministic dossier builder and tiny local static server
vendor/               make.fun's unmodified makefun-game.ts dossier helper
shots.json            notes for each screenshot frame
```

## Verified in a real browser

- **Room I — `00:17.4`, 2 stars (Unseen, Swift).** A continuous keyboard playthrough started from the title button, collected Ruby, Cobalt and Amber escapements, and reached the gate unseen. Handling sprint/death was separately tested: idling in a patrol path raises `HUNTED`, the Lantern Warden catches the thief, and the caught ledger with Retry/Title is shown.
- **Room II — `01:16.6`, 2 stars (Unseen, Swift).** Pressing `Enter` on the Room I ledger opened Room II on the title tally. The thief pulled the western lever, crossed both aisles using the upper corridor and the two gallery drapes, recovered the three escapements, and slipped out through the east moon gate while the wardens were far down their rounds. Echo distraction was separately observed drawing a warden into `investigate` with a `?` marker.
- **Room III — `00:27.7`, 3 stars (Unseen, Swift, Stargazer).** Continuing from Room II, the west chandeliers were doused, all three escapements and all three star seals were gathered, the thief hid from the orbiting Meridian Warden and the eastern Counterweight, then followed the Counterweight up its aisle and sprinted through the open gate as it reached the top. Result: zero alarms and the museum-wide **Museum restored — 7 of 9 stars** ledger. The title screen afterwards showed all three rooms unlocked with `2★ / 2★ / 3★` records and `7 / 9 STARS GATHERED`.
- Interaction checks covered mouse casting, hide/leave with `E`, lever toggles, pause, restart, auto-pausing when the tab hides, all three special star conditions, museum-total arithmetic with partial saves, and persisting best results/reloads.

## Run it

Requires Node.js 22.18 or newer and a desktop browser.

```sh
node serve.ts --port 8080
# open http://localhost:8080
```

The game itself is plain static files in `game/`; any static file server works. There is no build step, no package install and no network traffic at runtime.

```sh
node --test test/orrery.test.mjs     # geometry, scoring and blueprint checks for all three rooms
MAKEFUN_OUTPUT_DIR=out node main.ts  # build out/game, out/screenshots, out/dossier.json
```

On Windows PowerShell: `$env:MAKEFUN_OUTPUT_DIR='out'; node main.ts`.

## Originality

The name, museum, wardens, exhibits, echo pearls, moon gates, visual language and code are original work made for this make.fun bounty. The look leans on nocturnal museum glass, midnight blue parquet, teal velvet, brass astrolabes and warm amber lantern cones rather than any existing stealth game. No image, font, audio or code asset was downloaded for the game; the only vendored file is make.fun's required `vendor/makefun-game.ts` dossier helper, copied byte-for-byte from the official starter.

## License

MIT — see [LICENSE](LICENSE).
