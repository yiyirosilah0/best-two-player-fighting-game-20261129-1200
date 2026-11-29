// Every tuning number, colour and fighter definition in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends on
// the screen size. Two fighters, one screen, best of three rounds.

export const FIELD = { width: 1280, height: 720, groundY: 620 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Seconds on the round clock, and the rounds a fighter must win to take the match. */
export const ROUND_TIME = 60;
export const ROUNDS_TO_WIN = 2;

/** Physics shared by both fighters. */
export const PHYSICS = { gravity: 2500, walkFriction: 2200 };

/** Chip damage a blocked hit still deals, and the stun a block leaves behind. */
export const BLOCK = { chip: 1, stun: 0.28 };

/** Meter: 0 to 100. A special costs 50. Landing, taking and blocking hits all build it. */
export const METER = { max: 100, specialCost: 50, onDeal: 8, onTake: 5, onBlock: 3 };

/** Hitstop (seconds the whole fight freezes) and shake (pixels) per hit weight. */
export const HITSTOP = { light: 0.05, heavy: 0.09, ko: 0.16 };
export const SHAKE = { light: 4, heavy: 8, ko: 14 };

/** A move: how long before it can hit, how long it stays out, how long it takes to recover,
 *  how far it reaches, how much it hurts, how far it shoves, and how long the fight freezes. */
export const MOVES = {
  jab: { startup: 0.08, active: 0.08, recovery: 0.14, range: 82, damage: 5, knock: 140, hitstop: HITSTOP.light, shake: SHAKE.light },
  kick: { startup: 0.14, active: 0.1, recovery: 0.22, range: 116, damage: 9, knock: 280, hitstop: HITSTOP.heavy, shake: SHAKE.heavy },
};

/** Bayu, the wind monk: fast on his feet, quick hands, a wind wave for his special. */
export const BAYU = {
  id: 'bayu',
  name: 'BAYU',
  title: 'Wind Monk',
  speed: 360,
  jumpVel: -1010,
  width: 62,
  height: 148,
  jab: { ...MOVES.jab, damage: 5 },
  kick: { ...MOVES.kick, damage: 9 },
  special: { startup: 0.18, active: 0.06, recovery: 0.3, damage: 12, knock: 220, hitstop: HITSTOP.heavy, shake: SHAKE.heavy, cost: METER.specialCost, speed: 660, kind: 'gale' },
  colors: { main: '#2dd4bf', dark: '#0f766e', light: '#99f6e4', accent: '#fbbf24', skin: '#f2c89b', pants: '#134e4a' },
};

/** Kala, the stone brawler: slow, heavy, armoured fists, a ground shockwave for his special. */
export const KALA = {
  id: 'kala',
  name: 'KALA',
  title: 'Stone Brawler',
  speed: 260,
  jumpVel: -880,
  width: 74,
  height: 156,
  jab: { ...MOVES.jab, range: 88, damage: 7, knock: 190 },
  kick: { ...MOVES.kick, range: 122, damage: 12, knock: 340 },
  special: { startup: 0.22, active: 0.06, recovery: 0.34, damage: 14, knock: 300, hitstop: HITSTOP.heavy, shake: SHAKE.heavy, cost: METER.specialCost, speed: 500, kind: 'quake' },
  colors: { main: '#f97316', dark: '#7c2d12', light: '#fdba74', accent: '#fde68a', skin: '#d9a06b', pants: '#431407' },
};

export const FIGHTERS = [BAYU, KALA];

/** Seconds of intro before "FIGHT!", and of the round-end and match-end banners. */
export const TIMING = { intro: 1.4, roundEnd: 2.4, matchEnd: 999 };

export const PALETTE = {
  skyTop: '#160f2e',
  skyMid: '#4c1d4f',
  skyLow: '#b83a4b',
  horizon: '#ff8a4c',
  sun: '#ffd166',
  buildingFar: '#241a3d',
  buildingNear: '#1a1230',
  windowLit: '#ffd166',
  windowDark: '#2c2350',
  roof: '#221a33',
  roofEdge: '#3d2f5c',
  puddle: '#5b4a8a',
  rain: 'rgba(180, 200, 255, 0.35)',
  text: '#f8f4e8',
  muted: '#b9aecf',
  hpBack: '#2a2138',
  hpLow: '#ef4444',
  hpMid: '#f59e0b',
  hpHigh: '#a3e635',
  meter: '#38bdf8',
  timer: '#f8f4e8',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const DISPLAY_FONT = '"Arial Black", "Segoe UI", system-ui, sans-serif';
