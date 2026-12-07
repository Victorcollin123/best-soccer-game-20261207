// Deterministic screenshot scenes, driven by the page URL:
// ?shot=kickoff, ?shot=action, ?shot=goal or ?shot=fulltime, each
// with ?seed= to fix the crowd and the bounce. The game itself is
// untouched; a scene only sets the match state and the ball before
// the first frame, so a screenshot is a real render of the game.
import { PITCH } from './config.js';
import { goalScored, startMatch } from './match.js';
import { resetBall } from './ball.js';

export function applyScreenshotScene(game, shot, rng) {
  const { match, squads, ball } = game;
  if (shot === 'kickoff') {
    startMatch(match);
    return;
  }
  if (shot === 'action') {
    startMatch(match);
    match.phase = 'play';
    match.elapsedInHalf = 38;
    // A midfield tussle: the ball loose between two chasers, a winger
    // breaking wide and the keeper set.
    ball.x = PITCH.x + PITCH.width * 0.58;
    ball.y = PITCH.y + PITCH.height * 0.44;
    ball.vx = 260;
    ball.vy = -40;
    ball.lastTouch = 'home';
    squads.home[4].x = ball.x - 30;
    squads.home[4].y = ball.y + 24;
    squads.away[2].x = ball.x + 34;
    squads.away[2].y = ball.y - 18;
    squads.home[3].x = PITCH.x + PITCH.width * 0.78;
    squads.home[3].y = PITCH.y + PITCH.height * 0.2;
    return;
  }
  if (shot === 'goal') {
    startMatch(match);
    match.phase = 'play';
    match.elapsedInHalf = 91;
    goalScored(match, 'home', 34);
    // The ball resting in the net, the scorer wheeling away.
    ball.x = PITCH.x + PITCH.width + PITCH.goalDepth - 8;
    ball.y = PITCH.y + PITCH.height / 2 - 20;
    resetBall(ball, ball.x, ball.y);
    squads.home[4].x = PITCH.x + PITCH.width - 190;
    squads.home[4].y = PITCH.y + PITCH.height / 2 - 60;
    squads.home[3].x = PITCH.x + PITCH.width - 260;
    squads.home[3].y = PITCH.y + PITCH.height / 2 + 40;
    return;
  }
  if (shot === 'fulltime') {
    startMatch(match);
    match.phase = 'fulltime';
    match.half = 2;
    match.elapsedInHalf = 120;
    match.scoreHome = 2;
    match.scoreAway = 1;
    match.events.unshift({ minute: 90, text: 'Full-time whistle' });
    match.events.unshift({ minute: 78, text: "GOAL! Harbour Lights score — 2-1" });
    ball.x = PITCH.x + PITCH.width / 2;
    ball.y = PITCH.y + PITCH.height / 2;
    return;
  }
}
