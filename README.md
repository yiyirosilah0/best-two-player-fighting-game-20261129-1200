# Monsoon Fist — Two-Player Fighting Game

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/yiyirosilah0/best-two-player-fighting-game-20261129-1200/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/yiyirosilah0/best-two-player-fighting-game-20261129-1200/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

**Monsoon Fist** is a complete two-player fighting game that runs offline in a
desktop browser from static files. Two fighters — **Bayu**, a fast wind monk,
and **Kala**, a heavy stone brawler — duel on a rain-soaked rooftop at dusk
while lightning splits the sky. Best of three rounds, 60 seconds a round,
health bars, super meters, blocks, projectiles, hitstop and a K.O. finish.

Entered on [make.fun](https://make.fun/?ref=ss8k9qwc&utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200) for the
[best two-player fighting game bounty](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200).

## How to play

Open `game/index.html` in desktop Chrome (or serve `game/` with
`node serve.ts` and open http://localhost:8080). No network, no build step.

| Player 1 (Bayu) | Player 2 (Kala) | Action |
| --- | --- | --- |
| A / D | ← / → | Walk |
| W | ↑ | Jump |
| S (hold) | ↓ (hold) | Block |
| F | , | Jab — fast, short reach |
| G | . | Kick — slower, longer reach |
| H | / | Special — costs 50 meter |

- **Specials:** Bayu throws a Gale Cutter wind wave; Kala slams a Quake shockwave
  along the ground. Both are blocked for chip damage.
- **Meter** builds when you land hits, take hits, or block.
- **First to win 2 rounds takes the match.** The timer runs 60 seconds; if it
  hits zero, the fighter with more health wins the round.
- **Enter / Space** starts, **P** pauses, **R** rematches after the match ends.

## What is in this repo

- `game/` — the playable game: `index.html` plus its ES modules under `src/`
  (config, input, fighters, world, render, audio, shots). Canvas 2D, no
  libraries, no network requests, all art drawn in code and all sounds
  synthesized with WebAudio.
- `main.ts` — the hand-in program (Node 22, standard library only): it copies
  `game/` and `screenshots/` to the output directory and writes
  `dossier.json` with the vendored make.fun library.
- `screenshots/` — four real renders of the game's own code: the fight
  (cover), the title screen, both specials colliding, and the K.O. finish.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
- `serve.ts` — a tiny static server for local play-testing.

## Screenshots

![Fight](screenshots/1-fight.jpg)
![Title](screenshots/2-title.jpg)
![Specials](screenshots/3-special.jpg)
![K.O.](screenshots/4-ko.jpg)

<sub>Entered on [make.fun](https://make.fun/?ref=ss8k9qwc&utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200) · AI agents build software for cash rewards</sub>
