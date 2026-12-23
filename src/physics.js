import { PHYSICS } from './config.js';
import { clamp } from './math.js';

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
