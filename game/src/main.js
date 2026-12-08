// Harbour Lights Cup — the game loop. Wires input, players, the ball and
// the match together: each frame the clock ticks, the human drives one
// player, the AI drives the rest, the ball is trapped, passed, shot and
// checked against the lines, and the pitch, the players and the scoreboard
// are drawn. ?demo=1 lets the AI drive both sides (attract mode), and
// window.HLC exposes a small debug API the screenshot run uses.

import { BALL, CANVAS, CENTRE, HALF_SECONDS, PITCH, PLAYER, ROLES, TEAMS } from './config.js';
import { makeRng } from './rng.js';
import { makeAudio } from './audio.js';
import { makeInput } from './input.js';
import { isLoose, kick, makeBall, placeBall, speedOf, stepBall } from './ball.js';
import {
  carrierDecision, chaseTarget, choosePassTarget, dribbleTarget, markSpot,
  steer, supportSpot, wantsShot,
} from './team.js';
import { keeperDistribution, keeperSteer } from './keeper.js';
import {
  advancePhase, attackDir, beginMatch, clockText, goalAttackedBy, lineOutcome,
  lineUpKickoff, lineUpRestart, makeMatch, matchMinutes, resultText, scoreGoal, tickClock,
} from './match.js';
import { drawGame } from './render.js';

const params = new URLSearchParams(window.location.search);
const rng = makeRng(Number(params.get('seed') || '7'));
const demoParam = params.get('demo') === '1';
const fastClock = params.get('fast') === '1';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CANVAS.w;
canvas.height = CANVAS.h;

const input = makeInput(canvas);
const audio = makeAudio();

const match = makeMatch();
const ball = makeBall(CENTRE.x, CENTRE.y);

function makeSquad(teamKey) {
  return ROLES.map((r) => ({
    team: teamKey,
    role: r.role,
    number: r.number,
    x: CENTRE.x,
    y: CENTRE.y,
    vx: 0,
    vy: 0,
    facing: 0,
    stamina: PLAYER.staminaMax,
    sprinting: false,
    kickTimer: 0,
    decideTimer: 0,
    decision: 'dribble',
    passTarget: null,
    attackDir: 1,
    goalX: PITCH.x + PITCH.w,
    goalDir: 1,
    homeX: CENTRE.x,
    homeY: CENTRE.y,
    diving: false,
  }));
}

const squads = { harbour: makeSquad('harbour'), dockside: makeSquad('dockside') };

let controlled = squads.harbour[3];
let demo = demoParam;
let paused = false;
let time = 0;
let lastTs = performance.now();
let prevPhase = match.phase;
let frames = 0;
let particles = [];

function allPlayers() {
  return [...squads.harbour, ...squads.dockside];
}

function goalXFor(teamKey) {
  return goalAttackedBy(teamKey, match.half);
}

function nearestOutfielder(team, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const p of squads[team]) {
    if (p.role === 'GK') continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

function carrier() {
  return ball.owner;
}

function hasBall(p) {
  return ball.owner === p;
}

// A loose ball at a player's feet sticks: the carrier dribbles it,
// nudged ahead in the direction they face.
function trapBall() {
  if (ball.owner) {
    const p = ball.owner;
    ball.x = p.x + Math.cos(p.facing) * BALL.dribbleGap;
    ball.y = p.y + Math.sin(p.facing) * BALL.dribbleGap;
    ball.vx = p.vx * 0.9;
    ball.vy = p.vy * 0.9;
    ball.x = Math.max(PITCH.x, Math.min(PITCH.x + PITCH.w, ball.x));
    ball.y = Math.max(PITCH.y, Math.min(PITCH.y + PITCH.h, ball.y));
    return;
  }
  if (!isLoose(ball)) return;
  let best = null;
  let bestD = Infinity;
  for (const p of allPlayers()) {
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  if (best && bestD < PLAYER.controlRange + 8) {
    ball.owner = best;
    best.facing = Math.atan2(ball.y - best.y, ball.x - best.x);
  }
}

function tryTackles(dt) {
  const c = carrier();
  if (!c) return;
  const foes = c.team === 'harbour' ? squads.dockside : squads.harbour;
  for (const f of foes) {
    if (f.kickTimer > 0) continue;
    const d = Math.hypot(f.x - c.x, f.y - c.y);
    if (d < PLAYER.tackleRange) {
      f.kickTimer = PLAYER.kickCooldown;
      const angle = Math.atan2(ball.y - f.y, ball.x - f.x) + (rng() - 0.5) * 1.6;
      kick(ball, angle, 200, 0, f.team);
      audio.kick(0.6);
      return;
    }
  }
}

function passFrom(p) {
  const mates = squads[p.team];
  const foes = p.team === 'harbour' ? squads.dockside : squads.harbour;
  const target = choosePassTarget(p, mates, foes);
  if (!target) return false;
  const lead = 0.22;
  const tx = target.x + target.vx * lead;
  const ty = target.y + target.vy * lead;
  const angle = Math.atan2(ty - p.y, tx - p.x);
  const d = Math.hypot(tx - p.x, ty - p.y);
  kick(ball, angle, Math.min(BALL.passSpeed, 240 + d * 0.55), 0, p.team);
  p.facing = angle;
  audio.pass();
  return true;
}

function shootFrom(p) {
  const gx = goalXFor(p.team);
  const gy = CENTRE.y + (rng() - 0.5) * 110;
  const angle = Math.atan2(gy - p.y, gx - p.x);
  kick(ball, angle, BALL.shootSpeed, 300, p.team);
  p.facing = angle;
  audio.kick(1);
}

function shootAtPoint(p, x, y) {
  const angle = Math.atan2(y - p.y, x - p.x);
  kick(ball, angle, BALL.shootSpeed, 300, p.team);
  p.facing = angle;
  audio.kick(1);
}

function driveHuman(p, dt) {
  const axis = input.axis();
  const len = Math.hypot(axis.x, axis.y);
  const wantSprint = input.sprinting() && p.stamina > 1 && len > 0;
  let top = PLAYER.speed;
  if (wantSprint) {
    top = PLAYER.sprint;
    p.stamina = Math.max(0, p.stamina - PLAYER.sprintDrain * dt);
    p.sprinting = true;
  } else {
    p.stamina = Math.min(PLAYER.staminaMax, p.stamina + PLAYER.staminaRegen * dt);
    p.sprinting = false;
  }
  if (p.stamina < 25) top *= 0.72;
  if (len > 0) {
    const nx = axis.x / len;
    const ny = axis.y / len;
    p.vx += nx * PLAYER.accel * dt;
    p.vy += ny * PLAYER.accel * dt;
    p.facing = Math.atan2(ny, nx);
  } else {
    p.vx *= Math.max(0, 1 - 8 * dt);
    p.vy *= Math.max(0, 1 - 8 * dt);
  }
  const sp = Math.hypot(p.vx, p.vy);
  if (sp > top) {
    p.vx = (p.vx / sp) * top;
    p.vy = (p.vy / sp) * top;
  }
}

function driveAIOutfield(p, dt) {
  const mates = squads[p.team];
  const foes = p.team === 'harbour' ? squads.dockside : squads.harbour;
  const c = carrier();
  const ownGoalX = p.goalX === PITCH.x + PITCH.w ? PITCH.x : PITCH.x + PITCH.w;
  let target;
  if (c && c.team === p.team) {
    target = supportSpot(p, ball, p.attackDir);
  } else if (c) {
    // Nearest outfielder presses the carrier; the rest mark goal-side.
    const matesOut = mates.filter((m) => m.role !== 'GK');
    let nearest = null;
    let nearestD = Infinity;
    for (const m of matesOut) {
      const d = Math.hypot(m.x - ball.x, m.y - ball.y);
      if (d < nearestD) {
        nearestD = d;
        nearest = m;
      }
    }
    if (p === nearest) {
      target = {
        x: ball.x + (ball.x - c.x) * 0 + (c.vx || 0) * 0.12,
        y: ball.y + (c.vy || 0) * 0.12,
      };
    } else {
      target = markSpot(p, ball, ownGoalX);
    }
  } else {
    // Loose ball: nearest fetches it, the rest hold shape.
    const matesOut = mates.filter((m) => m.role !== 'GK');
    let nearest = null;
    let nearestD = Infinity;
    for (const m of matesOut) {
      const d = Math.hypot(m.x - ball.x, m.y - ball.y);
      if (d < nearestD) {
        nearestD = d;
        nearest = m;
      }
    }
    target = p === nearest ? chaseTarget(p, ball) : supportSpot(p, ball, p.attackDir);
  }
  steer(p, target.x, target.y, PLAYER.speed, dt);
}

function aiCarrierAct(p, dt) {
  const mates = squads[p.team];
  const foes = p.team === 'harbour' ? squads.dockside : squads.harbour;
  const gx = goalXFor(p.team);
  const decision = carrierDecision(p, mates, foes, gx, CENTRE.y, dt);
  if (decision === 'shoot') {
    shootFrom(p);
  } else if (decision === 'pass') {
    if (!passFrom(p)) {
      const t = dribbleTarget(p, foes, gx, CENTRE.y);
      steer(p, t.x, t.y, PLAYER.speed, dt);
    }
  } else {
    const t = dribbleTarget(p, foes, gx, CENTRE.y);
    steer(p, t.x, t.y, PLAYER.speed, dt);
  }
}

function stepPlayers(dt) {
  for (const p of allPlayers()) {
    p.kickTimer = Math.max(0, p.kickTimer - dt);
  }
  // The human's player, unless the demo is running.
  if (!demo && match.phase === 'play') {
    driveHuman(controlled, dt);
  }
  for (const p of allPlayers()) {
    if (!demo && p === controlled && match.phase === 'play') continue;
    if (p.role === 'GK') {
      keeperSteer(p, ball, dt);
      // A keeper holding the ball plays it out after a beat.
      if (ball.owner === p) {
        p.holdTimer = (p.holdTimer || 0) + dt;
        if (p.holdTimer > 0.9) {
          p.holdTimer = 0;
          const target = keeperDistribution(p, squads[p.team]);
          if (target) {
            const angle = Math.atan2(target.y - p.y, target.x - p.x);
            kick(ball, angle, BALL.passSpeed, 0, p.team);
            audio.pass();
          }
        }
      } else {
        p.holdTimer = 0;
      }
    } else if (ball.owner === p) {
      aiCarrierAct(p, dt);
    } else {
      driveAIOutfield(p, dt);
    }
  }
  // Integrate positions and keep everyone on the pitch (keepers may step
  // a little behind their line inside the goal mouth).
  for (const p of allPlayers()) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    const margin = p.role === 'GK' ? 44 : 14;
    p.x = Math.max(PITCH.x - margin, Math.min(PITCH.x + PITCH.w + margin, p.x));
    p.y = Math.max(PITCH.y + 12, Math.min(PITCH.y + PITCH.h - 12, p.y));
    if (Math.hypot(p.vx, p.vy) > 20) {
      p.facing = Math.atan2(p.vy, p.vx);
    }
  }
  // Gentle separation so players never stack on one spot.
  const all = allPlayers();
  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) {
      const a = all[i];
      const b = all[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = 24;
      if (d > 0 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

function spawnConfetti(x, y, colour) {
  const colours = [colour, '#facc15', '#ffffff', '#f8fafc'];
  for (let i = 0; i < 130; i++) {
    const a = rng() * Math.PI * 2;
    const sp = 60 + rng() * 260;
    particles.push({
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 120,
      life: 1.4 + rng() * 0.8,
      colour: colours[i % colours.length],
    });
  }
}

function stepParticles(dt) {
  for (const pt of particles) {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 320 * dt;
    pt.life -= dt;
  }
  particles = particles.filter((pt) => pt.life > 0);
}

function update(dt) {
  time += dt;
  if (input.wasPressed('Escape') && match.phase !== 'title' && match.phase !== 'fulltime') {
    paused = !paused;
  }
  if (paused) return;

  if (match.phase === 'title') {
    if (demo && input.idleSeconds() < 10) demo = false;
    if (input.anyKeyPressed()) {
      audio.unlock();
      beginMatch(match);
      lineUpKickoff(match, squads, ball);
      audio.whistle(1);
      demo = false;
    } else if (input.idleSeconds() > 10 && !demoParam) {
      // Attract mode: the game plays itself until someone touches it.
      demo = true;
      beginMatch(match);
      lineUpKickoff(match, squads, ball);
    }
    return;
  }

  if (match.phase === 'fulltime') {
    if (input.wasPressed('KeyR')) {
      beginMatch(match);
      lineUpKickoff(match, squads, ball);
      audio.whistle(1);
    }
    return;
  }

  const clockDt = fastClock ? dt * 12 : dt;
  tickClock(match, clockDt);
  advancePhase(match, dt);

  if ((match.phase === 'kickoff' || match.phase === 'restart') && prevPhase !== match.phase) {
    if (match.phase === 'kickoff') lineUpKickoff(match, squads, ball);
    else lineUpRestart(match, squads, ball);
    if (match.restart.kind === 'kickoff' && match.phaseTimer > 0) audio.whistle(1);
  }
  prevPhase = match.phase;

  if (match.phase === 'play') {
    if (!demo) {
      if (hasBall(controlled)) {
        if (input.wasPressed('Space') || input.wasPressed('KeyJ')) passFrom(controlled);
        else if (input.wasPressed('KeyK')) shootFrom(controlled);
        const click = input.takeClick();
        if (click) shootAtPoint(controlled, click.x, click.y);
      } else {
        const next = nearestOutfielder('harbour', ball.x, ball.y);
        if (next) controlled = next;
      }
    }
    stepPlayers(dt);
    trapBall();
    tryTackles(dt);
    stepBall(ball, dt);
    const outcome = lineOutcome(match, ball);
    if (outcome === 'goal') {
      const gx = match.lastGoal === 'harbour' && attackDir('harbour', match.half) > 0
        ? PITCH.x + PITCH.w : PITCH.x;
      spawnConfetti(gx, CENTRE.y, TEAMS[match.lastGoal].colour);
      audio.cheer();
      audio.whistle(2);
    }
    if (match.phase === 'restart') {
      // The restart is set: the taker is already beside the ball.
    }
  } else if (match.phase === 'goal' || match.phase === 'halftime') {
    stepBall(ball, dt);
  }
  stepParticles(dt);
}

function passHint() {
  if (demo || !controlled || !hasBall(controlled) || match.phase !== 'play') return null;
  const mates = squads.harbour;
  const foes = squads.dockside;
  const target = choosePassTarget(controlled, mates, foes);
  if (!target) return null;
  return { from: { x: controlled.x, y: controlled.y }, to: { x: target.x, y: target.y } };
}

function draw() {
  drawGame(ctx, {
    match, squads, ball, controlled: demo ? null : controlled, particles,
    showPassHint: passHint(), paused,
  }, time);
  const status = document.getElementById('status');
  if (status) {
    status.textContent = `phase=${match.phase} score=${match.score.harbour}-${match.score.dockside} clock=${clockText(match)} minute=${matchMinutes(match)} frames=${frames}`;
  }
  document.title = `Harbour Lights Cup ${match.score.harbour}-${match.score.dockside} ${clockText(match)}`;
}

function frame(ts) {
  const dt = Math.min((ts - lastTs) / 1000, 0.05);
  lastTs = ts;
  frames += 1;
  update(dt);
  draw();
  input.endFrame();
  requestAnimationFrame(frame);
}

// Debug hooks for the screenshot run: stage a scene without playing it.
window.HLC = {
  state() {
    return {
      phase: match.phase,
      half: match.half,
      clock: match.clock,
      score: { ...match.score },
      minute: matchMinutes(match),
      ball: { x: Math.round(ball.x), y: Math.round(ball.y), z: Math.round(ball.z) },
      frames,
    };
  },
  start() {
    beginMatch(match);
    lineUpKickoff(match, squads, ball);
  },
  goal(team) {
    const gx = goalAttackedBy(team, match.half);
    placeBall(ball, gx + (team === 'harbour' && attackDir(team, match.half) > 0 ? -8 : 8), CENTRE.y);
    scoreGoal(match, team);
    spawnConfetti(gx, CENTRE.y, TEAMS[team].colour);
  },
  setScore(h, d) {
    match.score.harbour = h;
    match.score.dockside = d;
  },
  setClock(minute) {
    match.half = minute >= 45 ? 2 : 1;
    const inHalf = minute >= 45 ? minute - 45 : minute;
    match.clock = (inHalf / 45) * HALF_SECONDS;
  },
  setPhase(phase) {
    match.phase = phase;
  },
  demo(on) {
    demo = on;
  },
  placeBall(x, y) {
    placeBall(ball, x, y);
  },
  result() {
    return resultText(match);
  },
};

if (demoParam) {
  beginMatch(match);
  lineUpKickoff(match, squads, ball);
}
requestAnimationFrame(frame);
