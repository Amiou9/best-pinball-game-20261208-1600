// Deterministic screenshot scenes: ?shot=start|play|end&seed=N puts the
// game into a fixed, readable state so the screenshots are real renders of
// the game's own code, taken the same way every run.

import { makeBall } from './physics.js';

export function applyShot(game, shot, seed) {
  void seed;
  if (shot === 'start') {
    game.state = 'title';
    game.score = 0;
    game.ballsLeft = 3;
    game.multiplier = 1;
    game.balls = [makeBall(578, 716)];
    game.balls[0].inLane = true;
    return;
  }
  if (shot === 'play') {
    game.state = 'play';
    game.frozen = true; // keep the ball exactly where the scene puts it
    game.score = 12450;
    game.ballsLeft = 2;
    game.multiplier = 2;
    game.rampsHit = 1;
    // Two bumpers lit, two SPICE letters lit, one target down.
    game.table.bumpers[0].lit = true;
    game.table.bumpers[1].lit = true;
    game.table.bumpers[0].flash = 0.4;
    game.table.spiceLit.S = true;
    game.table.spiceLit.P = true;
    game.table.targets[0].down = true;
    game.table.ramps[0].lit = true;
    game.table.rollovers[0].lit = true;
    game.table.rollovers[1].lit = true;
    // Ball mid-table near the bumpers, moving up-left.
    const b = makeBall(310, 380);
    b.vx = -160; b.vy = -320;
    b.trail = [{ x: 330, y: 430 }, { x: 348, y: 470 }, { x: 360, y: 505 }, { x: 368, y: 535 }];
    game.balls = [b];
    game.ballSave = 6;
    game.flashMessage = '';
    return;
  }
  if (shot === 'end') {
    game.state = 'gameover';
    game.score = 48200;
    game.highScore = 48200;
    game.newHigh = true;
    game.ballsLeft = 0;
    game.multiplier = 3;
    game.balls = [];
    return;
  }
}

// Parse the ?shot= and ?seed= query parameters.
export function shotParams() {
  const q = new URLSearchParams(window.location.search);
  return { shot: q.get('shot') || '', seed: Number(q.get('seed') || '1') || 1 };
}
