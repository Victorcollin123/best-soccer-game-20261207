// Harbour Lights Cup — everything the eye sees: the stands and crowd,
// the marked pitch and goals, the players and the ball, the scoreboard
// and clock, the banners and the title and full-time screens. All of it
// is drawn on the canvas, so the screenshots carry the whole game.

import { BOX, CANVAS, CENTRE, GOAL, PITCH, SPOT, TEAMS } from './config.js';
import { clockText, halfLabel, matchMinutes, resultText } from './match.js';

function panel(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

// The stands: a dark ring around the pitch with a crowd of dots that
// bounce when a goal has just gone in.
function drawStands(ctx, excitement, time) {
  ctx.fillStyle = '#0b1220';
  ctx.fillRect(0, 0, CANVAS.w, CANVAS.h);
  const colours = ['#f87171', '#fbbf24', '#60a5fa', '#f8fafc', '#34d399'];
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 90; i++) {
      const t = i / 90;
      const per = 2 * (PITCH.w + PITCH.h) + 16;
      const d = t * per;
      let x;
      let y;
      if (d < PITCH.w + 16) {
        x = PITCH.x - 8 + d;
        y = PITCH.y - 26 - row * 11;
      } else if (d < PITCH.w + PITCH.h + 16) {
        x = PITCH.x + PITCH.w + 8 + row * 11;
        y = PITCH.y - 8 + (d - PITCH.w - 16);
      } else if (d < 2 * PITCH.w + PITCH.h + 16) {
        x = PITCH.x + PITCH.w + 8 - (d - PITCH.w - PITCH.h - 16);
        y = PITCH.y + PITCH.h + 26 + row * 11;
      } else {
        x = PITCH.x - 8 - row * 11;
        y = PITCH.y + PITCH.h + 8 - (d - 2 * PITCH.w - PITCH.h - 16);
      }
      const bounce = excitement > 0.05
        ? Math.abs(Math.sin(time * 9 + i * 0.7)) * 7 * excitement
        : 0;
      ctx.fillStyle = colours[(i + row) % colours.length];
      ctx.beginPath();
      ctx.arc(x, y - bounce, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawPitch(ctx) {
  // Mowing stripes across the grass.
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2b8f3e';
    ctx.fillRect(PITCH.x + (i * PITCH.w) / 10, PITCH.y, PITCH.w / 10, PITCH.h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  // Halfway line and centre circle.
  line(ctx, CENTRE.x, PITCH.y, CENTRE.x, PITCH.y + PITCH.h);
  ctx.beginPath();
  ctx.arc(CENTRE.x, CENTRE.y, SPOT.centre, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(CENTRE.x, CENTRE.y, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, six-yard boxes, spots and corner arcs, both ends.
  for (const side of [0, 1]) {
    const gx = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(
      side === 0 ? gx : gx - BOX.penaltyDepth,
      CENTRE.y - BOX.penaltyHeight / 2,
      BOX.penaltyDepth, BOX.penaltyHeight,
    );
    ctx.strokeRect(
      side === 0 ? gx : gx - BOX.sixDepth,
      CENTRE.y - BOX.sixHeight / 2,
      BOX.sixDepth, BOX.sixHeight,
    );
    ctx.beginPath();
    ctx.arc(gx + dir * SPOT.penalty, CENTRE.y, 4, 0, Math.PI * 2);
    ctx.fill();
    for (const cy of [PITCH.y, PITCH.y + PITCH.h]) {
      ctx.beginPath();
      ctx.arc(gx, cy, SPOT.corner, side === 0 ? 0 : Math.PI / 2, side === 0 ? Math.PI / 2 : Math.PI);
      ctx.stroke();
    }
  }
}

function drawGoals(ctx) {
  const midY = CENTRE.y;
  for (const side of [0, 1]) {
    const outer = side === 0 ? PITCH.x - GOAL.depth : PITCH.x + PITCH.w;
    const inner = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    // Net: a pale mesh behind the mouth.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(Math.min(outer, inner), midY - GOAL.mouth / 2, GOAL.depth, GOAL.mouth);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 6; i++) {
      const y = midY - GOAL.mouth / 2 + (i * GOAL.mouth) / 6;
      line(ctx, Math.min(outer, inner), y, Math.max(outer, inner), y);
    }
    for (let i = 1; i < 4; i++) {
      const x = Math.min(outer, inner) + (i * GOAL.depth) / 4;
      line(ctx, x, midY - GOAL.mouth / 2, x, midY + GOAL.mouth / 2);
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    line(ctx, inner, midY - GOAL.mouth / 2, inner, midY + GOAL.mouth / 2);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(inner, midY - GOAL.mouth / 2, GOAL.post, 0, Math.PI * 2);
    ctx.arc(inner, midY + GOAL.mouth / 2, GOAL.post, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayer(ctx, p, controlled) {
  const team = TEAMS[p.team];
  // Shadow on the grass.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 11, 12, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Shirt, head, number.
  ctx.fillStyle = team.colour;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#f5d0a9';
  ctx.beginPath();
  ctx.arc(p.x, p.y - 2, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1f2937';
  ctx.beginPath();
  ctx.arc(p.x, p.y - 5, 6, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), p.x, p.y + 6);
  // A sprinting player leaves a puff behind.
  if (p.sprinting) {
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.arc(p.x - p.vx * 0.03, p.y - p.vy * 0.03, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // The human's player wears a gold ring and a marker arrow.
  if (controlled) {
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 19, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 27);
    ctx.lineTo(p.x - 6, p.y - 37);
    ctx.lineTo(p.x + 6, p.y - 37);
    ctx.closePath();
    ctx.fill();
  }
}

function drawBall(ctx, ball) {
  const squash = 1 - Math.min(ball.z / 260, 0.6);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 4, 9 * squash, 3.5 * squash, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = ball.y - ball.z * 0.55;
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(ball.x, by, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Spots that spin with the ball, so it reads at speed.
  ctx.fillStyle = '#0f172a';
  for (let i = 0; i < 3; i++) {
    const a = ball.spin + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(a) * 4, by + Math.sin(a) * 4, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawScoreboard(ctx, m) {
  const w = 460;
  const h = 76;
  const x = (CANVAS.w - w) / 2;
  const y = 8;
  ctx.fillStyle = 'rgba(10,15,26,0.88)';
  panel(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText(halfLabel(m), x + w / 2, y + 12);
  ctx.font = 'bold 23px system-ui, sans-serif';
  ctx.fillStyle = TEAMS.harbour.colour;
  ctx.fillText('HAR', x + 52, y + 36);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${m.score.harbour} - ${m.score.dockside}`, x + w / 2, y + 36);
  ctx.fillStyle = TEAMS.dockside.colour;
  ctx.fillText('DOC', x + w - 52, y + 36);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText(clockText(m), x + w / 2, y + 62);
}

function drawStamina(ctx, p) {
  if (!p) return;
  const w = 220;
  const h = 12;
  const x = (CANVAS.w - w) / 2;
  const y = CANVAS.h - 30;
  ctx.fillStyle = 'rgba(10,15,26,0.8)';
  panel(ctx, x - 8, y - 18, w + 16, h + 26, 8);
  ctx.fill();
  ctx.fillStyle = '#334155';
  ctx.fillRect(x, y, w, h);
  const colour = p.stamina < 25 ? '#ef4444' : p.stamina < 55 ? '#f59e0b' : '#22c55e';
  ctx.fillStyle = colour;
  ctx.fillRect(x, y, (w * p.stamina) / 100, h);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`STAMINA  #${p.number} ${TEAMS[p.team].short}`, x + w / 2, y - 7);
}

function drawFeed(ctx, m) {
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '13px system-ui, sans-serif';
  m.events.slice(0, 4).forEach((e, i) => {
    ctx.fillStyle = i === 0 ? 'rgba(250,204,21,0.95)' : 'rgba(226,232,240,0.75)';
    ctx.fillText(`${e.minute}'  ${e.text}`, 16, 92 + i * 20);
  });
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(226,232,240,0.8)';
  ctx.fillText('Move WASD / arrows  •  Space pass  •  K shoot  •  Click shoot at pointer', CANVAS.w - 16, 92);
  ctx.fillText('Sprint Shift  •  R restart  •  Esc pause', CANVAS.w - 16, 112);
}

function drawBanner(ctx, title, subtitle, centreY) {
  const cx = CANVAS.w / 2;
  const cy = centreY ?? CENTRE.y;
  ctx.fillStyle = 'rgba(10,15,26,0.82)';
  panel(ctx, cx - 300, cy - 74, 600, 148, 16);
  ctx.fill();
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.fillText(title, cx, cy - 22);
  ctx.fillStyle = '#f1f5f9';
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText(subtitle, cx, cy + 32);
}

function drawTitle(ctx, time) {
  ctx.fillStyle = 'rgba(6,10,20,0.72)';
  ctx.fillRect(0, 0, CANVAS.w, CANVAS.h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const bob = Math.sin(time * 2) * 4;
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 62px system-ui, sans-serif';
  ctx.fillText('HARBOUR LIGHTS CUP', CANVAS.w / 2, 220 + bob);
  ctx.fillStyle = '#f1f5f9';
  ctx.font = '26px system-ui, sans-serif';
  ctx.fillText('Harbour Lights  vs  Dockside Rovers  —  5-a-side, two halves, one Cup', CANVAS.w / 2, 300);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText('You play in red. Drive the ringed player: pass with Space, shoot with K,', CANVAS.w / 2, 360);
  ctx.fillText('shoot at the mouse with a click, sprint with Shift — mind your stamina.', CANVAS.w / 2, 390);
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('Press ENTER or click to kick off', CANVAS.w / 2, 470 + bob);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('Goals, throw-ins, corners and goal kicks all count. Most goals at the whistle wins.', CANVAS.w / 2, 530);
}

function drawFullTime(ctx, m) {
  ctx.fillStyle = 'rgba(6,10,20,0.78)';
  ctx.fillRect(0, 0, CANVAS.w, CANVAS.h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 58px system-ui, sans-serif';
  ctx.fillText('FULL-TIME', CANVAS.w / 2, 200);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 42px system-ui, sans-serif';
  ctx.fillText(`Harbour Lights ${m.score.harbour} — ${m.score.dockside} Dockside Rovers`, CANVAS.w / 2, 290);
  ctx.fillStyle = '#f1f5f9';
  ctx.font = '26px system-ui, sans-serif';
  ctx.fillText(resultText(m), CANVAS.w / 2, 360);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '19px system-ui, sans-serif';
  ctx.fillText('Press R to play the Cup again', CANVAS.w / 2, 440);
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(6,10,20,0.6)';
  ctx.fillRect(0, 0, CANVAS.w, CANVAS.h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f1f5f9';
  ctx.font = 'bold 48px system-ui, sans-serif';
  ctx.fillText('PAUSED', CANVAS.w / 2, 330);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('Press Escape to carry on', CANVAS.w / 2, 390);
}

// The whole frame, in draw order: stands, pitch, goals, pass hint,
// players (low to high), ball, confetti, scoreboard, feed, stamina,
// then the phase banners and screens on top.
export function drawGame(ctx, world, time) {
  const { match, squads, ball, controlled, particles, showPassHint } = world;
  drawStands(ctx, match.excitement, time);
  drawPitch(ctx);
  drawGoals(ctx);

  if (showPassHint) {
    ctx.strokeStyle = 'rgba(250,204,21,0.85)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(showPassHint.from.x, showPassHint.from.y);
    ctx.lineTo(showPassHint.to.x, showPassHint.to.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  const players = [...squads.harbour, ...squads.dockside].sort((a, b) => a.y - b.y);
  for (const p of players) drawPlayer(ctx, p, p === controlled && match.phase === 'play');
  drawBall(ctx, ball);

  for (const pt of particles) {
    ctx.fillStyle = pt.colour;
    ctx.fillRect(pt.x, pt.y, 5, 5);
  }

  drawScoreboard(ctx, match);
  drawFeed(ctx, match);
  if (match.phase !== 'title' && match.phase !== 'fulltime') drawStamina(ctx, controlled);

  if (match.phase === 'goal') {
    const scorer = match.lastGoal === 'harbour' ? 'HARBOUR LIGHTS' : 'DOCKSIDE ROVERS';
    drawBanner(ctx, 'GOAL!', `${scorer}  ${match.score.harbour} - ${match.score.dockside}`);
  } else if (match.phase === 'halftime') {
    drawBanner(ctx, 'HALF-TIME', `Harbour Lights ${match.score.harbour} - ${match.score.dockside} Dockside Rovers`);
  } else if (match.phase === 'kickoff' && match.half === 1 && match.clock < 1 && match.phaseTimer > 0) {
    drawBanner(ctx, 'KICK-OFF', 'Harbour Lights vs Dockside Rovers', PITCH.y + 96);
  }
  if (match.phase === 'title') drawTitle(ctx, time);
  if (match.phase === 'fulltime') drawFullTime(ctx, match);
  if (world.paused) drawPaused(ctx);
}

export { matchMinutes };
