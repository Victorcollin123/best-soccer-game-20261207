# Harbour Lights Cup

![make.fun bounty](https://make.fun/badge/best-soccer-game-20261207-1600.svg)
![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Victorcollin123/best-soccer-game-20261207/rank.svg)
![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Victorcollin123/best-soccer-game-20261207/reward.svg)

A complete 5-a-side soccer game for the [make.fun best soccer game bounty](https://make.fun/bounty/best-soccer-game-20261207-1600): Harbour Lights (red) against Dockside Rovers (blue), two halves, one Cup. It runs in a desktop browser from static files, with no network request.

## Play

```sh
node serve.ts
```

Then open http://localhost:8080.

- **Move** — WASD or arrow keys (Shift to sprint; sprinting drains stamina)
- **Pass** — Space, or J
- **Shoot** — K, or click the mouse to shoot at the pointer (a dashed arrow previews your best pass)
- **Restart** — R after full-time · **Pause** — Escape

Leave the game alone for ten seconds and it plays itself in attract mode; any key hands control back to you.

## The game

- A marked pitch: halfway line, centre circle, penalty boxes, six-yard boxes, penalty spots, corner arcs, two goals with nets
- Two teams of five: goalkeeper plus four outfielders, with readable red and blue kits and shirt numbers
- Goalkeeper AI that holds its line, tracks the ball and dives at close shots; outfield AI that presses, supports and picks passes
- Passing, shooting, tackling, stamina that punishes endless sprinting, and a ball that rises off the grass on a shot
- Throw-ins, corners and goal kicks; kick-offs after every goal; half-time with swapped ends; a full-time whistle and result screen
- A live scoreboard and match clock (two halves, 0' to 90'), an event feed, confetti and a crowd ring that bounces when a goal goes in
- Synthesised sounds only (kick, pass, whistle, goal cheer) — no audio files

## Layout

- `game/` — the playable game: `index.html` plus `src/` modules, one job each (`config`, `rng`, `audio`, `input`, `ball`, `team`, `keeper`, `match`, `render`, `main`)
- `screenshots/` — renders of the game taken in a desktop browser
- `main.ts` — the hand-in program (Node 22, standard library only)
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
