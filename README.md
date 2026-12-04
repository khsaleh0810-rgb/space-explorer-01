# Starlight Survey

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/khsaleh0810-rgb/space-explorer-01/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/khsaleh0810-rgb/space-explorer-01/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

An original space exploration game for the make.fun bounty
"Make the best space exploration game" — see the bounty at https://make.fun/bounty/best-space-exploration-game-20261204-1200. Pilot a survey ship across a
procedurally generated star sector (one fixed seed, so every pilot flies
the same map), scan all six sites, and bring the resources home.

## The sector

Six sites worth reaching, each with its own look and its own yield:

| Site | Kind | Scan yields |
| --- | --- | --- |
| EMBER-9 | Ember world | +14 Helium-3, +6 Titanium |
| GLACIER-7 | Ice world | +10 Helium-3, +12 Titanium |
| HALCYON | Ringed gas giant | +8 Helium-3, +4 Titanium, +2 Exotic Matter |
| RELIC STATION | Derelict station | +16 Titanium, +1 Exotic Matter |
| KESTREL BELT | Asteroid field | +10 Titanium, +2 Exotic Matter |
| PELAGIA | Ocean world | +12 Helium-3, +8 Titanium |

Home is **Aurora Gate**, the station you launch from — hold close to it to
refuel. Salvage pods drift between the sites; fly over one to scoop a
little extra resource.

## What makes a route a decision

- **Fuel** drains while you thrust and refills only near Aurora Gate, so
  every long leg out is a commitment.
- **Hull** takes damage from asteroid collisions in the Kestrel Belt and
  from **solar flares**, which arrive on a cycle with a warning first —
  shelter inside Aurora Gate's shield range while one burns.
- **Scanning** takes 2.5 seconds inside a site's range; drift out of range
  and the scan stalls.
- Survey all six sites to complete the sector. Lose your hull or run dry
  far from home and the mission is over.

## Controls

- **WASD / arrow keys** — thrust (any manual thrust cancels the autopilot)
- **Click** — set an autopilot waypoint; click a nearby site to scan it
- **E** — scan the site in range
- **R** — restart after a win or a loss
- **M** — mute the sound

The HUD shows your resource figures (Helium-3, Titanium, Exotic Matter),
fuel and hull, the survey count and the mission clock. The **Ship's Log**
on the right records every finding as it happens, and the sector map in
the corner shows where you are and what is left to survey.

## How to run

No build step, no network: everything is static files under `game/`.

```sh
node serve.ts
# open http://localhost:8080
```

Or serve `game/` with any static HTTP server and open `index.html`.

## Structure

- `game/index.html` — the page, canvas and stylesheet link
- `game/style.css` — page styling
- `game/src/main.js` — bootstrap, game loop, camera, screenshot staging
- `game/src/game.js` — the rules: screens, scanning, resources, log, flares
- `game/src/world.js` — the sector: sites, asteroids, pods, starfield
- `game/src/ship.js` — ship physics, thrust, autopilot
- `game/src/render.js` — all drawing: planets, ship, HUD, log, screens
- `game/src/input.js` — keyboard and mouse input
- `game/src/audio.js` — synthesised WebAudio bleeps (no sound files)
- `game/src/rng.js` — seeded random numbers for the deterministic sector
- `main.ts` — the make.fun hand-in program (copies `game/` + `screenshots/`,
  writes `dossier.json`)
- `screenshots/` — 3–4 real renders of the game

## Screenshots

Taken with Playwright from the game's own code (`?shot=start|play|scan|win`
stages each scene deterministically): title screen, mid-play flight near
Halcyon, a scan of Pelagia in progress, and the victory screen.

## License

MIT — see `LICENSE`.
