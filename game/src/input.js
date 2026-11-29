// Keyboard and pointer input for two players on one keyboard, plus the mouse.
// Held keys steer and block; attack presses are queued as one-shot bits and taken once by
// the loop, so a press between two frames is never lost and never counted twice.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;

/** The attack buttons: jab, kick and special, as bit flags. */
export const ATTACK_JAB = 1;
export const ATTACK_KICK = 2;
export const ATTACK_SPECIAL = 4;

/** Player 1 (Bayu): WASD to move and block, F/G/H to fight. */
const P1 = {
  left: new Set(['KeyA']),
  right: new Set(['KeyD']),
  jump: new Set(['KeyW']),
  block: new Set(['KeyS']),
  jab: new Set(['KeyF']),
  kick: new Set(['KeyG']),
  special: new Set(['KeyH']),
};

/** Player 2 (Kala): arrows to move and block, comma, period and slash to fight. */
const P2 = {
  left: new Set(['ArrowLeft']),
  right: new Set(['ArrowRight']),
  jump: new Set(['ArrowUp']),
  block: new Set(['ArrowDown']),
  jab: new Set(['Comma']),
  kick: new Set(['Period']),
  special: new Set(['Slash']),
};

const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const RESTART = new Set(['KeyR']);

/** Every game key, so the page never scrolls or types while a fight is on. */
const GAME_KEYS = new Set([
  ...P1.left, ...P1.right, ...P1.jump, ...P1.block, ...P1.jab, ...P1.kick, ...P1.special,
  ...P2.left, ...P2.right, ...P2.jump, ...P2.block, ...P2.jab, ...P2.kick, ...P2.special,
  ...CONFIRM, ...PAUSE, ...RESTART,
]);

function playerInput(def) {
  const held = { left: false, right: false, jump: false, block: false };
  let attacks = 0;
  return {
    held,
    press(code) {
      if (def.left.has(code)) held.left = true;
      else if (def.right.has(code)) held.right = true;
      else if (def.jump.has(code)) held.jump = true;
      else if (def.block.has(code)) held.block = true;
      else if (def.jab.has(code)) attacks |= ATTACK_JAB;
      else if (def.kick.has(code)) attacks |= ATTACK_KICK;
      else if (def.special.has(code)) attacks |= ATTACK_SPECIAL;
      else return false;
      return true;
    },
    release(code) {
      if (def.left.has(code)) held.left = false;
      else if (def.right.has(code)) held.right = false;
      else if (def.jump.has(code)) held.jump = false;
      else if (def.block.has(code)) held.block = false;
    },
    clear() {
      held.left = false;
      held.right = false;
      held.jump = false;
      held.block = false;
      attacks = 0;
    },
    /** -1 for left, 1 for right, 0 for neither or both. */
    direction() {
      return (held.right ? 1 : 0) - (held.left ? 1 : 0);
    },
    /** The attack presses since the last call, as ATTACK_* flags. */
    takeAttacks() {
      const taken = attacks;
      attacks = 0;
      return taken;
    },
  };
}

export function createInput(target) {
  const p1 = playerInput(P1);
  const p2 = playerInput(P2);
  let actions = 0;

  window.addEventListener('keydown', (event) => {
    if (!GAME_KEYS.has(event.code)) return;
    event.preventDefault();
    if (event.repeat) return;
    if (CONFIRM.has(event.code)) actions |= ACTION_CONFIRM;
    else if (PAUSE.has(event.code)) actions |= ACTION_PAUSE;
    else if (RESTART.has(event.code)) actions |= ACTION_RESTART;
    else {
      p1.press(event.code);
      p2.press(event.code);
    }
  });
  window.addEventListener('keyup', (event) => {
    p1.release(event.code);
    p2.release(event.code);
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    p1.clear();
    p2.clear();
  });
  target.addEventListener('pointerdown', () => {
    actions |= ACTION_CONFIRM;
  });

  return {
    p1,
    p2,
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
