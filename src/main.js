import { WORLD } from './config.js';
import { LEVELS } from './levels.js';
import {
  buildDebugSnapshot,
  computeScoreAndGrade,
  createInitialState,
  saveLevelRecord,
} from './state.js';
import { stepPhysics } from './physics.js';
import { initThermalCracks, updateThermalCracks } from './cracks.js';
import { updateParticles, emitKilnVictoryBurst } from './particles.js';
import { updateSpotlight } from './spotlight.js';
import { renderScene } from './renderer.js';
import { KilnAudio } from './audio.js';
import { InputController } from './input.js';
import { HudController } from './hud.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

const audio = new KilnAudio();
let selectedLevelIndex = 0;
let state = null;
let rafId = null;
let lastFrameTime = 0;
let accumulator = 0;

function showToast(text, tone = 'neutral', duration = 1.9) {
  if (!state) return;
  state.toastText = text;
  state.toastTone = tone;
  state.toastTimer = duration;
}

function loadLevel(levelIndex, targetMode = 'title') {
  selectedLevelIndex = Math.max(0, Math.min(LEVELS.length - 1, levelIndex));
  const def = LEVELS[selectedLevelIndex];
  state = createInitialState(def, selectedLevelIndex);
  state.mode = targetMode;
  state.muted = audio.muted;
  initThermalCracks(state, def);
  input?.clearDrag();
  hud?.rebuildNodePills(state);
  hud?.sync(state);

  if (targetMode === 'playing') {
    showToast(
      selectedLevelIndex === 0
        ? 'Tilt Node I right (D / Drag) to grade the switchback'
        : 'Spotlight active — clear switchbacks before cracks erupt!',
      selectedLevelIndex === 0 ? 'safe' : 'warn',
      3.0
    );
  }
}

function startGame() {
  audio.unlock();
  loadLevel(selectedLevelIndex, 'playing');
  audio.playNodeSelect(0);
}

function restartLevel() {
  audio.unlock();
  loadLevel(selectedLevelIndex, 'playing');
  audio.playNodeSelect(0);
}

function nextLevelOrRetry() {
  audio.unlock();
  if (selectedLevelIndex + 1 < LEVELS.length) {
    loadLevel(selectedLevelIndex + 1, 'playing');
  } else {
    loadLevel(0, 'playing');
  }
  audio.playNodeSelect(0);
}

function returnToMenu() {
  loadLevel(selectedLevelIndex, 'title');
}

function togglePause() {
  if (!state) return;
  if (state.mode === 'playing') {
    state.mode = 'paused';
    input.clearDrag();
    hud.sync(state);
  } else if (state.mode === 'paused') {
    state.mode = 'playing';
    lastFrameTime = performance.now();
    hud.sync(state);
  }
}

function selectNode(nodeId) {
  if (!state || state.mode !== 'playing') return;
  if (nodeId < 0 || nodeId >= state.nodes.length) return;
  if (state.activeNodeIndex !== nodeId) {
    state.activeNodeIndex = nodeId;
    audio.playNodeSelect(nodeId);
    hud.sync(state);
  }
}

function cycleNode(delta) {
  if (!state || state.mode !== 'playing') return;
  const count = state.nodes.length;
  const next = (state.activeNodeIndex + delta + count) % count;
  selectNode(next);
}

function toggleMute() {
  audio.unlock();
  const muted = audio.toggleMute();
  if (state) state.muted = muted;
  hud.sync(state);
}

const physicsHooks = {
  onBeamGrade: (ratio) => audio.playGradeTick(ratio),
  onBalanceSweetSpot: () => audio.playBalanceChime(),
  onBumperImpact: (intensity) => {
    audio.playBumperImpact(intensity);
    showToast('Bumper impact — ease the grade!', 'danger', 1.2);
  },
  onTransfer: (dest) => {
    audio.playTransferClink();
    if (typeof dest === 'number') {
      showToast(
        state.hasThermalCracks
          ? `Switchback cleared · Thermal pressure vented`
          : `Switchback cleared · Now grading ${state.nodes[dest]?.label ?? 'next node'}`,
        'safe',
        1.8
      );
    } else {
      showToast('Entering kiln firing cradle…', 'safe', 1.5);
    }
  },
  onLandedNode: (nodeId) => {
    audio.playNodeSelect(nodeId);
    hud.sync(state);
  },
  onCrackTelegraph: () => audio.playCrackTelegraph(),
  onCrackSnap: () => {
    audio.playCrackSnap();
    showToast('Thermal crack ruptured!', 'danger', 1.4);
  },
  onVesselScorched: () => {
    audio.playScorch();
    showToast('Scorched by active fissure — move quickly!', 'danger', 1.2);
  },
  onShatter: () => {
    audio.playShatter();
    hud.sync(state);
  },
  onVictory: () => {
    const result = computeScoreAndGrade(state);
    state.score = result.score;
    state.grade = result.grade;
    const saved = saveLevelRecord(state.levelId, state.elapsedTime, state.score);
    state.bestTimes = saved.bestTimes;
    state.bestScores = saved.bestScores;
    emitKilnVictoryBurst(state, state.goal.x, state.goal.y);
    audio.playVictory();
    hud.sync(state);
  },
};

const hud = new HudController({
  onSelectLevel: (idx) => {
    audio.unlock();
    loadLevel(idx, 'title');
    audio.playNodeSelect(idx);
  },
  onStart: startGame,
  onRestart: restartLevel,
  onNext: nextLevelOrRetry,
  onMenu: returnToMenu,
  onTogglePause: togglePause,
  onToggleMute: toggleMute,
  onSelectNode: selectNode,
});

const input = new InputController(canvas, () => state, {
  onUserGesture: () => audio.unlock(),
  onToggleMute: toggleMute,
  onRestart: restartLevel,
  onTogglePause: togglePause,
  onStart: startGame,
  onNextOrRetry: nextLevelOrRetry,
  onSelectNode: selectNode,
  onCycleNode: cycleNode,
});

// Expose live state telemetry for inspection & automated play verification
window.__GAME_STATE__ = () => (state ? buildDebugSnapshot(state) : null);

function fixedUpdate(dt) {
  if (state.toastTimer > 0) {
    state.toastTimer = Math.max(0, state.toastTimer - dt);
    if (state.toastTimer === 0) state.toastText = '';
  }

  if (state.hitstopTimer > 0) {
    state.hitstopTimer = Math.max(0, state.hitstopTimer - dt);
    updateParticles(state, dt * 0.4);
    return;
  }

  if (state.mode === 'won') {
    state.winFireTimer += dt;
    if (Math.random() < dt * 10) {
      emitKilnVictoryBurst(state, state.goal.x + (Math.random() - 0.5) * 40, state.goal.y);
    }
  }

  stepPhysics(state, input, dt, physicsHooks);
  updateThermalCracks(state, dt, physicsHooks);
  updateSpotlight(state, dt, input.pointerWorldX);
  updateParticles(state, dt);
}

function frame(now) {
  if (!lastFrameTime) lastFrameTime = now;
  const rawDt = Math.min((now - lastFrameTime) / 1000, WORLD.maxAccumulator);
  lastFrameTime = now;
  accumulator += rawDt;

  while (accumulator >= WORLD.fixedDt) {
    fixedUpdate(WORLD.fixedDt);
    accumulator -= WORLD.fixedDt;
  }

  renderScene(ctx, state);
  hud.sync(state);
  rafId = requestAnimationFrame(frame);
}

function handleResize() {
  // Keep crisp virtual 1280x720 coordinate system while DPR-scaling backing store if desired
  if (canvas.width !== WORLD.width || canvas.height !== WORLD.height) {
    canvas.width = WORLD.width;
    canvas.height = WORLD.height;
  }
}

window.addEventListener('resize', handleResize);
handleResize();
loadLevel(0, 'title');
lastFrameTime = performance.now();
rafId = requestAnimationFrame(frame);

window.addEventListener('beforeunload', () => {
  if (rafId) cancelAnimationFrame(rafId);
  input.destroy();
});
