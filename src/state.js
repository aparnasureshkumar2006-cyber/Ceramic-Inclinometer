import { STORAGE_KEYS } from './config.js';
import { clamp, radToDeg } from './math.js';

function readJson(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage errors in sandboxed/private contexts
  }
}

export function loadBestTimes() {
  return readJson(STORAGE_KEYS.bestTimes, {});
}

export function loadBestScores() {
  return readJson(STORAGE_KEYS.bestScores, {});
}

export function saveLevelRecord(levelId, timeSec, score) {
  const bestTimes = loadBestTimes();
  const bestScores = loadBestScores();

  const prevTime = bestTimes[levelId];
  if (typeof prevTime !== 'number' || timeSec < prevTime) {
    bestTimes[levelId] = Number(timeSec.toFixed(2));
    writeJson(STORAGE_KEYS.bestTimes, bestTimes);
  }

  const prevScore = bestScores[levelId];
  if (typeof prevScore !== 'number' || score > prevScore) {
    bestScores[levelId] = score;
    writeJson(STORAGE_KEYS.bestScores, bestScores);
  }

  return { bestTimes, bestScores };
}

export function loadMutedPref() {
  try {
    return window.localStorage.getItem(STORAGE_KEYS.muted) === '1';
  } catch {
    return false;
  }
}

export function saveMutedPref(muted) {
  try {
    window.localStorage.setItem(STORAGE_KEYS.muted, muted ? '1' : '0');
  } catch {
    // Ignore storage errors
  }
}

export function createInitialState(levelDef, levelIndex) {
  const nodes = levelDef.nodes.map((def, idx) => ({
    id: idx,
    label: def.label,
    x: def.x,
    y: def.y,
    halfLen: def.halfLen,
    thickness: def.thickness ?? 24,
    angle: def.startAngle ?? 0,
    targetAngle: def.startAngle ?? 0,
    angularVel: 0,
    minAngle: def.minAngle ?? -0.4,
    maxAngle: def.maxAngle ?? 0.4,
    exitDir: def.exitDir, // 'right' | 'left'
    targetNodeId: def.targetNodeId ?? null,
    targetLandingX: def.targetLandingX ?? 0,
    transferGate: def.transferGate ?? null,
    hasGoal: Boolean(def.hasGoal),
    coupledTo: def.coupledTo ?? null,
    coupledFactor: def.coupledFactor ?? 0,
    // Brass plumb-bob pendulum state
    plumbAngle: def.startAngle ? -def.startAngle * 0.4 : 0,
    plumbVel: 0,
    // Glaze meniscus bubble (-1..1)
    meniscusPos: 0,
    meniscusVel: 0,
    balancedStreak: 0,
    alignedWithTarget: false,
    visited: idx === 0,
    bumperFlashLeft: 0,
    bumperFlashRight: 0,
  }));

  const spawnNode = nodes[levelDef.spawn.nodeId];
  const vessel = {
    mode: 'beam', // 'beam' | 'chute' | 'freefall' | 'goal' | 'shattered'
    nodeId: levelDef.spawn.nodeId,
    localX: levelDef.spawn.localX,
    localSpeed: 0,
    // World coordinates (computed every tick & used for collisions/chute/freefall)
    x: spawnNode.x + levelDef.spawn.localX * Math.cos(spawnNode.angle),
    y: spawnNode.y + levelDef.spawn.localX * Math.sin(spawnNode.angle),
    vx: 0,
    vy: 0,
    // Tipping angle relative to current support surface
    tipAngle: 0,
    tipVel: 0,
    worldAngle: spawnNode.angle,
    integrity: 100,
    brakeCharge: 100,
    braking: false,
    scorchFlash: 0,
    impactFlash: 0,
    chute: null, // active switchback chute transition state
    inGoalProgress: 0,
    crackPenaltyCooldown: 0,
  };

  return {
    mode: 'title', // 'title' | 'playing' | 'paused' | 'won' | 'lost'
    levelIndex,
    levelId: levelDef.id,
    levelName: levelDef.name,
    activeNodeIndex: levelDef.spawn.nodeId,
    nodes,
    vessel,
    chutes: levelDef.chutes.map((c) => ({ ...c, activeGlow: 0 })),
    goal: { ...levelDef.goal, fireGlow: 0 },
    walls: levelDef.walls ? levelDef.walls.map((w) => ({ ...w })) : [],
    cracks: [],
    hasThermalCracks: Boolean(levelDef.thermal.enabled),
    thermalPressure: 0,
    thermalDangerPulse: 0,
    spotlight: {
      enabled: Boolean(levelDef.spotlight.enabled),
      originX: levelDef.spotlight.originX ?? 640,
      originY: levelDef.spotlight.originY ?? -24,
      angle: levelDef.spotlight.startAngle ?? Math.PI / 2,
      sweepPhase: 0,
      sweepAmplitude: levelDef.spotlight.sweepAmplitude ?? 0.68,
      sweepSpeed: levelDef.spotlight.sweepSpeed ?? 0.56,
      coneHalfAngle: levelDef.spotlight.coneHalfAngle ?? 0.34,
      coneRange: levelDef.spotlight.coneRange ?? 900,
      pointerBias: 0,
    },
    switchbacksCleared: 0,
    totalSwitchbacks: levelDef.nodes.length - 1,
    elapsedTime: 0,
    maxTipAngle: 0,
    glazeBalance: 100,
    plumbDeflection: 0,
    score: 0,
    grade: '—',
    loseReason: '',
    shakeIntensity: 0,
    hitstopTimer: 0,
    toastText: '',
    toastTone: 'neutral',
    toastTimer: 0,
    winFireTimer: 0,
    ambientPhase: 0,
    bestTimes: loadBestTimes(),
    bestScores: loadBestScores(),
    muted: loadMutedPref(),
    particles: [],
  };
}

export function computeScoreAndGrade(state) {
  const integrityScore = Math.round(clamp(state.vessel.integrity, 0, 100) * 14);
  const balanceScore = Math.round(clamp(state.glazeBalance, 0, 100) * 8);
  const targetTime = state.levelIndex === 0 ? 18 : 42;
  const speedBonus = Math.round(clamp(1 - Math.max(0, state.elapsedTime - targetTime) / 60, 0, 1) * 900);
  const thermalBonus = state.hasThermalCracks
    ? Math.round(clamp(100 - state.thermalPressure, 0, 100) * 6)
    : 300;
  const tipBonus = Math.round(clamp(1 - radToDeg(state.maxTipAngle) / 42, 0, 1) * 400);
  const total = integrityScore + balanceScore + speedBonus + thermalBonus + tipBonus;

  let grade = 'C';
  if (total >= 3250 && state.vessel.integrity >= 82) grade = 'S';
  else if (total >= 2650 && state.vessel.integrity >= 62) grade = 'A';
  else if (total >= 2000) grade = 'B';

  return { score: total, grade };
}

export function buildDebugSnapshot(state) {
  return {
    mode: state.mode,
    levelIndex: state.levelIndex,
    levelId: state.levelId,
    activeNodeIndex: state.activeNodeIndex,
    elapsedTime: Number(state.elapsedTime.toFixed(2)),
    loadIntegrity: Number(state.vessel.integrity.toFixed(1)),
    tipAngleDeg: Number(radToDeg(state.vessel.tipAngle).toFixed(1)),
    maxTipAngleDeg: Number(radToDeg(state.maxTipAngle).toFixed(1)),
    glazeBalance: Number(state.glazeBalance.toFixed(1)),
    plumbDeflectionDeg: Number(radToDeg(state.plumbDeflection).toFixed(1)),
    thermalCrackPressure: Number(state.thermalPressure.toFixed(1)),
    switchbacksCleared: state.switchbacksCleared,
    totalSwitchbacks: state.totalSwitchbacks,
    spotlightAngleDeg: Number(radToDeg(state.spotlight.angle).toFixed(1)),
    vesselMode: state.vessel.mode,
    vesselNode: state.vessel.nodeId,
    vesselLocalX: Number(state.vessel.localX.toFixed(1)),
    vesselX: Number(state.vessel.x.toFixed(1)),
    vesselY: Number(state.vessel.y.toFixed(1)),
    nodeAnglesDeg: state.nodes.map((n) => Number(radToDeg(n.angle).toFixed(1))),
    plumbAnglesDeg: state.nodes.map((n) => Number(radToDeg(n.plumbAngle).toFixed(1))),
    score: state.score,
    grade: state.grade,
  };
}
