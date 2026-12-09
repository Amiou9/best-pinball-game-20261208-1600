// Table features and their state: pop bumpers, slingshots, rollover lanes,
// ramps, drop targets and the lamps that show what is lit. Pure state and
// hit tests — drawing lives in render.js, rules in main.js.

import { BUMPERS, SLINGS, ROLLOVERS, RAMPS, TARGETS } from './config.js';

export function makeTableState() {
  return {
    bumpers: BUMPERS.map((b) => ({ ...b, lit: false, flash: 0, hits: 0 })),
    slings: SLINGS.map((s) => ({ ...s, flash: 0 })),
    rollovers: ROLLOVERS.map((r) => ({ ...r, lit: false, flash: 0 })),
    ramps: RAMPS.map((r) => ({ ...r, lit: false, flash: 0 })),
    targets: TARGETS.map((t) => ({ ...t, down: false, flash: 0 })),
    spiceLit: { S: false, P: false, I: false, C: false },
    jackpotUntil: 0,
  };
}

// Decay the short flash timers (seconds).
export function tickTable(table, dt) {
  for (const b of table.bumpers) b.flash = Math.max(0, b.flash - dt);
  for (const s of table.slings) s.flash = Math.max(0, s.flash - dt);
  for (const r of table.rollovers) r.flash = Math.max(0, r.flash - dt);
  for (const r of table.ramps) r.flash = Math.max(0, r.flash - dt);
  for (const t of table.targets) t.flash = Math.max(0, t.flash - dt);
}

// Rollover hit test: the ball's centre inside the lane circle.
export function rolloverHit(table, ball) {
  for (const r of table.rollovers) {
    const d = Math.hypot(ball.x - r.x, ball.y - r.y);
    if (d < r.r + ball.r * 0.6) return r;
  }
  return null;
}

// Ramp mouth test: the ball must be inside the mouth and moving up.
export function rampEntry(table, ball) {
  for (const r of table.ramps) {
    const d = Math.hypot(ball.x - r.mouth.x, ball.y - r.mouth.y);
    if (d < r.mouth.r && ball.vy < -100) return r;
  }
  return null;
}

// Drop-target hit test: the ball overlaps the target's box.
export function targetHit(table, ball) {
  for (const t of table.targets) {
    if (t.down) continue;
    if (Math.abs(ball.x - t.x) < t.w / 2 + ball.r && Math.abs(ball.y - t.y) < t.h / 2 + ball.r) return t;
  }
  return null;
}

// Slingshot hit test: the ball touches the sling's slanted face. The face
// is the segment from pts[1] to pts[2]; a hit pushes the ball away from it.
export function slingHit(table, ball) {
  for (const s of table.slings) {
    const [p1, p2] = [s.pts[s.face[0]], s.pts[s.face[1]]];
    const dx = p2[0] - p1[0], dy = p2[1] - p1[1];
    const len2 = dx * dx + dy * dy;
    let t = len2 === 0 ? 0 : ((ball.x - p1[0]) * dx + (ball.y - p1[1]) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    const cx = p1[0] + t * dx, cy = p1[1] + t * dy;
    const d = Math.hypot(ball.x - cx, ball.y - cy);
    if (d < ball.r + 6) {
      // Normal pointing away from the triangle's interior.
      let nx = ball.x - cx, ny = ball.y - cy;
      const n = Math.hypot(nx, ny) || 1;
      return { sling: s, nx: nx / n, ny: ny / n };
    }
  }
  return null;
}

// How many spice letters are lit, for the multiplier.
export function spiceCount(table) {
  return ['S', 'P', 'I', 'C'].filter((k) => table.spiceLit[k]).length;
}

export function resetTargets(table) {
  for (const t of table.targets) t.down = false;
}

export function allTargetsDown(table) {
  return table.targets.every((t) => t.down);
}

export function allBumpersLit(table) {
  return table.bumpers.every((b) => b.lit);
}
