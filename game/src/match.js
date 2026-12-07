// The match: clock, score, phases and restarts. A match is two halves
// of two real minutes; the clock reads football minutes from 0' to 90'.
// Phases: kickoff, play, goal (celebration), throw-in, corner, goal
// kick, half-time and full-time. The ball crossing a goal line inside
// the posts is a goal; outside the posts it is a corner or a goal kick;
// over a touchline it is a throw-in.
import { MATCH, PHYSICS, PITCH } from './config.js';
import { clamp } from './random.js';
import { resetBall } from './ball.js';

export function createMatch() {
  return {
    phase: 'title',
    half: 1,
    elapsedInHalf: 0,
    scoreHome: 0,
    scoreAway: 0,
    phaseTimer: 0,
    lastGoalTeam: null,
    restartTeam: 'home',
    restartKind: 'kickoff',
    restartSpot: { x: PITCH.x + PITCH.width / 2, y: PITCH.y + PITCH.height / 2 },
    events: [],
    crowdExcitement: 0,
    title: 'HARBOUR LIGHTS CUP',
  };
}

export function matchMinutes(match) {
  const perHalf = MATCH.matchMinutesPerHalf;
  const played = (match.half - 1) * perHalf
    + (match.elapsedInHalf / MATCH.halfRealSeconds) * perHalf;
  return Math.min(90, Math.floor(played));
}

export function matchClockText(match) {
  const minutes = matchMinutes(match);
  const perHalf = MATCH.matchMinutesPerHalf;
  const playedInHalf = (match.half - 1) * perHalf + minutes;
  const seconds = Math.floor(((match.elapsedInHalf / MATCH.halfRealSeconds) * perHalf % 1) * 60);
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function startMatch(match) {
  match.phase = 'kickoff';
  match.half = 1;
  match.elapsedInHalf = 0;
  match.scoreHome = 0;
  match.scoreAway = 0;
  match.phaseTimer = MATCH.restartDelaySeconds;
  match.restartTeam = 'home';
  match.restartKind = 'kickoff';
  match.restartSpot = { x: PITCH.x + PITCH.width / 2, y: PITCH.y + PITCH.height / 2 };
  match.events = [{ minute: 0, text: 'Kick-off — Harbour Lights get us going' }];
  match.crowdExcitement = 0;
}

export function goalScored(match, teamKey, minute) {
  if (teamKey === 'home') match.scoreHome += 1;
  else match.scoreAway += 1;
  match.lastGoalTeam = teamKey;
  match.phase = 'goal';
  match.phaseTimer = MATCH.goalCelebrationSeconds;
  match.crowdExcitement = 1;
  const name = teamKey === 'home' ? 'Harbour Lights' : 'Dockside Rovers';
  match.events.unshift({
    minute,
    text: `GOAL! ${name} score — ${match.scoreHome}-${match.scoreAway}`,
  });
  match.events = match.events.slice(0, 6);
}

export function placeKickoff(match, squads, ball) {
  const centre = { x: PITCH.x + PITCH.width / 2, y: PITCH.y + PITCH.height / 2 };
  resetBall(ball, centre.x, centre.y);
  for (const [teamKey, players] of Object.entries(squads)) {
    for (const player of players) {
      const spot = formationSpotFor(player, match);
      player.x = spot.x;
      player.y = spot.y;
      player.vx = 0;
      player.vy = 0;
      player.stamina = 100;
    }
  }
  // The kicking team's two forwards start beside the ball.
  const kickers = squads[match.restartTeam];
  const dir = match.restartTeam === 'home' ? -1 : 1;
  kickers[3].x = centre.x + dir * 22;
  kickers[3].y = centre.y - 16;
  kickers[4].x = centre.x + dir * 22;
  kickers[4].y = centre.y + 16;
  ball.lastTouch = match.restartTeam;
}

function formationSpotFor(player, match) {
  // Second-half kick-off swaps the teams' ends.
  const swapped = match.half === 2;
  const attacksRight = player.team === 'home' ? !swapped : swapped;
  const fx = (player.homeX - PITCH.x) / PITCH.width;
  const usedFx = attacksRight ? fx : 1 - fx;
  return { x: PITCH.x + usedFx * PITCH.width, y: player.homeY };
}

export function placeThrowIn(match, ball, spot, teamKey) {
  match.phase = 'throwin';
  match.phaseTimer = MATCH.restartDelaySeconds;
  match.restartTeam = teamKey;
  match.restartKind = 'throwin';
  match.restartSpot = { x: clamp(spot.x, PITCH.x + 20, PITCH.x + PITCH.width - 20), y: spot.y === PITCH.y ? PITCH.y + 8 : PITCH.y + PITCH.height - 8 };
  resetBall(ball, match.restartSpot.x, match.restartSpot.y);
  ball.lastTouch = teamKey;
}

// Which team attacks a given end in this half: the sides swap at
// half-time, so the left goal belongs to the away attack in half 1
// and to the home attack in half 2.
export function attackingTeamAtEnd(match, side) {
  const homeAttacksLeft = match.half === 2;
  if (side === 'left') return homeAttacksLeft ? 'home' : 'away';
  return homeAttacksLeft ? 'away' : 'home';
}

export function defendingTeamAtEnd(match, side) {
  return attackingTeamAtEnd(match, side) === 'home' ? 'away' : 'home';
}

export function placeCorner(match, ball, teamKey, side) {
  match.phase = 'corner';
  match.phaseTimer = MATCH.restartDelaySeconds;
  match.restartTeam = teamKey;
  match.restartKind = 'corner';
  const cornerX = side === 'left' ? PITCH.x + 12 : PITCH.x + PITCH.width - 12;
  const cornerY = ball.y < PITCH.y + PITCH.height / 2 ? PITCH.y + 12 : PITCH.y + PITCH.height - 12;
  match.restartSpot = { x: cornerX, y: cornerY };
  resetBall(ball, cornerX, cornerY);
  ball.lastTouch = teamKey;
}

export function placeGoalKick(match, ball, teamKey, side) {
  match.phase = 'goalkick';
  match.phaseTimer = MATCH.restartDelaySeconds;
  match.restartTeam = teamKey;
  match.restartKind = 'goalkick';
  const goalX = side === 'left' ? PITCH.x + PITCH.boxWidth : PITCH.x + PITCH.width - PITCH.boxWidth;
  match.restartSpot = { x: goalX, y: PITCH.y + PITCH.height / 2 };
  resetBall(ball, goalX, PITCH.y + PITCH.height / 2);
  ball.lastTouch = teamKey;
}

// Checks the ball against the lines. Returns 'goal', 'throwin',
// 'corner', 'goalkick' or null; the caller applies the restart.
export function checkBallOutOfPlay(match, ball) {
  const goalTop = PITCH.y + (PITCH.height - PITCH.goalWidth) / 2;
  const goalBottom = PITCH.y + (PITCH.height + PITCH.goalWidth) / 2;
  const inGoalMouth = ball.y > goalTop && ball.y < goalBottom;

  function goalLineOutcome(side) {
    const attackers = attackingTeamAtEnd(match, side);
    const defenders = defendingTeamAtEnd(match, side);
    if (inGoalMouth && ball.z < 60) {
      goalScored(match, attackers, matchMinutes(match));
      return 'goal';
    }
    // Over the bar, or wide of the post: a corner when the defence
    // touched it last, a goal kick when the attack did.
    if (!inGoalMouth && ball.lastTouch === defenders) {
      placeCorner(match, ball, attackers, side);
      return 'corner';
    }
    placeGoalKick(match, ball, defenders, side);
    return 'goalkick';
  }

  if (ball.x < PITCH.x - PITCH.goalDepth + 4) return goalLineOutcome('left');
  if (ball.x > PITCH.x + PITCH.width + PITCH.goalDepth - 4) return goalLineOutcome('right');
  if (ball.y < PITCH.y - 2) {
    placeThrowIn(match, ball, { x: ball.x, y: PITCH.y }, ball.lastTouch === 'home' ? 'away' : 'home');
    return 'throwin';
  }
  if (ball.y > PITCH.y + PITCH.height + 2) {
    placeThrowIn(match, ball, { x: ball.x, y: PITCH.y + PITCH.height }, ball.lastTouch === 'home' ? 'away' : 'home');
    return 'throwin';
  }
  return null;
}

export function updateMatchClock(match, dt) {
  if (match.phase !== 'play' && match.phase !== 'kickoff' && match.phase !== 'throwin'
    && match.phase !== 'corner' && match.phase !== 'goalkick') {
    return;
  }
  match.elapsedInHalf += dt;
  match.crowdExcitement = Math.max(0, match.crowdExcitement - dt * 0.25);
  if (match.elapsedInHalf >= MATCH.halfRealSeconds) {
    if (match.half === 1) {
      match.half = 2;
      match.elapsedInHalf = 0;
      match.phase = 'halftime';
      match.phaseTimer = MATCH.halftimeSeconds;
      match.restartTeam = 'away';
      match.restartKind = 'kickoff';
      match.events.unshift({ minute: 45, text: 'Half-time — teams swap ends' });
    } else {
      match.phase = 'fulltime';
      match.phaseTimer = 0;
      match.events.unshift({ minute: 90, text: 'Full-time whistle' });
    }
  }
}

export function updateMatchPhase(match, dt) {
  if (match.phaseTimer > 0) {
    match.phaseTimer -= dt;
    if (match.phaseTimer > 0) return;
  }
  if (match.phase === 'kickoff' || match.phase === 'throwin'
    || match.phase === 'corner' || match.phase === 'goalkick') {
    match.phase = 'play';
  } else if (match.phase === 'goal') {
    match.phase = 'kickoff';
    match.phaseTimer = MATCH.restartDelaySeconds;
    match.restartTeam = match.lastGoalTeam === 'home' ? 'away' : 'home';
    match.restartKind = 'kickoff';
    match.restartSpot = { x: PITCH.x + PITCH.width / 2, y: PITCH.y + PITCH.height / 2 };
  } else if (match.phase === 'halftime') {
    match.phase = 'kickoff';
    match.phaseTimer = MATCH.restartDelaySeconds;
    match.restartKind = 'kickoff';
    match.restartSpot = { x: PITCH.x + PITCH.width / 2, y: PITCH.y + PITCH.height / 2 };
  }
}

export function matchResultText(match) {
  if (match.scoreHome > match.scoreAway) return 'Harbour Lights win the Cup!';
  if (match.scoreAway > match.scoreHome) return 'Dockside Rovers win the Cup!';
  return 'Honours even — a Cup final draw!';
}
