import { WORLD } from './config.js';
import { clamp, damp } from './math.js';

let maskCanvas = null;
let maskCtx = null;

function ensureMaskCanvas() {
  if (!maskCanvas) {
    maskCanvas = document.createElement('canvas');
    maskCanvas.width = WORLD.width;
    maskCanvas.height = WORLD.height;
    maskCtx = maskCanvas.getContext('2d');
  }
  return { maskCanvas, maskCtx };
}

export function updateSpotlight(state, dt, pointerWorldX = null) {
  const s = state.spotlight;
  if (!s.enabled) return;

  s.sweepPhase += dt * s.sweepSpeed;
  // Smooth oscillating pyrometer lantern sweep across the entire kiln chamber
  const baseSweep = Math.PI / 2 + Math.sin(s.sweepPhase) * s.sweepAmplitude;

  // Allow tiny subtle mouse pull so attentive players feel connected without cheating the cone
  if (typeof pointerWorldX === 'number') {
    const targetBias = clamp(((pointerWorldX - WORLD.width * 0.5) / (WORLD.width * 0.5)) * 0.14, -0.14, 0.14);
    s.pointerBias = damp(s.pointerBias, targetBias, 3.0, dt);
  } else {
    s.pointerBias = damp(s.pointerBias, 0, 2.0, dt);
  }

  s.angle = baseSweep + s.pointerBias;
}

export function drawSpotlightOverlay(ctx, state) {
  const s = state.spotlight;
  if (!s.enabled) return;

  const { maskCanvas: mCanvas, maskCtx: mCtx } = ensureMaskCanvas();
  mCtx.clearRect(0, 0, WORLD.width, WORLD.height);

  // Heavy smoked-kiln shadow veil (not 100% pitch black so silhouettes remain readable & fair)
  mCtx.globalCompositeOperation = 'source-over';
  mCtx.fillStyle = 'rgba(10, 6, 4, 0.87)';
  mCtx.fillRect(0, 0, WORLD.width, WORLD.height);

  mCtx.globalCompositeOperation = 'destination-out';

  // 1. Primary rotating volumetric pyrometer spotlight cone
  const coneGrad = mCtx.createRadialGradient(s.originX, s.originY, 18, s.originX, s.originY, s.coneRange);
  coneGrad.addColorStop(0, 'rgba(0,0,0,0.98)');
  coneGrad.addColorStop(0.68, 'rgba(0,0,0,0.94)');
  coneGrad.addColorStop(1, 'rgba(0,0,0,0)');

  mCtx.fillStyle = coneGrad;
  mCtx.beginPath();
  mCtx.moveTo(s.originX, s.originY);
  mCtx.arc(s.originX, s.originY, s.coneRange, s.angle - s.coneHalfAngle, s.angle + s.coneHalfAngle);
  mCtx.closePath();
  mCtx.fill();

  // Soft outer penumbra wings
  const wingGrad = mCtx.createRadialGradient(s.originX, s.originY, 30, s.originX, s.originY, s.coneRange * 0.92);
  wingGrad.addColorStop(0, 'rgba(0,0,0,0.36)');
  wingGrad.addColorStop(0.75, 'rgba(0,0,0,0.28)');
  wingGrad.addColorStop(1, 'rgba(0,0,0,0)');
  mCtx.fillStyle = wingGrad;
  mCtx.beginPath();
  mCtx.moveTo(s.originX, s.originY);
  mCtx.arc(
    s.originX,
    s.originY,
    s.coneRange * 0.92,
    s.angle - s.coneHalfAngle - 0.14,
    s.angle + s.coneHalfAngle + 0.14
  );
  mCtx.closePath();
  mCtx.fill();

  // 2. Small intimate lantern halo around the ceramic vessel so player always tracks its rock/tip
  const v = state.vessel;
  const vesselHalo = mCtx.createRadialGradient(v.x, v.y - 16, 14, v.x, v.y - 16, 138);
  vesselHalo.addColorStop(0, 'rgba(0,0,0,0.88)');
  vesselHalo.addColorStop(0.55, 'rgba(0,0,0,0.45)');
  vesselHalo.addColorStop(1, 'rgba(0,0,0,0)');
  mCtx.fillStyle = vesselHalo;
  mCtx.beginPath();
  mCtx.arc(v.x, v.y - 16, 138, 0, Math.PI * 2);
  mCtx.fill();

  // 3. Faint ember halo around the firing goal cradle
  const g = state.goal;
  const goalHalo = mCtx.createRadialGradient(g.x, g.y, 12, g.x, g.y, 118);
  goalHalo.addColorStop(0, 'rgba(0,0,0,0.68)');
  goalHalo.addColorStop(1, 'rgba(0,0,0,0)');
  mCtx.fillStyle = goalHalo;
  mCtx.beginPath();
  mCtx.arc(g.x, g.y, 118, 0, Math.PI * 2);
  mCtx.fill();

  // 4. Punch faint visibility over active/telegraphing thermal crack centers (glow pierces smoke!)
  for (const crack of state.cracks) {
    if (crack.state === 'dormant' || crack.intensity < 0.08) continue;
    const mid = crack.points[Math.floor(crack.points.length / 2)];
    const r = 58 + crack.intensity * 36;
    const cGrad = mCtx.createRadialGradient(mid.x, mid.y, 4, mid.x, mid.y, r);
    cGrad.addColorStop(0, `rgba(0,0,0,${(0.35 + crack.intensity * 0.42).toFixed(2)})`);
    cGrad.addColorStop(1, 'rgba(0,0,0,0)');
    mCtx.fillStyle = cGrad;
    mCtx.beginPath();
    mCtx.arc(mid.x, mid.y, r, 0, Math.PI * 2);
    mCtx.fill();
  }

  // Draw the composite shadow mask onto main scene
  ctx.save();
  ctx.drawImage(mCanvas, 0, 0);

  // Subtle warm brass volumetric haze inside the cone beam
  const beamTint = ctx.createRadialGradient(s.originX, s.originY, 12, s.originX, s.originY, s.coneRange * 0.85);
  beamTint.addColorStop(0, 'rgba(255, 224, 152, 0.22)');
  beamTint.addColorStop(0.35, 'rgba(255, 198, 110, 0.08)');
  beamTint.addColorStop(1, 'rgba(255, 160, 72, 0)');
  ctx.fillStyle = beamTint;
  ctx.beginPath();
  ctx.moveTo(s.originX, s.originY);
  ctx.arc(s.originX, s.originY, s.coneRange * 0.85, s.angle - s.coneHalfAngle, s.angle + s.coneHalfAngle);
  ctx.closePath();
  ctx.fill();

  // Overhead brass pyrometer lantern fixture indicator
  ctx.save();
  ctx.translate(s.originX, Math.max(8, s.originY + 28));
  ctx.rotate(s.angle - Math.PI / 2);
  ctx.fillStyle = '#3b281a';
  ctx.strokeStyle = '#d4a24c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-18, -4);
  ctx.lineTo(18, -4);
  ctx.lineTo(28, 16);
  ctx.lineTo(-28, 16);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 226, 150, 0.85)';
  ctx.beginPath();
  ctx.ellipse(0, 15, 22, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.restore();
}
