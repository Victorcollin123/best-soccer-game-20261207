# Harbour Lights Cup

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Victorcollin123/best-soccer-game-20261207/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Victorcollin123/best-soccer-game-20261207/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

A complete 5-a-side soccer game for the [make.fun best soccer game bounty](https://make.fun/bounty/best-soccer-game-20261207-1600). Harbour Lights take on Dockside Rovers under the floodlights: a full 90-minute match with kick-offs, goals, throw-ins, corners, goal-kicks, half time and full time, played on a striped pitch in front of a crowd that bounces when the ball hits the net.

## How to play

Open `game/index.html` in a desktop browser (or run `node serve.ts` and visit http://localhost:8080). No network request is made: every file the game loads lives under `game/`.

- **Move:** WASD or arrow keys — you control the nearest Harbour Lights outfield player to the ball.
- **Shoot:** Space — aims at the far corner of the goal.
- **Pass:** X, or click where you want the ball to go.
- **Sprint:** hold Shift — sprinting drains stamina, shown under your player; tired players slow down.
- **Play again:** press R after full time.

Leave the keys alone and the demo plays itself: both teams are driven by the same AI that backs your controlled player.

## What is in the game

- Passing, pressing, shooting and stamina that reward shaping a move rather than chasing the ball.
- Goalkeepers that hold the line, rush a loose ball and smother shots they can reach.
- A ball that travels, rises on shots, and bounces with spin.
- A crowd that reacts to goals, a scoreboard with the clock and the half, and synthesized sounds (kick, whistle, cheer) made with WebAudio — no audio files.

## Layout

- `game/index.html` — the page, a canvas and one module script.
- `game/src/` — one file per job: `config` (numbers), `rng` (seeded random), `input`, `audio`, `team` (players and outfield AI), `ball` (physics), `keeper`, `match` (clock, goals, restarts), `render` (all drawing), `main` (loop).
- `screenshots/` — four real renders of the game: kick-off, open play, a goal, full time.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.

## License

MIT — see [LICENSE](LICENSE).
