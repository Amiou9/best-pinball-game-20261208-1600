// NUSANTARA PINBALL — game loop, states, scoring and rules.
// The ball, the flippers and the table features live in their own files;
// this one wires them together: serve, play, drain, multiball, jackpot,
// ball save, game over and the high score.

import { FLIPPERS, PLUNGER, SKILL_ZONE, SKILL_POINTS, RULES, DRAIN, buildWalls } from './config.js';
import { makeBall, stepBall, collideBumper, collideFlipper, bezier } from './physics.js';
import { makeTableState, tickTable, rolloverHit, rampEntry, targetHit, slingHit, spiceCount, resetTargets, allTargetsDown, allBumpersLit } from './table.js';
import { makeAudio } from './audio.js';
import { makeInput } from './input.js';
import { render, CANVAS_W, CANVAS_H } from './render.js';
import { applyShot, shotParams } from './shots.js';

const WALLS = buildWalls();
const FLIPPER_SPEED = 22; // rad/s while snapping up
const SUBSTEPS = 4; // physics substeps per frame (120 Hz)

export function makeGame() {
  const game = {
    state: 'title', // title | serve | play | paused | gameover
    prevState: 'title',
    score: 0,
    highScore: 0,
    ballsLeft: RULES.ballsPerGame,
    multiplier: 1,
    rampsHit: 0,
    balls: [],
    table: makeTableState(),
    flippers: {
      left: { angle: FLIPPERS.left.rest, target: FLIPPERS.left.rest, pressed: false },
      right: { angle: FLIPPERS.right.rest, target: FLIPPERS.right.rest, pressed: false },
    },
    plungerPower: 0,
    plungerCharging: false,
    ballSave: 0,
    jackpotActive: false,
    jackpotTimer: 0,
    newHigh: false,
    popups: [],
    flashMessage: '',
    flashTimer: 0,
    testFlipper: { left: false, right: false },
    frozen: false, // set by ?shot= scenes: render the fixed scene, no physics
    audio: makeAudio(),
    time: 0,
  };
  try {
    game.highScore = Number(window.localStorage.getItem('nusantara-pinball-high') || '0') || 0;
  } catch { game.highScore = 0; }
  return game;
}

function saveHigh(game) {
  try { window.localStorage.setItem('nusantara-pinball-high', String(game.highScore)); } catch { /* private mode */ }
}

function addScore(game, base, x, y, label) {
  const pts = base * game.multiplier;
  game.score += pts;
  if (label) {
    game.popups.push({ x, y, label: `+${pts.toLocaleString('en-US')}`, life: 1, maxLife: 1 });
  }
  return pts;
}

function flash(game, message, seconds = 1.6) {
  game.flashMessage = message;
  game.flashTimer = seconds;
}

function serveBall(game) {
  const b = makeBall(PLUNGER.x, PLUNGER.restY);
  b.inLane = true;
  game.balls = [b];
  game.state = 'serve';
  game.plungerPower = 0;
  game.ballSave = RULES.ballSaveSeconds;
}

function startGame(game) {
  game.score = 0;
  game.ballsLeft = RULES.ballsPerGame;
  game.multiplier = 1;
  game.rampsHit = 0;
  game.newHigh = false;
  game.table = makeTableState();
  game.jackpotActive = false;
  game.jackpotTimer = 0;
  game.popups = [];
  serveBall(game);
}

function launchBall(game) {
  const b = game.balls[0];
  if (!b) return;
  const power = game.plungerPower / 100;
  b.vy = -(520 + power * 900);
  b.vx = -30;
  b.inLane = false;
  game.state = 'play';
  game.audio.launch();
  if (game.plungerPower >= SKILL_ZONE.min && game.plungerPower <= SKILL_ZONE.max) {
    game.score += SKILL_POINTS;
    flash(game, 'SKILL SHOT! +1,000');
    game.audio.skill();
  }
  game.plungerPower = 0;
  game.plungerCharging = false;
}

function drainBall(game, ball) {
  game.balls = game.balls.filter((b) => b !== ball);
  game.audio.drain();
  if (game.ballSave > 0 && game.balls.length === 0) {
    game.ballSave = 0;
    flash(game, 'BALL SAVE!');
    game.audio.save();
    serveBall(game);
    return;
  }
  if (game.balls.length > 0) return; // multiball continues
  game.ballsLeft -= 1;
  if (game.ballsLeft > 0) {
    serveBall(game);
  } else {
    game.state = 'gameover';
    game.newHigh = game.score > game.highScore;
    if (game.newHigh) {
      game.highScore = game.score;
      saveHigh(game);
    }
    game.audio.gameOver();
  }
}

function startMultiball(game) {
  const spots = [{ x: 300, y: 300 }, { x: 360, y: 360 }];
  for (const s of spots) {
    const b = makeBall(s.x, s.y);
    b.vx = (Math.random() - 0.5) * 300;
    b.vy = -200;
    game.balls.push(b);
  }
  flash(game, 'MULTIBALL!');
  game.audio.multiball();
}

function awardRollover(game, r) {
  if (r.letter) {
    if (!game.table.spiceLit[r.letter]) {
      game.table.spiceLit[r.letter] = true;
      addScore(game, r.points, r.x, r.y, true);
      game.audio.rollover();
      r.lit = true;
      r.flash = 0.4;
      const lit = spiceCount(game.table);
      if (lit === 4) {
        game.multiplier = Math.min(RULES.multiplierMax, game.multiplier + 1);
        game.table.spiceLit = { S: false, P: false, I: false, C: false };
        for (const rr of game.table.rollovers) if (rr.letter) rr.lit = false;
        flash(game, `MULTIPLIER x${game.multiplier}!`);
      }
    }
  } else {
    if (!r.lit) {
      r.lit = true;
      addScore(game, r.points, r.x, r.y, true);
      game.audio.rollover();
      r.flash = 0.4;
    }
  }
}

// ---- per-frame update ----
function updateFlippers(game, dt) {
  for (const side of ['left', 'right']) {
    const f = game.flippers[side];
    const def = FLIPPERS[side];
    const target = f.pressed ? def.active : def.rest;
    const prev = f.angle;
    // Snap toward the target at a fixed angular speed.
    const dir = Math.sign(target - f.angle);
    const step = FLIPPER_SPEED * dt;
    f.angle = Math.abs(target - f.angle) <= step ? target : f.angle + dir * step;
    f.angVel = (f.angle - prev) / dt;
  }
}

function updateBall(game, b, dt) {
  // Scripted ramp ride: follow the Bezier, then release.
  if (b.onRamp) {
    const ramp = b.onRamp.ramp;
    b.onRamp.t += dt / 1.15;
    const t = Math.min(1, b.onRamp.t);
    const p = bezier(ramp.path, t);
    b.x = p.x; b.y = p.y;
    if (t >= 1) {
      b.vx = ramp.exitVel.x; b.vy = ramp.exitVel.y;
      b.onRamp = null;
    }
    return;
  }

  const sub = dt / SUBSTEPS;
  for (let i = 0; i < SUBSTEPS; i++) {
    if (b.inLane) {
      // The lane constrains the ball to its centre line.
      b.x = PLUNGER.x;
      b.vy += 980 * sub;
      b.y += b.vy * sub;
      if (b.y > PLUNGER.restY) { b.y = PLUNGER.restY; b.vy = 0; }
      if (b.y < PLUNGER.topY) { b.inLane = false; }
      continue;
    }
    stepBall(b, sub, WALLS);
    // Flippers.
    for (const side of ['left', 'right']) {
      const f = game.flippers[side];
      collideFlipper(b, FLIPPERS[side], f.angle, f.angVel || 0);
    }
    // Bumpers.
    for (const bumper of game.table.bumpers) {
      if (collideBumper(b, bumper)) {
        bumper.lit = true;
        bumper.flash = 0.35;
        bumper.hits += 1;
        addScore(game, bumper.points, bumper.x, bumper.y, true);
        game.audio.bumper();
        if (allBumpersLit(game.table) && !game.jackpotActive) {
          game.jackpotActive = true;
          game.jackpotTimer = RULES.jackpotSeconds;
          flash(game, 'JACKPOT SIAP — RAMP MANA PUN +2,500!');
        }
      }
    }
    // Slingshots.
    const hit = slingHit(game.table, b);
    if (hit) {
      hit.sling.flash = 0.25;
      b.vx += hit.nx * 420;
      b.vy += hit.ny * 420 - 120;
      addScore(game, 50, b.x, b.y, false);
      game.audio.sling();
    }
    // Drop targets.
    const target = targetHit(game.table, b);
    if (target) {
      target.down = true;
      target.flash = 0.3;
      addScore(game, target.points, target.x, target.y, true);
      game.audio.target();
      b.vy = -Math.abs(b.vy) * 0.4;
      if (allTargetsDown(game.table)) {
        resetTargets(game.table);
        game.score += RULES.targetResetPoints;
        startMultiball(game);
      }
    }
  }

  // Rollover lanes and ramp mouths (checked once per frame).
  const roll = rolloverHit(game.table, b);
  if (roll) awardRollover(game, roll);
  const ramp = rampEntry(game.table, b);
  if (ramp && !b.onRamp) {
    b.onRamp = { ramp, t: 0 };
    ramp.flash = 0.5;
    game.rampsHit += 1;
    const pts = game.jackpotActive ? RULES.jackpotPoints : ramp.points;
    addScore(game, pts, ramp.mouth.x, ramp.mouth.y, true);
    if (game.jackpotActive) {
      game.audio.jackpot();
      flash(game, 'JACKPOT! +2,500');
      game.jackpotActive = false;
      for (const bb of game.table.bumpers) bb.lit = false;
    } else {
      game.audio.ramp();
    }
  }

  // Trail for the motion blur.
  b.trail = b.trail || [];
  b.trail.unshift({ x: b.x, y: b.y });
  if (b.trail.length > 5) b.trail.pop();

  // Drain.
  if ((b.y > DRAIN.y && b.x > DRAIN.x1 && b.x < DRAIN.x2) || b.y > 780) {
    drainBall(game, b);
  }
}

function update(game, dt) {
  game.time += dt;
  tickTable(game.table, dt);
  if (game.flashTimer > 0) {
    game.flashTimer -= dt;
    if (game.flashTimer <= 0) game.flashMessage = '';
  }
  for (const p of game.popups) p.life -= dt;
  game.popups = game.popups.filter((p) => p.life > 0);
  if (game.ballSave > 0 && game.state === 'play') game.ballSave -= dt;
  if (game.jackpotActive) {
    game.jackpotTimer -= dt;
    if (game.jackpotTimer <= 0) {
      game.jackpotActive = false;
      for (const b of game.table.bumpers) b.lit = false;
    }
  }
  updateFlippers(game, dt);
  if (game.state === 'serve') {
    if (game.plungerCharging) {
      game.plungerPower = Math.min(100, game.plungerPower + dt * 90);
    }
    const b = game.balls[0];
    if (b) { b.x = PLUNGER.x; b.y = PLUNGER.restY; b.vx = 0; b.vy = 0; }
  }
  if (game.state === 'play') {
    for (const b of [...game.balls]) updateBall(game, b, dt);
  }
}

// ---- boot ----
export function boot() {
  const canvas = document.getElementById('game');
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  const ctx = canvas.getContext('2d');
  const game = makeGame();
  window.__pinball = game; // test hooks read the live state from here

  const input = makeInput(canvas, {
    onUnlockAudio: () => game.audio.unlock(),
    onFlipper: (side) => {
      game.audio.unlock();
      if (game.state === 'play') {
        game.flippers[side].pressed = true;
        game.audio.flipper();
      }
    },
    onPlungerDown: () => {
      if (game.state === 'serve') game.plungerCharging = true;
    },
    onPlungerUp: () => {
      if (game.state === 'serve' && game.plungerCharging) launchBall(game);
    },
    onStart: () => {
      game.audio.unlock();
      if (game.state === 'title') startGame(game);
      else if (game.state === 'gameover') startGame(game);
    },
    onRestart: () => { if (game.state === 'gameover' || game.state === 'play') startGame(game); },
    onPause: () => {
      if (game.state === 'play') { game.prevState = 'play'; game.state = 'paused'; }
      else if (game.state === 'paused') game.state = game.prevState;
    },
    onMute: () => game.audio.toggleMute(),
    onCanvasClick: () => {
      if (game.state === 'title' || game.state === 'gameover') startGame(game);
    },
  });
  // Flipper release is polled from the input state each frame; the test
  // API can also hold a flipper through game.testFlipper.
  const pollInput = () => {
    game.flippers.left.pressed = input.leftFlipper || game.testFlipper.left;
    game.flippers.right.pressed = input.rightFlipper || game.testFlipper.right;
  };

  const { shot, seed } = shotParams();
  if (shot) applyShot(game, shot, seed);

  // Expose a tiny test API on the window for the headless checks.
  window.__pinballTest = {
    game,
    start: () => startGame(game),
    launch: (power = 80) => { game.plungerPower = power; launchBall(game); },
    balls: () => game.balls.map((b) => ({ x: b.x, y: b.y, vx: b.vx, vy: b.vy })),
    setBall: (x, y, vx, vy) => {
      const b = game.balls[0] || makeBall(x, y);
      b.x = x; b.y = y; b.vx = vx; b.vy = vy; b.inLane = false; b.onRamp = null;
      if (!game.balls.includes(b)) game.balls = [b];
      game.state = 'play';
    },
    pressFlipper: (side, ms = 120) => {
      game.testFlipper[side] = true;
      setTimeout(() => { game.testFlipper[side] = false; }, ms);
    },
  };

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (game.state !== 'paused' && !game.frozen) {
      pollInput();
      update(game, dt);
    }
    render(ctx, game, now);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
}
