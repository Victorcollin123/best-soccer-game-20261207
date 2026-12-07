// The ball: position on the pitch plus height, so a shot can rise off
// the grass while its shadow stays on the ground. All movement is
// plain 2D physics with friction; height is gravity against lift.
import { PHYSICS } from './config.js';
import { clamp } from './random.js';

export function createBall(x, y) {
  return {
    x,
    y,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    lastTouch: null,
    spin: 0,
  };
}

export function resetBall(ball, x, y) {
  ball.x = x;
  ball.y = y;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.spin = 0;
}

export function kickBall(ball, angle, speed, lift, teamKey) {
  ball.vx = Math.cos(angle) * speed;
  ball.vy = Math.sin(angle) * speed;
  ball.vz = lift;
  ball.lastTouch = teamKey;
  ball.spin = speed * 0.02;
}

export function updateBall(ball, dt) {
  const drag = Math.exp(-PHYSICS.ballFriction * dt);
  ball.vx *= drag;
  ball.vy *= drag;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > PHYSICS.ballMaxSpeed) {
    ball.vx = (ball.vx / speed) * PHYSICS.ballMaxSpeed;
    ball.vy = (ball.vy / speed) * PHYSICS.ballMaxSpeed;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  if (ball.z > 0 || ball.vz > 0) {
    ball.vz -= PHYSICS.gravity * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = -ball.vz * 0.32;
      if (Math.abs(ball.vz) < 60) ball.vz = 0;
    }
  }
  ball.spin += speed * dt * 0.05;
}

export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

export function ballIsLoose(ball) {
  return ball.z === 0 && ballSpeed(ball) < 60;
}

export function keepBallInBounds(ball, pitch) {
  ball.x = clamp(ball.x, pitch.x - pitch.goalDepth, pitch.x + pitch.width + pitch.goalDepth);
  ball.y = clamp(ball.y, pitch.y - 4, pitch.y + pitch.height + 4);
}
