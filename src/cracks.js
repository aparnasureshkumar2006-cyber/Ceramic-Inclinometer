import { CRACKS } from './config.js';
import { clamp, pointToSegmentDistance, seededNoise } from './math.js';
import { emitCrackSteam } from './particles.js';

function buildJaggedPolyline(x1, y1, x2, y2, seed, segments = 8) {
  const pts = [{ x: x1, y: y1 }];
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;

  for (let i = 1; i < segments; i++) {
    const t = i / segments;
    const jitter = (seededNoise(seed * 13.7 + i * 7.3) - 0.5) * 32;
    pts.push({
      x: x1 + dx * t + nx * jitter,
      y: y1 + dy * t + ny * jitter,
    });
  }
  pts.push({ x: x2, y: y2 });
  return pts;
}

export function initThermalCracks(state, levelDef) {
  state.cracks = [];
  if (!levelDef.thermal.enabled) return;

  levelDef.thermal.cracks.forEach((def, idx) => {
    const mainPts = buildJaggedPolyline(def.x1, def.y1, def.x2, def.y2, idx + 1.5, 9);
    const branchStart = mainPts[Math.floor(mainPts.length * 0.45)];
    const branchPts = buildJaggedPolyline(
      branchStart.x,
      branchStart.y,
      branchStart.x + (seededNoise(idx * 3.1 + 9) - 0.5) * 110,
      branchStart.y + (seededNoise(idx * 5.7 + 4) - 0.5) * 90,
      idx + 22.1,
      4
    );

    state.cracks.push({
      id: idx,
      nodeId: def.nodeId ?? null,
      points: mainPts,
      branchPoints: branchPts,
      hazardRadius: def.hazardRadius ?? 38,
      state: 'dormant', // 'dormant' | 'telegraph' | 'active' | 'cooling'
      timer: def.initialDelay ?? 1.5 + idx * 1.4,
      cycleOffset: def.cooldown ?? CRACKS.cooldownDuration,
      intensity: 0,
      progress: 0,
      pulse: idx * 1.1,
      didPlaySnap: false,
    });
  });
}

export function updateThermalCracks(state, dt, hooks = {}) {
  if (!state.hasThermalCracks || state.mode !== 'playing') {
    state.thermalDangerPulse = 0;
    return { vesselHitCrack: false };
  }

  // Stage-wide thermal pressure steadily builds so player must keep grading briskly
  const escalation = 1 + state.elapsedTime * 0.011;
  state.thermalPressure = clamp(
    state.thermalPressure + CRACKS.ambientPressureRate * escalation * dt,
    0,
    100
  );

  let activeCount = 0;
  let vesselHitCrack = false;
  const v = state.vessel;

  for (const crack of state.cracks) {
    crack.pulse += dt * 7.5;
    crack.timer -= dt;

    if (crack.state === 'dormant') {
      crack.intensity = clamp(crack.intensity - dt * 1.2, 0, 1);
      crack.progress = clamp(crack.progress - dt * 0.8, 0, 1);
      if (crack.timer <= 0) {
        crack.state = 'telegraph';
        crack.timer = CRACKS.telegraphDuration;
        crack.didPlaySnap = false;
        hooks.onCrackTelegraph?.(crack);
      }
    } else if (crack.state === 'telegraph') {
      const p = 1 - crack.timer / CRACKS.telegraphDuration;
      crack.progress = clamp(0.18 + p * 0.72, 0, 1);
      crack.intensity = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(crack.pulse * 1.9));
      if (crack.timer <= 0) {
        crack.state = 'active';
        crack.timer = CRACKS.activeDuration;
        crack.progress = 1;
        crack.intensity = 1;
        if (!crack.didPlaySnap) {
          crack.didPlaySnap = true;
          hooks.onCrackSnap?.(crack);
          state.shakeIntensity = Math.max(state.shakeIntensity, 4.2);
          const mid = crack.points[Math.floor(crack.points.length / 2)];
          emitCrackSteam(state, mid.x, mid.y, 10);
        }
      }
    } else if (crack.state === 'active') {
      activeCount++;
      crack.progress = 1;
      crack.intensity = 0.82 + 0.18 * Math.sin(crack.pulse * 2.4);

      if (Math.random() < dt * 9) {
        const pt = crack.points[Math.floor(Math.random() * crack.points.length)];
        emitCrackSteam(state, pt.x, pt.y, 1);
      }

      // Check vessel proximity collision with active thermal crack segments
      if (v.mode === 'beam' || v.mode === 'freefall') {
        for (let i = 0; i < crack.points.length - 1; i++) {
          const a = crack.points[i];
          const b = crack.points[i + 1];
          const res = pointToSegmentDistance(v.x, v.y, a.x, a.y, b.x, b.y);
          if (res.dist < crack.hazardRadius) {
            vesselHitCrack = true;
            break;
          }
        }
      }

      if (crack.timer <= 0) {
        crack.state = 'cooling';
        crack.timer = crack.cycleOffset;
      }
    } else if (crack.state === 'cooling') {
      const p = clamp(crack.timer / crack.cycleOffset, 0, 1);
      crack.intensity = p * 0.48;
      crack.progress = 0.4 + p * 0.6;
      if (crack.timer <= 0) {
        crack.state = 'dormant';
        crack.timer = 1.6 + seededNoise(crack.id * 9.3 + state.elapsedTime) * 2.4;
      }
    }
  }

  // Slight pressure bonus per active crack line
  if (activeCount > 0) {
    state.thermalPressure = clamp(state.thermalPressure + activeCount * 0.22 * dt, 0, 100);
  }

  // Apply hazard penalty if vessel lingers over an active fissure
  if (vesselHitCrack) {
    v.integrity = clamp(v.integrity - CRACKS.vesselDamagePerSec * dt, 0, 100);
    v.scorchFlash = 0.9;
    v.tipVel += Math.sin(state.ambientPhase * 18) * CRACKS.vesselTipImpulse * dt * 2.2;
    state.thermalPressure = clamp(state.thermalPressure + CRACKS.vesselThermalSpike * dt * 0.45, 0, 100);
    state.shakeIntensity = Math.max(state.shakeIntensity, 2.8);
    if (v.crackPenaltyCooldown <= 0) {
      v.crackPenaltyCooldown = 0.55;
      hooks.onVesselScorched?.();
    }
  } else {
    v.scorchFlash = clamp(v.scorchFlash - dt * 2.4, 0, 1);
  }
  v.crackPenaltyCooldown = Math.max(0, v.crackPenaltyCooldown - dt);

  state.thermalDangerPulse =
    state.thermalPressure >= CRACKS.dangerThreshold
      ? 0.5 + 0.5 * Math.sin(state.ambientPhase * 9)
      : 0;

  return { vesselHitCrack };
}
