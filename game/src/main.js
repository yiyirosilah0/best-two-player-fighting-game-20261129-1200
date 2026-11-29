// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between three screens: title, play and paused; the rounds and the
// match ending are phases of the world, drawn over the play screen.
//
// ?seed=N fixes the random pattern. ?shot=fight|title|special|ko (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { PHASE_MATCH_END, createWorld, resetMatch, stepWorld } from './world.js';
import { SCREEN_MATCH_END, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, createRenderer } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function startMatch() {
    audio.unlock();
    audio.ui();
    resetMatch(world);
    screen = SCREEN_PLAY;
    announce('Round 1. Bayu versus Kala. Fight!');
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE) startMatch();
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
      else if (world.phase === PHASE_MATCH_END) startMatch();
      audio.unlock();
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
    if (actions & ACTION_RESTART && world.phase === PHASE_MATCH_END) startMatch();

    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        stepWorld(world, STEP, [input.p1, input.p2], audio);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
      // The title screen still rains: advance the world's clock without fighting.
      if (screen === SCREEN_TITLE) world.time += 1 / 60;
    }
    const drawScreen = screen === SCREEN_TITLE ? SCREEN_TITLE : screen === SCREEN_PAUSED ? SCREEN_PAUSED : SCREEN_PLAY;
    renderer.draw(world, drawScreen);
  }

  // Leaving the tab pauses a running fight rather than letting it play unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Monsoon Fist. Two-player fighting. Press Enter or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
