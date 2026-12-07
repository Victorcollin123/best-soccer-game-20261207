// Harbour Lights Cup — the game loop. Wires input, players, the ball
// and the match together: each frame the match clock ticks, the human
// drives one player, the AI drives the rest, the ball is caught,
// passed, shot and checked against the lines, and the pitch, the
// players and the scoreboard are drawn. ?demo=1 lets the AI drive
// both sides (attract mode); ?shot= stages a screenshot scene.
import { CANVAS_HEIGHT, CANVAS_WIDTH, PHYSICS, PITCH, TEAMS } from './config.js';
import { clamp, createSeededRandom } from './random.js';
import { createInput } from './input.js';
import { createBall, kickBall, updateBall } from './ball.js';
import {
  applyCarrierDecision,
  buildSquad,
  carrierDecision,
  choosePassTarget,
  drivePlayer,
  nearestOutfielder,
  nearestPlayer,
  updateGoalkeeper,
  updateOutfieldAI,
} from './players.js';
import {
  checkBallOutOfPlay,
  createMatch,
  matchClockText,
  matchMinutes,
  placeKickoff,
  startMatch,
  updateMatchClock,
  updateMatchPhase,
} from './match.js';
import { buildCrowd, drawPitch } from './pitch.js';
import {
  drawBanner,
  drawControlsHint,
  drawEventFeed,
  drawFullTimeScreen,
  drawPausedScreen,
  drawScoreboard,
  drawStaminaBar,
  drawTitleScreen,
} from './render.js';
import { createSound } from './sound.js';
import { applyScreenshotScene } from './shots.js';

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '7');
const rng = createSeededRandom(seed);
const demoMode = params.get('demo') === '1';
const shotScene = params.get('shot');
const fastClock = params.get('fast') === '1';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CANVAS_WIDTH;
canvas.height = CANVAS_HEIGHT;

const input = createInput(canvas);
const sound = createSound();
const crowd = buildCrowd(rng, CANVAS_WIDTH, CANVAS_HEIGHT);

const match = createMatch();
const squads = {
  home: buildSquad('home', true),
  away: buildSquad('away', false),
};
const ball = createBall(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2);

let controlled = squads.home[4];
let paused = false;
let time = 0;
let lastTimestamp = performance.now();
let previousPhase = match.phase;
let frames = 0;

function homeAttacksRight() {
  return match.half === 1;
}

function attacksRightFor(teamKey) {
  const homeRight = homeAttacksRight();
  return teamKey === 'home' ? homeRight : !homeRight;
}

function switchControlToNearest() {
  const next = nearestOutfielder(squads.home, ball.x, ball.y);
  if (next) controlled = next;
}

function playerHasBall(player) {
  const dist = Math.hypot(player.x - ball.x, player.y - ball.y);
  return dist < PHYSICS.controlRadius && ball.z < 40;
}

function trapBallToPlayer(player) {
  // A slow ball at a player's feet sticks and follows them. The ball
  // is kept inside the pitch while trapped: a carrier can never push
  // it over a line just by running at it.
  const dist = Math.hypot(player.x - ball.x, player.y - ball.y);
  if (dist < PHYSICS.controlRadius && ball.z < 40 && Math.hypot(ball.vx, ball.vy) < 240) {
    ball.vx = player.vx * 0.9;
    ball.vy = player.vy * 0.9;
    ball.x = clamp(player.x + Math.cos(player.facing) * 18, PITCH.x, PITCH.x + PITCH.width);
    ball.y = clamp(player.y + Math.sin(player.facing) * 18, PITCH.y, PITCH.y + PITCH.height);
    return true;
  }
  return false;
}

function tryTackle(player, opponents) {
  // A defender close to the carrier knocks the ball loose.
  for (const opponent of opponents) {
    const dist = Math.hypot(player.x - opponent.x, player.y - opponent.y);
    if (dist < PHYSICS.tackleRadius && ball.lastTouch === opponent.team) {
      const angle = Math.atan2(ball.y - opponent.y, ball.x - opponent.x) + (rng() - 0.5) * 1.6;
      kickBall(ball, angle, 190, 0, player.team);
      ball.lastTouch = player.team;
      sound.kick();
      return true;
    }
  }
  return false;
}

function humanPass() {
  const target = choosePassTarget(controlled, squads.home, ball, homeAttacksRight());
  if (target) {
    const angle = Math.atan2(target.y - controlled.y, target.x - controlled.x);
    kickBall(ball, angle, PHYSICS.passSpeed, 0, 'home');
    sound.pass();
  }
}

function humanShoot() {
  const goalX = homeAttacksRight() ? PITCH.x + PITCH.width : PITCH.x;
  const aimY = PITCH.y + PITCH.height / 2 + (rng() - 0.5) * 110;
  const angle = Math.atan2(aimY - controlled.y, goalX - controlled.x);
  ball.x = controlled.x + Math.cos(angle) * 22;
  ball.y = controlled.y + Math.sin(angle) * 22;
  kickBall(ball, angle, PHYSICS.shotSpeed, PHYSICS.shotLift, 'home');
  sound.kick();
}

function humanClickPass() {
  const angle = Math.atan2(input.pointer.clickedAt.y - controlled.y, input.pointer.clickedAt.x - controlled.x);
  kickBall(ball, angle, PHYSICS.passSpeed, 0, 'home');
  sound.pass();
}

function updatePlayers(dt) {
  const homeRight = homeAttacksRight();
  // The human's team: one driven player, the rest AI.
  for (const player of squads.home) {
    if (player === controlled && match.phase === 'play' && !demoMode) continue;
    if (player.role === 'goalkeeper') {
      updateGoalkeeper(player, ball, homeRight, dt);
    } else {
      updateOutfieldAI(player, ball, squads.home, squads.away, homeRight, dt);
    }
  }
  for (const player of squads.away) {
    if (player.role === 'goalkeeper') {
      updateGoalkeeper(player, ball, !homeRight, dt);
    } else {
      updateOutfieldAI(player, ball, squads.away, squads.home, !homeRight, dt);
    }
  }
  // AI carriers decide: shoot, pass or dribble.
  for (const [teamKey, players] of Object.entries(squads)) {
    const carrier = players.find((p) => p.role === 'outfield' && playerHasBall(p));
    if (!carrier) continue;
    if (carrier === controlled && !demoMode) continue;
    const decision = carrierDecision(carrier, players, teamKey === 'home' ? squads.away : squads.home, ball, attacksRightFor(teamKey));
    const made = applyCarrierDecision(carrier, decision, ball, attacksRightFor(teamKey));
    if (made === 'shoot') sound.kick();
    if (made === 'pass') sound.pass();
  }
  // Tackles: any defender close to the carrier can win it.
  for (const player of squads.home) tryTackle(player, squads.away);
  for (const player of squads.away) tryTackle(player, squads.home);
  // The ball sticks to whoever is on it.
  for (const player of [...squads.home, ...squads.away]) {
    if (playerHasBall(player)) trapBallToPlayer(player);
  }
}

function update(dt) {
  time += dt;
  if (input.wasPressed('pause') && match.phase !== 'title' && match.phase !== 'fulltime') {
    paused = !paused;
  }
  if (paused) return;

  if (match.phase === 'title') {
    if (input.wasPressed('confirm') || input.pointer.clicked) {
      sound.unlock();
      startMatch(match);
      placeKickoff(match, squads, ball);
      sound.whistle(false);
    }
    return;
  }
  if (match.phase === 'fulltime') {
    if (input.wasPressed('restart')) {
      startMatch(match);
      placeKickoff(match, squads, ball);
      sound.whistle(false);
    }
    return;
  }

  const clockDt = fastClock ? dt * 12 : dt;
  updateMatchClock(match, clockDt);
  updateMatchPhase(match, dt);

  if (match.phase === 'kickoff' || match.phase === 'throwin' || match.phase === 'corner' || match.phase === 'goalkick') {
    if (previousPhase !== match.phase) {
      placeKickoffIfNeeded();
    }
  }
  previousPhase = match.phase;

  if (match.phase === 'play') {
    // Human control.
    if (!demoMode) {
      const move = input.movementVector();
      drivePlayer(controlled, move, input.isHeld('sprint'), dt);
      if (playerHasBall(controlled)) {
        if (input.wasPressed('pass')) humanPass();
        else if (input.wasPressed('shoot')) humanShoot();
        else if (input.pointer.clicked) humanClickPass();
      }
      if (!playerHasBall(controlled)) switchControlToNearest();
    }
    updatePlayers(dt);
    updateBall(ball, dt);
    const outcome = checkBallOutOfPlay(match, ball);
    if (outcome === 'goal') {
      sound.goalCheer();
      sound.whistle(false);
    }
    if (outcome === 'throwin' || outcome === 'corner' || outcome === 'goalkick') {
      positionRestartTaker();
    }
  } else if (match.phase === 'goal' || match.phase === 'halftime') {
    updateBall(ball, dt);
    for (const player of [...squads.home, ...squads.away]) {
      if (player.role === 'goalkeeper') continue;
      player.x += (rng() - 0.5) * 12 * dt;
      player.y += (rng() - 0.5) * 12 * dt;
    }
  }
}

function placeKickoffIfNeeded() {
  if (match.restartKind === 'kickoff') {
    placeKickoff(match, squads, ball);
    if (previousPhase === 'goal' || match.phaseTimer <= 0) sound.whistle(false);
  }
}

function positionRestartTaker() {
  // Put the nearest player of the restarting team beside the ball.
  const takers = squads[match.restartTeam];
  const taker = nearestPlayer(takers, match.restartSpot.x, match.restartSpot.y);
  if (taker && taker.role !== 'goalkeeper') {
    taker.x = match.restartSpot.x - (match.restartTeam === 'home' ? 26 : -26);
    taker.y = match.restartSpot.y + 18;
  }
}

function drawPlayer(ctx, player, isControlled) {
  const team = TEAMS[player.team];
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + PHYSICS.playerRadius - 2, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body: shirt circle, shorts, head.
  ctx.fillStyle = team.shirt;
  ctx.beginPath();
  ctx.arc(player.x, player.y, PHYSICS.playerRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#f5d0a9';
  ctx.beginPath();
  ctx.arc(player.x, player.y - 2, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1f2937';
  ctx.beginPath();
  ctx.arc(player.x, player.y - 5, 6, Math.PI, 0);
  ctx.fill();
  // Number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), player.x, player.y + 6);
  // Sprint puff.
  if (player.sprinting) {
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.arc(player.x - player.vx * 0.03, player.y - player.vy * 0.03, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Control ring on the human's player.
  if (isControlled) {
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PHYSICS.playerRadius + 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(player.x, player.y - PHYSICS.playerRadius - 14);
    ctx.lineTo(player.x - 6, player.y - PHYSICS.playerRadius - 24);
    ctx.lineTo(player.x + 6, player.y - PHYSICS.playerRadius - 24);
    ctx.closePath();
    ctx.fill();
  }
}

function drawBall(ctx) {
  const shadowScale = 1 - Math.min(ball.z / 260, 0.6);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 4, 9 * shadowScale, 3.5 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = ball.y - ball.z * 0.55;
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(ball.x, by, PHYSICS.ballRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Pentagons that spin with the ball, so it reads at speed.
  ctx.fillStyle = '#0f172a';
  for (let i = 0; i < 3; i++) {
    const a = ball.spin + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(a) * 4.5, by + Math.sin(a) * 4.5, 2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPassArrow(ctx) {
  if (!playerHasBall(controlled) || demoMode) return;
  const target = choosePassTarget(controlled, squads.home, ball, homeAttacksRight());
  if (!target) return;
  ctx.strokeStyle = 'rgba(250,204,21,0.85)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(controlled.x, controlled.y);
  ctx.lineTo(target.x, target.y);
  ctx.stroke();
  ctx.setLineDash([]);
}

function draw() {
  ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  drawPitch(ctx, crowd, match.crowdExcitement, time);
  drawPassArrow(ctx);
  const allPlayers = [...squads.home, ...squads.away].sort((a, b) => a.y - b.y);
  for (const player of allPlayers) {
    drawPlayer(ctx, player, player === controlled && !demoMode && match.phase === 'play');
  }
  drawBall(ctx);
  drawScoreboard(ctx, match);
  drawEventFeed(ctx, match);
  drawControlsHint(ctx);
  if (match.phase !== 'title' && match.phase !== 'fulltime') {
    drawStaminaBar(ctx, controlled, CANVAS_HEIGHT);
  }
  if (match.phase === 'goal') {
    const scorer = match.lastGoalTeam === 'home' ? 'HARBOUR LIGHTS' : 'DOCKSIDE ROVERS';
    drawBanner(ctx, 'GOAL!', `${scorer}  ${match.scoreHome} - ${match.scoreAway}`);
  } else if (match.phase === 'halftime') {
    drawBanner(ctx, 'HALF-TIME', `Harbour Lights ${match.scoreHome} - ${match.scoreAway} Dockside Rovers`);
  } else if (match.phase === 'kickoff' && match.phaseTimer > 0 && match.half === 1 && match.elapsedInHalf < 1) {
    drawBanner(ctx, 'KICK-OFF', 'Harbour Lights vs Dockside Rovers', PITCH.y + 92);
  }
  if (match.phase === 'title') drawTitleScreen(ctx, time);
  if (match.phase === 'fulltime') drawFullTimeScreen(ctx, match);
  if (paused) drawPausedScreen(ctx);

  // A machine-readable status line for the playthrough test.
  const status = document.getElementById('status');
  if (status) {
    status.textContent = `phase=${match.phase} score=${match.scoreHome}-${match.scoreAway} clock=${matchClockText(match)} minute=${matchMinutes(match)} frames=${frames}`;
  }
  document.title = `Harbour Lights Cup ${match.scoreHome}-${match.scoreAway} ${matchClockText(match)}`;
}

function frame(timestamp) {
  const dt = Math.min((timestamp - lastTimestamp) / 1000, 0.05);
  lastTimestamp = timestamp;
  frames += 1;
  update(dt);
  draw();
  input.endFrame();
  requestAnimationFrame(frame);
}

if (shotScene) {
  applyScreenshotScene({ match, squads, ball }, shotScene, rng);
} else if (demoMode) {
  startMatch(match);
  placeKickoff(match, squads, ball);
}
requestAnimationFrame(frame);
