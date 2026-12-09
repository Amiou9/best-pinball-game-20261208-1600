// Rendering: the whole table is drawn on one canvas (1280x800). The
// playfield sits in the middle with a score panel on the left and a rules
// panel on the right, so a screenshot reads as a complete pinball game at
// a glance. All art is code-drawn: no image files, no network.

import { TABLE, BALL_R, FLIPPERS, PLUNGER } from './config.js';
import { flipperState } from './physics.js';

export const CANVAS_W = 1280;
export const CANVAS_H = 800;

const GOLD = '#f7b731';
const TEAL_DARK = '#0b3d4a';
const TEAL = '#0f5a6b';
const CREAM = '#fdf6e3';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, s, x, y, size, color, align = 'center', weight = '700', font = 'system-ui, sans-serif') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}

// ---- static table art (drawn once per frame; cheap enough at 60fps) ----
function drawPlayfield(ctx, now) {
  const { x: ox, y: oy, w, h } = TABLE;
  // Playfield body: deep teal with a soft radial glow at the top.
  const g = ctx.createLinearGradient(ox, oy, ox, oy + h);
  g.addColorStop(0, '#0e6b7a');
  g.addColorStop(0.55, '#0a4a58');
  g.addColorStop(1, '#07303c');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(ox + 4, oy + h);
  ctx.lineTo(ox + 4, oy + 150);
  ctx.arc(ox + 300, oy + 150, 296, Math.PI, 0);
  ctx.lineTo(ox + w - 4, oy + h);
  ctx.closePath();
  ctx.fill();
  // Gold trim around the playfield.
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 5;
  ctx.stroke();
  // Decorative batik arcs.
  ctx.strokeStyle = 'rgba(247, 183, 49, 0.16)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.arc(ox + 300, oy + 150, 250 - i * 26, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
  }
  // Volcano at the top centre, with a slow smoke pulse.
  const pulse = 0.5 + 0.5 * Math.sin(now / 700);
  ctx.fillStyle = '#5b3a29';
  ctx.beginPath();
  ctx.moveTo(ox + 262, oy + 148);
  ctx.lineTo(ox + 300, oy + 84);
  ctx.lineTo(ox + 338, oy + 148);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = `rgba(255, ${120 + Math.floor(60 * pulse)}, 40, ${0.55 + 0.35 * pulse})`;
  ctx.beginPath();
  ctx.moveTo(ox + 290, oy + 102);
  ctx.lineTo(ox + 300, oy + 84);
  ctx.lineTo(ox + 310, oy + 102);
  ctx.closePath();
  ctx.fill();
  text(ctx, 'GUNUNG API', ox + 300, oy + 168, 13, 'rgba(253, 246, 227, 0.75)');
  // Compass rose under the volcano.
  ctx.strokeStyle = 'rgba(253, 246, 227, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(ox + 300, oy + 196); ctx.lineTo(ox + 300, oy + 228);
  ctx.moveTo(ox + 284, oy + 212); ctx.lineTo(ox + 316, oy + 212);
  ctx.stroke();
  // Plunger lane divider label.
  text(ctx, 'LAUT', ox + 578, oy + 420, 12, 'rgba(253, 246, 227, 0.5)');
  // Drain label.
  text(ctx, 'DRAIN', ox + 300, oy + 742, 11, 'rgba(255, 90, 90, 0.8)');
}

function drawBumper(ctx, b, now) {
  const { x: ox, y: oy } = TABLE;
  const x = ox + b.x, y = oy + b.y;
  const glow = b.flash > 0 ? 1 : 0.25;
  ctx.save();
  ctx.shadowColor = b.color;
  ctx.shadowBlur = 18 * glow + 4;
  ctx.fillStyle = b.color;
  ctx.beginPath(); ctx.arc(x, y, b.r, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.fillStyle = b.lit ? '#fff7d6' : '#7a5c1e';
  ctx.beginPath(); ctx.arc(x, y, b.r - 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = b.lit ? '#5b3a29' : '#3a2c10';
  ctx.beginPath(); ctx.arc(x, y, b.r - 14, 0, Math.PI * 2); ctx.fill();
  text(ctx, b.name, x, y + b.r + 16, 12, b.lit ? '#ffe9a8' : 'rgba(253,246,227,0.55)');
  void now;
}

function drawSling(ctx, s) {
  const { x: ox, y: oy } = TABLE;
  ctx.fillStyle = s.flash > 0 ? '#ffd166' : '#1f6f7d';
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  ctx.beginPath();
  s.pts.forEach(([px, py], i) => { if (i === 0) ctx.moveTo(ox + px, oy + py); else ctx.lineTo(ox + px, oy + py); });
  ctx.closePath(); ctx.fill(); ctx.stroke();
}

function drawRollover(ctx, r) {
  const { x: ox, y: oy } = TABLE;
  const x = ox + r.x, y = oy + r.y;
  ctx.fillStyle = r.lit || r.flash > 0 ? '#ffe066' : '#134e5a';
  ctx.strokeStyle = r.lit ? '#fff3b0' : 'rgba(253,246,227,0.4)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, r.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  if (r.letter) text(ctx, r.letter, x, y, 13, r.lit ? '#5b3a29' : CREAM);
}

function drawRamp(ctx, ramp) {
  const { x: ox, y: oy } = TABLE;
  const m = ramp.mouth;
  ctx.strokeStyle = ramp.lit || ramp.flash > 0 ? ramp.color : 'rgba(253,246,227,0.35)';
  ctx.lineWidth = ramp.flash > 0 ? 6 : 3;
  ctx.beginPath();
  ramp.path.forEach(([px, py], i) => { if (i === 0) ctx.moveTo(ox + px, oy + py); else ctx.lineTo(ox + px, oy + py); });
  ctx.stroke();
  // Mouth ring.
  ctx.fillStyle = ramp.lit ? ramp.color : 'rgba(253,246,227,0.25)';
  ctx.beginPath(); ctx.arc(ox + m.x, oy + m.y, 7, 0, Math.PI * 2); ctx.fill();
  text(ctx, ramp.name.toUpperCase(), ox + m.x, oy + m.y + 40, 11, ramp.lit ? ramp.color : 'rgba(253,246,227,0.5)');
}

function drawTarget(ctx, t) {
  const { x: ox, y: oy } = TABLE;
  const x = ox + t.x, y = oy + (t.down ? t.y + 10 : t.y);
  ctx.fillStyle = t.down ? '#123a44' : (t.flash > 0 ? '#ffd166' : '#e8418f');
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  roundRect(ctx, x - t.w / 2, y - t.h / 2, t.w, t.h, 4);
  ctx.fill(); ctx.stroke();
}

function drawFlipper(ctx, side, angle) {
  const { x: ox, y: oy } = TABLE;
  const f = FLIPPERS[side];
  const s = flipperState(f, angle);
  const x1 = ox + s.x1, y1 = oy + s.y1, x2 = ox + s.x2, y2 = oy + s.y2;
  ctx.strokeStyle = '#8a6d1f';
  ctx.lineWidth = f.radius * 2 + 4;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = f.radius * 2;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  ctx.fillStyle = '#fff3b0';
  ctx.beginPath(); ctx.arc(x1, y1, 6, 0, Math.PI * 2); ctx.fill();
}

function drawBall(ctx, b, trail) {
  const { x: ox, y: oy } = TABLE;
  for (let i = 0; i < trail.length; i++) {
    const p = trail[i];
    ctx.fillStyle = `rgba(220, 235, 255, ${0.12 * (1 - i / trail.length)})`;
    ctx.beginPath(); ctx.arc(ox + p.x, oy + p.y, BALL_R * (1 - i / trail.length * 0.5), 0, Math.PI * 2); ctx.fill();
  }
  const x = ox + b.x, y = oy + b.y;
  const g = ctx.createRadialGradient(x - 4, y - 5, 2, x, y, BALL_R);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.5, '#c8d6e5');
  g.addColorStop(1, '#5d6d7e');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, BALL_R, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawPlunger(ctx, power, ballInLane) {
  const { x: ox, y: oy } = TABLE;
  const x = ox + PLUNGER.x;
  // Power meter beside the lane.
  const top = oy + 560, bottom = oy + 700;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  roundRect(ctx, x + 14, top, 10, bottom - top, 5); ctx.fill();
  const h = (bottom - top) * power;
  const g = ctx.createLinearGradient(x, bottom, x, top);
  g.addColorStop(0, '#2bcbba'); g.addColorStop(0.7, '#f7b731'); g.addColorStop(1, '#ff5e57');
  ctx.fillStyle = g;
  if (h > 0) { roundRect(ctx, x + 14, bottom - h, 10, h, 5); ctx.fill(); }
  // Skill zone marker.
  const zy = bottom - (bottom - top) * 0.86;
  ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 2;
  ctx.strokeRect(x + 12, zy - 6, 14, 12);
  if (ballInLane) text(ctx, 'TAHAN SPASI', x - 30, oy + 690, 11, '#ffe066');
}

// ---- side panels ----
function drawLeftPanel(ctx, game) {
  ctx.fillStyle = '#081c26';
  ctx.fillRect(0, 0, 320, CANVAS_H);
  ctx.fillStyle = GOLD;
  ctx.fillRect(318, 0, 2, CANVAS_H);
  text(ctx, 'NUSANTARA', 160, 52, 34, GOLD, 'center', '800');
  text(ctx, 'P I N B A L L', 160, 88, 20, CREAM, 'center', '600');
  text(ctx, 'Jalur Rempah • 1546', 160, 116, 13, 'rgba(253,246,227,0.6)', 'center', '400');
  text(ctx, 'SCORE', 160, 168, 15, 'rgba(253,246,227,0.6)');
  text(ctx, String(game.score).padStart(7, '0'), 160, 208, 40, '#ffffff', 'center', '800');
  text(ctx, 'HIGH SCORE', 160, 258, 13, 'rgba(253,246,227,0.6)');
  text(ctx, String(Math.max(game.highScore, game.score)).padStart(7, '0'), 160, 286, 24, GOLD);
  // Balls left.
  text(ctx, 'BOLA', 160, 336, 13, 'rgba(253,246,227,0.6)');
  for (let i = 0; i < game.ballsLeft; i++) {
    ctx.fillStyle = '#c8d6e5';
    ctx.beginPath(); ctx.arc(120 + i * 36, 366, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(116 + i * 36, 362, 3, 0, Math.PI * 2); ctx.fill();
  }
  // Multiplier.
  text(ctx, 'MULTIPLIER', 160, 414, 13, 'rgba(253,246,227,0.6)');
  text(ctx, `x${game.multiplier}`, 160, 448, 34, game.multiplier > 1 ? '#2bcbba' : CREAM, 'center', '800');
  // SPICE letters.
  text(ctx, 'SPICE', 160, 500, 13, 'rgba(253,246,227,0.6)');
  const letters = ['S', 'P', 'I', 'C'];
  letters.forEach((L, i) => {
    const lit = game.table.spiceLit[L];
    ctx.fillStyle = lit ? '#ffe066' : '#123a44';
    ctx.strokeStyle = lit ? '#fff3b0' : 'rgba(253,246,227,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(96 + i * 44, 532, 16, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    text(ctx, L, 96 + i * 44, 533, 16, lit ? '#5b3a29' : CREAM);
  });
  text(ctx, 'Lengkapi SPICE = multiplier naik', 160, 566, 12, 'rgba(253,246,227,0.55)', 'center', '400');
  // Ball save + jackpot.
  if (game.ballSave > 0) text(ctx, `BALL SAVE ${Math.ceil(game.ballSave)}s`, 160, 606, 16, '#2bcbba');
  if (game.jackpotActive) text(ctx, '★ JACKPOT AKTIF ★', 160, 640, 16, '#ff5e57');
  else if (game.table.bumpers.every((b) => b.lit)) text(ctx, 'Semua bumper menyala!', 160, 640, 13, 'rgba(253,246,227,0.6)', 'center', '400');
  text(ctx, 'Z / ← flipper kiri    / / → flipper kanan', 160, 700, 12, 'rgba(253,246,227,0.5)', 'center', '400');
  text(ctx, 'SPASI = plunger   P = jeda   M = suara', 160, 724, 12, 'rgba(253,246,227,0.5)', 'center', '400');
}

function drawRightPanel(ctx, game) {
  ctx.fillStyle = '#081c26';
  ctx.fillRect(960, 0, 320, CANVAS_H);
  ctx.fillStyle = GOLD;
  ctx.fillRect(958, 0, 2, CANVAS_H);
  text(ctx, 'MISI REMPAH', 1120, 52, 20, GOLD);
  const missions = [
    ['Nyalakan 3 bumper pulau', game.table.bumpers.filter((b) => b.lit).length + '/3'],
    ['Lengkapi SPICE', ['S', 'P', 'I', 'C'].filter((k) => game.table.spiceLit[k]).length + '/4'],
    ['Jatuhkan 3 target', game.table.targets.filter((t) => t.down).length + '/3'],
    ['Naiki 2 ramp', game.rampsHit + '/2'],
  ];
  missions.forEach(([label, done], i) => {
    const y = 96 + i * 44;
    const complete = done.startsWith('3/3') || done.startsWith('4/4') || done.startsWith('2/2');
    ctx.fillStyle = complete ? '#2bcbba' : '#123a44';
    ctx.strokeStyle = complete ? '#7ef0d4' : 'rgba(253,246,227,0.35)';
    ctx.lineWidth = 2;
    roundRect(ctx, 984, y - 16, 272, 32, 8); ctx.fill(); ctx.stroke();
    text(ctx, complete ? '✓ ' + label : label, 1000, y, 13, complete ? '#081c26' : CREAM, 'left', '600');
    text(ctx, done, 1240, y, 13, complete ? '#081c26' : GOLD, 'right');
  });
  text(ctx, 'PANDUAN SKOR', 1120, 300, 20, GOLD);
  const scores = [
    ['Bumper pulau', '100'],
    ['Slingshot', '50'],
    ['Rollover', '100–250'],
    ['Target', '150'],
    ['Ramp', '500'],
    ['Skill Shot', '1000'],
    ['Jackpot', '2500'],
    ['Multiball', '3 bola!'],
  ];
  scores.forEach(([label, pts], i) => {
    const y = 340 + i * 34;
    text(ctx, label, 984, y, 14, CREAM, 'left', '400');
    text(ctx, pts, 1256, y, 14, GOLD, 'right');
  });
  text(ctx, 'Kumpulkan rempah, hindari', 1120, 640, 13, 'rgba(253,246,227,0.6)', 'center', '400');
  text(ctx, 'drain, dan kejar high score!', 1120, 664, 13, 'rgba(253,246,227,0.6)', 'center', '400');
  text(ctx, '© 2026 Nusantara Pinball', 1120, 760, 12, 'rgba(253,246,227,0.35)', 'center', '400');
}

// ---- overlays ----
function overlay(ctx, lines) {
  ctx.fillStyle = 'rgba(4, 18, 26, 0.72)';
  ctx.fillRect(340, 30, 600, 760);
  let y = 400 - (lines.length - 1) * 26;
  for (const [s, size, color] of lines) {
    text(ctx, s, 640, y, size, color);
    y += 52;
  }
}

function drawPopups(ctx, popups) {
  for (const p of popups) {
    const a = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = a;
    text(ctx, p.label, TABLE.x + p.x, TABLE.y + p.y, 18, '#ffe066', 'center', '800');
    ctx.globalAlpha = 1;
  }
}

// ---- main entry ----
export function render(ctx, game, now) {
  // Page background.
  const bg = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  bg.addColorStop(0, '#0a2a38');
  bg.addColorStop(1, '#04121a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  drawPlayfield(ctx, now);
  for (const r of game.table.ramps) drawRamp(ctx, r);
  for (const r of game.table.rollovers) drawRollover(ctx, r);
  for (const t of game.table.targets) drawTarget(ctx, t);
  for (const s of game.table.slings) drawSling(ctx, s);
  for (const b of game.table.bumpers) drawBumper(ctx, b, now);
  drawFlipper(ctx, 'left', game.flippers.left.angle);
  drawFlipper(ctx, 'right', game.flippers.right.angle);
  for (const b of game.balls) drawBall(ctx, b, b.trail || []);
  drawPlunger(ctx, game.plungerPower, game.state === 'serve');
  drawPopups(ctx, game.popups);
  drawLeftPanel(ctx, game);
  drawRightPanel(ctx, game);

  if (game.state === 'title') {
    overlay(ctx, [
      ['NUSANTARA PINBALL', 44, GOLD],
      ['Jalur Rempah — meja pinball kepulauan rempah', 18, CREAM],
      ['Tekan ENTER atau klik untuk bermain', 20, '#2bcbba'],
      ['Z / ← dan / / → : flipper   •   SPASI : plunger', 15, 'rgba(253,246,227,0.8)'],
    ]);
  } else if (game.state === 'serve') {
    text(ctx, 'TAHAN SPASI — LEPAS UNTUK MELUNCUR', 640, 330, 18, '#ffe066', 'center', '800');
  } else if (game.state === 'paused') {
    overlay(ctx, [['JEDA', 44, GOLD], ['Tekan P untuk lanjut', 18, CREAM]]);
  } else if (game.state === 'gameover') {
    const lines = [
      ['GAME OVER', 44, GOLD],
      [`Skor akhir: ${game.score.toLocaleString('en-US')}`, 22, CREAM],
    ];
    if (game.newHigh) lines.push(['★ NEW HIGH SCORE! ★', 22, '#2bcbba']);
    lines.push(['Tekan R atau ENTER untuk main lagi', 18, '#ffe066']);
    overlay(ctx, lines);
  }
  if (game.flashMessage) {
    text(ctx, game.flashMessage, 640, 120, 26, '#ffe066', 'center', '800');
  }
}
