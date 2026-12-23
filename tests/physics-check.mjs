import assert from 'node:assert/strict';
import { WORLD, PHYSICS } from '../src/config.js';
import { LEVELS } from '../src/levels.js';
import { createInitialState, computeScoreAndGrade } from '../src/state.js';
import { stepPhysics } from '../src/physics.js';
import { initThermalCracks, updateThermalCracks } from '../src/cracks.js';
import { updateSpotlight } from '../src/spotlight.js';

// Minimal localStorage stub for headless Node verification
globalThis.window = {
  localStorage: {
    _data: new Map(),
    getItem(k) {
      return this._data.has(k) ? this._data.get(k) : null;
    },
    setItem(k, v) {
      this._data.set(k, String(v));
    },
  },
};

function makeInput(overrides = {}) {
  return {
    left: false,
    right: false,
    fineLeft: false,
    fineRight: false,
    brake: false,
    dragNodeId: null,
    dragTargetAngle: null,
    ...overrides,
  };
}

function runAutoPilot(levelIndex, maxSeconds = 40) {
  const def = LEVELS[levelIndex];
  const state = createInitialState(def, levelIndex);
  state.mode = 'playing';
  initThermalCracks(state, def);

  const events = [];
  const hooks = {
    onTransfer: (dest) => events.push({ t: state.elapsedTime, type: 'transfer', dest }),
    onLandedNode: (id) => events.push({ t: state.elapsedTime, type: 'land', id }),
    onVictory: () => events.push({ t: state.elapsedTime, type: 'victory' }),
    onShatter: (r) => events.push({ t: state.elapsedTime, type: 'shatter', reason: r }),
    onBumperImpact: () => events.push({ t: state.elapsedTime, type: 'bumper' }),
  };

  const dt = WORLD.fixedDt;
  const steps = Math.floor(maxSeconds / dt);
  for (let i = 0; i < steps; i++) {
    const v = state.vessel;
    const node = state.nodes[v.nodeId];
    const input = makeInput();

    if (v.mode === 'beam' && node) {
      // Grade smoothly toward exit direction while backing off if tip angle climbs high
      const dir = node.exitDir === 'right' ? 1 : -1;
      state.activeNodeIndex = node.id;
      const targetGrade = dir * 0.16;
      const tipSafe = Math.abs(v.tipAngle) < PHYSICS.tipWarningAngle * 0.72;

      if (!tipSafe) {
        input.brake = true;
        if (node.angle > 0.02) input.left = true;
        else if (node.angle < -0.02) input.right = true;
      } else {
        if (node.targetAngle < targetGrade - 0.02) input.right = true;
        else if (node.targetAngle > targetGrade + 0.02) input.left = true;
      }
    }

    stepPhysics(state, input, dt, hooks);
    updateThermalCracks(state, dt, hooks);
    updateSpotlight(state, dt, state.vessel.x);

    if (state.mode === 'won' || state.mode === 'lost') break;
  }

  return { state, events };
}

console.log('=== Ceramic Inclinometer Physics Verification ===');

// Test 1: Level 1 has 2 nodes, no spotlight, no active thermal cracks
assert.equal(LEVELS[0].nodes.length, 2, 'Level 1 must have 2 nodes');
assert.equal(LEVELS[0].spotlight.enabled, false, 'Level 1 spotlight must be disabled');
assert.equal(LEVELS[0].thermal.enabled, false, 'Level 1 thermal cracks must be disabled');

const l1 = runAutoPilot(0, 28);
console.log(
  `Level 1 result: mode=${l1.state.mode}, t=${l1.state.elapsedTime.toFixed(2)}s, integrity=${l1.state.vessel.integrity.toFixed(1)}, maxTip=${((l1.state.maxTipAngle * 180) / Math.PI).toFixed(1)}deg, swbk=${l1.state.switchbacksCleared}/${l1.state.totalSwitchbacks}`
);
if (l1.state.mode !== 'won') {
  console.log('L1 fail reason:', l1.state.loseReason, 'vessel:', l1.state.vessel);
}
assert.equal(l1.state.mode, 'won', 'Level 1 must be cleanly winnable');
assert.equal(l1.state.thermalPressure, 0, 'Level 1 must maintain 0 thermal pressure');

const l1Score = computeScoreAndGrade(l1.state);
console.log(`Level 1 score=${l1Score.score} grade=${l1Score.grade}`);

// Test 2: Level 2 has 4 nodes, spotlight enabled, thermal cracks enabled
assert.equal(LEVELS[1].nodes.length, 4, 'Level 2 must have 4 nodes');
assert.equal(LEVELS[1].spotlight.enabled, true, 'Level 2 spotlight must be enabled');
assert.equal(LEVELS[1].thermal.enabled, true, 'Level 2 thermal cracks must be enabled');
assert.ok(LEVELS[1].thermal.cracks.length >= 4, 'Level 2 must have multiple active crack anchors');

const l2 = runAutoPilot(1, 45);
console.log(
  `Level 2 result: mode=${l2.state.mode}, t=${l2.state.elapsedTime.toFixed(2)}s, integrity=${l2.state.vessel.integrity.toFixed(1)}, maxTip=${((l2.state.maxTipAngle * 180) / Math.PI).toFixed(1)}deg, thermal=${l2.state.thermalPressure.toFixed(1)}%, swbk=${l2.state.switchbacksCleared}/${l2.state.totalSwitchbacks}`
);
if (l2.state.mode !== 'won') {
  console.log('L2 fail reason:', l2.state.loseReason, 'vessel:', l2.state.vessel);
}
assert.equal(l2.state.mode, 'won', 'Level 2 must be cleanly winnable under cracks & spotlight');

// Test 3: Excessive steep tilt causes authentic ceramic tip/shatter lose state
const tiltFail = createInitialState(LEVELS[0], 0);
tiltFail.mode = 'playing';
for (let i = 0; i < 60 * 6; i++) {
  stepPhysics(tiltFail, makeInput({ right: true }), WORLD.fixedDt, {});
  if (tiltFail.mode === 'lost') break;
}
console.log(`Extreme tilt test: mode=${tiltFail.mode}, t=${tiltFail.elapsedTime.toFixed(2)}s, reason=${tiltFail.loseReason}`);
assert.equal(tiltFail.mode, 'lost', 'Extreme uncompensated grading should trigger lose condition');

// Test 4: Idle in Level 2 allows thermal cracks to escalate toward lose state
const thermalFail = createInitialState(LEVELS[1], 1);
thermalFail.mode = 'playing';
initThermalCracks(thermalFail, LEVELS[1]);
for (let i = 0; i < 60 * 75; i++) {
  stepPhysics(thermalFail, makeInput(), WORLD.fixedDt, {});
  updateThermalCracks(thermalFail, WORLD.fixedDt, {});
  if (thermalFail.mode === 'lost') break;
}
console.log(`Thermal overload test: mode=${thermalFail.mode}, t=${thermalFail.elapsedTime.toFixed(2)}s, thermal=${thermalFail.thermalPressure.toFixed(1)}%`);
assert.equal(thermalFail.mode, 'lost', 'Idle player in Level 2 must be overwhelmed by thermal cracks');

console.log('ALL CHECKS PASSED!');
