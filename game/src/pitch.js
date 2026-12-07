// The ground: striped grass, marked lines, goals with nets, and the
// crowd ring that bounces when a goal goes in. Everything is drawn
// with the canvas 2D API; there are no image assets to load.
import { PITCH } from './config.js';

const CROWD_COLOURS = ['#f87171', '#fbbf24', '#34d399', '#60a5fa', '#f472b6', '#e2e8f0', '#fb923c', '#a78bfa'];
const CROWD_ROWS = 3;

export function buildCrowd(rng, canvasWidth, canvasHeight) {
  const crowd = [];
  const gap = 14;
  for (let side = 0; side < 4; side++) {
    for (let row = 0; row < CROWD_ROWS; row++) {
      if (side === 0) {
        for (let x = PITCH.x - 96; x <= PITCH.x + PITCH.width + 96; x += gap) {
          crowd.push({ x, y: PITCH.y - 52 - row * 16, colour: CROWD_COLOURS[Math.floor(rng() * CROWD_COLOURS.length)], phase: rng() * Math.PI * 2 });
        }
      } else if (side === 1) {
        for (let x = PITCH.x - 96; x <= PITCH.x + PITCH.width + 96; x += gap) {
          crowd.push({ x, y: PITCH.y + PITCH.height + 52 + row * 16, colour: CROWD_COLOURS[Math.floor(rng() * CROWD_COLOURS.length)], phase: rng() * Math.PI * 2 });
        }
      } else if (side === 2) {
        for (let y = PITCH.y - 20; y <= PITCH.y + PITCH.height + 20; y += gap) {
          crowd.push({ x: PITCH.x - 52 - row * 16, y, colour: CROWD_COLOURS[Math.floor(rng() * CROWD_COLOURS.length)], phase: rng() * Math.PI * 2 });
        }
      } else {
        for (let y = PITCH.y - 20; y <= PITCH.y + PITCH.height + 20; y += gap) {
          crowd.push({ x: PITCH.x + PITCH.width + 52 + row * 16, y, colour: CROWD_COLOURS[Math.floor(rng() * CROWD_COLOURS.length)], phase: rng() * Math.PI * 2 });
        }
      }
    }
  }
  return crowd;
}

function drawCrowd(ctx, crowd, excitement, time) {
  for (const fan of crowd) {
    const bounce = excitement > 0
      ? Math.abs(Math.sin(time * 9 + fan.phase)) * 10 * excitement
      : Math.sin(time * 1.4 + fan.phase) * 1.2;
    ctx.fillStyle = fan.colour;
    ctx.beginPath();
    ctx.arc(fan.x, fan.y - bounce, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(fan.x - 4.4, fan.y + 3.4, 8.8, 2.4);
  }
}

function drawPitchLines(ctx) {
  const { x, y, width, height } = PITCH;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, width, height);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(x + width / 2, y);
  ctx.lineTo(x + width / 2, y + height);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + width / 2, y + height / 2, PITCH.centreRadius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(x + width / 2, y + height / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, six-yard boxes, spots and corner arcs, both ends.
  for (const side of [0, 1]) {
    const bx = side === 0 ? x : x + width - PITCH.boxWidth;
    const boxTop = y + (height - PITCH.boxHeight) / 2;
    ctx.strokeRect(bx, boxTop, PITCH.boxWidth, PITCH.boxHeight);
    const sx = side === 0 ? x : x + width - PITCH.sixYardWidth;
    const sixTop = y + (height - PITCH.sixYardHeight) / 2;
    ctx.strokeRect(sx, sixTop, PITCH.sixYardWidth, PITCH.sixYardHeight);
    const spotX = side === 0 ? x + PITCH.spotOffset : x + width - PITCH.spotOffset;
    ctx.beginPath();
    ctx.arc(spotX, y + height / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(spotX, y + height / 2, PITCH.boxWidth - PITCH.spotOffset + 26, -0.9, 0.9);
    ctx.stroke();
  }
  for (const [cx, cy, start] of [
    [x, y, 0], [x + width, y, Math.PI / 2], [x, y + height, -Math.PI / 2], [x + width, y + height, Math.PI],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 16, start, start + Math.PI / 2);
    ctx.stroke();
  }
}

function drawGoal(ctx, side) {
  const goalTop = PITCH.y + (PITCH.height - PITCH.goalWidth) / 2;
  const { x, y, width, goalDepth } = PITCH;
  const gx = side === 'left' ? x - goalDepth : x + width;
  const gy = goalTop;
  // Net: pale mesh behind the mouth.
  ctx.fillStyle = 'rgba(226,232,240,0.22)';
  ctx.fillRect(gx, gy, goalDepth, PITCH.goalWidth);
  ctx.strokeStyle = 'rgba(226,232,240,0.55)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 5; i++) {
    ctx.beginPath();
    ctx.moveTo(gx + (goalDepth / 5) * i, gy);
    ctx.lineTo(gx + (goalDepth / 5) * i, gy + PITCH.goalWidth);
    ctx.stroke();
  }
  for (let i = 1; i < 9; i++) {
    ctx.beginPath();
    ctx.moveTo(gx, gy + (PITCH.goalWidth / 9) * i);
    ctx.lineTo(gx + goalDepth, gy + (PITCH.goalWidth / 9) * i);
    ctx.stroke();
  }
  // Posts and crossbar.
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(gx, gy);
  ctx.lineTo(gx, gy + PITCH.goalWidth);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(gx, gy);
  ctx.lineTo(gx + goalDepth, gy);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(gx, gy + PITCH.goalWidth);
  ctx.lineTo(gx + goalDepth, gy + PITCH.goalWidth);
  ctx.stroke();
}

export function drawPitch(ctx, crowd, excitement, time) {
  const { x, y, width, height } = PITCH;
  // Stands: a dark ring around the grass.
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  // Mown stripes.
  const stripes = 12;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2b8a3d';
    ctx.fillRect(x + (width / stripes) * i, y, width / stripes + 1, height);
  }
  drawCrowd(ctx, crowd, excitement, time);
  drawPitchLines(ctx);
  drawGoal(ctx, 'left');
  drawGoal(ctx, 'right');
  // Floodlight glow in the corners.
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  ctx.beginPath();
  ctx.arc(x, y, 130, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + width, y + height, 130, 0, Math.PI * 2);
  ctx.fill();
}
