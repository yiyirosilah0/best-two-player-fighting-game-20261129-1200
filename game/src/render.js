// The renderer: everything the game shows is drawn on one canvas, in code. A dusk rooftop
// in the rain, two fighters drawn as vector figures with a pose per state, health bars and
// meters, hit sparks, and the banners for each screen. The logical playfield is 1280x720
// and the renderer scales it to the window.

import { DISPLAY_FONT, FIELD, FONT, PALETTE } from './config.js';
import { createRandom } from './random.js';
import { PHASE_FIGHT, PHASE_INTRO, PHASE_MATCH_END, PHASE_ROUND_END } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_ROUND_END = 'roundEnd';
export const SCREEN_MATCH_END = 'matchEnd';

/** The skyline, signs and rain, built once from a fixed seed so the arena never changes. */
function buildScenery() {
  const random = createRandom(20261129);
  const far = [];
  const near = [];
  let x = -40;
  while (x < FIELD.width + 40) {
    const w = 60 + random() * 90;
    const h = 120 + random() * 220;
    far.push({ x, w, h, windows: Array.from({ length: Math.floor(w / 22) }, () => random() < 0.4) });
    x += w + 8 + random() * 30;
  }
  x = -60;
  while (x < FIELD.width + 60) {
    const w = 90 + random() * 130;
    const h = 60 + random() * 150;
    near.push({ x, w, h, windows: Array.from({ length: Math.floor(w / 26) }, () => random() * 0.5) });
    x += w + 14 + random() * 40;
  }
  const signs = [
    { x: 90, y: 300, w: 150, h: 44, text: 'MONSOON', color: '#22d3ee' },
    { x: 1010, y: 268, w: 130, h: 44, text: 'BAR 24H', color: '#f472b6' },
    { x: 560, y: 330, w: 120, h: 36, text: 'FIST', color: '#fbbf24' },
  ];
  const rain = Array.from({ length: 130 }, () => ({
    x: random() * FIELD.width,
    y: random() * FIELD.height,
    len: 14 + random() * 16,
    speed: 700 + random() * 300,
  }));
  const puddles = [
    { x: 210, y: 652, w: 150, h: 10 },
    { x: 700, y: 660, w: 190, h: 9 },
    { x: 1050, y: 650, w: 130, h: 10 },
  ];
  return { far, near, signs, rain, puddles };
}

function limb(ctx, x1, y1, x2, y2, width, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

/**
 * Draw one fighter, facing right in local space (the caller mirrors for facing -1).
 * The pose follows the fighter's state and its time in that state, so a jab extends, a
 * block covers, a hit reels and a K.O. lies flat.
 */
function drawFighterFigure(ctx, f, time) {
  const c = f.def.colors;
  const h = f.def.height;
  const w = f.def.width;
  const bob = f.state === 'idle' ? Math.sin(time * 2.2 + f.x) * 2 : 0;
  // A hit flashes the fighter white; a fallen fighter stays in its own colours.
  const flash = f.flash > 0 && f.state !== 'ko';
  const main = flash ? '#ffffff' : c.main;
  const dark = flash ? '#ffffff' : c.dark;
  const skin = flash ? '#ffffff' : c.skin;
  const pants = flash ? '#ffffff' : c.pants;

  ctx.save();
  ctx.translate(f.x + w / 2, f.y);
  if (f.facing === -1) ctx.scale(-1, 1);
  ctx.translate(-w / 2, 0);

  // K.O.: lying flat on the roof, one arm across the chest, stars circling.
  if (f.state === 'ko') {
    ctx.fillStyle = pants;
    ctx.beginPath();
    ctx.roundRect(-8, -26, w + 46, 24, 10);
    ctx.fill();
    ctx.fillStyle = main;
    ctx.beginPath();
    ctx.roundRect(6, -52, w - 8, 30, 10);
    ctx.fill();
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(w + 46, -38, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c.accent;
    for (let i = 0; i < 3; i += 1) {
      const a = time * 2 + (i * Math.PI * 2) / 3;
      const sx = w + 46 + Math.cos(a) * 26;
      const sy = -38 + Math.sin(a) * 12 - 16;
      ctx.beginPath();
      ctx.arc(sx, sy, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  const hipY = -h * 0.52 + bob;
  const shoulderY = -h * 0.86 + bob;
  const headY = -h * 0.94 + bob;
  const crouch = f.state === 'block' || f.state === 'blockstun' ? 10 : 0;
  const lean = f.state === 'hit' ? -0.22 : f.state === 'walk' ? 0.08 : f.state === 'special' ? 0.16 : 0;

  // Legs: walk cycle, jump tuck, or a kick extended.
  const walkSwing = f.state === 'walk' ? Math.sin(f.walkPhase) * 16 : 0;
  const jumpTuck = f.state === 'jump' ? 18 : 0;
  ctx.save();
  ctx.translate(w / 2, hipY + crouch);
  ctx.rotate(lean);
  ctx.translate(-w / 2, -(hipY + crouch));
  if (f.state === 'kick') {
    const ext = attackProgress(f);
    const kickX = w * 0.5 + ext * 62;
    const kickY = hipY + 26 - ext * 26;
    limb(ctx, w * 0.42, hipY, w * 0.3, -6, 11, pants);
    limb(ctx, w * 0.42, hipY, kickX, kickY, 12, pants);
    limb(ctx, kickX, kickY, kickX + 16, kickY - 4, 9, skin);
  } else {
    limb(ctx, w * 0.42, hipY, w * 0.42 - 12 + walkSwing, -4, 11, pants);
    limb(ctx, w * 0.58, hipY, w * 0.58 + 12 - walkSwing + jumpTuck * 0.4, -4 - jumpTuck, 11, pants);
  }

  // Torso: a sash across the chest, and a belt.
  ctx.fillStyle = main;
  ctx.beginPath();
  ctx.roundRect(w * 0.28, shoulderY, w * 0.44, hipY - shoulderY + 6, 9);
  ctx.fill();
  ctx.fillStyle = c.accent;
  ctx.fillRect(w * 0.28, shoulderY + 14, w * 0.44, 5);
  ctx.fillStyle = dark;
  ctx.fillRect(w * 0.28, hipY - 2, w * 0.44, 8);

  // Head: skin, hair or headband, and the fighter's mark.
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(w * 0.52, headY, 15, 0, Math.PI * 2);
  ctx.fill();
  if (f.def.id === 'bayu') {
    ctx.fillStyle = c.accent;
    ctx.fillRect(w * 0.52 - 15, headY - 12, 30, 6);
    const wave = Math.sin(time * 5) * 4;
    limb(ctx, w * 0.52 - 14, headY - 8, w * 0.52 - 30, headY - 2 + wave, 5, c.accent);
  } else {
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.arc(w * 0.52, headY - 4, 14, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c.main;
    ctx.beginPath();
    ctx.arc(w * 0.52 + 8, headY - 18, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#1c1917';
  ctx.beginPath();
  ctx.arc(w * 0.52 + 7, headY - 2, 2.2, 0, Math.PI * 2);
  ctx.fill();

  // Arms: the pose of the moment.
  const shoulderX = w * 0.5;
  const shoulderY2 = shoulderY + 8;
  if (f.state === 'jab') {
    const ext = attackProgress(f);
    limb(ctx, shoulderX, shoulderY2, shoulderX + 6, shoulderY2 + 26, 10, skin);
    limb(ctx, shoulderX, shoulderY2, shoulderX + 20 + ext * 52, shoulderY2 + 2 - ext * 6, 10, skin);
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.arc(shoulderX + 20 + ext * 52, shoulderY2 + 2 - ext * 6, 7, 0, Math.PI * 2);
    ctx.fill();
  } else if (f.state === 'special') {
    const ext = attackProgress(f);
    limb(ctx, shoulderX, shoulderY2, shoulderX + 26 + ext * 34, shoulderY2 - 6, 10, skin);
    limb(ctx, shoulderX, shoulderY2, shoulderX + 22 + ext * 30, shoulderY2 + 16, 10, skin);
    ctx.fillStyle = c.accent;
    ctx.beginPath();
    ctx.arc(shoulderX + 30 + ext * 34, shoulderY2 - 6, 6 + ext * 5, 0, Math.PI * 2);
    ctx.fill();
  } else if (f.state === 'block' || f.state === 'blockstun') {
    const shake = f.state === 'blockstun' ? Math.sin(time * 40) * 2 : 0;
    limb(ctx, shoulderX, shoulderY2, shoulderX + 30 + shake, shoulderY2 + 8, 10, skin);
    limb(ctx, shoulderX, shoulderY2, shoulderX + 28 - shake, shoulderY2 + 26, 10, skin);
  } else if (f.state === 'hit') {
    limb(ctx, shoulderX, shoulderY2, shoulderX - 12, shoulderY2 - 22, 10, skin);
    limb(ctx, shoulderX, shoulderY2, shoulderX + 4, shoulderY2 - 26, 10, skin);
  } else if (f.state === 'win') {
    const wave = Math.sin(time * 6) * 6;
    limb(ctx, shoulderX, shoulderY2, shoulderX + 26, shoulderY2 - 34 + wave, 10, skin);
    limb(ctx, shoulderX, shoulderY2, shoulderX + 10, shoulderY2 + 26, 10, skin);
  } else if (f.state === 'jump') {
    limb(ctx, shoulderX, shoulderY2, shoulderX + 20, shoulderY2 - 20, 10, skin);
    limb(ctx, shoulderX, shoulderY2, shoulderX + 16, shoulderY2 + 24, 10, skin);
  } else {
    const swing = f.state === 'walk' ? Math.sin(f.walkPhase) * 8 : Math.sin(time * 2.2) * 2;
    limb(ctx, shoulderX, shoulderY2, shoulderX + 12 + swing, shoulderY2 + 26, 10, skin);
    limb(ctx, shoulderX, shoulderY2, shoulderX + 14 - swing, shoulderY2 + 26, 10, skin);
  }
  ctx.restore();
  ctx.restore();
}

/** 0 to 1 across an attack's startup and active frames: how far the limb is out. */
function attackProgress(f) {
  const move = f.attack === 'special' ? f.def.special : f.def[f.attack];
  if (!move) return 0;
  const t = Math.min(1, f.stateT / (move.startup + move.active));
  return t < 0.5 ? t * 2 * 0.6 : 0.6 + (t - 0.5) * 2 * 0.4;
}

function drawSky(ctx, world, scenery) {
  const g = ctx.createLinearGradient(0, 0, 0, FIELD.groundY);
  g.addColorStop(0, PALETTE.skyTop);
  g.addColorStop(0.55, PALETTE.skyMid);
  g.addColorStop(0.85, PALETTE.skyLow);
  g.addColorStop(1, PALETTE.horizon);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, FIELD.width, FIELD.groundY + 2);
  // Low sun, half sunk behind the skyline.
  ctx.fillStyle = PALETTE.sun;
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  ctx.arc(640, 560, 64, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.25;
  ctx.beginPath();
  ctx.arc(640, 560, 96, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  // Far skyline, then near, each window lit or dark.
  for (const layer of [scenery.far, scenery.near]) {
    const color = layer === scenery.far ? PALETTE.buildingFar : PALETTE.buildingNear;
    for (const b of layer) {
      ctx.fillStyle = color;
      ctx.fillRect(b.x, FIELD.groundY - b.h, b.w, b.h);
      b.windows.forEach((lit, i) => {
        if (!lit) return;
        ctx.fillStyle = PALETTE.windowLit;
        ctx.globalAlpha = 0.75;
        ctx.fillRect(b.x + 8 + i * 26, FIELD.groundY - b.h + 14 + ((i * 37) % Math.max(20, b.h - 40)), 10, 12);
        ctx.globalAlpha = 1;
      });
    }
  }
  // Neon signs glow on the near buildings.
  for (const s of scenery.signs) {
    ctx.save();
    ctx.shadowColor = s.color;
    ctx.shadowBlur = 18;
    ctx.fillStyle = s.color;
    ctx.globalAlpha = 0.9;
    ctx.font = `bold 22px ${DISPLAY_FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(s.text, s.x + s.w / 2, s.y + 30);
    ctx.restore();
  }
  // Lightning washes the whole sky white for a blink.
  if (world.flash > 0) {
    ctx.fillStyle = `rgba(230, 235, 255, ${Math.min(0.55, world.flash * 3)})`;
    ctx.fillRect(0, 0, FIELD.width, FIELD.groundY);
  }
}

function drawRoof(ctx, world, scenery) {
  ctx.fillStyle = PALETTE.roof;
  ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
  ctx.fillStyle = PALETTE.roofEdge;
  ctx.fillRect(0, FIELD.groundY, FIELD.width, 6);
  // Puddles catch the neon.
  for (const p of scenery.puddles) {
    ctx.fillStyle = PALETTE.puddle;
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.w / 2, p.h / 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  // Roof furniture: an AC unit and an antenna, out of the fighters' way.
  ctx.fillStyle = '#2e2447';
  ctx.fillRect(60, FIELD.groundY - 44, 70, 44);
  ctx.fillStyle = '#3d2f5c';
  ctx.fillRect(1140, FIELD.groundY - 60, 46, 60);
  ctx.strokeStyle = '#3d2f5c';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(1163, FIELD.groundY - 60);
  ctx.lineTo(1163, FIELD.groundY - 130);
  ctx.stroke();
  ctx.fillStyle = '#f472b6';
  ctx.beginPath();
  ctx.arc(1163, FIELD.groundY - 132, 5, 0, Math.PI * 2);
  ctx.fill();
  // Rain streaks, falling and wrapping.
  ctx.strokeStyle = PALETTE.rain;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (const drop of scenery.rain) {
    const y = ((drop.y + world.time * drop.speed) % (FIELD.height + 40)) - 20;
    ctx.moveTo(drop.x, y);
    ctx.lineTo(drop.x - 3, y + drop.len);
  }
  ctx.stroke();
}

function drawHealthBar(ctx, x, y, w, hp, ghost, mirror, name, wins, meter, color) {
  ctx.fillStyle = PALETTE.hpBack;
  ctx.beginPath();
  ctx.roundRect(x, y, w, 26, 6);
  ctx.fill();
  const frac = Math.max(0, hp / 100);
  const ghostFrac = Math.max(0, ghost / 100);
  const fillX = mirror ? x + w * (1 - ghostFrac) : x;
  ctx.fillStyle = '#fca5a5';
  ctx.beginPath();
  ctx.roundRect(fillX, y + 3, w * ghostFrac, 20, 4);
  ctx.fill();
  const fillX2 = mirror ? x + w * (1 - frac) : x;
  ctx.fillStyle = frac > 0.5 ? PALETTE.hpHigh : frac > 0.25 ? PALETTE.hpMid : PALETTE.hpLow;
  ctx.beginPath();
  ctx.roundRect(fillX2, y + 3, w * frac, 20, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(248, 244, 232, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, 26, 6);
  ctx.stroke();
  // Name and round pips above the bar.
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 17px ${DISPLAY_FONT}`;
  ctx.textAlign = mirror ? 'right' : 'left';
  ctx.fillText(name, mirror ? x + w : x, y - 8);
  for (let i = 0; i < 2; i += 1) {
    const px = mirror ? x + w - 14 - i * 22 : x + 14 + i * 22;
    ctx.fillStyle = i < wins ? color : 'rgba(248, 244, 232, 0.25)';
    ctx.beginPath();
    ctx.arc(px, y - 13, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Super meter under the bar; it glows once a special is affordable.
  ctx.fillStyle = PALETTE.hpBack;
  ctx.beginPath();
  ctx.roundRect(x, y + 32, w, 10, 5);
  ctx.fill();
  const mFrac = Math.max(0, meter / 100);
  const mX = mirror ? x + w * (1 - mFrac) : x;
  ctx.fillStyle = meter >= 50 ? '#7dd3fc' : PALETTE.meter;
  ctx.beginPath();
  ctx.roundRect(mX, y + 34, w * mFrac, 6, 3);
  ctx.fill();
  if (meter >= 50) {
    ctx.fillStyle = '#e0f2fe';
    ctx.font = `bold 11px ${FONT}`;
    ctx.textAlign = mirror ? 'right' : 'left';
    ctx.fillText('SPECIAL READY', mirror ? x + w : x, y + 58);
  }
}

function drawHud(ctx, world, ghosts) {
  const [a, b] = world.fighters;
  drawHealthBar(ctx, 28, 24, 500, a.hp, ghosts[0], false, `${a.def.name} · ${a.def.title}`, a.wins, a.meter, a.def.colors.main);
  drawHealthBar(ctx, FIELD.width - 528, 24, 500, b.hp, ghosts[1], true, `${b.def.name} · ${b.def.title}`, b.wins, b.meter, b.def.colors.main);
  // The round clock.
  const urgent = world.timer <= 10 && world.phase === PHASE_FIGHT;
  ctx.fillStyle = urgent ? '#ef4444' : PALETTE.timer;
  ctx.beginPath();
  ctx.arc(FIELD.width / 2, 52, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#140e24';
  ctx.font = `bold ${world.timer >= 100 ? 26 : 32}px ${DISPLAY_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(Math.ceil(world.timer)), FIELD.width / 2, 54);
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillText(`ROUND ${world.round}`, FIELD.width / 2, 104);
}

function drawProjectiles(ctx, world) {
  for (const p of world.projectiles) {
    ctx.save();
    ctx.translate(p.x, p.y);
    if (p.kind === 'gale') {
      ctx.rotate(p.dir === 1 ? 0 : Math.PI);
      const g = ctx.createLinearGradient(-30, 0, 30, 0);
      g.addColorStop(0, 'rgba(45, 212, 191, 0)');
      g.addColorStop(1, '#5eead4');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-30, -16);
      ctx.lineTo(26, -22);
      ctx.lineTo(34, 0);
      ctx.lineTo(26, 22);
      ctx.lineTo(-30, 16);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(14, 0, 5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#fb923c';
      ctx.beginPath();
      ctx.ellipse(0, 0, 30, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.ellipse(0, -4, 18, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(249, 115, 22, 0.5)';
      ctx.beginPath();
      ctx.ellipse(-8, 10, 22, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawParticles(ctx, world) {
  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.font = `bold 22px ${DISPLAY_FONT}`;
  ctx.textAlign = 'center';
  for (const f of world.floats) {
    ctx.globalAlpha = Math.max(0, 1 - f.t / f.life);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

function banner(ctx, text, sub, color, scale) {
  ctx.save();
  ctx.translate(FIELD.width / 2, 300);
  ctx.scale(scale, scale);
  ctx.textAlign = 'center';
  ctx.shadowColor = color;
  ctx.shadowBlur = 30;
  ctx.fillStyle = color;
  ctx.font = `92px ${DISPLAY_FONT}`;
  ctx.fillText(text, 0, 0);
  ctx.shadowBlur = 0;
  if (sub) {
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 24px ${FONT}`;
    ctx.fillText(sub, 0, 46);
  }
  ctx.restore();
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(20, 14, 36, 0.45)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.save();
  ctx.shadowColor = '#22d3ee';
  ctx.shadowBlur = 34;
  ctx.fillStyle = '#f8f4e8';
  ctx.font = `96px ${DISPLAY_FONT}`;
  ctx.fillText('MONSOON', FIELD.width / 2, 190);
  ctx.shadowColor = '#f97316';
  ctx.fillStyle = '#fdba74';
  ctx.fillText('FIST', FIELD.width / 2, 286);
  ctx.restore();
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 21px ${FONT}`;
  ctx.fillText('Two fighters. One rooftop. First to two rounds takes the storm.', FIELD.width / 2, 330);
  const blink = 0.55 + 0.45 * Math.sin(world.time * 3);
  ctx.globalAlpha = blink;
  ctx.fillStyle = '#fde047';
  ctx.font = `bold 26px ${DISPLAY_FONT}`;
  ctx.fillText('PRESS ENTER OR CLICK TO START', FIELD.width / 2, 396);
  ctx.globalAlpha = 1;
  // Controls, two columns under the fighters.
  ctx.font = `15px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.textAlign = 'left';
  const left = [
    'BAYU · Wind Monk — fast hands, wind wave',
    'Move A / D · Jump W · Block S (hold)',
    'Jab F · Kick G · Special H (50 meter)',
  ];
  const right = [
    'KALA · Stone Brawler — heavy fists, shockwave',
    'Move ← / → · Jump ↑ · Block ↓ (hold)',
    'Jab , · Kick . · Special / (50 meter)',
  ];
  left.forEach((line, i) => ctx.fillText(line, 180, 646 + i * 24));
  right.forEach((line, i) => ctx.fillText(line, 700, 646 + i * 24));
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `14px ${FONT}`;
  ctx.fillText('P pauses · R rematches after the match · Best of three rounds · 60 seconds a round', FIELD.width / 2, 434);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const scenery = buildScenery();
  const ghosts = [100, 100];
  let view = { scale: 1, ox: 0, oy: 0, w: 0, h: 0 };

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const scale = Math.min(w / FIELD.width, h / FIELD.height);
    view = { scale: scale * dpr, ox: (w - FIELD.width * scale) / 2 * dpr, oy: (h - FIELD.height * scale) / 2 * dpr, w, h };
  }
  resize();
  window.addEventListener('resize', resize);

  return {
    draw(world, screen) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#140e24';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(view.scale, 0, 0, view.scale, view.ox, view.oy);
      // Screen shake: a dying tremor that follows the last heavy hit.
      if (world.shake > 0.2) {
        const s = world.shake;
        ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
      }
      drawSky(ctx, world, scenery);
      drawRoof(ctx, world, scenery);
      // Ghost health bars trail the real ones.
      for (let i = 0; i < 2; i += 1) {
        const hp = world.fighters[i].hp;
        ghosts[i] += (hp - ghosts[i]) * 0.06;
        if (ghosts[i] < hp) ghosts[i] = hp;
      }
      for (const f of world.fighters) drawFighterFigure(ctx, f, world.time);
      drawProjectiles(ctx, world);
      drawParticles(ctx, world);

      if (screen === SCREEN_TITLE) {
        drawTitle(ctx, world);
        return;
      }
      drawHud(ctx, world, ghosts);
      if (screen === SCREEN_PAUSED) {
        ctx.fillStyle = 'rgba(20, 14, 36, 0.6)';
        ctx.fillRect(0, 0, FIELD.width, FIELD.height);
        banner(ctx, 'PAUSED', 'Press P to keep fighting', '#f8f4e8', 0.8);
        return;
      }
      if (world.phase === PHASE_INTRO) {
        const t = world.phaseT;
        if (t < 0.9) banner(ctx, `ROUND ${world.round}`, '', '#f8f4e8', 0.9 + t * 0.1);
        else banner(ctx, 'FIGHT!', '', '#fde047', 1.15);
        return;
      }
      if (world.phase === PHASE_ROUND_END) {
        const winner = world.fighters[world.roundWinner];
        if (world.roundEndKind === 'ko') banner(ctx, 'K.O.!', `${winner.def.name} takes round ${world.round}`, '#ef4444', 1.1);
        else banner(ctx, 'TIME UP', `${winner.def.name} takes round ${world.round}`, '#fbbf24', 0.9);
        return;
      }
      if (world.phase === PHASE_MATCH_END) {
        const winner = world.fighters[world.matchWinner];
        banner(ctx, `${winner.def.name} WINS!`, 'Press R for a rematch', winner.def.colors.main, 1);
      }
    },
  };
}
