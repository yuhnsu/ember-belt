# Ember Belt — A Survey of the Shattered Belt

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/yuhnsu/ember-belt/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/yuhnsu/ember-belt/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

A complete, original space exploration game that plays offline in a desktop
browser from its own static files. Built for the [make.fun bounty
“Make the best space exploration game”](https://make.fun/bounty/best-space-exploration-game-20261204-1200).

## The game

Solace is dying. Chart what is left before the light goes out.

You pilot a survey ship from Meridian Station across a charted belt of
space: six sites to find, scan and log, then bring the survey home.

- **Fly**: `W` / `↑` thrust, `A` `D` steer, `S` brake — or click anywhere
  on the map to set an autopilot course. Thrust costs fuel, and drift is
  real: a route is a decision.
- **Survey**: fly to a ringed site and hold `E` (or hold the mouse on it)
  to scan. Each discovery adds resources and a line to the discovery log.
- **Fuel**: thrust burns it. Dock at Meridian Station to refuel, or mine
  the blue ice rocks (`E` nearby) for +26 fuel.
- **Hazards**: rocks hurt at speed. The hull does not forgive a careless
  approach.
- **Win**: survey all six sites — Theros, Veyl, Kargath, the Shattered
  Belt, the derelict SS Halcyon and the anomaly called the Whisper — then
  dock at Meridian Station. Score counts discoveries, cargo, time and
  leftover fuel.

## Play it

No build step, no network:

```sh
node serve.ts        # serves game/ on http://localhost:8080
```

Open the page in desktop Chrome and click or press Enter to launch.
`R` flies again after the mission ends.

Deterministic screenshots: `?shot=start|play|end&seed=1` renders one
fixed frame of the game for each state.

## Files

- `main.ts` — the entry program: copies `game/` and `screenshots/` to
  the output and writes `dossier.json` with the kit's `buildDossier`.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
- `game/index.html` — the page; everything else is under `game/src/`:
  - `config.js` — tuning numbers, palette, the six sites.
  - `random.js` — seeded random numbers (same seed, same belt).
  - `world.js` — the star, the station, the sites, the asteroids.
  - `ship.js` — thrust, drift, brake, fuel and hull.
  - `scan.js` — scanning, mining, the discovery log and the score.
  - `input.js` — keyboard and mouse.
  - `render.js` — all drawing: space, the ship, the HUD, the screens.
  - `audio.js` — small synthesized sounds (WebAudio, no files).
  - `shots.js` — the deterministic screenshot states.
  - `main.js` — the game loop and state machine.
- `screenshots/` — three real renders of the game's own code:
  `1-play.jpg` (surveying the belt), `2-end.jpg` (mission report),
  `3-start.jpg` (title).

Everything — names, art, sounds, code — is original, made for this game.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
