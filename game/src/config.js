// Harbour Lights Cup — pitch, teams and tuning in one place.
// All coordinates are canvas pixels. The pitch sits inside a 1280x720 canvas
// with room for the scoreboard above and the event feed below.

export const CANVAS = { w: 1280, h: 720 };

// The pitch rectangle. Goals sit outside it, centred on each short side.
export const PITCH = { x: 140, y: 60, w: 1000, h: 600 };
export const GOAL = { mouth: 180, depth: 42, post: 5 };
export const BOX = { penaltyDepth: 110, penaltyHeight: 340, sixDepth: 46, sixHeight: 200 };
export const SPOT = { penalty: 78, centre: 80, corner: 12 };

export const CENTRE = { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2 };

// Match timing: two halves of 120 real seconds, each worth 45 match minutes.
export const HALF_SECONDS = 120;
export const CLOCK_RATE = (45 * 60) / HALF_SECONDS; // match-seconds per real second

export const TEAMS = {
  harbour: {
    key: 'harbour',
    name: 'Harbour Lights',
    short: 'HAR',
    colour: '#d23b2e',
    trim: '#ffffff',
    // Attacks right in the first half; the second half swaps ends.
    attacksRight: true,
  },
  dockside: {
    key: 'dockside',
    name: 'Dockside Rovers',
    short: 'DOC',
    colour: '#2b5fd9',
    trim: '#ffffff',
    attacksRight: false,
  },
};

// Roles, in attack coordinates: x is distance ahead of the own goal line
// (0 = own goal, PITCH.w = far goal), y is across the pitch, 0 = centre.
export const ROLES = [
  { role: 'GK', number: 1, x: 26, y: 0 },
  { role: 'DF', number: 2, x: 220, y: -120 },
  { role: 'DF', number: 3, x: 220, y: 120 },
  { role: 'MF', number: 4, x: 430, y: -150 },
  { role: 'MF', number: 5, x: 430, y: 150 },
];

export const PLAYER = {
  radius: 13,
  speed: 168,
  sprint: 228,
  accel: 950,
  staminaMax: 100,
  sprintDrain: 22,
  staminaRegen: 15,
  tackleRange: 26,
  controlRange: 20,
  kickCooldown: 0.45,
};

export const BALL = {
  radius: 7,
  // Rolling friction: velocity decays by this fraction per second.
  friction: 0.62,
  // A shot leaves the ground: z rises, then gravity brings it back.
  gravity: 900,
  passSpeed: 390,
  shootSpeed: 640,
  dribbleGap: 20,
  maxSpeed: 720,
};

export const AI = {
  // How far ahead of the ball a pressing defender aims.
  pressLead: 14,
  // Distance inside which an AI carrier looks to shoot.
  shootRange: 265,
  // Distance inside which a pressured carrier looks to pass.
  passUnderPressure: 60,
  // How often (per second) an AI carrier re-picks a pass target.
  decideEvery: 0.35,
};
