import { CRACKS, PHYSICS, WORLD } from './config.js';
import { beamPointToWorld, clamp, damp, distance } from './math.js';
import { emitClayDust, emitGlazeSparks, emitShatterShards } from './particles.js';

/**
 * Applies keyboard / pointer grading controls to the active inclinometer node
 * and propagates subtle spring coupling across linked ceramic assemblies.
 */
export function updateBeamGrading(state, input, dt, hooks = {}) {
  const active = state.nodes[state.activeNodeIndex];
  if (!active) return;

  const tiltAxis = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const fineAxis = (input.fineRight ? 1 : 0) - (input.fineLeft ? 1 : 0);
  const netAxis = tiltAxis + fineAxis * 0.45;

  if (state.mode === 'playing') {
    if (input.dragNodeId === active.id && typeof input.dragTargetAngle === 'number') {
      active.targetAngle = clamp(input.dragTargetAngle, active.minAngle, active.maxAngle);
    } else if (Math.abs(netAxis) > 0.001) {
      const speed = Math.abs(tiltAxis) > 0 ? PHYSICS.beamTiltSpeed : PHYSICS.beamFineTiltSpeed;
      active.targetAngle = clamp(active.targetAngle + netAxis * speed * dt, active.minAngle, active.maxAngle);
    }
  }

  for (const node of state.nodes) {
    const prevAngle = node.angle;

    // Gentle counter-weight feedback from linked neighboring kiln node
    if (state.mode === 'playing' && node.coupledTo !== null && node.id !== state.activeNodeIndex) {
      const partner = state.nodes[node.coupledTo];
      if (partner) {
        const coupledPull = -partner.angle * node.coupledFactor * PHYSICS.couplingStrength;
        node.targetAngle = clamp(node.targetAngle + coupledPull * dt, node.minAngle, node.maxAngle);
      }
    }

    const nextAngle = damp(node.angle, node.targetAngle, PHYSICS.beamDamping, dt);
    node.angularVel = (nextAngle - prevAngle) / Math.max(dt, 1e-4);
    node.angle = nextAngle;

    // Check whether this node's exit lip is graded cleanly for switchback/goal transfer
    if (node.transferGate) {
      node.alignedWithTarget =
        node.angle >= node.transferGate.minAngle && node.angle <= node.transferGate.maxAngle;
    } else {
      node.alignedWithTarget = false;
    }

    node.bumperFlashLeft = Math.max(0, node.bumperFlashLeft - dt * 3.4);
    node.bumperFlashRight = Math.max(0, node.bumperFlashRight - dt * 3.4);
  }

  if (state.mode === 'playing' && Math.abs(active.angularVel) > 0.14) {
    hooks.onBeamGrade?.(clamp(Math.abs(active.angularVel) / 1.4, 0, 1));
  }
}

/**
 * Updates each inclinometer node's physical brass plumb-bob pendulum
 * and kiln-glaze spirit-level meniscus bubble.
 */
export function updatePlumbBobsAndMeniscus(state, dt, hooks = {}) {
  let deflectionSum = 0;
  let balanceSum = 0;

  for (const node of state.nodes) {
    const prevVel = node.angularVel;
    // Driven damped pendulum: hangs vertically in world space, disturbed by beam rotation
    const gravityTorque = -PHYSICS.plumbGravity * Math.sin(node.plumbAngle + node.angle * 0.42);
    const beamDrive = -prevVel * PHYSICS.plumbAngularCoupling;
    const dampTorque = -PHYSICS.plumbDamping * node.plumbVel;

    node.plumbVel += (gravityTorque + beamDrive + dampTorque) * dt;
    node.plumbAngle = clamp(
      node.plumbAngle + node.plumbVel * dt,
      -PHYSICS.plumbMaxDeflection,
      PHYSICS.plumbMaxDeflection
    );

    // Glaze meniscus bubble moves opposite gravity inside the curved glass level tube
    const bubbleTarget = clamp(node.angle * 2.15 + node.plumbAngle * 0.48, -1, 1);
    const bubbleSpring = (bubbleTarget - node.meniscusPos) * 28;
    const bubbleDamp = -node.meniscusVel * 6.4;
    node.meniscusVel += (bubbleSpring + bubbleDamp) * dt;
    node.meniscusPos = clamp(node.meniscusPos + node.meniscusVel * dt, -1, 1);

    const isNearZero = Math.abs(node.meniscusPos) < 0.16 && Math.abs(node.plumbAngle) < 0.14;
    if (isNearZero) {
      node.balancedStreak += dt;
      if (node.balancedStreak > 0.45 && node.id === state.activeNodeIndex && state.mode === 'playing') {
        hooks.onBalanceSweetSpot?.(node);
      }
    } else {
      node.balancedStreak = Math.max(0, node.balancedStreak - dt * 1.4);
    }

    deflectionSum += Math.abs(node.plumbAngle);
    balanceSum += 1 - clamp(Math.abs(node.meniscusPos) * 0.85, 0, 1);
  }

  const count = Math.max(1, state.nodes.length);
  state.plumbDeflection = deflectionSum / count;
  state.glazeBalance = clamp((balanceSum / count) * 100, 0, 100);
}

/**
 * Triggers a ceramic shatter lose event with shard bursts and camera kick.
 */
export function shatterVessel(state, reason, hooks = {}) {
  const v = state.vessel;
  if (v.mode === 'shattered' || state.mode !== 'playing') return;
  v.mode = 'shattered';
  v.integrity = 0;
  state.mode = 'lost';
  state.loseReason = reason;
  state.shakeIntensity = 12;
  state.hitstopTimer = 0.09;
  emitShatterShards(state, v.x, v.y - 12, 30);
  hooks.onShatter?.(reason);
}

/**
 * Steps the ceramic vessel's rolling/sliding dynamics, stabilizer brake,
 * and tipping-over torque along the active inclinometer beam.
 */
export function updateVesselOnBeam(state, input, dt, hooks = {}) {
  const v = state.vessel;
  const node = state.nodes[v.nodeId];
  if (!node) return;

  // Brake handling (Space): damps speed and tip wobble, consumes heat/focus reserve
  const wantsBrake = Boolean(input.brake) && v.brakeCharge > 3;
  v.braking = wantsBrake && Math.abs(v.localSpeed) > 6 || (wantsBrake && Math.abs(v.tipAngle) > 0.08);
  if (wantsBrake) {
    v.brakeCharge = clamp(v.brakeCharge - PHYSICS.brakeDrainRate * dt, 0, 100);
  } else {
    v.brakeCharge = clamp(v.brakeCharge + PHYSICS.brakeRegenRate * dt, 0, 100);
  }

  // Tangential gravity + plumb-bob micro sway influence
  const prevSpeed = v.localSpeed;
  const slopeAccel = PHYSICS.gravity * Math.sin(node.angle);
  const plumbFeedback = Math.sin(node.plumbAngle) * 26;
  const dragCoeff = wantsBrake ? PHYSICS.brakeFriction : PHYSICS.rollingFriction;
  const netAccel = slopeAccel + plumbFeedback - v.localSpeed * dragCoeff;

  v.localSpeed = clamp(v.localSpeed + netAccel * dt, -PHYSICS.maxSpeed, PHYSICS.maxSpeed);
  if (Math.abs(v.localSpeed) < 3.5 && Math.abs(slopeAccel) < 16) {
    v.localSpeed = 0;
  }

  const prevLocalX = v.localX;
  v.localX += v.localSpeed * dt;
  const accel = (v.localSpeed - prevSpeed) / Math.max(dt, 1e-4);

  // Subtle clay dust puff when sliding fast or braking hard
  if ((Math.abs(v.localSpeed) > 155 || (wantsBrake && Math.abs(v.localSpeed) > 45)) && Math.random() < dt * 16) {
    emitClayDust(state, v.x, v.y + 4, -Math.sign(v.localSpeed), 1);
  }

  // Tipping angle dynamics: driven by steep slope, sudden acceleration, and plumb wobble
  const tipDrive =
    PHYSICS.tipGravity * Math.sin(v.tipAngle) +
    node.angle * PHYSICS.tipBeamCoupling * 5.2 -
    accel * PHYSICS.tipSpeedAccelCoupling +
    Math.sin(node.plumbAngle) * 0.65;
  const tipDamp = -(wantsBrake ? PHYSICS.tipDamping * 1.9 : PHYSICS.tipDamping) * v.tipVel;
  v.tipVel += (tipDrive + tipDamp) * dt;
  v.tipAngle += v.tipVel * dt;

  // Record max tip excursion for telemetry / rank grading
  if (Math.abs(v.tipAngle) > state.maxTipAngle) {
    state.maxTipAngle = Math.abs(v.tipAngle);
  }

  // Sync world sprite position above the beam surface
  const worldPos = beamPointToWorld(node, v.localX, -node.thickness * 0.5);
  v.x = worldPos.x;
  v.y = worldPos.y;
  v.vx = v.localSpeed * Math.cos(node.angle);
  v.vy = v.localSpeed * Math.sin(node.angle);
  v.worldAngle = node.angle + v.tipAngle;

  // Exceeding critical tip angle tips the amphora over and shatters it
  if (Math.abs(v.tipAngle) >= PHYSICS.tipCriticalAngle) {
    shatterVessel(state, 'The ceramic load tipped beyond the safe kiln-glaze margin and shattered.', hooks);
    return;
  }

  // Check end-of-beam transfer gates or bumpers (delegated next step)
  handleBeamBoundary(state, node, prevLocalX, dt, hooks);
}

