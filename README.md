# ASTRA DRIFT — Penambang Sabuk Asteroid

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/danigbest/best-space-exploration-game-20261204/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/danigbest/best-space-exploration-game-20261204/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

An original 2D space exploration game for the make.fun bounty
[**Make the best space exploration game**](https://make.fun/c/best-space-exploration-game-20261204-1200)
($175, Games, deadline 7 Dec 2026 12:00 UTC). Vanilla JavaScript on one
canvas, no libraries, no build step, 100% offline — every file the game loads
lives under `game/`.

## The game

You are a contract miner in **Veyra Reach**, a small star system around the
star **Solmara**. The Veyra Cooperative will pay **600 credits** for a full
hold of belt ore — but your fuel is the clock, and it only comes back at a
price.

- **Mine the belt.** Hold the mouse (or Space) and the mining laser bites the
  nearest asteroid in range. Rocks hold **ice** (2 cr), **metal** (3 cr) and
  **crystal** (6 cr); a depleted rock is done, so keep moving.
- **Chart three worlds.** Fly close to **Kestrel Prime** (iron plains),
  **Thalassa Veil** (a frozen ocean world) and **Emberlyn** (singing crystal
  spires) and hold **E** to scan each one: +25 credits and a line in the
  discovery log.
- **Trade at Haven Ring.** Dock slow and close, press **F**: sell the whole
  hold, buy fuel back at 1 credit per 2 fuel. No ore, no credits, no fuel.
- **Stay alive.** Hard hits on rocks cost hull; fuel at zero with no dock in
  reach ends the run adrift. Bank 600 credits and the contract is complete.

Fuel makes every route a decision: the far crystal rocks pay best, but the
burn home is long. Discoveries change the next move — a scanned planet pays
for the detour, and the log remembers everything you found.

## How to play

Open `game/index.html` in desktop Chrome (or serve `game/` with any static
server). No network request is made; no account, no storage.

| Control | Action |
| --- | --- |
| WASD / arrow keys | Thrust (burns fuel, ship drifts with inertia) |
| Hold mouse / Space | Mining laser (nearest asteroid in range) |
| Click empty space | Set a nav marker (arrow + distance when off-screen) |
| E (hold) | Scan a nearby planet |
| F | Dock & trade at Haven Ring (sell ore, buy fuel) |
| M | Full system map (click a body to navigate to it) |
| P | Pause |
| U | Mute / unmute |
| Enter / click | Launch from the title screen, fly again after the end |

The HUD shows fuel, hull, ice / metal / crystal cargo, credits against the
600 goal, mission time and discoveries found. The **Discovery Log** (right)
records every first ore, scan, sale and depletion. The **minimap**
(bottom-right) shows Solmara, the three planets, Haven Ring, your ship and
your nav marker. Sound is synthesized live with WebAudio — no audio files.

## Source structure

All game code is original, written for this entry in this session. One file,
one job:

| File | Job |
| --- | --- |
| `game/index.html` | Page + canvas shell, loads the game |
| `game/src/main.js` | Game loop, screens, input wiring, screenshot mode (`?shot=`) |
| `game/src/config.js` | Every tunable number: world, ship, ores, prices, bodies |
| `game/src/random.js` | Seeded RNG (mulberry32) + small math helpers |
| `game/src/world.js` | System generation, physics step, mining / scan / dock / log rules |
| `game/src/input.js` | Keyboard + mouse state |
| `game/src/render.js` | All canvas drawing: sky, planets, ship, HUD, log, minimap, maps, screens |
| `game/src/audio.js` | WebAudio synth blips (mine, scan, dock, alarm, win) |
| `game/src/shots.js` | Screenshot scenes: plays the real rules forward with an autopilot |
| `main.ts` | Entry program: empties `/output` entry-by-entry, copies `game/` + `screenshots/`, writes `dossier.json` |
| `vendor/makefun-game.ts` | Kit library, copied unchanged |

## Screenshots

Real renders of this game's own code, taken in headless Chrome from
`?shot=` scenes that play the rules forward (see `BUILD-LOG.md`):

1. `1-title.jpg` — title screen over the belt, Solmara rising.
2. `2-play.jpg` — mining in the belt: laser on a rock, HUD resources, discovery log, minimap, nav marker to Thalassa Veil.
3. `3-map.jpg` — full system map: Solmara, Kestrel Prime, Thalassa Veil, Emberlyn, Haven Ring.
4. `4-end.jpg` — contract complete: 612 credits, 3/3 worlds charted, run stats.

## License

MIT — see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=yd0kk0az&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
