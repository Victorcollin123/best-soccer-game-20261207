// The frame around the action: the scoreboard, the match clock, the
// controlled player's stamina bar, the big banners (GOAL!, half-time,
// full-time), the event feed and the title screen. All of it is drawn
// on the canvas so the screenshots carry the whole game.
import { CANVAS_WIDTH, PITCH, TEAMS } from './config.js';
import { matchClockText, matchMinutes, matchResultText } from './match.js';

function roundedPanel(ctx, x, y, w, h, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export function drawScoreboard(ctx, match) {
  const w = 420;
  const h = 56;
  const x = (CANVAS_WIDTH - w) / 2;
  const y = 14;
  ctx.fillStyle = 'rgba(10,15,26,0.88)';
  roundedPanel(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillStyle = TEAMS.home.shirt;
  ctx.fillText('HAR', x + 56, y + h / 2);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${match.scoreHome} - ${match.scoreAway}`, x + w / 2, y + h / 2);
  ctx.fillStyle = TEAMS.away.shirt;
  ctx.fillText('DOC', x + w - 56, y + h / 2);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(matchClockText(match), x + w / 2, y + h - 4);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText(`HALF ${match.half}`, x + w / 2, y + 12);
}

export function drawStaminaBar(ctx, player, canvasHeight) {
  if (!player) return;
  const w = 220;
  const h = 12;
  const x = (CANVAS_WIDTH - w) / 2;
  const y = canvasHeight - 30;
  ctx.fillStyle = 'rgba(10,15,26,0.8)';
  roundedPanel(ctx, x - 8, y - 18, w + 16, h + 26, 8);
  ctx.fill();
  ctx.fillStyle = '#334155';
  ctx.fillRect(x, y, w, h);
  const staminaColour = player.stamina < 25 ? '#ef4444' : player.stamina < 55 ? '#f59e0b' : '#22c55e';
  ctx.fillStyle = staminaColour;
  ctx.fillRect(x, y, (w * player.stamina) / 100, h);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`STAMINA  #${player.number} ${player.name}`, x + w / 2, y - 7);
}

export function drawBanner(ctx, title, subtitle, centreY) {
  const cx = CANVAS_WIDTH / 2;
  const cy = centreY ?? PITCH.y + PITCH.height / 2;
  ctx.fillStyle = 'rgba(10,15,26,0.82)';
  roundedPanel(ctx, cx - 300, cy - 74, 600, 148, 16);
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

export function drawEventFeed(ctx, match) {
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '13px system-ui, sans-serif';
  match.events.slice(0, 4).forEach((event, i) => {
    ctx.fillStyle = i === 0 ? 'rgba(250,204,21,0.95)' : 'rgba(226,232,240,0.75)';
    ctx.fillText(`${event.minute}'  ${event.text}`, 16, 96 + i * 20);
  });
}

export function drawControlsHint(ctx) {
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(226,232,240,0.8)';
  ctx.fillText('Move WASD / arrows  •  Space pass  •  K shoot  •  Click pass toward mouse', CANVAS_WIDTH - 16, 96);
  ctx.fillText('Sprint Shift  •  R restart  •  P pause', CANVAS_WIDTH - 16, 116);
}

export function drawTitleScreen(ctx, time) {
  ctx.fillStyle = 'rgba(6,10,20,0.72)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, ctx.canvas.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const bob = Math.sin(time * 2) * 4;
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('HARBOUR LIGHTS CUP', CANVAS_WIDTH / 2, 220 + bob);
  ctx.fillStyle = '#f1f5f9';
  ctx.font = '26px system-ui, sans-serif';
  ctx.fillText('Harbour Lights  vs  Dockside Rovers  —  5-a-side, two halves, one Cup', CANVAS_WIDTH / 2, 300);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText('You play in red. Drive the ringed player: pass with Space, shoot with K,', CANVAS_WIDTH / 2, 360);
  ctx.fillText('pass toward the mouse with a click, sprint with Shift — watch your stamina.', CANVAS_WIDTH / 2, 390);
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('Press ENTER or click to kick off', CANVAS_WIDTH / 2, 470 + bob);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('Goals, throw-ins, corners and goal kicks all count. First to the whistle wins.', CANVAS_WIDTH / 2, 530);
}

export function drawFullTimeScreen(ctx, match) {
  ctx.fillStyle = 'rgba(6,10,20,0.78)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, ctx.canvas.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 60px system-ui, sans-serif';
  ctx.fillText('FULL-TIME', CANVAS_WIDTH / 2, 200);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(`Harbour Lights ${match.scoreHome} — ${match.scoreAway} Dockside Rovers`, CANVAS_WIDTH / 2, 290);
  ctx.fillStyle = '#f1f5f9';
  ctx.font = '26px system-ui, sans-serif';
  ctx.fillText(matchResultText(match), CANVAS_WIDTH / 2, 360);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '19px system-ui, sans-serif';
  ctx.fillText('Press R to play the Cup again', CANVAS_WIDTH / 2, 440);
}

export function drawPausedScreen(ctx) {
  ctx.fillStyle = 'rgba(6,10,20,0.6)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, ctx.canvas.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f1f5f9';
  ctx.font = 'bold 48px system-ui, sans-serif';
  ctx.fillText('PAUSED', CANVAS_WIDTH / 2, 330);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('Press Escape to carry on', CANVAS_WIDTH / 2, 390);
}
