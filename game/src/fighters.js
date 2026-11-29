// One fighter: its body, its state machine and its moves. A fighter stands on the ground at
// (x, y), y being its feet; it faces its opponent, walks, jumps, blocks, and throws a jab, a
// kick or a special. Attacks run on startup, active and recovery timers, and connect once,
// on the first active frame that overlaps the other fighter.

import { BLOCK, FIELD, METER, PHYSICS } from './config.js';
import { ATTACK_JAB, ATTACK_KICK, ATTACK_SPECIAL } from './input.js';

export function createFighter(def, x, facing) {
  return {
    def,
    x,
    y: FIELD.groundY,
    vx: 0,
    vy: 0,
    facing,
    state: 'idle',
    stateT: 0,
    hp: 100,
    meter: 0,
    wins: 0,
    onGround: true,
    attack: null,
    attackHitDone: false,
    specialLaunched: false,
    walkPhase: 0,
    flash: 0,
  };
}

/** The fighter's body box, for hit tests: { x, y, w, h } with y at the top. */
export function bodyBox(f) {
  const crouch = f.state === 'block' || f.state === 'blockstun';
  const h = crouch ? f.def.height * 0.72 : f.def.height;
  return { x: f.x, y: f.y - h, w: f.def.width, h };
}

/** The reach box of an attack in its active frames, or null when it cannot hit. */
export function attackBox(f) {
  if (!f.attack || f.state !== f.attack) return null;
  const move = f.attack === 'special' ? f.def.special : f.def[f.attack];
  const elapsed = f.stateT;
  if (elapsed < move.startup || elapsed > move.startup + move.active) return null;
  if (f.attack === 'special') return null;
  const reach = move.range;
  const x = f.facing === 1 ? f.x + f.def.width : f.x - reach;
  return { x, y: f.y - f.def.height * 0.78, w: reach, h: f.def.height * 0.55 };
}

function boxesOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function startAttack(f, name) {
  const move = name === 'special' ? f.def.special : f.def[name];
  if (name === 'special' && f.meter < move.cost) return false;
  if (name === 'special') f.meter -= move.cost;
  f.attack = name;
  f.state = name;
  f.stateT = 0;
  f.attackHitDone = false;
  f.specialLaunched = false;
  f.vx = 0;
  return true;
}

function totalTime(f) {
  const move = f.attack === 'special' ? f.def.special : f.def[f.attack];
  return move.startup + move.active + move.recovery;
}

function isBusy(f) {
  return f.state === 'jab' || f.state === 'kick' || f.state === 'special' || f.state === 'hit' || f.state === 'blockstun' || f.state === 'ko' || f.state === 'win';
}

/**
 * Advance one fighter a fixed step. `input` is its player input; `foe` is the other fighter;
 * `fx` carries the world's effects: hit(attacker, defender, move, blocked) and
 * launchSpecial(attacker). Returns nothing; the world reads the fighters afterwards.
 */
export function updateFighter(f, dt, input, foe, fx) {
  f.stateT += dt;
  if (f.flash > 0) f.flash -= dt;

  // Face the opponent whenever free to turn.
  if (!isBusy(f) && foe) f.facing = foe.x + foe.def.width / 2 >= f.x + f.def.width / 2 ? 1 : -1;

  if (f.state === 'ko' || f.state === 'win') {
    f.vx = 0;
    applyPhysics(f, dt);
    return;
  }

  if (f.state === 'hit' || f.state === 'blockstun') {
    const stun = f.state === 'hit' ? 0.32 : BLOCK.stun;
    if (f.stateT >= stun) {
      f.state = 'idle';
      f.stateT = 0;
    }
    applyPhysics(f, dt);
    return;
  }

  if (f.attack) {
    const move = f.attack === 'special' ? f.def.special : f.def[f.attack];
    // A special lets its projectile fly on the first active frame.
    if (f.attack === 'special' && !f.specialLaunched && f.stateT >= move.startup) {
      f.specialLaunched = true;
      fx.launchSpecial(f);
    }
    // A strike connects once, on its first overlapping active frame.
    if (f.attack !== 'special' && !f.attackHitDone) {
      const box = attackBox(f);
      if (box && foe && foe.state !== 'ko' && boxesOverlap(box, bodyBox(foe))) {
        f.attackHitDone = true;
        const blocked = (foe.state === 'block' || foe.state === 'blockstun') && foe.facing === -f.facing;
        fx.hit(f, foe, move, blocked);
      }
    }
    // The hit may have ended the round (and cleared this attack): stop here.
    if (!f.attack) {
      applyPhysics(f, dt);
      return;
    }
    if (f.stateT >= totalTime(f)) {
      f.attack = null;
      f.state = 'idle';
      f.stateT = 0;
    }
    applyPhysics(f, dt);
    return;
  }

  // Free: walk, jump, block, or start an attack.
  const dir = input.direction();
  const blocking = input.held.block && f.onGround;
  if (blocking) {
    f.state = 'block';
    f.vx = 0;
  } else if (dir !== 0) {
    f.state = f.onGround ? 'walk' : 'jump';
    f.vx = dir * f.def.speed;
    f.walkPhase += dt * 11;
  } else {
    f.state = f.onGround ? 'idle' : 'jump';
    f.vx = 0;
  }
  if (input.held.jump && f.onGround && !blocking) {
    f.vy = f.def.jumpVel;
    f.onGround = false;
    f.state = 'jump';
  }
  const attacks = input.takeAttacks();
  if (attacks & ATTACK_JAB) startAttack(f, 'jab');
  else if (attacks & ATTACK_KICK) startAttack(f, 'kick');
  else if (attacks & ATTACK_SPECIAL) startAttack(f, 'special');

  applyPhysics(f, dt);
}

function applyPhysics(f, dt) {
  f.vy += PHYSICS.gravity * dt;
  f.x += f.vx * dt;
  f.y += f.vy * dt;
  // The stage walls and the floor.
  if (f.x < 36) f.x = 36;
  if (f.x > FIELD.width - 36 - f.def.width) f.x = FIELD.width - 36 - f.def.width;
  if (f.y >= FIELD.groundY) {
    f.y = FIELD.groundY;
    f.vy = 0;
    f.onGround = true;
    if (f.state === 'jump') {
      f.state = 'idle';
      f.stateT = 0;
    }
  } else {
    f.onGround = false;
  }
  // The fighters never pass through each other: push apart, gently.
  // (The world resolves this after both fighters move; see world.js.)
}

/** Shove two overlapping fighters apart so they never stand inside each other. */
export function separate(a, b) {
  const aBox = bodyBox(a);
  const bBox = bodyBox(b);
  if (!boxesOverlap(aBox, bBox)) return;
  const aCentre = aBox.x + aBox.w / 2;
  const bCentre = bBox.x + bBox.w / 2;
  const overlap = (aBox.w + bBox.w) / 2 - Math.abs(bCentre - aCentre);
  if (overlap <= 0) return;
  const push = overlap / 2 + 1;
  if (aCentre <= bCentre) {
    a.x = Math.max(36, a.x - push);
    b.x = Math.min(FIELD.width - 36 - b.def.width, b.x + push);
  } else {
    a.x = Math.min(FIELD.width - 36 - a.def.width, a.x + push);
    b.x = Math.max(36, b.x - push);
  }
}
