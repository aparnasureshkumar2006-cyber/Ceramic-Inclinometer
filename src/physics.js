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
  const maxStep = Math.max(12, node.halfLen * 0.22);
  v.localX += clamp(v.localSpeed * dt, -maxStep, maxStep);
  const accel = (v.localSpeed - prevSpeed) / Math.max(dt, 1e-4);

  // Subtle clay dust puff when sliding fast or braking hard
  if ((Math.abs(v.localSpeed) > 155 || (wantsBrake && Math.abs(v.localSpeed) > 45)) && Math.random() < dt * 16) {
    emitClayDust(state, v.x, v.y + 4, -Math.sign(v.localSpeed), 1);
  }

  // Tipping angle dynamics: cradle restores at gentle slopes, steep grades & jolts threaten a tip-over
  const absAngle = Math.abs(node.angle);
  const steepPenalty = Math.max(0, absAngle - 0.21) * 14.5 * Math.sign(node.angle);
  const restoreTorque = -8.8 * Math.sin(v.tipAngle) + 4.4 * Math.sin(v.tipAngle) * Math.abs(Math.sin(v.tipAngle));
  const tipDrive =
    restoreTorque +
    node.angle * PHYSICS.tipBeamCoupling * 5.6 +
    steepPenalty +
    accel * PHYSICS.tipSpeedAccelCoupling * 0.75 +
    Math.sin(node.plumbAngle) * 1.65;
  const tipDamp = -(wantsBrake ? PHYSICS.tipDamping * 2.1 : PHYSICS.tipDamping) * v.tipVel;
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

  // Check end-of-beam transfer gates or bumpers
  handleBeamBoundary(state, node, prevLocalX, dt, hooks);
}

/**
 * Evaluates ceramic sled collisions with beam bumpers, switchback transfer gates,
 * and kiln firing cradle entry.
 */
function handleBeamBoundary(state, node, prevLocalX, _dt, hooks = {}) {
  const v = state.vessel;
  const edgeLimit = node.halfLen - PHYSICS.vesselHalfWidth * 0.72;
  const gate = node.transferGate;

  // Check exit gate direction first (smooth switchback or kiln goal entry)
  if (gate) {
    const crossedRight =
      node.exitDir === 'right' && (v.localX >= edgeLimit || (prevLocalX < edgeLimit && v.localX >= edgeLimit - 2)) && v.localSpeed > 18;
    const crossedLeft =
      node.exitDir === 'left' && (v.localX <= -edgeLimit || (prevLocalX > -edgeLimit && v.localX <= -edgeLimit + 2)) && v.localSpeed < -18;

    if (crossedRight || crossedLeft) {
      if (node.alignedWithTarget) {
        if (Math.abs(v.tipAngle) >= PHYSICS.tipWarningAngle * 1.15) {
          shatterVessel(state, 'The amphora tipped sideways while entering the switchback chute.', hooks);
          return;
        }
        if (gate.isGoal) {
          // Glide cleanly into the goal kiln cradle
          v.mode = 'freefall';
          v.vx = v.localSpeed * Math.cos(node.angle) * 0.95;
          v.vy = v.localSpeed * Math.sin(node.angle) - 25;
          v.worldAngle = node.angle + v.tipAngle;
          state.goal.fireGlow = 1;
          emitGlazeSparks(state, v.x, v.y, 14, '#ffd98a');
          hooks.onTransfer?.('Entering firing cradle');
          return;
        }

        const chute = state.chutes.find((c) => c.id === gate.chuteId);
        if (chute) {
          v.mode = 'chute';
          v.chute = {
            id: chute.id,
            t: 0,
            duration: chute.duration,
            toNode: chute.toNode,
            landingLocalX: chute.landingLocalX,
            exitSpeed: chute.exitSpeed,
          };
          chute.activeGlow = 1;
          state.switchbacksCleared = Math.max(state.switchbacksCleared, chute.toNode);
          if (state.hasThermalCracks) {
            state.thermalPressure = clamp(state.thermalPressure - CRACKS.transferVentRelief, 0, 100);
          }
          emitGlazeSparks(state, v.x, v.y, 16, '#96c5ba');
          hooks.onTransfer?.(chute.toNode);
          return;
        }
      } else {
        // Misaligned exit lip: vessel slams into kiln stone stop & bounces back
        applyBumperImpact(state, node, crossedRight ? 'right' : 'left', hooks);
        return;
      }
    }
  }

  // Non-exit end-of-beam bumpers
  if (v.localX < -edgeLimit) {
    v.localX = -edgeLimit;
    if (v.localSpeed < -40) {
      applyBumperImpact(state, node, 'left', hooks);
    } else {
      v.localSpeed = Math.max(0, v.localSpeed);
    }
  } else if (v.localX > edgeLimit) {
    v.localX = edgeLimit;
    if (v.localSpeed > 40) {
      applyBumperImpact(state, node, 'right', hooks);
    } else {
      v.localSpeed = Math.min(0, v.localSpeed);
    }
  }
}

function applyBumperImpact(state, node, side, hooks = {}) {
  const v = state.vessel;
  const edgeLimit = node.halfLen - PHYSICS.vesselHalfWidth * 0.72;
  const impactSpeed = Math.abs(v.localSpeed);

  v.localX = side === 'right' ? edgeLimit : -edgeLimit;
  v.localSpeed = -v.localSpeed * PHYSICS.wallBounceRestitution;
  v.tipVel += (side === 'right' ? -1 : 1) * clamp(impactSpeed / 110, 0.35, 1.9);

  if (side === 'right') node.bumperFlashRight = 1;
  else node.bumperFlashLeft = 1;

  if (impactSpeed > PHYSICS.hardImpactSpeed * 0.55) {
    const dmg = clamp(((impactSpeed - 95) / 145) * 22, 5, 28);
    v.integrity = clamp(v.integrity - dmg, 0, 100);
    v.impactFlash = 0.85;
    state.shakeIntensity = Math.max(state.shakeIntensity, clamp(impactSpeed / 44, 2.5, 8.5));
    state.hitstopTimer = Math.max(state.hitstopTimer, impactSpeed > 180 ? 0.045 : 0.02);
    emitGlazeSparks(state, v.x, v.y, 9, '#f1d07b');
    hooks.onBumperImpact?.(clamp(impactSpeed / 260, 0.25, 1));

    if (v.integrity <= 0) {
      shatterVessel(state, 'Repeated bumper impacts fractured the glazed ceramic vessel.', hooks);
    }
  }
}

/**
 * Quadratic Bézier switchback chute glide reversing the load onto the next node.
 */
function updateChuteTransition(state, dt, hooks = {}) {
  const v = state.vessel;
  const tr = v.chute;
  if (!tr) return;

  const chute = state.chutes.find((c) => c.id === tr.id);
  if (!chute) {
    v.mode = 'beam';
    v.chute = null;
    return;
  }

  tr.t = clamp(tr.t + dt / tr.duration, 0, 1);
  // Smooth ease-in-out curve for satisfying ceramic switchback rebound
  const u = tr.t;
  const e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
  const inv = 1 - e;

  const x = inv * inv * chute.p0.x + 2 * inv * e * chute.p1.x + e * e * chute.p2.x;
  const y = inv * inv * chute.p0.y + 2 * inv * e * chute.p1.y + e * e * chute.p2.y;
  v.vx = (x - v.x) / Math.max(dt, 1e-4);
  v.vy = (y - v.y) / Math.max(dt, 1e-4);
  v.x = x;
  v.y = y;
  v.tipAngle = damp(v.tipAngle, Math.sin(u * Math.PI) * 0.14 * Math.sign(chute.exitSpeed), 7, dt);
  v.worldAngle = Math.atan2(v.vy, v.vx) * 0.12 + v.tipAngle;

  if (Math.random() < dt * 20) {
    emitGlazeSparks(state, x, y + 6, 1, '#f1d07b');
  }

  if (tr.t >= 1) {
    const targetNode = state.nodes[tr.toNode];
    v.mode = 'beam';
    v.nodeId = tr.toNode;
    v.localX = tr.landingLocalX;
    v.localSpeed = chute.exitSpeed;
    v.tipAngle = 0;
    v.tipVel = 0;
    v.chute = null;
    targetNode.visited = true;
    state.activeNodeIndex = tr.toNode;
    emitClayDust(state, v.x, v.y + 4, Math.sign(chute.exitSpeed), 6);
    hooks.onLandedNode?.(tr.toNode);
  }
}

/**
 * Handles ballistic motion into the goal kiln cradle or off the chamber floor.
 */
function updateFreefall(state, dt, hooks = {}) {
  const v = state.vessel;
  v.vy += PHYSICS.freefallGravity * dt;
  v.x += v.vx * dt;
  v.y += v.vy * dt;
  v.worldAngle += clamp(v.vx * 0.0022, -0.45, 0.45) * dt;

  // Check goal kiln cradle capture
  const g = state.goal;
  const distToGoal = distance(v.x, v.y, g.x, g.y);
  if (distToGoal <= g.radius + 16) {
    v.mode = 'goal';
    v.x = g.x;
    v.y = g.y + 10;
    v.vx = 0;
    v.vy = 0;
    v.tipAngle = 0;
    v.worldAngle = 0;
    state.winFireTimer = 0.01;
    state.mode = 'won';
    state.goal.fireGlow = 1;
    hooks.onVictory?.();
    return;
  }

  // Out of bounds below chamber floor -> ceramic shatter
  if (v.y > WORLD.height + 55 || v.x < -80 || v.x > WORLD.width + 80) {
    shatterVessel(state, 'The ceramic vessel fell off the switchback into the ash pit.', hooks);
  }
}

/**
 * Advances one fixed physics step for the entire inclinometer assembly.
 */
export function stepPhysics(state, input, dt, hooks = {}) {
  state.ambientPhase += dt;
  state.shakeIntensity = Math.max(0, state.shakeIntensity - dt * 19);
  state.vessel.impactFlash = Math.max(0, state.vessel.impactFlash - dt * 3.2);

  for (const chute of state.chutes) {
    chute.activeGlow = Math.max(0, chute.activeGlow - dt * 1.4);
  }

  if (state.mode === 'title') {
    // Gentle living animation on the title backdrop
    state.nodes.forEach((node, idx) => {
      node.angle = Math.sin(state.ambientPhase * 0.72 + idx * 1.6) * 0.1;
      node.targetAngle = node.angle;
      node.angularVel = Math.cos(state.ambientPhase * 0.72 + idx * 1.6) * 0.072;
    });
    updatePlumbBobsAndMeniscus(state, dt, {});
    const v = state.vessel;
    const spawnNode = state.nodes[v.nodeId];
    if (spawnNode) {
      const p = beamPointToWorld(spawnNode, v.localX, -spawnNode.thickness * 0.5);
      v.x = p.x;
      v.y = p.y;
      v.worldAngle = spawnNode.angle;
    }
    return;
  }

  if (state.mode !== 'playing') {
    updatePlumbBobsAndMeniscus(state, dt, {});
    return;
  }

  state.elapsedTime += dt;

  updateBeamGrading(state, input, dt, hooks);
  updatePlumbBobsAndMeniscus(state, dt, hooks);

  if (state.vessel.mode === 'beam') {
    updateVesselOnBeam(state, input, dt, hooks);
  } else if (state.vessel.mode === 'chute') {
    updateChuteTransition(state, dt, hooks);
  } else if (state.vessel.mode === 'freefall') {
    updateFreefall(state, dt, hooks);
  }

  if (state.hasThermalCracks && state.thermalPressure >= 100 && state.mode === 'playing') {
    shatterVessel(state, 'Thermal crack lines overwhelmed the pottery kiln chamber.', hooks);
  }
}

