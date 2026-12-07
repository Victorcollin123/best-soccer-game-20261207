// Players: squads, movement, stamina, control switching and the AI
// that runs every player the human is not driving. Each side is five
// a side: a goalkeeper and four outfielders in a 2-2 shape. The human
// drives the outfielder nearest the ball; the rest hold a formation
// that shifts with the ball, press when close, and support the carrier.
import { AI, PHYSICS, PITCH, STAMINA, TEAMS } from './config.js';
import { clamp, distanceBetween } from './random.js';
import { kickBall } from './ball.js';

const SQUAD_NUMBERS = [1, 4, 5, 8, 10];
const NAMES = {
  home: ['A. Boateng', 'K. Mensah', 'T. Okafor', 'D. Silva', 'R. Adeyemi'],
  away: ['J. Ferreira', 'M. Costa', 'L. Duarte', 'P. Almeida', 'S. Ribeiro'],
};

// Formation spots, as fractions of the pitch from the side's own goal.
const FORMATION = [
  { fx: 0.06, fy: 0.5 }, // goalkeeper
  { fx: 0.3, fy: 0.24 },
  { fx: 0.3, fy: 0.76 },
  { fx: 0.55, fy: 0.32 },
  { fx: 0.55, fy: 0.68 },
];

export function buildSquad(teamKey, attacksRight) {
  const team = TEAMS[teamKey];
  return FORMATION.map((spot, index) => {
    const homeX = PITCH.x + spot.fx * PITCH.width;
    const awayX = PITCH.x + (1 - spot.fx) * PITCH.width;
    const x = attacksRight ? homeX : awayX;
    const y = PITCH.y + spot.fy * PITCH.height;
    return {
      id: `${teamKey}-${index}`,
      team: teamKey,
      number: SQUAD_NUMBERS[index],
      name: NAMES[teamKey][index],
      role: index === 0 ? 'goalkeeper' : 'outfield',
      x,
      y,
      homeX: x,
      homeY: y,
      vx: 0,
      vy: 0,
      facing: attacksRight ? 0 : Math.PI,
      stamina: STAMINA.max,
      sprinting: false,
      passCooldown: 0,
      decisionTimer: Math.random() * AI.decisionIntervalSeconds,
      targetX: x,
      targetY: y,
    };
  });
}

export function formationSpot(player, ball, attacksRight) {
  const shift = clamp((ball.x - (PITCH.x + PITCH.width / 2)) / PITCH.width, -1, 1) * 0.22;
  const dir = attacksRight ? 1 : -1;
  const fx = clamp((player.homeX - PITCH.x) / PITCH.width + shift * dir, 0.04, 0.96);
  const x = PITCH.x + fx * PITCH.width;
  const pull = 0.35;
  const y = player.homeY + (ball.y - player.homeY) * pull * 0.55;
  return { x, y };
}

export function nearestOutfielder(players, x, y) {
  let best = null;
  let bestDistance = Infinity;
  for (const player of players) {
    if (player.role !== 'outfield') continue;
    const d = distanceBetween(player.x, player.y, x, y);
    if (d < bestDistance) {
      bestDistance = d;
      best = player;
    }
  }
  return best;
}

export function nearestPlayer(players, x, y) {
  let best = null;
  let bestDistance = Infinity;
  for (const player of players) {
    const d = distanceBetween(player.x, player.y, x, y);
    if (d < bestDistance) {
      bestDistance = d;
      best = player;
    }
  }
  return best;
}

function movePlayerToward(player, tx, ty, dt, speedFactor) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 4) {
    player.vx *= Math.exp(-PHYSICS.playerFriction * dt);
    player.vy *= Math.exp(-PHYSICS.playerFriction * dt);
  } else {
    const speed = PHYSICS.playerMaxSpeed * speedFactor;
    player.vx += (dx / dist) * PHYSICS.playerAcceleration * dt;
    player.vy += (dy / dist) * PHYSICS.playerAcceleration * dt;
    const current = Math.hypot(player.vx, player.vy);
    if (current > speed) {
      player.vx = (player.vx / current) * speed;
      player.vy = (player.vy / current) * speed;
    }
    player.facing = Math.atan2(dy, dx);
  }
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.x = clamp(player.x, PITCH.x - PITCH.goalDepth, PITCH.x + PITCH.width + PITCH.goalDepth);
  player.y = clamp(player.y, PITCH.y - 6, PITCH.y + PITCH.height + 6);
}

export function drivePlayer(player, move, sprint, dt) {
  const tired = player.stamina < STAMINA.tiredBelow;
  const topSpeed = PHYSICS.playerMaxSpeed * (tired ? STAMINA.tiredSpeedFactor : 1);
  const sprinting = sprint && (move.x !== 0 || move.y !== 0) && !tired;
  const target = sprinting ? PHYSICS.playerSprintSpeed : topSpeed;
  if (sprinting) {
    player.stamina = Math.max(0, player.stamina - STAMINA.sprintDrainPerSecond * dt);
  } else {
    player.stamina = Math.min(STAMINA.max, player.stamina + STAMINA.recoverPerSecond * dt);
  }
  player.sprinting = sprinting;
  player.vx += move.x * PHYSICS.playerAcceleration * dt;
  player.vy += move.y * PHYSICS.playerAcceleration * dt;
  const current = Math.hypot(player.vx, player.vy);
  if (current > target) {
    player.vx = (player.vx / current) * target;
    player.vy = (player.vy / current) * target;
  }
  if (move.x === 0 && move.y === 0) {
    player.vx *= Math.exp(-PHYSICS.playerFriction * dt);
    player.vy *= Math.exp(-PHYSICS.playerFriction * dt);
  }
  if (current > 20) player.facing = Math.atan2(player.vy, player.vx);
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.x = clamp(player.x, PITCH.x - PITCH.goalDepth, PITCH.x + PITCH.width + PITCH.goalDepth);
  player.y = clamp(player.y, PITCH.y - 6, PITCH.y + PITCH.height + 6);
}

function goalkeeperTarget(keeper, ball, attacksRight) {
  const goalX = attacksRight ? PITCH.x : PITCH.x + PITCH.width;
  const lineX = attacksRight ? goalX + 14 : goalX - 14;
  const goalCentreY = PITCH.y + PITCH.height / 2;
  const t = clamp((ball.x - goalX) / (PITCH.width / 2), -1, 1);
  const y = goalCentreY + (ball.y - goalCentreY) * 0.3;
  const distToBall = distanceBetween(keeper.x, keeper.y, ball.x, ball.y);
  if (distToBall < AI.keeperReactionDistance && Math.abs(ball.x - goalX) < 200) {
    return { x: ball.x, y: ball.y, dive: true };
  }
  return { x: lineX + t * 18, y, dive: false };
}

export function updateGoalkeeper(keeper, ball, attacksRight, dt) {
  const target = goalkeeperTarget(keeper, ball, attacksRight);
  const speedFactor = target.dive ? AI.keeperDiveSpeed / PHYSICS.playerMaxSpeed : 0.85;
  movePlayerToward(keeper, target.x, target.y, dt, speedFactor);
}

export function choosePassTarget(carrier, teammates, ball, attacksRight) {
  const goalX = attacksRight ? PITCH.x + PITCH.width : PITCH.x;
  const goalY = PITCH.y + PITCH.height / 2;
  let best = null;
  let bestScore = -Infinity;
  for (const mate of teammates) {
    if (mate === carrier || mate.role !== 'outfield') continue;
    const forward = attacksRight ? mate.x - carrier.x : carrier.x - mate.x;
    const dist = distanceBetween(carrier.x, carrier.y, mate.x, mate.y);
    if (dist < 40 || dist > 420) continue;
    const towardGoal = distanceBetween(mate.x, mate.y, goalX, goalY);
    const score = forward * 1.4 - towardGoal * 0.6 - dist * 0.15;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

export function updateOutfieldAI(player, ball, ownTeam, opponents, attacksRight, dt) {
  player.passCooldown = Math.max(0, player.passCooldown - dt);
  player.decisionTimer -= dt;
  const distToBall = distanceBetween(player.x, player.y, ball.x, ball.y);
  const ourBall = ball.lastTouch === player.team;
  const ballLoose = ball.lastTouch === null;

  if (player.decisionTimer <= 0) {
    player.decisionTimer = AI.decisionIntervalSeconds;
    if (ourBall || ballLoose) {
      // Nearest outfielder chases; the rest take supporting spots.
      const chaser = nearestOutfielder(ownTeam, ball.x, ball.y);
      if (chaser === player) {
        player.targetX = ball.x;
        player.targetY = ball.y;
      } else {
        const spot = formationSpot(player, ball, attacksRight);
        player.targetX = spot.x;
        player.targetY = spot.y;
      }
    } else {
      // Their ball: press if close, otherwise hold shape and mark.
      if (distToBall < AI.pressDistance) {
        player.targetX = ball.x;
        player.targetY = ball.y;
      } else {
        const spot = formationSpot(player, ball, attacksRight);
        player.targetX = spot.x;
        player.targetY = spot.y;
      }
    }
  }

  const tired = player.stamina < STAMINA.tiredBelow;
  // A carrier steers at the goal every frame, not only when its
  // decision timer fires: otherwise it keeps chasing the ball it
  // already has and can push it over the touchline.
  const hasBallNow = distToBall < 26 && ball.z < 40;
  if (hasBallNow) {
    const goalX = attacksRight ? PITCH.x + PITCH.width : PITCH.x;
    player.targetX = goalX;
    player.targetY = PITCH.y + PITCH.height / 2 + (player.y - (PITCH.y + PITCH.height / 2)) * 0.4;
  }
  const chasing = Math.hypot(player.targetX - player.x, player.targetY - player.y) > 8
    && (distToBall < AI.pressDistance || ourBall || ballLoose);
  if (chasing && !tired) {
    player.stamina = Math.max(0, player.stamina - STAMINA.sprintDrainPerSecond * 0.45 * dt);
  } else {
    player.stamina = Math.min(STAMINA.max, player.stamina + STAMINA.recoverPerSecond * dt);
  }
  player.sprinting = chasing && !tired;
  const speedFactor = (tired ? STAMINA.tiredSpeedFactor : 1) * (chasing ? 1.12 : 0.9);
  movePlayerToward(player, player.targetX, player.targetY, dt, speedFactor);
}

// A carrier with the ball decides: shoot when close and central, pass
// when a teammate is better placed, otherwise dribble toward goal.
export function carrierDecision(carrier, teammates, opponents, ball, attacksRight) {
  const goalX = attacksRight ? PITCH.x + PITCH.width : PITCH.x;
  const goalY = PITCH.y + PITCH.height / 2;
  const distToGoal = distanceBetween(carrier.x, carrier.y, goalX, goalY);
  const angleToGoal = Math.abs(Math.atan2(goalY - carrier.y, goalX - carrier.x)
    - (attacksRight ? 0 : Math.PI));
  const nearestOpponent = nearestPlayer(opponents, carrier.x, carrier.y);
  const pressure = nearestOpponent
    ? distanceBetween(nearestOpponent.x, nearestOpponent.y, carrier.x, carrier.y)
    : 999;

  if (distToGoal < AI.shootDistance && angleToGoal < AI.shootAngle && carrier.passCooldown <= 0) {
    carrier.passCooldown = AI.passCooldownSeconds;
    return { action: 'shoot' };
  }
  if (pressure < 46 && carrier.passCooldown <= 0) {
    const target = choosePassTarget(carrier, teammates, ball, attacksRight);
    if (target) {
      carrier.passCooldown = AI.passCooldownSeconds;
      return { action: 'pass', target };
    }
  }
  return { action: 'dribble', goalX, goalY };
}

export function applyCarrierDecision(carrier, decision, ball, attacksRight) {
  if (decision.action === 'shoot') {
    const goalX = attacksRight ? PITCH.x + PITCH.width : PITCH.x;
    const aimY = PITCH.y + PITCH.height / 2 + (Math.random() - 0.5) * 90;
    const angle = Math.atan2(aimY - carrier.y, goalX - carrier.x);
    ball.x = carrier.x + Math.cos(angle) * 22;
    ball.y = carrier.y + Math.sin(angle) * 22;
    kickBall(ball, angle, PHYSICS.shotSpeed, PHYSICS.shotLift, carrier.team);
    return 'shoot';
  }
  if (decision.action === 'pass' && decision.target) {
    const angle = Math.atan2(decision.target.y - carrier.y, decision.target.x - carrier.x);
    kickBall(ball, angle, PHYSICS.passSpeed, 0, carrier.team);
    return 'pass';
  }
  return null;
}
