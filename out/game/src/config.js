// NUSANTARA PINBALL — table layout and tuning (all units are table pixels).
// The table is 600 wide and 760 tall, drawn inside a 1280x800 canvas with
// side panels for the score and the rules. Nothing here is copied from any
// commercial pinball table: the islands, names and art are original.

// Playfield bounds (table coordinates, origin top-left of the playfield).
export const TABLE = { x: 340, y: 30, w: 600, h: 760 };
export const BALL_R = 11;
export const GRAVITY = 980; // px/s^2, tuned so the ball feels heavy but fair
export const MAX_BALL_SPEED = 1500;

// Walls: a polyline that traces the playfield. The top is a faceted arch
// (24 facets) so the ball rolls around it smoothly; the bottom guides slant
// toward the flippers and leave the drain gap between the flipper tips.
export function buildWalls() {
  const segs = [];
  const add = (x1, y1, x2, y2) => segs.push({ x1, y1, x2, y2 });
  // Left wall, bottom to arch.
  add(4, 756, 4, 150);
  // Top arch: centre (300, 150), radius 296, 180deg -> 0deg.
  const cx = 300, cy = 150, r = 296;
  let px = 4, py = 150;
  for (let i = 1; i <= 24; i++) {
    const a = Math.PI - (i / 24) * Math.PI;
    const x = cx + r * Math.cos(a);
    const y = cy - r * Math.sin(a);
    add(px, py, x, y);
    px = x; py = y;
  }
  // Right wall, arch down to the bottom.
  add(596, 150, 596, 756);
  // Bottom guides slanting in toward the flippers.
  add(4, 756, 150, 716);
  add(596, 756, 450, 716);
  // Plunger lane divider: the lane lives at x 556..596.
  add(556, 150, 556, 688);
  // Lane dividers for the inlane / outlane rollovers.
  add(72, 560, 72, 648);
  add(500, 560, 500, 648);
  return segs;
}

// Flippers: pivot, length, rest angle and active angle (radians, measured
// from the horizontal; positive angles point down). Left points down-right,
// right points down-left.
export const FLIPPERS = {
  left: { pivot: { x: 180, y: 700 }, len: 78, rest: 0.55, active: -0.45, radius: 10 },
  right: { pivot: { x: 420, y: 700 }, len: 78, rest: Math.PI - 0.55, active: Math.PI + 0.45, radius: 10 },
};
// Drain: the ball is lost when it falls below this line between the flippers.
export const DRAIN = { y: 752, x1: 246, x2: 354 };

// Pop bumpers: the three spice islands. Hitting one lights it and kicks
// the ball away hard.
export const BUMPERS = [
  { id: 'nutmeg', name: 'Pala', x: 220, y: 320, r: 26, points: 100, color: '#ff9f43' },
  { id: 'clove', name: 'Cengkeh', x: 380, y: 320, r: 26, points: 100, color: '#e8418f' },
  { id: 'cinnamon', name: 'Kayu Manis', x: 300, y: 425, r: 26, points: 100, color: '#f7b731' },
];
export const BUMPER_KICK = 560;

// Slingshots: triangular kickers above the flippers.
export const SLINGS = [
  { id: 'left', pts: [[140, 620], [215, 620], [140, 695]], face: [1, 2], points: 50 },
  { id: 'right', pts: [[460, 620], [385, 620], [460, 695]], face: [1, 2], points: 50 },
];

// Rollover lanes: SPICE across the top, plus inlane/outlane rollovers.
export const ROLLOVERS = [
  { id: 'S', letter: 'S', x: 180, y: 212, r: 13, points: 250 },
  { id: 'P', letter: 'P', x: 260, y: 200, r: 13, points: 250 },
  { id: 'I', letter: 'I', x: 340, y: 200, r: 13, points: 250 },
  { id: 'C', letter: 'C', x: 420, y: 212, r: 13, points: 250 },
  { id: 'outL', letter: '', x: 36, y: 600, r: 12, points: 100 },
  { id: 'inL', letter: '', x: 106, y: 600, r: 12, points: 100 },
  { id: 'inR', letter: '', x: 528, y: 600, r: 12, points: 100 },
];

// Ramps: scripted Bezier runs. The ball must enter the mouth moving up;
// it then rides the ramp, scores, and is released at the far end.
export const RAMPS = [
  {
    id: 'banda', name: 'Banda Ramp', mouth: { x: 118, y: 306, r: 30 },
    points: 500, color: '#2bcbba',
    // Mouth -> over the top arch -> down the right side -> exit.
    path: [[118, 306], [70, 170], [300, 96], [520, 170], [492, 306]],
    exitVel: { x: -140, y: 260 },
  },
  {
    id: 'maluku', name: 'Maluku Ramp', mouth: { x: 482, y: 306, r: 30 },
    points: 500, color: '#a55eea',
    path: [[482, 306], [530, 170], [300, 96], [80, 170], [108, 306]],
    exitVel: { x: 140, y: 260 },
  },
];

// Drop targets: knock all three down for multiball.
export const TARGETS = [
  { id: 't1', x: 252, y: 520, w: 30, h: 14, points: 150 },
  { id: 't2', x: 300, y: 520, w: 30, h: 14, points: 150 },
  { id: 't3', x: 348, y: 520, w: 30, h: 14, points: 150 },
];

// Plunger: the ball rests here; hold to charge, release to launch.
export const PLUNGER = { x: 578, y: 716, restY: 716, topY: 150 };
export const SKILL_ZONE = { min: 68, max: 86 }; // charge % that earns SKILL SHOT
export const SKILL_POINTS = 1000;

// Rules and tuning.
export const RULES = {
  ballsPerGame: 3,
  ballSaveSeconds: 12,
  jackpotPoints: 2500,
  jackpotSeconds: 15,
  spiceBonusPerLetter: 250,
  multiplierMax: 5,
  targetResetPoints: 300,
};
