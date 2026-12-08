// Harbour Lights Cup — the goalkeeper.
// It holds the line, shuffles with the ball, rushes a loose ball near
// the box, and smothers a shot it can reach instead of watching it in.

import { PITCH, KEEPER_SPEED, CONTROL_RADIUS } from './config.js';
import { kickBall } from './team.js';

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function updateKeeper(keeper, world, dt) {
  const ball = world.ball;
  const team = world.teams[keeper.teamIdx];
  const ownGoalX = team.attacksRight ? PITCH.left : PITCH.right;
  const inward = team.attacksRight ? 1 : -1;
  const lineX = ownGoalX + inward * 16;
  const mouthMid = (PITCH.goalTop + PITCH.goalBottom) / 2;

  // The ball is owned by the keeper: hold it a beat, then clear it wide.
  if (ball.owner === keeper) {
    keeper.holdT = (keeper.holdT || 0) + dt;
    keeper.x = lineX;
    keeper.y += (mouthMid - keeper.y) * dt * 2;
    if (keeper.holdT > 0.7) {
      keeper.holdT = 0;
      const mates = team.players.filter((p) => p.role !== 'GK');
      const wide = mates.reduce((a, b) =>
        (Math.abs(a.y - mouthMid) > Math.abs(b.y - mouthMid) ? a : b));
      kickBall(world, keeper, wide.x, wide.y, 480, 60);
    }
    return;
  }
  keeper.holdT = 0;

  const distBall = Math.hypot(ball.x - keeper.x, ball.y - keeper.y);
  const ballComing = ball.owner === null && Math.sign(ball.vx) === -inward && Math.abs(ball.vx) > 120;
  const danger = distBall < 190 || (ballComing && distBall < 320);

  // A hard shot buys the keeper a reaction beat: it holds the line for a
  // fraction of a second before it can rush, so a well-placed shot scores.
  const shotSpeed = Math.hypot(ball.vx, ball.vy);
  if (ballComing && shotSpeed > 600 && (keeper.reactT === undefined || keeper.reactT <= 0)) {
    keeper.reactT = 0.16;
  }
  if (keeper.reactT > 0) {
    keeper.reactT -= dt;
    keeper.x += (lineX - keeper.x) * Math.min(1, dt * 6);
    keeper.y += (clamp(mouthMid + (ball.y - mouthMid) * 0.45, PITCH.goalTop + 6, PITCH.goalBottom - 6) - keeper.y) * Math.min(1, dt * 6);
    keeper.x = clamp(keeper.x, PITCH.left - 26, PITCH.right + 26);
    keeper.y = clamp(keeper.y, PITCH.top - 10, PITCH.bottom + 10);
    return;
  }

  if (danger && (!ball.owner || ball.owner.teamIdx !== keeper.teamIdx)) {
    // Rush the ball: cut it out before it reaches the mouth.
    const tx = ball.x + ball.vx * 0.22;
    const ty = clamp(ball.y + ball.vy * 0.22, PITCH.goalTop - 30, PITCH.goalBottom + 30);
    const dx = tx - keeper.x;
    const dy = ty - keeper.y;
    const d = Math.hypot(dx, dy) || 1;
    const speed = KEEPER_SPEED * 1.15;
    keeper.vx = (dx / d) * speed;
    keeper.vy = (dy / d) * speed;
    keeper.x += keeper.vx * dt;
    keeper.y += keeper.vy * dt;
    // Smother it: a ball the keeper reaches becomes its own.
    if (distBall < CONTROL_RADIUS) {
      ball.owner = keeper;
      ball.vx = 0;
      ball.vy = 0;
      ball.vz = 0;
      ball.z = 0;
      ball.lastTouch = keeper.teamIdx;
    }
  } else {
    // Hold the line, tracking the ball across the mouth.
    const wantY = clamp(
      mouthMid + (ball.y - mouthMid) * 0.45,
      PITCH.goalTop + 6,
      PITCH.goalBottom - 6,
    );
    keeper.x += (lineX - keeper.x) * Math.min(1, dt * 6);
    keeper.y += (wantY - keeper.y) * Math.min(1, dt * 6);
    keeper.vx = 0;
    keeper.vy = 0;
  }
  keeper.x = clamp(keeper.x, PITCH.left - 26, PITCH.right + 26);
  keeper.y = clamp(keeper.y, PITCH.top - 10, PITCH.bottom + 10);
}
