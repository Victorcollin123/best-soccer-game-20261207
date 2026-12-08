// Harbour Lights Cup — pitch, timing and tuning constants.
// One file holds every number the rest of the game shares, so a tweak
// to pace, size or match length lands in exactly one place.

export const CANVAS_W = 1280;
export const CANVAS_H = 720;

// The playing area inside the canvas margins (stands + scoreboard live outside it).
export const PITCH = {
  left: 70,
  right: 1210,
  top: 104,
  bottom: 616,
  // Goal mouths: the gap in each end line the ball can cross for a goal.
  goalTop: 292,
  goalBottom: 428,
  goalDepth: 30,
};

export const GOAL = {
  // How far a goal sits behind its line, and the post thickness.
  depth: 30,
  post: 6,
};

// A full match is 90 match-minutes; one real second plays one match-minute,
// so a whole game fits in about a minute and a half of real time.
export const MATCH_MINUTES = 90;
export const SECONDS_PER_MINUTE = 1;
export const HALF_MINUTES = 45;

export const PLAYER_R = 13;
export const BALL_R = 7;

// Movement, in pixels per second at 60fps-friendly units.
export const WALK_SPEED = 165;
export const SPRINT_SPEED = 235;
export const KEEPER_SPEED = 185;
export const BALL_FRICTION = 0.985; // per frame at 60fps
export const BALL_MAX_SPEED = 780;
export const DRIBBLE_OFFSET = 20; // ball sits this far ahead of its owner
export const CONTROL_RADIUS = 26; // owner gains the ball inside this range
export const TACKLE_RADIUS = 20;
export const PASS_SPEED = 520;
export const SHOT_SPEED = 860;

// Stamina: sprinting drains it, standing still or jogging restores it.
// Below 25 stamina a player can no longer sprint and moves slower.
export const STAMINA_MAX = 100;
export const STAMINA_DRAIN = 22; // per second of sprinting
export const STAMINA_REGEN = 9; // per second while not sprinting
export const STAMINA_SPRINT_FLOOR = 25;
export const TIRED_SPEED_FACTOR = 0.72;

// Goal celebration and restart pauses, in real seconds.
export const GOAL_PAUSE = 2.6;
export const HALF_PAUSE = 3.5;
export const RESTART_PAUSE = 1.1;

export const TEAMS = [
  {
    name: 'Harbour Lights',
    short: 'HAR',
    kit: '#0f766e',
    kitTrim: '#f8fafc',
    socks: '#0f766e',
    // Attacks the right-hand goal in the first half.
    attacksRight: true,
  },
  {
    name: 'Dockside Rovers',
    short: 'DOC',
    kit: '#c2410c',
    kitTrim: '#1e293b',
    socks: '#c2410c',
    attacksRight: false,
  },
];

// Formation spots, as fractions of the pitch (x from own goal to enemy goal,
// y across the width). Five players a side: keeper, two defenders, two forwards.
export const FORMATION = [
  { role: 'GK', x: 0.04, y: 0.5 },
  { role: 'DF', x: 0.26, y: 0.28 },
  { role: 'DF', x: 0.26, y: 0.72 },
  { role: 'FW', x: 0.55, y: 0.32 },
  { role: 'FW', x: 0.55, y: 0.68 },
];
