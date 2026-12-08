// Harbour Lights Cup — the match: clock, score, phases and restarts.
// Two halves of two real minutes; the clock reads football minutes 0' to 90'.
// Phases: title, kickoff, play, goal (celebration), restart (throw-in,
// corner or goal kick being set up), halftime, fulltime. A ball over a
// goal line inside the posts is a goal; wide of the posts it is a corner
// or a goal kick; over a touchline it is a throw-in.

import {
  BOX, CENTRE, CLOCK_RATE, GOAL, HALF_SECONDS, PITCH, ROLES, TEAMS,
} from './config.js';
import { placeBall } from './ball.js';

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

// Which way a team attacks in this half: Harbour Lights go right in the
// first half, left in the second; Dockside the other way. Ends swap at
// half-time, so a team's goal is always the one it defends.
export function attackDir(teamKey, half) {
  const harbourRight = half === 1;
  if (teamKey === 'harbour') return harbourRight ? 1 : -1;
  return harbourRight ? -1 : 1;
}

export function goalAttackedBy(teamKey, half) {
  return attackDir(teamKey, half) > 0 ? PITCH.x + PITCH.w : PITCH.x;
}

export function goalDefendedBy(teamKey, half) {
  return attackDir(teamKey, half) > 0 ? PITCH.x : PITCH.x + PITCH.w;
}

export function makeMatch() {
  return {
    phase: 'title',
    half: 1,
    clock: 0, // real seconds played in this half
    score: { harbour: 0, dockside: 0 },
    phaseTimer: 0,
    lastGoal: null,
    restart: { kind: 'kickoff', team: 'harbour', x: CENTRE.x, y: CENTRE.y },
    events: [],
    excitement: 0,
  };
}

// Match minutes shown on the clock: 0..90 across both halves.
export function matchMinutes(m) {
  const played = (m.half - 1) * 45 + (m.clock / HALF_SECONDS) * 45;
  return Math.min(90, Math.floor(played));
}

export function clockText(m) {
  const mins = matchMinutes(m);
  const secs = Math.floor((((m.clock / HALF_SECONDS) * 45) % 1) * 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function halfLabel(m) {
  return m.half === 1 ? '1ST HALF' : '2ND HALF';
}

function addEvent(m, text) {
  m.events.unshift({ minute: matchMinutes(m), text });
  m.events = m.events.slice(0, 5);
}

export function beginMatch(m) {
  m.phase = 'kickoff';
  m.half = 1;
  m.clock = 0;
  m.score = { harbour: 0, dockside: 0 };
  m.phaseTimer = 0.9;
  m.lastGoal = null;
  m.restart = { kind: 'kickoff', team: 'harbour', x: CENTRE.x, y: CENTRE.y };
  m.events = [];
  m.excitement = 0;
  addEvent(m, 'Kick-off — Harbour Lights get the Cup going');
}

export function scoreGoal(m, teamKey) {
  m.score[teamKey] += 1;
  m.lastGoal = teamKey;
  m.phase = 'goal';
  m.phaseTimer = 3.2;
  m.excitement = 1;
  const name = TEAMS[teamKey].name;
  addEvent(m, `GOAL! ${name} — ${m.score.harbour}-${m.score.dockside}`);
}

export function setRestart(m, kind, teamKey, x, y) {
  m.phase = 'restart';
  m.phaseTimer = 0.9;
  m.restart = { kind, team: teamKey, x, y };
}

// Line up both squads for a kick-off, from the role table, facing the
// way each team attacks this half. The kicking team's two midfielders
// start either side of the ball.
export function lineUpKickoff(m, squads, ball) {
  placeBall(ball, CENTRE.x, CENTRE.y);
  ball.lastTouch = m.restart.team;
  for (const [teamKey, players] of Object.entries(squads)) {
    const dir = attackDir(teamKey, m.half);
    for (const p of players) {
      const role = ROLES.find((r) => r.role === p.role && r.number === p.number);
      const attackX = PITCH.x + role.x;
      const homeX = dir > 0 ? attackX : PITCH.x + PITCH.w - (attackX - PITCH.x);
      p.x = homeX;
      p.y = CENTRE.y + role.y;
      p.homeX = homeX;
      p.homeY = CENTRE.y + role.y;
      p.attackDir = dir;
      p.goalX = goalAttackedBy(teamKey, m.half);
      p.goalDir = dir;
      p.vx = 0;
      p.vy = 0;
      p.stamina = 100;
      p.facing = dir > 0 ? 0 : Math.PI;
    }
  }
  const kickers = squads[m.restart.team].filter((p) => p.role === 'MF');
  const dir = attackDir(m.restart.team, m.half);
  kickers[0].x = CENTRE.x - dir * 24;
  kickers[0].y = CENTRE.y - 18;
  kickers[1].x = CENTRE.x - dir * 24;
  kickers[1].y = CENTRE.y + 18;
}

// Put the restarting team's nearest outfielder beside the ball for a
// throw-in, corner or goal kick.
export function lineUpRestart(m, squads, ball) {
  const { kind, team, x, y } = m.restart;
  placeBall(ball, x, y);
  ball.lastTouch = team;
  const takers = squads[team].filter((p) => p.role !== 'GK');
  let best = null;
  let bestD = Infinity;
  for (const p of takers) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  if (best) {
    const dir = attackDir(team, m.half);
    best.x = clamp(x - dir * 30, PITCH.x + 16, PITCH.x + PITCH.w - 16);
    best.y = clamp(y + 20, PITCH.y + 16, PITCH.y + PITCH.h - 16);
    best.vx = 0;
    best.vy = 0;
  }
  if (kind === 'goalkick') {
    // The keeper takes goal kicks from the six-yard box.
    const gk = squads[team].find((p) => p.role === 'GK');
    if (gk) {
      const gx = goalDefendedBy(team, m.half);
      const dir = attackDir(team, m.half);
      gk.x = gx + dir * BOX.sixDepth;
      gk.y = CENTRE.y;
      gk.vx = 0;
      gk.vy = 0;
    }
  }
}

// Read the ball against the lines. Returns 'goal' when one goes in,
// otherwise sets the restart and returns its kind, or null when play
// carries on.
export function lineOutcome(m, ball) {
  const midY = CENTRE.y;
  const inMouth = Math.abs(ball.y - midY) < GOAL.mouth / 2;
  const leftEnd = ball.x < PITCH.x - GOAL.depth + 4;
  const rightEnd = ball.x > PITCH.x + PITCH.w + GOAL.depth - 4;

  if (leftEnd || rightEnd) {
    const side = leftEnd ? 'left' : 'right';
    // The team attacking this end scores here.
    const attackers = attackDir('harbour', m.half) > 0 === (side === 'right') ? 'harbour' : 'dockside';
    const defenders = attackers === 'harbour' ? 'dockside' : 'harbour';
    if (inMouth && ball.z < 26) {
      scoreGoal(m, attackers);
      return 'goal';
    }
    if (ball.lastTouch === defenders) {
      // Defence touched it last over their own line: a corner.
      const cy = ball.y < midY ? PITCH.y + 14 : PITCH.y + PITCH.h - 14;
      const cx = side === 'left' ? PITCH.x + 14 : PITCH.x + PITCH.w - 14;
      setRestart(m, 'corner', attackers, cx, cy);
      addEvent(m, `Corner — ${TEAMS[attackers].name}`);
      return 'corner';
    }
    // Attack touched it last: a goal kick for the defence.
    const gx = (side === 'left' ? PITCH.x : PITCH.x + PITCH.w)
      + (side === 'left' ? BOX.sixDepth : -BOX.sixDepth);
    setRestart(m, 'goalkick', defenders, gx, midY);
    addEvent(m, `Goal kick — ${TEAMS[defenders].name}`);
    return 'goalkick';
  }

  if (ball.y < PITCH.y - 2 || ball.y > PITCH.y + PITCH.h + 2) {
    const throwTeam = ball.lastTouch === 'harbour' ? 'dockside' : 'harbour';
    const ty = ball.y < CENTRE.y ? PITCH.y + 10 : PITCH.y + PITCH.h - 10;
    setRestart(m, 'throwin', throwTeam, clamp(ball.x, PITCH.x + 24, PITCH.x + PITCH.w - 24), ty);
    return 'throwin';
  }
  return null;
}

// Advance the match clock while the ball is live. At 45:00 the teams
// swap ends for half-time; at 90:00 the whistle goes for full-time.
export function tickClock(m, dt) {
  if (m.phase !== 'play' && m.phase !== 'kickoff' && m.phase !== 'restart') return;
  m.clock += dt;
  m.excitement = Math.max(0, m.excitement - dt * 0.22);
  if (m.clock < HALF_SECONDS) return;
  if (m.half === 1) {
    m.half = 2;
    m.clock = 0;
    m.phase = 'halftime';
    m.phaseTimer = 6;
    m.restart = { kind: 'kickoff', team: 'dockside', x: CENTRE.x, y: CENTRE.y };
    addEvent(m, 'Half-time — the teams swap ends');
  } else {
    m.phase = 'fulltime';
    m.phaseTimer = 0;
    addEvent(m, 'Full-time whistle');
  }
}

// Step the phase timers: kick-offs and restarts open into play, a goal
// celebration opens into the other team's kick-off, half-time into the
// second-half kick-off.
export function advancePhase(m, dt) {
  if (m.phaseTimer > 0) {
    m.phaseTimer -= dt;
    if (m.phaseTimer > 0) return;
  }
  if (m.phase === 'kickoff' || m.phase === 'restart') {
    m.phase = 'play';
  } else if (m.phase === 'goal') {
    m.phase = 'kickoff';
    m.phaseTimer = 0.9;
    m.restart = {
      kind: 'kickoff',
      team: m.lastGoal === 'harbour' ? 'dockside' : 'harbour',
      x: CENTRE.x,
      y: CENTRE.y,
    };
  } else if (m.phase === 'halftime') {
    m.phase = 'kickoff';
    m.phaseTimer = 0.9;
    m.restart = { kind: 'kickoff', team: 'dockside', x: CENTRE.x, y: CENTRE.y };
  }
}

export function resultText(m) {
  if (m.score.harbour > m.score.dockside) return 'Harbour Lights lift the Cup!';
  if (m.score.dockside > m.score.harbour) return 'Dockside Rovers lift the Cup!';
  return 'Honours even — the Cup is shared!';
}

export { CLOCK_RATE };
