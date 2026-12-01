[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/faaatopoa-byte/makefun-arcade-game/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/faaatopoa-byte/makefun-arcade-game/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

# Bintang Jatuh: Starfall Arcade

A small ship at the bottom of the screen shoots down a rain of meteors, weaving drones and diving darters. One rule: shoot the falling stars, do not get hit. Everything else is how you score. Kill in streaks to raise the combo multiplier up to x8. Let enemy fire pass close to your ship for graze points. Kill an enemy point blank and the kill pays double. A boss core guards every third round, with a health bar, a ring of fire, aimed spreads and drone escorts.

Rounds get faster and denser as you climb. Each round has a kill quota, and clearing it pays a bonus. You start with 3 lives and 1 bomb, and every 15000 points earns another ship. Enemies drop capsules: T upgrades your shot to twin, then triple. S raises a shield that absorbs one hit. B adds a bomb. When you die, the game tells you what killed you, and the game over screen shows your final score, your hi-score, the round you reached and the cause of the last death.

## How to play

Open `game/index.html` in a desktop browser, or run `node serve.ts` and open http://localhost:8080. The game runs offline from its own files and loads nothing from the network.

Controls:

- Move: WASD, arrow keys, or the mouse. The ship answers in the same frame.
- Shoot: hold Space, or hold the mouse button.
- Bomb: X. Clears enemy fire and wipes the screen.
- Pause: P or Esc. Mute: M. Auto-fire: F. Restart: R, instant from anywhere.

## About this entry

Built for the make.fun Best Arcade Game bounty: https://make.fun/bounty/best-arcade-game-20261201-2000

The game is plain canvas 2D with a hand-written engine, split into one file per job under `game/src/` (config, input, audio, world, render, hud, shots, main). Sound is synthesized with WebAudio in code. There are no outside libraries and no image or audio files. `main.ts` hands the game in: it copies `game/` and `screenshots/` to the output folder and writes the dossier with the vendored make.fun library.
