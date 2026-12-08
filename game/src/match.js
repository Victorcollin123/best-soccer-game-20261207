// Harbour Lights Cup — the match: clock, halves, goals and restarts.
// One object owns the state machine. Play only ever runs in phase 'play';
// every other phase is a pause the game shows before the next kick-off.

import {
  PITCH,
  MATCH_MINUTES,
  HALF_MINUTES,
  SECONDS_PER_MINUTE,
  GOAL_PAUSE,
  HALF_PAUSE,
  RESTART_PAUSE,
} from './config.js';
import { resetBall, ballOut } from './ball.js';
import { placeFormation } from './team.js';

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export class Match {
  constructor(teams, ball, rng, audio) {
    this.teams = teams;
    this.ball = ball;
    this.rng = rng;
    this.audio = audio;
    this.phase = 'title';
    this.clockMin = 0;
    this.half = 1;
    this.score = [0, 0];
    this.message = '';
    this.messageTimer = 0;
    this.pauseTimer = 0;
    this.firstKick = 0;
    this.pendingRestart = null;
    this.crowdExcite = 0;
    this.result = '';
  }

  teamAttacking(side) {
    // Which team is attacking the 'left' or 'right' goal right now.
    return this.teams.find((t) => (side === 'right') === t.attacksRight);
  }

  attackSign(teamIdx) {
    return this.teams[teamIdx].attacksRight ? 1 : -1;
  }

  clockString() {
    const m = Math.min(MATCH_MINUTES, Math.floor(this.clockMin));
    const s = Math.floor((this.clockMin - Math.floor(this.clockMin)) * 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  start(firstKick = 0) {
    this.firstKick = firstKick;
    this.kickOff(firstKick, 'Kick off!');
  }

  kickOff(teamIdx, message = '') {
    const signs = {};
    for (const t of this.teams) signs[t.teamIdx] = this.attackSign(t.teamIdx);
    placeFormation(this.teams, signs);
    resetBall(this.ball);
    const kickTeam = this.teams[teamIdx];
    const forward = kickTeam.players.find((p) => p.role === 'FW');
    this.ball.owner = forward;
    this.ball.lastTouch = teamIdx;
    this.phase = 'play';
    this.message = message;
    this.messageTimer = message ? 1.6 : 0;
  }

  doGoal(side) {
    const scorer = this.teamAttacking(side);
    this.lastScorer = scorer.teamIdx;
    this.score[scorer.teamIdx] += 1;
    const other = this.teams[1 - scorer.teamIdx];
    this.message = `GOAL! ${scorer.def.name} ${this.score[0]}–${this.score[1]} ${other.def.name}`;
    this.messageTimer = GOAL_PAUSE;
    this.phase = 'goal';
    this.pauseTimer = GOAL_PAUSE;
    this.crowdExcite = 1;
    this.audio.cheer();
    this.audio.whistle(1);
  }

  doRestart(kind) {
    const ball = this.ball;
    const last = ball.lastTouch;
    let teamIdx;
    let x;
    let y;
    let label;
    if (kind === 'touch') {
      teamIdx = 1 - last;
      x = clamp(ball.x, PITCH.left + 16, PITCH.right - 16);
      y = ball.y < (PITCH.top + PITCH.bottom) / 2 ? PITCH.top + 12 : PITCH.bottom - 12;
      label = 'Throw-in';
    } else {
      const side = kind === 'line-left' ? 'left' : 'right';
      const attacker = this.teamAttacking(side);
      if (last === attacker.teamIdx) {
        // The attacking team put it out: goal-kick for the defenders.
        const defender = this.teams[1 - attacker.teamIdx];
        teamIdx = defender.teamIdx;
        x = side === 'left' ? PITCH.left + 64 : PITCH.right - 64;
        y = (PITCH.goalTop + PITCH.goalBottom) / 2;
        label = 'Goal-kick';
      } else {
        // The defenders put it out: corner for the attackers.
        teamIdx = attacker.teamIdx;
        x = side === 'left' ? PITCH.left + 10 : PITCH.right - 10;
        y = ball.y < (PITCH.top + PITCH.bottom) / 2 ? PITCH.top + 10 : PITCH.bottom - 10;
        label = 'Corner';
      }
    }
    const team = this.teams[teamIdx];
    // The restart is taken by the nearest outfield player, or the keeper
    // for a goal-kick.
    const taker = label === 'Goal-kick'
      ? team.players.find((p) => p.role === 'GK')
      : team.players
        .filter((p) => p.role !== 'GK')
        .reduce((a, b) => (Math.hypot(a.x - x, a.y - y) < Math.hypot(b.x - x, b.y - y) ? a : b));
    this.pendingRestart = { teamIdx, x, y, taker };
    this.message = `${label} — ${team.def.name}`;
    this.messageTimer = RESTART_PAUSE;
    this.phase = 'restart';
    this.pauseTimer = RESTART_PAUSE;
    ball.vx = 0;
    ball.vy = 0;
  }

  applyRestart() {
    const r = this.pendingRestart;
    if (!r) return;
    this.pendingRestart = null;
    this.ball.x = r.x;
    this.ball.y = r.y;
    this.ball.z = 0;
    this.ball.vz = 0;
    this.ball.owner = r.taker;
    this.ball.lastTouch = r.teamIdx;
    this.phase = 'play';
  }

  swapEnds() {
    for (const t of this.teams) t.attacksRight = !t.attacksRight;
  }

  update(dt) {
    if (this.messageTimer > 0) {
      this.messageTimer -= dt;
      if (this.messageTimer <= 0) this.message = '';
    }
    this.crowdExcite = Math.max(0, this.crowdExcite - dt * 0.25);

    switch (this.phase) {
      case 'play': {
        this.clockMin += dt / SECONDS_PER_MINUTE;
        if (this.clockMin >= MATCH_MINUTES) {
          this.clockMin = MATCH_MINUTES;
          this.finish();
          break;
        }
        if (this.clockMin >= HALF_MINUTES && this.half === 1) {
          this.half = 2;
          this.clockMin = HALF_MINUTES;
          this.phase = 'half';
          this.pauseTimer = HALF_PAUSE;
          this.message = 'Half time';
          this.messageTimer = HALF_PAUSE;
          this.audio.whistle(2);
          break;
        }
        const out = ballOut(this.ball);
        if (out === 'goal-left') this.doGoal('left');
        else if (out === 'goal-right') this.doGoal('right');
        else if (out !== 'in') this.doRestart(out);
        break;
      }
      case 'goal': {
        this.pauseTimer -= dt;
        if (this.pauseTimer <= 0) {
          this.kickOff(1 - this.lastScorer);
        }
        break;
      }
      case 'restart': {
        this.pauseTimer -= dt;
        if (this.pauseTimer <= 0) this.applyRestart();
        break;
      }
      case 'half': {
        this.pauseTimer -= dt;
        if (this.pauseTimer <= 0) {
          this.swapEnds();
          this.kickOff(1 - this.firstKick, 'Second half');
        }
        break;
      }
      default:
        break;
    }
  }

  finish() {
    this.phase = 'full';
    const [a, b] = this.score;
    const winner = a === b ? null : this.teams[a > b ? 0 : 1];
    this.result = winner
      ? `${winner.def.name} win ${a}–${b}`
      : `Draw ${a}–${b}`;
    this.message = `Full time — ${this.result}`;
    this.messageTimer = 999;
    this.audio.longWhistle();
    this.audio.cheer();
  }
}
