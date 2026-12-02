[![make.fun · best-gardening-game-20261201-2200](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/susan932/till-and-bloom/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/susan932/till-and-bloom/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)

# TILL & BLOOM — 微型四季菜园

A tiny seasonal garden game. Twelve beds in a walled garden with a cottage,
a water pump and an apple tree. Three seasons × six days: plant, water and
harvest your way to **150 coins before the Harvest Festival**.

## The crops

| Crop | Grows in | Seed | Sells for |
| ---- | -------- | ---- | --------- |
| Radish | 2 days | 2c | 7c |
| Tomato | 4 days | 4c | 16c |
| Sunflower | 5 days | 5c | 22c |
| Pumpkin | 7 days | 6c | 34c |

Quick radishes pay fast; slow pumpkins pay big. Every season loves one crop
and pays **double** for it — spring sunflower, summer tomato, autumn pumpkin —
so the real choice is plant now, or wait for the season reward.

## The rules that make it a game

- **Soil moisture carries between days.** A sunny night dries a bed by 38,
  a rainy night by 18. Crops only grow when moisture is 30 or more.
- **Two dry days wilt a crop** — watering revives it, so a wilted bed is a
  rescue, not a loss.
- **The can holds 4 waterings.** Refill at the pump. Rain days water free.
- **Harvest returns a saved seed 40% of the time.** Buy more seeds at the
  cottage door.
- **A day lasts 55 seconds.** Press Enter to end the day early and see the
  morning summary.

## Controls

- **WASD / arrow keys** — walk the gardener
- **Space** — use the tool in hand
- **1 / 2 / 3** — plant / water / harvest
- **Q** — choose the next seed
- **B** — buy the chosen seed at the cottage door
- **Enter** — end the day
- **Mouse** — click to walk somewhere, click a bed to walk over and work it,
  click the chips and buttons

## Tech

All art is original canvas vector drawing, all sound is a tiny WebAudio
synth. Zero dependencies, no network requests, runs from `file://`.
Source is split one job per file: `crops.js` (data), `garden.js` (state and
rules), `render.js` (drawing), `player.js` (gardener and tools), `main.js`
(boot, input, HUD, screenshot staging).

Play it: open `game/index.html` in a desktop browser, or serve `game/` with
any static server.
