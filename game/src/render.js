// Harbour Lights Cup — everything the eye sees, drawn on one canvas.
// Stands and a crowd that bounces when a goal goes in, a striped pitch
// with its markings, two goals with nets, the players, the ball with its
// shadow, and the scoreboard, clock and banners on top.

import { CANVAS_W, CANVAS_H, PITCH, PLAYER_R, BALL_R } from './config.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCrowd(ctx, world) {
  const excite = world.match.crowdExcite;
  for (const fan of world.crowd) {
    const bounce = Math.sin(world.time * 3 + fan.phase) * (1.5 + excite * 7);
    ctx.fillStyle = fan.color;
    ctx.beginPath();
    ctx.arc(fan.x, fan.y - Math.max(0, bounce), fan.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPitch(ctx) {
  // Mow stripes.
  const stripes = 12;
  const w = (PITCH.right - PITCH.left) / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2e8b3a' : '#2a7f35';
    ctx.fillRect(PITCH.left + i * w, PITCH.top, w + 1, PITCH.bottom - PITCH.top);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2;
  // Boundary.
  ctx.strokeRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);
  // Halfway line and centre circle.
  const midX = (PITCH.left + PITCH.right) / 2;
  const midY = (PITCH.top + PITCH.bottom) / 2;
  ctx.beginPath();
  ctx.moveTo(midX, PITCH.top);
  ctx.lineTo(midX, PITCH.bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(midX, midY, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(midX, midY, 3, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and six-yard boxes, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.left : PITCH.right;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(x0, x0 + dir * 150), midY - 130, 150, 260);
    ctx.strokeRect(Math.min(x0, x0 + dir * 62), midY - 78, 62, 156);
    // Penalty spot and arc.
    ctx.beginPath();
    ctx.arc(x0 + dir * 108, midY, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x0 + dir * 108, midY, 52, side === 0 ? -Math.PI / 3 : Math.PI - Math.PI / 3, side === 0 ? Math.PI / 3 : Math.PI + Math.PI / 3);
    ctx.stroke();
  }
  // Corner arcs.
  for (const [cx, cy, a0] of [
    [PITCH.left, PITCH.top, 0],
    [PITCH.right, PITCH.top, Math.PI / 2],
    [PITCH.right, PITCH.bottom, Math.PI],
    [PITCH.left, PITCH.bottom, -Math.PI / 2],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 14, a0, a0 + Math.PI / 2);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.left : PITCH.right;
    const dir = side === 0 ? -1 : 1;
    const x1 = x0 + dir * 30;
    // Net: a pale mesh behind the line.
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(Math.min(x0, x1), PITCH.goalTop, 30, PITCH.goalBottom - PITCH.goalTop);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    for (let gx = Math.min(x0, x1); gx <= Math.max(x0, x1); gx += 6) {
      ctx.beginPath();
      ctx.moveTo(gx, PITCH.goalTop);
      ctx.lineTo(gx, PITCH.goalBottom);
      ctx.stroke();
    }
    for (let gy = PITCH.goalTop; gy <= PITCH.goalBottom; gy += 8) {
      ctx.beginPath();
      ctx.moveTo(Math.min(x0, x1), gy);
      ctx.lineTo(Math.max(x0, x1), gy);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x0, PITCH.goalTop);
    ctx.lineTo(x1, PITCH.goalTop);
    ctx.lineTo(x1, PITCH.goalBottom);
    ctx.lineTo(x0, PITCH.goalBottom);
    ctx.stroke();
  }
}

function drawPlayers(ctx, world) {
  for (const team of world.teams) {
    for (const p of team.players) {
      // Shadow.
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.ellipse(p.x + 2, p.y + 4, PLAYER_R, PLAYER_R * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
      // Kit.
      ctx.fillStyle = team.def.kit;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER_R, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = team.def.kitTrim;
      ctx.lineWidth = 2;
      ctx.stroke();
      // Number.
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(p.number), p.x, p.y + 0.5);
      // The controlled player gets a ring and a stamina bar.
      if (p.controlled) {
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, PLAYER_R + 6, 0, Math.PI * 2);
        ctx.stroke();
        const w = 34;
        const x0 = p.x - w / 2;
        const y0 = p.y + PLAYER_R + 8;
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(x0 - 1, y0 - 1, w + 2, 6);
        ctx.fillStyle = p.stamina > 25 ? '#4ade80' : '#f87171';
        ctx.fillRect(x0, y0, w * (p.stamina / 100), 4);
      }
    }
  }
}

function drawBall(ctx, world) {
  const ball = world.ball;
  // Shadow on the ground, shrinking as the ball rises.
  const shScale = Math.max(0.4, 1 - ball.z / 220);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 3, BALL_R * shScale, BALL_R * 0.5 * shScale, 0, 0, Math.PI * 2);
  ctx.fill();
  // The ball itself, lifted by its height.
  const by = ball.y - ball.z * 0.45;
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(ball.x, by, BALL_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(ball.x + Math.cos(ball.spin) * 3, by + Math.sin(ball.spin) * 3, 2.4, 0, Math.PI * 2);
  ctx.fill();
}

function drawScoreboard(ctx, world) {
  const match = world.match;
  const [a, b] = match.score;
  const w = 560;
  const x0 = (CANVAS_W - w) / 2;
  const y0 = 14;
  ctx.fillStyle = 'rgba(2, 20, 30, 0.88)';
  roundRect(ctx, x0, y0, w, 52, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 21px sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${world.teams[0].def.short}  ${a} – ${b}  ${world.teams[1].def.short}`, CANVAS_W / 2, y0 + 20);
  ctx.font = '15px sans-serif';
  ctx.fillStyle = '#bae6fd';
  const halfLabel = match.phase === 'full' ? 'FULL TIME' : match.half === 1 ? '1ST HALF' : '2ND HALF';
  ctx.fillText(`${match.clockString()}   •   ${halfLabel}`, CANVAS_W / 2, y0 + 41);
}

function drawBanner(ctx, world) {
  const match = world.match;
  // Full time has its own overlay; the banner would double it.
  if (!match.message || match.phase === 'full') return;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 44px sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 3;
  ctx.fillStyle = '#fde047';
  ctx.fillText(match.message, CANVAS_W / 2, 150);
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(2, 20, 30, 0.72)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText('HARBOUR LIGHTS CUP', CANVAS_W / 2, 240);
  ctx.fillStyle = '#e0f2fe';
  ctx.font = '26px sans-serif';
  ctx.fillText('Harbour Lights vs Dockside Rovers  •  5-a-side', CANVAS_W / 2, 300);
  ctx.fillStyle = '#ffffff';
  ctx.font = '20px sans-serif';
  ctx.fillText('Move: WASD or arrow keys    Shoot: Space    Pass: X or click    Sprint: Shift', CANVAS_W / 2, 380);
  ctx.fillStyle = '#bae6fd';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('Press any key to kick off — or sit back and watch the demo', CANVAS_W / 2, 440);
}

function drawFullTime(ctx, world) {
  ctx.fillStyle = 'rgba(2, 20, 30, 0.66)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 56px sans-serif';
  ctx.fillText('FULL TIME', CANVAS_W / 2, 280);
  ctx.fillStyle = '#ffffff';
  ctx.font = '30px sans-serif';
  ctx.fillText(world.match.result, CANVAS_W / 2, 340);
  ctx.fillStyle = '#bae6fd';
  ctx.font = '22px sans-serif';
  ctx.fillText('Press R to play again', CANVAS_W / 2, 400);
}

export function draw(ctx, world) {
  // Stands.
  ctx.fillStyle = '#0b2233';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  drawCrowd(ctx, world);
  drawPitch(ctx);
  drawGoals(ctx);
  drawPlayers(ctx, world);
  drawBall(ctx, world);
  drawScoreboard(ctx, world);
  drawBanner(ctx, world);
  if (world.match.phase === 'title') drawTitle(ctx, world);
  if (world.match.phase === 'full') drawFullTime(ctx, world);
}
