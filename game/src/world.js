// The match: two fighters, a clock, rounds, projectiles, hit sparks and the autopilot
// that plays both sides for the screenshot scenes. Phases run intro, fight, round end and
// match end; a round ends by K.O. or by the clock, and the first fighter to two rounds
// takes the match.

import { BLOCK, FIELD, FIGHTERS, HITSTOP, METER, ROUNDS_TO_WIN, ROUND_TIME, SHAKE, STEP, TIMING } from './config.js';
import { bodyBox, createFighter, separate, updateFighter } from './fighters.js';
import { ATTACK_JAB, ATTACK_KICK, ATTACK_SPECIAL } from './input.js';

export const PHASE_INTRO = 'intro';
export const PHASE_FIGHT = 'fight';
export const PHASE_ROUND_END = 'roundEnd';
export const PHASE_MATCH_END = 'matchEnd';

const START_X = [360, FIELD.width - 360 - 74];

export function createWorld(random) {
  const world = {
    random,
    fighters: [createFighter(FIGHTERS[0], START_X[0], 1), createFighter(FIGHTERS[1], START_X[1], -1)],
    phase: PHASE_INTRO,
    phaseT: 0,
    round: 1,
    timer: ROUND_TIME,
    projectiles: [],
    particles: [],
    floats: [],
    hitstop: 0,
    shake: 0,
    time: 0,
    flash: 0,
    flashIn: 5,
    roundWinner: -1,
    roundEndKind: '',
    matchWinner: -1,
    event: '',
  };
  return world;
}

/** Put both fighters back on their marks for a new round, keeping wins and meter. */
export function resetRound(world) {
  const [a, b] = world.fighters;
  const wins = [a.wins, b.wins];
  const meters = [a.meter, b.meter];
  world.fighters = [createFighter(FIGHTERS[0], START_X[0], 1), createFighter(FIGHTERS[1], START_X[1], -1)];
  world.fighters[0].wins = wins[0];
  world.fighters[1].wins = wins[1];
  world.fighters[0].meter = meters[0];
  world.fighters[1].meter = meters[1];
  world.projectiles = [];
  world.floats = [];
  world.timer = ROUND_TIME;
  world.phase = PHASE_INTRO;
  world.phaseT = 0;
  world.roundWinner = -1;
  world.roundEndKind = '';
  world.hitstop = 0;
  world.shake = 0;
}

/** A fresh match: wins and meters back to zero, round one. */
export function resetMatch(world) {
  world.fighters[0].wins = 0;
  world.fighters[1].wins = 0;
  world.fighters[0].meter = 0;
  world.fighters[1].meter = 0;
  world.round = 1;
  world.matchWinner = -1;
  resetRound(world);
}

function spark(world, x, y, color, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const angle = world.random() * Math.PI * 2;
    const v = speed * (0.4 + world.random() * 0.8);
    world.particles.push({ x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - 60, t: 0, life: 0.25 + world.random() * 0.2, color, size: 2 + world.random() * 3 });
  }
}

function floatText(world, x, y, text, color) {
  world.floats.push({ x, y, text, color, t: 0, life: 0.8 });
}

/** Resolve a landed hit: chip on block, damage and stun otherwise, meter for both sides. */
function applyHit(world, attacker, defender, move, blocked, audio) {
  const aIndex = world.fighters[0] === attacker ? 0 : 1;
  const dIndex = 1 - aIndex;
  const box = bodyBox(defender);
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h * 0.4;
  if (blocked) {
    defender.hp = Math.max(0, defender.hp - BLOCK.chip);
    defender.state = 'blockstun';
    defender.stateT = 0;
    defender.vx = attacker.facing * 90;
    attacker.meter = Math.min(METER.max, attacker.meter + METER.onBlock);
    defender.meter = Math.min(METER.max, defender.meter + METER.onBlock);
    spark(world, cx - attacker.facing * box.w * 0.4, cy, '#7dd3fc', 6, 260);
    if (audio) audio.block();
    return;
  }
  defender.hp = Math.max(0, defender.hp - move.damage);
  defender.state = 'hit';
  defender.stateT = 0;
  defender.vx = attacker.facing * move.knock;
  defender.flash = 0.12;
  attacker.meter = Math.min(METER.max, attacker.meter + METER.onDeal);
  defender.meter = Math.min(METER.max, defender.meter + METER.onTake);
  world.hitstop = move.hitstop;
  world.shake = move.shake;
  spark(world, cx, cy, '#fde047', 12, 420);
  spark(world, cx, cy, '#ffffff', 5, 300);
  floatText(world, cx, box.y - 14, `-${move.damage}`, defender.def.colors.light);
  if (audio) {
    if (move.damage >= 9) audio.kick();
    else audio.jab();
  }
  if (defender.hp <= 0) endRound(world, aIndex, 'ko', audio);
}

function endRound(world, winnerIndex, kind, audio) {
  if (world.phase !== PHASE_FIGHT) return;
  const loser = world.fighters[1 - winnerIndex];
  const winner = world.fighters[winnerIndex];
  loser.hp = 0;
  loser.state = 'ko';
  loser.stateT = 0;
  loser.attack = null;
  winner.state = 'win';
  winner.stateT = 0;
  winner.attack = null;
  winner.wins += 1;
  world.roundWinner = winnerIndex;
  world.roundEndKind = kind;
  world.phase = PHASE_ROUND_END;
  world.phaseT = 0;
  world.projectiles = [];
  world.hitstop = kind === 'ko' ? HITSTOP.ko : 0.05;
  world.shake = kind === 'ko' ? SHAKE.ko : 4;
  world.event = kind === 'ko' ? 'ko' : 'time';
  if (audio) {
    if (kind === 'ko') audio.ko();
    else audio.bell();
  }
}

function updateProjectiles(world, dt, audio) {
  const kept = [];
  for (const p of world.projectiles) {
    p.x += p.vx * dt;
    p.t += dt;
    if (p.x < -80 || p.x > FIELD.width + 80 || p.t > 3) continue;
    // Two projectiles that meet cancel each other in a clash of sparks.
    let clashed = false;
    for (const q of world.projectiles) {
      if (q === p || q.owner === p.owner || !q.alive) continue;
      if (Math.abs(q.x - p.x) < 50 && Math.abs(q.y - p.y) < 60) {
        q.alive = false;
        clashed = true;
        spark(world, (p.x + q.x) / 2, (p.y + q.y) / 2, '#a5f3fc', 14, 380);
        if (audio) audio.block();
        break;
      }
    }
    if (clashed) continue;
    const foe = world.fighters[1 - p.owner];
    if (foe.state !== 'ko') {
      const box = bodyBox(foe);
      const pBox = { x: p.x - 22, y: p.y - 18, w: 44, h: 36 };
      if (pBox.x < box.x + box.w && pBox.x + pBox.w > box.x && pBox.y < box.y + box.h && pBox.y + pBox.h > box.y) {
        const blocked = (foe.state === 'block' || foe.state === 'blockstun') && foe.facing === -p.dir;
        applyHit(world, world.fighters[p.owner], foe, p.move, blocked, audio);
        continue;
      }
    }
    p.alive = true;
    kept.push(p);
  }
  world.projectiles = kept.filter((p) => p.alive !== false);
}

function updateParticles(world, dt) {
  for (const p of world.particles) {
    p.t += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 900 * dt;
  }
  world.particles = world.particles.filter((p) => p.t < p.life);
  for (const f of world.floats) {
    f.t += dt;
    f.y -= 46 * dt;
  }
  world.floats = world.floats.filter((f) => f.t < f.life);
}

/**
 * Advance the match one fixed step. `inputs` is [input1, input2] (real players) or null
 * for the autopilot to drive both sides; `audio` may be null (screenshots run silent).
 */
export function stepWorld(world, dt, inputs, audio) {
  world.time += dt;
  // Lightning: a flash every few seconds, fading fast.
  world.flashIn -= dt;
  if (world.flashIn <= 0) {
    world.flash = 0.16;
    world.flashIn = 6 + world.random() * 7;
    if (audio && world.phase === PHASE_FIGHT) audio.ui();
  }
  if (world.flash > 0) world.flash -= dt;

  // Hitstop freezes the fight (but the clock of the world still runs for rain).
  if (world.hitstop > 0) {
    world.hitstop -= dt;
    return;
  }
  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 30);

  if (world.phase === PHASE_INTRO) {
    world.phaseT += dt;
    if (world.phaseT >= TIMING.intro) {
      world.phase = PHASE_FIGHT;
      world.phaseT = 0;
      if (audio) audio.bell();
    }
    return;
  }

  if (world.phase === PHASE_ROUND_END) {
    world.phaseT += dt;
    updateParticles(world, dt);
    for (const f of world.fighters) if (f.flash > 0) f.flash -= dt;
    if (world.phaseT >= TIMING.roundEnd) {
      const winner = world.fighters[world.roundWinner];
      if (winner.wins >= ROUNDS_TO_WIN) {
        world.phase = PHASE_MATCH_END;
        world.phaseT = 0;
        world.matchWinner = world.roundWinner;
        world.event = 'match';
      } else {
        world.round += 1;
        resetRound(world);
      }
    }
    return;
  }

  if (world.phase === PHASE_MATCH_END) {
    updateParticles(world, dt);
    return;
  }

  // PHASE_FIGHT
  world.timer -= dt;
  const [a, b] = world.fighters;
  const fx = {
    hit: (attacker, defender, move, blocked) => applyHit(world, attacker, defender, move, blocked, audio),
    launchSpecial: (fighter) => {
      const move = fighter.def.special;
      const dir = fighter.facing;
      const x = dir === 1 ? fighter.x + fighter.def.width : fighter.x - 46;
      const y = move.kind === 'quake' ? FIELD.groundY - 24 : fighter.y - fighter.def.height * 0.62;
      world.projectiles.push({ x, y, vx: dir * move.speed, dir, owner: world.fighters[0] === fighter ? 0 : 1, move, kind: move.kind, t: 0, alive: true });
      spark(world, x, y, fighter.def.colors.accent, 8, 300);
      if (audio) audio.special();
    },
  };
  const inA = inputs ? inputs[0] : autopilotInput(world, 0);
  const inB = inputs ? inputs[1] : autopilotInput(world, 1);
  updateFighter(a, dt, inA, b, fx);
  updateFighter(b, dt, inB, a, fx);
  // Knockback slides to a stop.
  for (const f of world.fighters) {
    if (f.state === 'hit' || f.state === 'blockstun' || f.state === 'ko') {
      f.vx *= Math.max(0, 1 - 6 * dt);
    }
  }
  separate(a, b);
  updateProjectiles(world, dt, audio);
  updateParticles(world, dt);

  if (world.phase !== PHASE_FIGHT) return; // a KO already ended the round
  if (world.timer <= 0) {
    world.timer = 0;
    const winnerIndex = a.hp === b.hp ? (a.x < b.x ? 0 : 1) : a.hp > b.hp ? 0 : 1;
    endRound(world, winnerIndex, 'time', audio);
  }
}

// ---- The autopilot: a simple, deterministic policy that plays both sides. ----

const pilots = new Map();

function pilotState(world, index) {
  let pilot = pilots.get(world);
  if (!pilot) {
    pilot = [makePilot(), makePilot()];
    pilots.set(world, pilot);
  }
  return pilot[index];
}

function makePilot() {
  return { decideT: 0, dir: 0, block: false, attacks: 0 };
}

/** A fake input object, decided fresh every 0.12–0.3 s, driven by the world's seeded RNG. */
function autopilotInput(world, index) {
  const pilot = pilotState(world, index);
  const me = world.fighters[index];
  const foe = world.fighters[1 - index];
  const random = world.random;
  pilot.decideT -= STEP;
  if (pilot.decideT <= 0) {
    pilot.decideT = 0.12 + random() * 0.18;
    pilot.dir = 0;
    pilot.block = false;
    pilot.attacks = 0;
    if (me.state === 'ko' || me.state === 'win') return pilotAsInput(pilot);
    const gap = Math.abs(foe.x - me.x);
    const foeAttacking = foe.attack !== null;
    const roll = random();
    if (foeAttacking && roll < 0.45) {
      pilot.block = true;
    } else if (gap > 420) {
      pilot.dir = foe.x > me.x ? 1 : -1;
    } else if (gap > 150) {
      // Zoning range: walk in, and throw the special when the meter allows it.
      pilot.dir = foe.x > me.x ? 1 : -1;
      if (me.meter >= METER.specialCost && roll < 0.3) pilot.attacks = ATTACK_SPECIAL;
      else if (roll < 0.08) pilot.attacks = ATTACK_JAB;
    } else if (gap > 95) {
      pilot.dir = foe.x > me.x ? 1 : -1;
      if (roll < 0.3) pilot.attacks = ATTACK_KICK;
      else if (roll < 0.38) pilot.attacks = ATTACK_JAB;
    } else {
      const r = random();
      if (r < 0.42) pilot.attacks = ATTACK_JAB;
      else if (r < 0.68) pilot.attacks = ATTACK_KICK;
      else if (r < 0.8 && me.meter >= METER.specialCost) pilot.attacks = ATTACK_SPECIAL;
      else if (r < 0.86) pilot.block = true;
      else pilot.dir = foe.x > me.x ? -1 : 1;
    }
    if (random() < 0.05) pilot.attacks = ATTACK_JAB;
  }
  return pilotAsInput(pilot);
}

function pilotAsInput(pilot) {
  return {
    held: { left: pilot.dir === -1, right: pilot.dir === 1, jump: false, block: pilot.block },
    direction() {
      return pilot.dir;
    },
    takeAttacks() {
      const taken = pilot.attacks;
      pilot.attacks = 0;
      return taken;
    },
  };
}
