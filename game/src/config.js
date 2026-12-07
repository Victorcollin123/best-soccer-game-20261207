// Harbour Lights Cup — pitch, teams, timing and tuning constants.
// One place for every number the rest of the game shares, so a balance
// change never means hunting through the physics or the AI.
export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;

// The pitch lives inside the stands; the crowd ring sits outside it.
export const PITCH = {
  x: 132,
  y: 96,
  width: 1016,
  height: 528,
  goalDepth: 26,
  goalWidth: 168,
  boxWidth: 150,
  boxHeight: 300,
  sixYardWidth: 64,
  sixYardHeight: 176,
  centreRadius: 78,
  spotOffset: 104,
};

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Harbour Lights',
    short: 'HAR',
    shirt: '#e63b2e',
    shorts: '#ffffff',
    socks: '#e63b2e',
    trim: '#ffffff',
    attacksRight: true,
  },
  away: {
    key: 'away',
    name: 'Dockside Rovers',
    short: 'DOC',
    shirt: '#2563eb',
    shorts: '#101828',
    socks: '#2563eb',
    trim: '#facc15',
    attacksRight: false,
  },
};

// A full match is two halves of two real minutes; the clock shows
// football minutes, so a whole match reads 0' to 90'.
export const MATCH = {
  halfRealSeconds: 120,
  halves: 2,
  matchMinutesPerHalf: 45,
  goalCelebrationSeconds: 3.2,
  halftimeSeconds: 6,
  restartDelaySeconds: 0.9,
};

export const PHYSICS = {
  playerRadius: 13,
  playerMaxSpeed: 235,
  playerSprintSpeed: 305,
  playerAcceleration: 1500,
  playerFriction: 6.5,
  ballRadius: 8,
  ballFriction: 1.15,
  ballMaxSpeed: 640,
  gravity: 1500,
  passSpeed: 430,
  shotSpeed: 620,
  shotLift: 420,
  tackleRadius: 30,
  dribbleKickSpeed: 170,
  controlRadius: 26,
};

export const STAMINA = {
  max: 100,
  sprintDrainPerSecond: 26,
  recoverPerSecond: 15,
  tiredBelow: 25,
  tiredSpeedFactor: 0.72,
};

export const AI = {
  pressDistance: 150,
  supportDistance: 220,
  shootDistance: 330,
  shootAngle: 0.6,
  passCooldownSeconds: 1.1,
  decisionIntervalSeconds: 0.25,
  keeperReactionDistance: 200,
  keeperDiveSpeed: 340,
};
