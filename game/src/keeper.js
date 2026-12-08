// Harbour Lights Cup — goalkeeper AI: hold the line, track the ball,
// dive at close shots, collect loose balls in the box and play them out.

import { BALL, GOAL, PITCH, PLAYER } from './config.js';

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

// The keeper's base spot: on the line between the goal centre and the
// ball, a step off the line, so they always cover the most goal.
export function keeperBase(keeper, ball) {
  const goalX = keeper.goalX;
  const goalY = PITCH.y + PITCH.h / 2;
  const t = 0.12;
  const x = goalX + (ball.x - goalX) * t * keeper.goalDir;
  const y = goalY + (ball.y - goalY) * 0.32;
  const minX = Math.min(goalX, goalX + keeper.goalDir * 60);
  const maxX = Math.max(goalX, goalX + keeper.goalDir * 60);
  return {
    x: clamp(x, minX, maxX),
    y: clamp(y, goalY - GOAL.mouth / 2 - 10, goalY + GOAL.mouth / 2 + 10),
  };
}

// Is this shot heading into the keeper's goal? A straight-line test from
// the ball's velocity against the goal mouth.
export function shotOnTarget(ball, goalX, goalDir) {
  const moving = ball.vx * goalDir > 120;
  if (!moving) return null;
  const timeToLine = (goalX - ball.x) / ball.vx;
  if (timeToLine < 0 || timeToLine > 0.9) return null;
  const yAtLine = ball.y + ball.vy * timeToLine;
  const goalY = PITCH.y + PITCH.h / 2;
  if (Math.abs(yAtLine - goalY) > GOAL.mouth / 2 + 8) return null;
  return { y: yAtLine, time: timeToLine };
}

// Steer the keeper. When a shot is on target and close, the keeper dives:
// a burst of speed toward the ball's line-crossing point. Otherwise they
// shuffle to their base spot, and come off the line for a slow ball in
// the box.
export function keeperSteer(k, ball, dt) {
  const threat = shotOnTarget(ball, k.goalX, k.goalDir);
  if (threat && threat.time < 0.55) {
    const tx = k.goalX + k.goalDir * 14;
    const ty = threat.y;
    const dx = tx - k.x;
    const dy = ty - k.y;
    const d = Math.hypot(dx, dy) || 1;
    const dive = 330;
    k.vx = (dx / d) * dive;
    k.vy = (dy / d) * dive;
    k.diving = true;
    return;
  }
  k.diving = false;
  const speed = Math.hypot(ball.vx, ball.vy);
  const boxDepth = 120;
  const inBox = Math.abs(ball.x - k.goalX) < boxDepth
    && Math.abs(ball.y - (PITCH.y + PITCH.h / 2)) < 170;
  let target;
  if (!ball.owner && inBox && speed < 200) {
    // A slow ball in the box is the keeper's: come and collect it.
    target = { x: ball.x, y: ball.y };
  } else {
    target = keeperBase(k, ball);
  }
  const dx = target.x - k.x;
  const dy = target.y - k.y;
  const d = Math.hypot(dx, dy);
  if (d < 5) {
    k.vx *= Math.max(0, 1 - 8 * dt);
    k.vy *= Math.max(0, 1 - 8 * dt);
    return;
  }
  const top = 195;
  k.vx += (dx / d) * PLAYER.accel * dt;
  k.vy += (dy / d) * PLAYER.accel * dt;
  const sp = Math.hypot(k.vx, k.vy);
  if (sp > top) {
    k.vx = (k.vx / sp) * top;
    k.vy = (k.vy / sp) * top;
  }
}

// After collecting the ball, the keeper holds it a beat, then plays it
// out to the furthest open team-mate up the pitch.
export function keeperDistribution(k, mates) {
  let best = null;
  let bestX = -Infinity;
  for (const m of mates) {
    if (m.role === 'GK') continue;
    const ahead = m.x * k.goalDir;
    if (ahead > bestX) {
      bestX = ahead;
      best = m;
    }
  }
  return best;
}

export { BALL };
