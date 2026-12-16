# THE QUIET ORRERY — A Nocturne in Three Rooms

[![make.fun · best-stealth-game-20261216-1200](https://make.fun/badge/best-stealth-game-20261216-1200.svg)](https://make.fun/bounty/best-stealth-game-20261216-1200?utm_source=github&utm_medium=readme&utm_campaign=best-stealth-game-20261216-1200)
[![rank](https://make.fun/badge/best-stealth-game-20261216-1200/110-x/makefun-stealth/rank.svg)](https://make.fun/bounty/best-stealth-game-20261216-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-stealth-game-20261216-1200)
[![reward](https://make.fun/badge/best-stealth-game-20261216-1200/110-x/makefun-stealth/reward.svg)](https://make.fun/bounty/best-stealth-game-20261216-1200?utm_source=github&utm_medium=readme&utm_campaign=best-stealth-game-20261216-1200)

**THE QUIET ORRERY** is an original top-down stealth game set in a sleeping museum of time. You are a small hooded thief with a teal scarf and four echo pearls. The clockwork wardens have lanterns for eyes. Slip between their amber vision cones, use glass cabinets and plinths as cover, vanish into velvet drapes, recover the three escapement keys, and reach the moon gate before the night is out.

It runs entirely in a desktop browser from static files. No network requests, no external assets, no libraries, no fonts to download: every tile, gear, moth, drape, note and sound is made by the code in this repository.

![The Quiet Orrery — gameplay cover](screenshots/01-vestibule-lanterns.jpg)

## The Night's Work

Each room asks for the same simple thing in a different way: **find three escapement keys, then enter the glowing moon gate**. Keys leap to your hand as you pass. The gate stays sealed until all three are wound.

Stealth is readable at a glance:

- **Vision cones are real light.** Guard cones are ray-cast against every solid cabinet, plinth and screen; if a cone is cut off, the warden cannot see through the cover either. A warden's lantern flips from amber to orange when it grows suspicious and to red when it hunts.
- **Being noticed is gradual.** A ring fills around a warden while you stand in its light. A `?` means it is listening or searching; a `!` means it has raised the alarm. Break line of sight, use a drape, or put cover between you and it and the search eventually fades — though the **Unseen** star is lost the moment an alarm is raised.
- **The dark is your friend.** A lit floor feeds detection faster; shadows slow it. Creeping makes you a smaller, slower target. Sprinting is the fastest way clear, but burns your breath and sends noisy footsteps to any warden within earshot.
- **Echo pearls are for misdirection.** Left-click throws a pearl toward the cursor. It rings where it lands; every warden within the chime's radius walks toward that noise and sweeps the spot. Pearls are limited, so pick your moment.
- **Velvet drapes hide you completely.** Stand by a teal drape and press E to vanish inside it. You can still throw echo pearls while hidden. Press E again, or try to move, to slip back out.

### Stars

Every room is graded on three patient virtues:

| Star | How to earn it |
|---|---|
| **Unseen** | Never let a warden raise the alarm. |
| **Swift** | Finish within the room's par time. |
| **Stargazer** | Recover all three optional star seals hidden in the room. |

The best star count and fastest time per room are saved in `localStorage`.

## Controls

| Input | Action |
|---|---|
| `W` `A` `S` `D` or arrow keys | Move quietly |
| `Shift` | Hurry — faster, noisier, drains your breath bar |
| `Ctrl` (or `C`) | Creep — smaller silhouette, slower, harder to see |
| Left mouse button | Cast an echo pearl toward the cursor |
| `E` | Hide in / leave a velvet drape, pull brass levers |
| `Esc` or `P` | Pause / resume |
| `R` | Retry immediately from pause or a result screen |
| `M` | Sound on / off |
| `Enter` / `Space` | Start the night, or continue from a result screen |

## Screenshots

All are real, unedited gameplay frames from the browser build.

| | |
|---|---|
| ![Echo pearl distracts the Lantern Warden](screenshots/02-echo-in-the-dark.jpg) An echo pearl rings out; the Lantern Warden turns to investigate the noise. | ![The hour is kept — victory ledger](screenshots/03-hour-is-kept.jpg) The victory ledger shows which of the three stars were earned. |

## How it is built

- **Canvas 2D, zero dependencies.** The 1280×800 stage scales as a 16:10 image inside the window. The interface, title parlour, astrolabe art and every sprite are vector paths drawn at runtime.
- **Two-layer painting.** `game/src/art.js` paints each room once into an offscreen static layer: parquet tiles, a monumental inlaid astrolabe, woven rugs with fringe, velvet drape booths, glass cabinets with individually drawn exhibits (clocks, an orrery, an armillary sphere, hourglass, clockwork moths, a celestial globe), brass frame and wall moldings. `game/src/renderer.js` adds animated light pools, drifting dust, translucent cones with scanning pulses, characters, particles and interface.
- **Deterministic art.** All procedural fleck, star and grain placement comes from a seeded PRNG, so rooms look the same every run.
- **Readable clockwork wardens.** `game/src/game.js` implements a small state machine per warden: patrol → suspicious → investigate → search → return, plus hunt. Vision uses line-of-sight segment tests against solid furniture; a fan of ray-cast rays builds the visible cone polygon.
- **Synthesised sound.** `game/src/audio.js` creates a quiet midnight drone, clock ticks, footsteps with carpet damping, bell-like key chimes, echo pearl tinkles and a victory chord using only WebAudio oscillators, filters and generated noise. The audio context starts lazily on the first click or key press.
- **Accessible by default.** The canvas has a full text label, a polite live region announces major state changes, all interactions are keyboard or pointer accessible, and `prefers-reduced-motion` is respected in the shell.
- **Tested rules.** Pure geometry, scoring and room-blueprint checks run under Node's built-in test runner.

### Repository map

```
game/
  index.html          static shell, canvas and fallback text
  styles.css          dark gallery surround and responsive 16:10 stage
  favicon.svg         original little orrery mark
  src/
    config.js         palette, fonts, constants
    utils.js          pure vector maths, ray casting, collision, stars
    levels.js         room blueprints: props, drapes, keys, seals, lamps, wardens
    art.js            procedural painting of every static object
    renderer.js       light, cones, wardens, thief, collectibles, particles
    ui.js             title, how-to-play, HUD, toasts, pause/caught/victory
    audio.js          WebAudio synthesis
    game.js           simulation, input actions, warden state machine, saving
    main.js           boot, pointer/keyboard mapping, animation loop
test/orrery.test.mjs  pure-rule and blueprint regression tests
screenshots/          browser-captured JPEG frames (1280x800)
main.ts serve.ts      deterministic dossier builder and tiny local static server
vendor/               make.fun's unmodified makefun-game.ts dossier helper
shots.json            notes for each screenshot frame
```

## Run it

Requires Node.js 22.18 or newer and a desktop browser.

```sh
node serve.ts --port 8080
# open http://localhost:8080
```

The game itself is plain static files in `game/`; any static file server works. There is no build step, no package install and no network traffic at runtime.

```sh
node --test test/orrery.test.mjs     # geometry, scoring and blueprint checks
MAKEFUN_OUTPUT_DIR=out node main.ts  # build out/game, out/screenshots, out/dossier.json
```

On Windows PowerShell: `$env:MAKEFUN_OUTPUT_DIR='out'; node main.ts`.

## Design notes

The title and rooms are original work made for this make.fun bounty. The visual language leans on nocturnal museum glass, midnight blue parquet, teal velvet, brass astrolabes and warm amber lantern cones instead of reference to any existing stealth game. The name, the museum, the wardens, the echo pearls and the moon gate are all new.

The game is played with both hands: the left hand reads a warden's cone and moves through cover; the mouse casts a decoy or clicks a menu. There are no random enemy spawns or hidden dice — every guard's round is deterministic, so a clean route can be learned, improved and mastered. Stars reward three different virtues: caution, route knowledge and curiosity.

## License

MIT — see [LICENSE](LICENSE).
