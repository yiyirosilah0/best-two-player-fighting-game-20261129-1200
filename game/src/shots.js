// The screenshot scenes behind ?shot=fight|title|special|ko. Each one plays the real rules
// forward from a fresh match with the autopilot driving both fighters, so the frame is what
// a real game looks like and the same seed always gives the same frame.

import { FIELD, STEP } from './config.js';
import { ATTACK_SPECIAL } from './input.js';
import { PHASE_MATCH_END, PHASE_ROUND_END, resetMatch, stepWorld } from './world.js';
import { SCREEN_MATCH_END, SCREEN_PLAY, SCREEN_ROUND_END, SCREEN_TITLE } from './render.js';

/** Step the world forward `seconds` of fight time with the autopilot on both sides. */
function simulate(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    stepWorld(world, STEP, null, null);
    if (world.phase === PHASE_ROUND_END || world.phase === PHASE_MATCH_END) break;
  }
}

function eitherAttacking(world) {
  return world.fighters.some((f) => f.attack !== null);
}

/** A fake input that stands still and throws one attack on its first step, then nothing. */
function stillInput(attackOnce) {
  let attacks = attackOnce;
  return {
    held: { left: false, right: false, jump: false, block: false },
    direction() {
      return 0;
    },
    takeAttacks() {
      const taken = attacks;
      attacks = 0;
      return taken;
    },
  };
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * fight: mid-exchange, an attack out and health already chipped.
 * title: the title screen over the two fighters on their marks.
 * special: both specials in the air at once, about to meet.
 * ko: the round just ended by K.O., the winner standing over the loser.
 */
export function stageShot(name, world) {
  resetMatch(world);
  if (name === 'title') {
    return { screen: SCREEN_TITLE };
  }
  if (name === 'special') {
    simulate(world, 9);
    // Stage the duel at zoning range, both meters full, then have both fighters throw
    // their special on the same beat and let the waves fly at each other.
    const [a, b] = world.fighters;
    a.x = 300;
    b.x = FIELD.width - 300 - b.def.width;
    a.y = FIELD.groundY;
    b.y = FIELD.groundY;
    for (const f of [a, b]) {
      f.vx = 0;
      f.vy = 0;
      f.attack = null;
      f.state = 'idle';
      f.stateT = 0;
      f.meter = 100;
    }
    a.facing = 1;
    b.facing = -1;
    const inA = stillInput(ATTACK_SPECIAL);
    const inB = stillInput(ATTACK_SPECIAL);
    for (let waited = 0; waited < 8; waited += STEP) {
      stepWorld(world, STEP, [inA, inB], null);
      if (world.projectiles.length >= 2) break;
      if (world.phase === PHASE_ROUND_END || world.phase === PHASE_MATCH_END) break;
    }
    // Let the waves travel a beat so they hang mid-screen, then freeze the frame.
    for (let i = 0; i < 15; i += 1) stepWorld(world, STEP, [stillInput(0), stillInput(0)], null);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'ko') {
    simulate(world, 4);
    // Stage the finish: the loser is one good hit from falling.
    const loser = world.fighters[1];
    loser.hp = 22;
    for (let waited = 0; waited < 25; waited += STEP) {
      stepWorld(world, STEP, null, null);
      if (world.phase === PHASE_ROUND_END || world.phase === PHASE_MATCH_END) break;
    }
    return { screen: world.phase === PHASE_MATCH_END ? SCREEN_MATCH_END : SCREEN_ROUND_END };
  }
  // fight (the cover): trade blows until an attack is out and both bars show damage.
  simulate(world, 5.5);
  for (let waited = 0; waited < 6 && !eitherAttacking(world); waited += STEP) {
    stepWorld(world, STEP, null, null);
    if (world.phase === PHASE_ROUND_END || world.phase === PHASE_MATCH_END) break;
  }
  return { screen: SCREEN_PLAY };
}
