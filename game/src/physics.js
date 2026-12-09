// Ball physics: a circle against wall segments, round bumpers, the
// triangular slingshots and the rotating flippers. Fixed substeps keep the
// ball from tunnelling at high speed; everything runs in table pixels.

import { BALL_R, GRAVITY, MAX_BALL_SPEED, BUMPER_KICK } from './config.js';

export function makeBall(x, y) {
  return { x, y, vx: 0, vy: 0, r: BALL_R, onRamp: null, inLane: false };
}

function clampSpeed(b) {
  const s = Math.hypot(b.vx, b.vy);
  if (s > MAX_BALL_SPEED) {
    b.vx = (b.vx / s) * MAX_BALL_SPEED;
    b.vy = (b.vy / s) * MAX_BALL_SPEED;
  }
}

// Closest point on segment (x1,y1)-(x2,y2) to (px,py).
function closestOnSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - x1) * dx + (py - y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return { x: x1 + t * dx, y: y1 + t * dy, t };
}

// Resolve a circle against a static segment. Returns true on contact.
export function collideSegment(b, x1, y1, x2, y2, restitution = 0.35) {
  const c = closestOnSegment(b.x, b.y, x1, y1, x2, y2);
  let nx = b.x - c.x, ny = b.y - c.y;
  const d = Math.hypot(nx, ny);
  if (d >= b.r || d === 0) return false;
  nx /= d; ny /= d;
  b.x += nx * (b.r - d);
  b.y += ny * (b.r - d);
  const vn = b.vx * nx + b.vy * ny;
  if (vn < 0) {
    b.vx -= (1 + restitution) * vn * nx;
    b.vy -= (1 + restitution) * vn * ny;
  }
  return true;
}

// Resolve a circle against a round bumper. Returns true on a fresh hit.
export function collideBumper(b, bumper) {
  const dx = b.x - bumper.x, dy = b.y - bumper.y;
  const d = Math.hypot(dx, dy);
  const min = b.r + bumper.r;
  if (d >= min || d === 0) return false;
  const nx = dx / d, ny = dy / d;
  b.x = bumper.x + nx * min;
  b.y = bumper.y + ny * min;
  // Reflect the incoming velocity, then add the bumper's own kick.
  const vn = b.vx * nx + b.vy * ny;
  if (vn < 0) {
    b.vx -= 2 * vn * nx;
    b.vy -= 2 * vn * ny;
  }
  b.vx += nx * BUMPER_KICK;
  b.vy += ny * BUMPER_KICK;
  clampSpeed(b);
  return true;
}

// A flipper is a capsule (segment with radius) rotating about its pivot.
// `angle` is its current angle, `angVel` its angular velocity (rad/s).
// The contact point's velocity is folded in, so a snapping flipper really
// throws the ball.
export function flipperState(flipper, angle) {
  const x2 = flipper.pivot.x + Math.cos(angle) * flipper.len;
  const y2 = flipper.pivot.y + Math.sin(angle) * flipper.len;
  return { x1: flipper.pivot.x, y1: flipper.pivot.y, x2, y2 };
}

export function collideFlipper(b, flipper, angle, angVel) {
  const seg = flipperState(flipper, angle);
  const c = closestOnSegment(b.x, b.y, seg.x1, seg.y1, seg.x2, seg.y2);
  const rr = b.r + flipper.radius;
  let nx = b.x - c.x, ny = b.y - c.y;
  const d = Math.hypot(nx, ny);
  if (d >= rr || d === 0) return false;
  nx /= d; ny /= d;
  b.x += nx * (rr - d);
  b.y += ny * (rr - d);
  // Velocity of the contact point on the flipper: omega x r.
  const rx = c.x - flipper.pivot.x, ry = c.y - flipper.pivot.y;
  const cvx = -angVel * ry, cvy = angVel * rx;
  const rvx = b.vx - cvx, rvy = b.vy - cvy;
  const vn = rvx * nx + rvy * ny;
  if (vn < 0) {
    const rest = 0.25;
    b.vx -= (1 + rest) * vn * nx;
    b.vy -= (1 + rest) * vn * ny;
  }
  clampSpeed(b);
  return true;
}

// One physics substep for a free ball: gravity, then every wall.
export function stepBall(b, dt, walls) {
  b.vy += GRAVITY * dt;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  for (const w of walls) collideSegment(b, w.x1, w.y1, w.x2, w.y2);
  clampSpeed(b);
}

// Cubic Bezier point and derivative, for the scripted ramp rides.
export function bezier(p, t) {
  const u = 1 - t;
  const x = u * u * u * p[0][0] + 3 * u * u * t * p[1][0] + 3 * u * t * t * p[2][0] + t * t * t * p[3][0];
  const y = u * u * u * p[0][1] + 3 * u * u * t * p[1][1] + 3 * u * t * t * p[2][1] + t * t * t * p[3][1];
  const dx = 3 * u * u * (p[1][0] - p[0][0]) + 6 * u * t * (p[2][0] - p[1][0]) + 3 * t * t * (p[3][0] - p[2][0]);
  const dy = 3 * u * u * (p[1][1] - p[0][1]) + 6 * u * t * (p[2][1] - p[1][1]) + 3 * t * t * (p[3][1] - p[2][1]);
  return { x, y, dx, dy };
}
