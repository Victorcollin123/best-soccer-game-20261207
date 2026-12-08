// Harbour Lights Cup — teams, players, and the brains of the outfield.
// Five players a side. The nearest outfield player to the ball on the
// human team is the controlled one: keys drive it while they are pressed,
// and the same AI every other player uses takes over the moment they stop.

import {
  PITCH,
  PLAYER_R,
  FORMATION,
  TEAMS,
  WALK_SPEED,
  SPRINT_SPEED,
  STAMINA_MAX,
  STAMINA_DRAIN,
  STAMINA_REGEN,
  STAMINA_SPRINT_FLOOR,
  TIRED_SPEED_FACTOR,
  CONTROL_RADIUS,
  TACKLE_RADIUS,
  PASS_SPEED,
  SHOT_SPEED,
} from './config.js';

let nextId = 1;

export function makeTeams() {
  return TEAMS.map((def, teamIdx) => {
    const players = FORMATION.map((slot) => ({
      id: nextId++,
      teamIdx,
      role: slot.role,
      number: FORMATION.indexOf(slot) + 1,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      fx: slot.x,
      fy: slot.y,
      stamina: STAMINA_MAX,
      tackleCd: 0,
      decideT: 0,
      faceX: 1,
      faceY: 0,
      controlled: false,
    }));
    return { def, teamIdx, players, attacksRight: def.attacksRight };
  });
}

// Place every player on its formation spot. attackSign is +1 when the team
// attacks the right-hand goal: spots mirror across the pitch centre.
export function placeFormation(teams, attackSignByTeam) {
  for (const team of teams) {
    const sign = attackSignByTeam[team.teamIdx];
    for (const p of team.players) {
      const fx = sign > 0 ? p.fx : 1 - p.fx;
      p.x = PITCH.left + fx * (PITCH.right - PITCH.left);
      p.y = PITCH.top + p.fy * (PITCH.bottom - PITCH.top);
      p.vx = 0;
      p.vy = 0;
      p.faceX = sign;
      p.faceY = 0;
    }
  }
}

function clampToPitch(p, margin = 6) {
  p.x = Math.max(PITCH.left - margin, Math.min(PITCH.right + margin, p.x));
  p.y = Math.max(PITCH.top - margin, Math.min(PITCH.bottom + margin, p.y));
}

// Steer a player toward a target point at a given speed.
function steer(p, tx, ty, speed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 2) {
    p.vx *= 0.8;
    p.vy *= 0.8;
    return;
  }
  const wantX = (dx / d) * speed;
  const wantY = (dy / d) * speed;
  const k = Math.min(1, dt * 7);
  p.vx += (wantX - p.vx) * k;
  p.vy += (wantY - p.vy) * k;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.faceX = dx / d;
  p.faceY = dy / d;
  clampToPitch(p);
}

function speedFor(p, sprinting) {
  let speed = sprinting && p.stamina > STAMINA_SPRINT_FLOOR ? SPRINT_SPEED : WALK_SPEED;
  if (p.stamina < STAMINA_SPRINT_FLOOR) speed *= TIRED_SPEED_FACTOR;
  return speed;
}

function spendStamina(p, sprinting, dt) {
  if (sprinting && p.stamina > 0) {
    p.stamina = Math.max(0, p.stamina - STAMINA_DRAIN * dt);
  } else {
    p.stamina = Math.min(STAMINA_MAX, p.stamina + STAMINA_REGEN * dt);
  }
}

// The goal a team is attacking, as a point.
export function attackGoal(team, ball) {
  const gx = team.attacksRight ? PITCH.right : PITCH.left;
  return { x: gx, y: (PITCH.goalTop + PITCH.goalBottom) / 2 };
}

function teamMates(team, except) {
  return team.players.filter((p) => p !== except && p.role !== 'GK');
}

function nearestOpponent(player, world) {
  const other = world.teams[1 - player.teamIdx];
  let best = null;
  let bestD = Infinity;
  for (const o of other.players) {
    const d = Math.hypot(o.x - player.x, o.y - player.y);
    if (d < bestD) {
      bestD = d;
      best = o;
    }
  }
  return { player: best, dist: bestD };
}

function openTeamMate(player, world) {
  const mates = teamMates(world.teams[player.teamIdx], player);
  let best = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    // Prefer a mate ahead of the ball, far from opponents, with a clear lane.
    const fwd = (m.x - world.ball.x) * (world.teams[player.teamIdx].attacksRight ? 1 : -1);
    const near = nearestOpponent(m, world).dist;
    const score = fwd * 0.6 + near * 0.8 + world.rng.range(-30, 30);
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}

export function kickBall(world, from, tx, ty, speed, lift = 0) {
  const ball = world.ball;
  world.stats = world.stats || { shots: 0, passes: 0, tackles: 0 };
  if (speed >= 700) world.stats.shots += 1;
  else world.stats.passes += 1;
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const d = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / d) * speed;
  ball.vy = (dy / d) * speed;
  ball.vz = lift;
  ball.owner = null;
  ball.lastTouch = from.teamIdx;
  world.audio.kick(Math.min(1, speed / SHOT_SPEED));
}

function decideOwnerAction(player, world) {
  const team = world.teams[player.teamIdx];
  const goal = attackGoal(team, world.ball);
  const dx = goal.x - player.x;
  const dy = goal.y - player.y;
  const distGoal = Math.hypot(dx, dy);
  // Close to goal with a lane: shoot, aiming at a corner of the mouth.
  if (distGoal < 380) {
    const mouthY = world.rng.pick([PITCH.goalTop + 24, (PITCH.goalTop + PITCH.goalBottom) / 2, PITCH.goalBottom - 24]);
    kickBall(world, player, goal.x, mouthY, SHOT_SPEED, 150 + world.rng.range(0, 140));
    return;
  }
  // Under pressure, look for a team mate in space ahead.
  const presser = nearestOpponent(player, world);
  if (presser.dist < 70) {
    const mate = openTeamMate(player, world);
    if (mate && world.rng.chance(0.8)) {
      const leadX = team.attacksRight ? 26 : -26;
      kickBall(world, player, mate.x + leadX, mate.y + mate.vy * 0.2, PASS_SPEED, 30);
      return;
    }
  }
  // Otherwise dribble toward goal, drifting away from the nearest opponent.
  const opp = nearestOpponent(player, world).player;
  let drift = 0;
  if (opp) {
    drift = player.y < opp.y ? -50 : 50;
    if (Math.abs(player.y - opp.y) < 30) drift = world.rng.pick([-70, 70]);
  }
  player.dribbleTarget = { x: goal.x, y: player.y + drift * 0.4 };
}

// One outfield player's frame. `controlled` means the human is driving it
// right now; otherwise the AI below runs.
export function updateOutfield(player, world, dt, controlled, input) {
  const team = world.teams[player.teamIdx];
  const ball = world.ball;
  player.tackleCd = Math.max(0, player.tackleCd - dt);

  const hasBall = ball.owner === player;
  const move = controlled ? input.moveVector() : null;
  const sprint = controlled ? input.sprinting() : false;

  if (hasBall) {
    // Dribbling: the ball rides ahead of the owner's facing.
    if (move) {
      const speed = speedFor(player, sprint);
      spendStamina(player, sprint, dt);
      player.vx = move.x * speed;
      player.vy = move.y * speed;
      player.faceX = move.x;
      player.faceY = move.y;
      player.x += player.vx * dt;
      player.y += player.vy * dt;
      clampToPitch(player);
    } else {
      player.decideT -= dt;
      if (player.decideT <= 0) {
        player.decideT = 0.7 + world.rng.next() * 0.5;
        decideOwnerAction(player, world);
      }
      // Dribble at a sprint while there is stamina in the legs: the
      // carrier outruns the chase, so attacks reach the shooting zone.
      const sprint = player.stamina > 40;
      const target = player.dribbleTarget || attackGoal(team, ball);
      const speed = speedFor(player, sprint);
      spendStamina(player, sprint, dt);
      // Curve away from the nearest opponent while dribbling.
      const opp = nearestOpponent(player, world);
      let ty = target.y;
      if (opp.player && opp.dist < 70) {
        ty += player.y < opp.player.y ? -46 : 46;
      }
      steer(player, target.x, ty, speed, dt);
    }
    // Human shooting / passing overrides the AI decision.
    if (controlled) {
      if (input.shootPressed()) {
        const goal = attackGoal(team, ball);
        const mouthY = input.mouse.y > (PITCH.goalTop + PITCH.goalBottom) / 2
          ? PITCH.goalBottom - 24
          : PITCH.goalTop + 24;
        kickBall(world, player, goal.x, mouthY, SHOT_SPEED, 170);
        input.keys.delete(' ');
      } else if (input.passPressed()) {
        input.consumeClick();
        input.keys.delete('x');
        const mate = openTeamMate(player, world);
        if (mate) kickBall(world, player, mate.x, mate.y, PASS_SPEED, 30);
        else kickBall(world, player, player.x + player.faceX * 200, player.y + player.faceY * 200, PASS_SPEED, 30);
      }
    }
    return;
  }

  // Not the owner: chase, support, or mark, depending on who has the ball.
  const myBall = ball.owner && ball.owner.teamIdx === player.teamIdx;
  const loose = !ball.owner;
  let tx;
  let ty;
  if (loose || !myBall) {
    // Nearest outfield player on this team hunts the ball; the rest hold shape.
    const mates = team.players.filter((p) => p.role !== 'GK');
    const closest = mates.reduce((a, b) =>
      (Math.hypot(a.x - ball.x, a.y - ball.y) < Math.hypot(b.x - ball.x, b.y - ball.y) ? a : b));
    if (closest === player) {
      tx = ball.x + ball.vx * 0.25;
      ty = ball.y + ball.vy * 0.25;
    } else {
      tx = player.x + (ball.x - player.x) * 0.25;
      ty = player.y + (ball.y - player.y) * 0.25 + (player.fy - 0.5) * 120;
    }
  } else {
    // Our team has it: push up in support, spread across the width.
    const fwd = team.attacksRight ? 1 : -1;
    tx = player.x + fwd * 60;
    ty = PITCH.top + player.fy * (PITCH.bottom - PITCH.top);
    if (ball.owner) {
      tx = ball.x + fwd * 130;
      ty = Math.max(PITCH.top + 30, Math.min(PITCH.bottom - 30, ball.y + (player.fy - 0.5) * 260));
    }
  }
  if (move) {
    const speed = speedFor(player, sprint);
    spendStamina(player, sprint, dt);
    player.vx = move.x * speed;
    player.vy = move.y * speed;
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    clampToPitch(player);
  } else {
    spendStamina(player, false, dt);
    steer(player, tx, ty, speedFor(player, false), dt);
  }

  // Tackle: close to the carrier, take the ball.
  if (ball.owner && ball.owner.teamIdx !== player.teamIdx && player.tackleCd <= 0) {
    const d = Math.hypot(player.x - ball.x, player.y - ball.y);
    if (d < TACKLE_RADIUS) {
      ball.owner = null;
      ball.vx = world.rng.range(-120, 120);
      ball.vy = world.rng.range(-120, 120);
      ball.lastTouch = player.teamIdx;
      player.tackleCd = 1.2;
      world.stats = world.stats || { shots: 0, passes: 0, tackles: 0 };
      world.stats.tackles += 1;
    }
  }
}

// Whoever is loose on the ball takes it when they get close enough.
export function claimLooseBall(world) {
  const ball = world.ball;
  if (ball.owner || ball.z > 26) return;
  let best = null;
  let bestD = CONTROL_RADIUS;
  for (const team of world.teams) {
    for (const p of team.players) {
      const d = Math.hypot(p.x - ball.x, p.y - ball.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
  }
  if (best) {
    ball.owner = best;
    ball.vx = 0;
    ball.vy = 0;
    ball.lastTouch = best.teamIdx;
  }
}
