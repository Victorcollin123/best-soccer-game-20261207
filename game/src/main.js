// Harbour Lights Cup — bootstrap and the game loop.
// Builds the world, runs it at the display's pace, and leaves a small
// hook (window.HLC) for play-testing: the scene parameter poses the
// match at kick-off, mid-play, a goal or full time for screenshots.

import { CANVAS_W, CANVAS_H, PITCH } from './config.js';
import { makeRng } from './rng.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { makeTeams, updateOutfield, claimLooseBall } from './team.js';
import { createBall, updateBall } from './ball.js';
import { updateKeeper } from './keeper.js';
import { Match } from './match.js';
import { draw } from './render.js';

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '20261207');
const scene = params.get('scene') || '';

window.__errors = [];
window.addEventListener('error', (e) => {
  window.__errors.push(String(e.message || e.error));
});

const canvas = document.getElementById('game');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;
const ctx = canvas.getContext('2d');

const rng = makeRng(seed);
const input = createInput(canvas);
const audio = createAudio();
const teams = makeTeams();
const ball = createBall();
const match = new Match(teams, ball, rng, audio);

// The crowd: dots in the stands above and below the pitch and down the
// sides, each with its own colour, size and bounce phase.
const crowd = [];
const fanColors = ['#f87171', '#fbbf24', '#34d399', '#60a5fa', '#f472b6', '#e2e8f0', '#a78bfa'];
function addFans(x0, x1, y0, y1, n) {
  for (let i = 0; i < n; i++) {
    crowd.push({
      x: rng.range(x0, x1),
      y: rng.range(y0, y1),
      r: rng.range(2.5, 4.5),
      color: rng.pick(fanColors),
      phase: rng.range(0, Math.PI * 2),
    });
  }
}
addFans(90, 1190, 74, 96, 260);
addFans(90, 1190, 632, 700, 260);
addFans(10, 58, 120, 600, 90);
addFans(1222, 1270, 120, 600, 90);

const world = { time: 0, rng, input, audio, teams, ball, match, crowd };

// The controlled player is the human team's nearest outfield player to
// the ball, re-chosen as play moves.
function pickControlled() {
  const humans = teams[0].players.filter((p) => p.role !== 'GK');
  let best = humans[0];
  let bestD = Infinity;
  for (const p of humans) {
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  for (const p of humans) p.controlled = p === best;
}

function updateWorld(dt) {
  world.time += dt;
  const phase = match.phase;
  if (phase === 'title') return;
  if (phase === 'full') return;
  if (phase === 'play') {
    pickControlled();
    for (const team of teams) {
      for (const p of team.players) {
        if (p.role === 'GK') updateKeeper(p, world, dt);
        else updateOutfield(p, world, dt, p.teamIdx === 0 && p.controlled, input);
      }
    }
    updateBall(ball, dt);
    claimLooseBall(world);
  } else if (phase === 'goal') {
    // The ball slides into the net while the crowd celebrates.
    updateBall(ball, dt);
  }
  match.update(dt);
}

function resetMatch() {
  match.phase = 'title';
  match.clockMin = 0;
  match.half = 1;
  match.score = [0, 0];
  match.message = '';
  match.result = '';
  match.crowdExcite = 0;
}

// A posed state for screenshots: each scene is the game itself, rendered
// from a real state the match can reach.
function applyScene() {
  if (!scene) return;
  if (scene === 'kickoff') {
    match.start(0);
    return;
  }
  if (scene === 'action' || scene === 'goal' || scene === 'fulltime') {
    match.start(0);
    // Play the demo forward so the players are in real positions.
    const steps = scene === 'action' ? 60 * 20 : 60 * 30;
    for (let i = 0; i < steps; i++) updateWorld(1 / 60);
    if (scene === 'action') return;
    if (scene === 'goal') {
      // A goal state: the scorer's tally up from wherever the demo
      // reached it, the ball in the net, the banner up, the crowd on
      // its feet — the banner always names the score on the board.
      const scorer = 0;
      match.score[scorer] += 1;
      match.message = `GOAL! ${teams[scorer].def.name} ${match.score[0]}–${match.score[1]} ${teams[1 - scorer].def.name}`;
      match.messageTimer = 99;
      match.phase = 'goal';
      match.pauseTimer = 99;
      match.crowdExcite = 1;
      ball.owner = null;
      ball.x = PITCH.right + 18;
      ball.y = (PITCH.goalTop + PITCH.goalBottom) / 2;
      ball.vx = 0;
      ball.vy = 0;
      return;
    }
    // Full time: run the clock out from wherever the demo reached.
    // The second half must be under way first, or the clock jumping
    // past 45:00 would trigger half time instead of full time.
    match.half = 2;
    match.clockMin = 89.9;
    for (let i = 0; i < 60 * 3 && match.phase !== 'full'; i++) updateWorld(1 / 60);
    if (match.phase !== 'full') match.finish();
  }
}

applyScene();

let last = performance.now();
let ready = false;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (match.phase === 'title' && (input.anyInput() || input.mouse.clicked)) {
    audio.unlock();
    input.consumeClick();
    match.start(0);
  }
  if (match.phase === 'full' && input.down('r')) {
    resetMatch();
    match.start(0);
  }
  updateWorld(dt);
  draw(ctx, world);
  if (!ready) {
    ready = true;
    window.__ready = true;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.HLC = { world, match, ball, teams };
