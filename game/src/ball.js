// Harbour Lights Cup — the ball: a little physics, a little lift.
// The ball rides ahead of its owner while dribbled, flies free with
// friction and gravity once kicked, and never bounces off a wall: the
// match, not the ball, decides what leaving the pitch means.

import { PITCH, BALL_R, BALL_FRICTION, BALL_MAX_SPEED, DRIBBLE_OFFSET } from './config.js';

export function createBall() {
  return {
    x: (PITCH.left + PITCH.right) / 2,
    y: (PITCH.top + PITCH.bottom) / 2,
    z: 0,
    vz: 0,
    vx: 0,
    vy: 0,
    owner: null,
    lastTouch: 0,
    spin: 0,
  };
}

export function resetBall(ball) {
  ball.x = (PITCH.left + PITCH.right) / 2;
  ball.y = (PITCH.top + PITCH.bottom) / 2;
  ball.z = 0;
  ball.vz = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.owner = null;
}

export function updateBall(ball, dt) {
  if (ball.owner) {
    // Dribbled: sit just ahead of the owner's facing, on the ground.
    const o = ball.owner;
    ball.x = o.x + o.faceX * DRIBBLE_OFFSET;
    ball.y = o.y + o.faceY * DRIBBLE_OFFSET;
    ball.z = 0;
    ball.vz = 0;
    ball.vx = 0;
    ball.vy = 0;
    return;
  }
  // Free flight: friction on the ground, gravity in the air.
  const f = Math.pow(BALL_FRICTION, dt * 60);
  ball.vx *= f;
  ball.vy *= f;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > BALL_MAX_SPEED) {
    ball.vx = (ball.vx / speed) * BALL_MAX_SPEED;
    ball.vy = (ball.vy / speed) * BALL_MAX_SPEED;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  if (ball.z > 0 || ball.vz > 0) {
    ball.vz -= 620 * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = -ball.vz * 0.42;
      if (Math.abs(ball.vz) < 40) ball.vz = 0;
    }
  }
  ball.spin += speed * dt * 0.02;
}

// Where the ball is relative to the pitch, for the match to rule on.
// Returns 'in' | 'goal-left' | 'goal-right' | 'touch' | 'line-left' | 'line-right'.
export function ballOut(ball) {
  const inMouth = ball.y > PITCH.goalTop && ball.y < PITCH.goalBottom;
  if (ball.x < PITCH.left) {
    return inMouth ? 'goal-left' : 'line-left';
  }
  if (ball.x > PITCH.right) {
    return inMouth ? 'goal-right' : 'line-right';
  }
  if (ball.y < PITCH.top || ball.y > PITCH.bottom) return 'touch';
  return 'in';
}

export { BALL_R };
