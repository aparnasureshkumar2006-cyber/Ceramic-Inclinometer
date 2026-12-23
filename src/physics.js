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
