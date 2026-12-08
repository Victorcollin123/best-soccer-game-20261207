// Harbour Lights Cup — the ball: a ground position plus a height, so a
// shot can rise off the grass while its shadow stays on the ground.
// Movement is plain 2D physics with friction; height is lift vs gravity.

import { BALL, GOAL, PITCH } from './config.js';

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export function makeBall(x, y) {
  return {
    x, y,
    z: 0, // height above the grass
    vx: 0, vy: 0, vz: 0,
    owner: null, // the player dribbling it, or null when loose
    lastTouch: null, // team key that last kicked it
    spin: 0,
  };
}

export function placeBall(ball, x, y) {
  ball.x = x;
  ball.y = y;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.owner = null;
  ball.spin = 0;
}

// A kick: set the ground velocity and the lift, and remember who kicked.
export function kick(ball, angle, speed, lift, teamKey) {
  ball.vx = Math.cos(angle) * speed;
  ball.vy = Math.sin(angle) * speed;
  ball.vz = lift;
  ball.owner = null;
  ball.lastTouch = teamKey;
  ball.spin = speed * 0.02;
}

export function speedOf(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

// A ball is loose when it is on the ground and barely moving: any nearby
// player can take it.
export function isLoose(ball) {
  return ball.z === 0 && speedOf(ball) < 70;
}

export function stepBall(ball, dt) {
  const drag = Math.exp(-BALL.friction * dt);
  ball.vx *= drag;
  ball.vy *= drag;
  const speed = speedOf(ball);
  if (speed > BALL.maxSpeed) {
    ball.vx = (ball.vx / speed) * BALL.maxSpeed;
    ball.vy = (ball.vy / speed) * BALL.maxSpeed;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  if (ball.z > 0 || ball.vz > 0) {
    ball.vz -= BALL.gravity * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = -ball.vz * 0.3;
      if (Math.abs(ball.vz) < 70) ball.vz = 0;
    }
  }
  ball.spin += speed * dt * 0.05;
}

// Bounce off the touchlines and the goal lines, except through a goal
// mouth, where the ball flies into the net. Returns 'left-goal',
// 'right-goal' when the ball crosses a line inside the mouth, and
// 'out-side' / 'out-end' when it leaves play anywhere else.
export function bounceOrOut(ball) {
  const top = PITCH.y;
  const bottom = PITCH.y + PITCH.h;
  const left = PITCH.x;
  const right = PITCH.x + PITCH.w;
  const midY = PITCH.y + PITCH.h / 2;
  const inMouth = Math.abs(ball.y - midY) < GOAL.mouth / 2;

  if (ball.y < top + BALL.radius) {
    ball.y = top + BALL.radius;
    ball.vy = Math.abs(ball.vy) * 0.55;
    return 'out-side';
  }
  if (ball.y > bottom - BALL.radius) {
    ball.y = bottom - BALL.radius;
    ball.vy = -Math.abs(ball.vy) * 0.55;
    return 'out-side';
  }
  if (ball.x < left - GOAL.depth) {
    if (inMouth && ball.z < 26) return 'left-goal';
    ball.x = left - GOAL.depth;
    ball.vx = Math.abs(ball.vx) * 0.5;
    return 'out-end';
  }
  if (ball.x > right + GOAL.depth) {
    if (inMouth && ball.z < 26) return 'right-goal';
    ball.x = right + GOAL.depth;
    ball.vx = -Math.abs(ball.vx) * 0.5;
    return 'out-end';
  }
  // Goal posts: small circles at the mouth corners bounce the ball.
  for (const [px, py] of [
    [left, midY - GOAL.mouth / 2], [left, midY + GOAL.mouth / 2],
    [right, midY - GOAL.mouth / 2], [right, midY + GOAL.mouth / 2],
  ]) {
    const dx = ball.x - px;
    const dy = ball.y - py;
    const d = Math.hypot(dx, dy);
    const min = BALL.radius + GOAL.post;
    if (d > 0 && d < min) {
      const nx = dx / d;
      const ny = dy / d;
      ball.x = px + nx * min;
      ball.y = py + ny * min;
      const dot = ball.vx * nx + ball.vy * ny;
      if (dot < 0) {
        ball.vx -= 2 * dot * nx;
        ball.vy -= 2 * dot * ny;
        ball.vx *= 0.6;
        ball.vy *= 0.6;
      }
    }
  }
  return null;
}

export function clampBall(ball) {
  ball.x = clamp(ball.x, PITCH.x - GOAL.depth, PITCH.x + PITCH.w + GOAL.depth);
  ball.y = clamp(ball.y, PITCH.y, PITCH.y + PITCH.h);
}
