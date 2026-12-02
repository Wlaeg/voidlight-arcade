import { FIXED_DT, STORAGE_KEY } from './config.js';
import { createArcadeSynth } from './audio.js';
import {
  ACTION_CONFIRM,
  ACTION_DASH,
  ACTION_MUTE,
  ACTION_PAUSE,
  ACTION_RESTART,
  createInputController,
} from './input.js';
import {
  SCREEN_OVER,
  SCREEN_PAUSED,
  SCREEN_PLAY,
  SCREEN_TITLE,
  createGameRenderer,
} from './render.js';
import { stageShowcaseScene } from './showcase.js';
import { createGameWorld, resetGameWorld, stepGameWorld } from './world.js';

const MAX_FRAME_SECONDS = 0.25;

function loadHighScore() {
  try {
    return Number.parseInt(window.localStorage.getItem(STORAGE_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveHighScore(value) {
  try {
    window.localStorage.setItem(STORAGE_KEY, String(value));
  } catch {
    // Ignore storage denial in restricted browser contexts.
  }
}

function bootShowcaseCapture(shotName, world, renderer) {
  const staged = stageShowcaseScene(shotName, world);
  let frames = 0;
  function paintFrame() {
    renderer.renderGameFrame(world, staged.inputState, staged.screen);
    frames += 1;
    if (frames < 2) {
      requestAnimationFrame(paintFrame);
    } else {
      window.__shotReady = true;
    }
  }
  requestAnimationFrame(paintFrame);
}

function startArcadeLoop(world, renderer, statusNode) {
  const canvas = document.getElementById('game');
  const input = createInputController(canvas, renderer.viewport);
  const synth = createArcadeSynth();
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let lastTime = performance.now();

  world.highScore = loadHighScore();

  function announce(message) {
    statusNode.textContent = message;
  }

  function launchGame() {
    synth.unlockAudio();
    const freshSeed = (Math.floor(performance.now()) ^ 0x9e3779b9) >>> 0;
    resetGameWorld(world, freshSeed);
    input.clearDashQueued();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce(`Voidlight started. Wave 1. ${world.lives} lives.`);
  }

  function handleScreenTransitions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const nextMuted = synth.setMuted(!synth.isMuted());
      announce(nextMuted ? 'Audio muted.' : 'Audio enabled.');
    }

    if (screen === SCREEN_TITLE) {
      if (actions & ACTION_CONFIRM) launchGame();
      return;
    }

    if (screen === SCREEN_OVER) {
      if (actions & (ACTION_CONFIRM | ACTION_RESTART)) launchGame();
      return;
    }

    if (actions & ACTION_RESTART) {
      launchGame();
      return;
    }

    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Resumed.');
      }
      return;
    }

    if (screen === SCREEN_PLAY && (actions & ACTION_DASH)) {
      const state = input.getState();
      stepGameWorld(world, state, 0, false, true);
      synth.processWorldAudio(world.events, world);
    }
  }

  function tick(now) {
    requestAnimationFrame(tick);
    const delta = Math.min((now - lastTime) / 1000, MAX_FRAME_SECONDS);
    lastTime = now;
    accumulator += delta;

    handleScreenTransitions();
    const inputState = input.getState();
    if (inputState.firing) synth.unlockAudio();

    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= FIXED_DT && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        const events = stepGameWorld(world, inputState, FIXED_DT, screen === SCREEN_TITLE, false);
        if (screen === SCREEN_PLAY) {
          synth.processWorldAudio(events, world);
          if (events.damage && world.lives > 0) {
            announce(`Hull hit! ${world.lives} lives remaining.`);
          }
          if (events.gameover) {
            screen = SCREEN_OVER;
            saveHighScore(world.highScore);
            announce(`Game over. Final score ${world.score}. Highest wave ${world.highestWave}.`);
          }
        }
        accumulator -= FIXED_DT;
      }
    } else {
      accumulator = 0;
    }

    renderer.renderGameFrame(world, inputState, screen);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Voidlight ready. Press Space or click to launch.');
  requestAnimationFrame(tick);
}

const params = new URLSearchParams(window.location.search);
const shotParam = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const initialSeed = Number.isInteger(seedParam) ? seedParam : 101;

const canvasEl = document.getElementById('game');
const statusEl = document.getElementById('status');
const gameWorld = createGameWorld(initialSeed);
const gameRenderer = createGameRenderer(canvasEl);

if (shotParam) {
  bootShowcaseCapture(shotParam, gameWorld, gameRenderer);
} else {
  startArcadeLoop(gameWorld, gameRenderer, statusEl);
}
