// Harbour Lights Cup — outfield AI: pressing, support runs, and what a
// computer-controlled carrier does with the ball (dribble, pass, shoot).

import { BALL, PITCH, PLAYER, AI as AITUNE } from './config.js';

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function norm(dx, dy) {
  const d = Math.hypot(dx, dy) || 1;
  return { x: dx / d, y: dy / d };
}

// Where a player stands when their team has the ball: their home spot,
// shifted toward the ball and spread across the pitch so the team keeps
// its shape instead of chasing in a crowd.
export function supportSpot(p, ball, attackingRight) {
  const dir = attackingRight ? 1 : -1;
  const hx = p.homeX + dir * (ball.x - p.homeX) * 0.22;
  const hy = p.homeY + (ball.y - p.homeY) * 0.3;
  return {
    x: clamp(hx, PITCH.x + 30, PITCH.x + PITCH.w - 30),
    y: clamp(hy, PITCH.y + 30, PITCH.y + PITCH.h - 30),
  };
}

// Where a player stands when the other team has the ball: goal-side of the
// ball carrier, between the carrier and their own goal.
export function markSpot(p, ball, ownGoalX) {
  const d = norm(ball.x - ownGoalX, ball.y - (PITCH.y + PITCH.h / 2));
  return {
    x: clamp(ball.x - d.x * 90, PITCH.x + 30, PITCH.x + PITCH.w - 30),
    y: clamp(ball.y - d.y * 90, PITCH.y + 30, PITCH.y + PITCH.h - 30),
  };
}

// Pick the best team-mate to pass to: the most open one up the pitch,
// preferring a forward lane and punishing a pass straight into a defender.
export function choosePassTarget(carrier, mates, foes) {
  let best = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    if (m === carrier) continue;
    const forward = (m.x - carrier.x) * carrier.attackDir;
    const d = dist(carrier.x, carrier.y, m.x, m.y);
    if (d < 40 || d > 480) continue;
    let nearestFoe = Infinity;
    for (const f of foes) {
      nearestFoe = Math.min(nearestFoe, dist(m.x, m.y, f.x, f.y));
    }
    const score = forward * 0.9 + nearestFoe * 1.4 - d * 0.25;
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}

// Should the carrier shoot from here? In range, with a lane to the goal,
// and not too tight an angle.
export function wantsShot(carrier, goalX, goalY) {
  const d = dist(carrier.x, carrier.y, goalX, goalY);
  if (d > AITUNE.shootRange) return false;
  const angle = Math.abs(Math.atan2(goalY - carrier.y, goalX - carrier.x));
  const facing = carrier.attackDir > 0 ? 0 : Math.PI;
  let diff = Math.abs(angle - facing);
  if (diff > Math.PI) diff = 2 * Math.PI - diff;
  return diff < 1.1;
}

// Steer a player toward a point at up to topSpeed. Returns nothing;
// it writes the player's velocity.
export function steer(p, tx, ty, topSpeed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) {
    p.vx *= Math.max(0, 1 - 8 * dt);
    p.vy *= Math.max(0, 1 - 8 * dt);
    return;
  }
  const want = topSpeed;
  const ax = (dx / d) * PLAYER.accel;
  const ay = (dy / d) * PLAYER.accel;
  p.vx += ax * dt;
  p.vy += ay * dt;
  const sp = Math.hypot(p.vx, p.vy);
  if (sp > want) {
    p.vx = (p.vx / sp) * want;
    p.vy = (p.vy / sp) * want;
  }
}

// Decide what an AI carrier does this tick. Returns 'dribble' | 'pass' |
// 'shoot', and fills out.target when it passes.
export function carrierDecision(carrier, mates, foes, goalX, goalY, dt) {
  carrier.decideTimer -= dt;
  if (carrier.decideTimer > 0) return carrier.decision;
  carrier.decideTimer = AITUNE.decideEvery;

  let nearestFoe = Infinity;
  for (const f of foes) {
    nearestFoe = Math.min(nearestFoe, dist(carrier.x, carrier.y, f.x, f.y));
  }
  if (wantsShot(carrier, goalX, goalY) && nearestFoe > 26) {
    carrier.decision = 'shoot';
    return 'shoot';
  }
  if (nearestFoe < AITUNE.passUnderPressure) {
    const target = choosePassTarget(carrier, mates, foes);
    if (target) {
      carrier.decision = 'pass';
      carrier.passTarget = target;
      return 'pass';
    }
  }
  carrier.decision = 'dribble';
  return 'dribble';
}

// Where an AI carrier dribbles: toward the far goal, steering around the
// nearest defender instead of running straight into them.
export function dribbleTarget(carrier, foes, goalX, goalY) {
  let nearestFoe = null;
  let nearestD = Infinity;
  for (const f of foes) {
    const d = dist(carrier.x, carrier.y, f.x, f.y);
    if (d < nearestD) {
      nearestD = d;
      nearestFoe = f;
    }
  }
  let tx = goalX;
  let ty = goalY;
  if (nearestFoe && nearestD < 90) {
    const away = norm(carrier.x - nearestFoe.x, carrier.y - nearestFoe.y);
    tx = carrier.x + away.x * 120 + (goalX - carrier.x) * 0.4;
    ty = carrier.y + away.y * 120;
  }
  return { x: clamp(tx, PITCH.x + 20, PITCH.x + PITCH.w - 20), y: clamp(ty, PITCH.y + 20, PITCH.y + PITCH.h - 20) };
}

// A loose ball rolls toward the nearest player of the team that should
// fetch it; that player runs at the ball's expected position.
export function chaseTarget(p, ball) {
  const lead = 0.18;
  return {
    x: clamp(ball.x + ball.vx * lead, PITCH.x + 20, PITCH.x + PITCH.w - 20),
    y: clamp(ball.y + ball.vy * lead, PITCH.y + 20, PITCH.y + PITCH.h - 20),
  };
}

export { BALL };
