import { PALETTE, PHYSICS, WORLD } from './config.js';
import { clamp, radToDeg } from './math.js';
import { drawCeramicVessel, drawKilnBackdrop, drawPlumbBob } from './sprites.js';
import { drawParticles } from './particles.js';
import { drawSpotlightOverlay } from './spotlight.js';

function drawRoundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawCouplingRods(ctx, state) {
  const drawn = new Set();
  for (const node of state.nodes) {
    if (node.coupledTo === null) continue;
    const key = [Math.min(node.id, node.coupledTo), Math.max(node.id, node.coupledTo)].join('-');
    if (drawn.has(key)) continue;
    drawn.add(key);

    const other = state.nodes[node.coupledTo];
    if (!other) continue;
    ctx.save();
    ctx.strokeStyle = 'rgba(212, 162, 76, 0.2)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.moveTo(node.x, node.y);
    ctx.lineTo(other.x, other.y);
    ctx.stroke();
    ctx.restore();
  }
}

function drawSwitchbackChutes(ctx, state) {
  for (const chute of state.chutes) {
    const sourceNode = state.nodes[chute.fromNode];
    const ready = sourceNode && sourceNode.alignedWithTarget;
    const glow = Math.max(chute.activeGlow, ready ? 0.52 : 0.14);

    ctx.save();
    // Outer stone shadow rail
    ctx.strokeStyle = 'rgba(10, 6, 4, 0.72)';
    ctx.lineWidth = 26;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(chute.p0.x, chute.p0.y);
    ctx.quadraticCurveTo(chute.p1.x, chute.p1.y, chute.p2.x, chute.p2.y);
    ctx.stroke();

    // Terracotta ceramic chute channel
    ctx.strokeStyle = ready ? '#8a5d42' : '#583829';
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(chute.p0.x, chute.p0.y);
    ctx.quadraticCurveTo(chute.p1.x, chute.p1.y, chute.p2.x, chute.p2.y);
    ctx.stroke();

    // Inner celadon glaze guide groove
    ctx.strokeStyle = ready ? `rgba(150, 197, 186, ${0.55 + glow * 0.4})` : 'rgba(109, 155, 147, 0.26)';
    ctx.lineWidth = 5;
    ctx.setLineDash([10, 8]);
    ctx.lineDashOffset = -state.ambientPhase * (ready ? 36 : 12);
    ctx.beginPath();
    ctx.moveTo(chute.p0.x, chute.p0.y);
    ctx.quadraticCurveTo(chute.p1.x, chute.p1.y, chute.p2.x, chute.p2.y);
    ctx.stroke();
    ctx.setLineDash([]);

    // Brass collar caps at entry and exit
    for (const pt of [chute.p0, chute.p2]) {
      ctx.fillStyle = PALETTE.brassDark;
      ctx.strokeStyle = ready ? PALETTE.brassBright : PALETTE.brassMid;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawGoalCradle(ctx, state) {
  const g = state.goal;
  const glow = 0.55 + 0.25 * Math.sin(state.ambientPhase * 3.4) + g.fireGlow * 0.65;

  ctx.save();
  ctx.translate(g.x, g.y);

  // Warm radiant kiln firing mouth halo
  const halo = ctx.createRadialGradient(0, -10, 8, 0, -10, 96);
  halo.addColorStop(0, `rgba(255, 194, 96, ${(0.34 * glow).toFixed(3)})`);
  halo.addColorStop(0.55, `rgba(232, 102, 32, ${(0.18 * glow).toFixed(3)})`);
  halo.addColorStop(1, 'rgba(232, 102, 32, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, -10, 96, 0, Math.PI * 2);
  ctx.fill();

  // Arched refractory brick kiln portal
  ctx.fillStyle = '#2d1c14';
  ctx.strokeStyle = PALETTE.brassMid;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, -6, 44, Math.PI, Math.PI * 2);
  ctx.lineTo(44, 34);
  ctx.lineTo(-44, 34);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Inner firing chamber recess
  const inner = ctx.createLinearGradient(0, -44, 0, 30);
  inner.addColorStop(0, '#ffbd68');
  inner.addColorStop(0.55, '#d65e1f');
  inner.addColorStop(1, '#581f0e');
  ctx.fillStyle = inner;
  ctx.globalAlpha = clamp(0.65 + g.fireGlow * 0.35, 0, 1);
  ctx.beginPath();
  ctx.arc(0, -6, 33, Math.PI, Math.PI * 2);
  ctx.lineTo(33, 28);
  ctx.lineTo(-33, 28);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;

  // Expanding firing-glaze resonance rings when vessel enters the kiln cradle
  if (state.mode === 'won' && state.winFireTimer > 0) {
    for (let i = 0; i < 3; i++) {
      const phase = ((state.winFireTimer * 1.1 + i * 0.33) % 1);
      const radius = 26 + phase * 92;
      ctx.strokeStyle = `rgba(255, 224, 148, ${((1 - phase) * 0.65).toFixed(2)})`;
      ctx.lineWidth = 3 * (1 - phase) + 0.8;
      ctx.beginPath();
      ctx.arc(0, -6, radius, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Stoneware pedestal shelf
  ctx.fillStyle = PALETTE.stonewareMid;
  drawRoundRect(ctx, -50, 26, 100, 12, 4);
  ctx.fill();
  ctx.strokeStyle = PALETTE.brassDark;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Label plate
  ctx.font = '700 10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.brassBright;
  ctx.fillText(g.label, 0, 52);

  ctx.restore();
}

function drawInclinometerBeam(ctx, node, isActive, state) {
  ctx.save();
  ctx.translate(node.x, node.y);

  // Brass fulcrum protractor arc behind the beam
  ctx.save();
  ctx.strokeStyle = isActive ? 'rgba(241, 208, 123, 0.45)' : 'rgba(184, 136, 54, 0.2)';
  ctx.lineWidth = 2;
  const arcR = 54;
  ctx.beginPath();
  ctx.arc(0, 0, arcR, Math.PI * 0.18, Math.PI * 0.82);
  ctx.stroke();

  // Safe switchback target-angle arc band on the protractor
  if (node.transferGate) {
    const startA = Math.PI / 2 - node.transferGate.maxAngle;
    const endA = Math.PI / 2 - node.transferGate.minAngle;
    ctx.strokeStyle = node.alignedWithTarget
      ? 'rgba(116, 210, 153, 0.72)'
      : 'rgba(246, 184, 76, 0.42)';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, arcR, startA, endA);
    ctx.stroke();
  }

  // Degree tick marks along bottom protractor arc
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = isActive ? 'rgba(241, 208, 123, 0.55)' : 'rgba(184, 136, 54, 0.24)';
  for (let i = -3; i <= 3; i++) {
    const a = Math.PI / 2 + i * 0.18;
    const r0 = i === 0 ? arcR - 7 : arcR - 4;
    const r1 = i === 0 ? arcR + 7 : arcR + 4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
    ctx.stroke();
  }

  // Tiny center balance jewel that glows green when plumb-bob & meniscus align
  const isBalanced = Math.abs(node.meniscusPos) < 0.16 && Math.abs(node.plumbAngle) < 0.14;
  if (isBalanced) {
    ctx.fillStyle = PALETTE.safe;
    ctx.shadowColor = PALETTE.safe;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(0, arcR, 3.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Rotate into beam frame
  ctx.save();
  ctx.rotate(node.angle);

  const w = node.halfLen * 2;
  const h = node.thickness;

  // Drop shadow under beam
  ctx.fillStyle = 'rgba(0, 0, 0, 0.46)';
  drawRoundRect(ctx, -node.halfLen + 3, -h / 2 + 8, w, h, 8);
  ctx.fill();

  // Main ceramic stoneware & celadon-glazed inclinometer body
  const beamGrad = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  beamGrad.addColorStop(0, isActive ? '#e8dcc3' : '#cfc2aa');
  beamGrad.addColorStop(0.26, isActive ? PALETTE.celadonBright : PALETTE.celadonGlaze);
  beamGrad.addColorStop(0.75, PALETTE.celadonDeep);
  beamGrad.addColorStop(1, '#1d322e');
  ctx.fillStyle = beamGrad;
  drawRoundRect(ctx, -node.halfLen, -h / 2, w, h, 7);
  ctx.fill();

  // Brass rim border (brighter on selected active node)
  ctx.strokeStyle = isActive ? PALETTE.brassBright : PALETTE.brassMid;
  ctx.lineWidth = isActive ? 3 : 2;
  ctx.stroke();

  // Top glazed ceramic track lip (rolling surface)
  ctx.fillStyle = 'rgba(255, 244, 218, 0.35)';
  ctx.fillRect(-node.halfLen + 10, -h / 2 + 1, w - 20, 3);

  // Brass engraved degree tick inlays across beam length
  ctx.strokeStyle = 'rgba(241, 208, 123, 0.42)';
  ctx.lineWidth = 1.2;
  const ticks = Math.floor(node.halfLen / 28);
  for (let i = -ticks; i <= ticks; i++) {
    const tx = i * 28;
    const th = i === 0 ? 11 : i % 2 === 0 ? 7 : 4;
    ctx.beginPath();
    ctx.moveTo(tx, -h / 2 + 3);
    ctx.lineTo(tx, -h / 2 + 3 + th);
    ctx.stroke();
  }

  // Recessed glass kiln-glaze spirit-level tube + meniscus bubble
  const tubeW = Math.min(138, node.halfLen * 0.72);
  const tubeH = 9;
  const tubeX = -tubeW / 2;
  const tubeY = -tubeH / 2 + 3;
  ctx.fillStyle = 'rgba(18, 12, 9, 0.72)';
  drawRoundRect(ctx, tubeX, tubeY, tubeW, tubeH, 5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(241, 208, 123, 0.55)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Center zero hairlines
  ctx.strokeStyle = 'rgba(255, 245, 224, 0.7)';
  ctx.beginPath();
  ctx.moveTo(-7, tubeY - 1);
  ctx.lineTo(-7, tubeY + tubeH + 1);
  ctx.moveTo(7, tubeY - 1);
  ctx.lineTo(7, tubeY + tubeH + 1);
  ctx.stroke();

  // Live liquid amber glaze meniscus bubble
  const bubbleX = node.meniscusPos * (tubeW * 0.41);
  const bubbleCentered = Math.abs(node.meniscusPos) < 0.16;
  const bubbleGrad = ctx.createRadialGradient(bubbleX - 2, tubeY + 3, 1, bubbleX, tubeY + 4.5, 9);
  bubbleGrad.addColorStop(0, bubbleCentered ? '#d6ffe6' : PALETTE.meniscusGlow);
  bubbleGrad.addColorStop(1, bubbleCentered ? '#51b87c' : PALETTE.meniscusLiquid);
  ctx.fillStyle = bubbleGrad;
  drawRoundRect(ctx, bubbleX - 9, tubeY + 1.5, 18, tubeH - 3, 3);
  ctx.fill();

  // End bumper caps (glow green/gold on exit side when graded for switchback!)
  const leftIsExit = node.exitDir === 'left';
  const rightIsExit = node.exitDir === 'right';
  const drawBumper = (xPos, isExit, flash) => {
    ctx.fillStyle =
      flash > 0.05
        ? PALETTE.danger
        : isExit && node.alignedWithTarget
          ? PALETTE.safe
          : isExit
            ? PALETTE.warn
            : PALETTE.brassDark;
    drawRoundRect(ctx, xPos - 5, -h / 2 - 4, 10, h + 8, 3);
    ctx.fill();
    ctx.strokeStyle = PALETTE.brassBright;
    ctx.lineWidth = 1.2;
    ctx.stroke();
  };
  drawBumper(-node.halfLen + 2, leftIsExit, node.bumperFlashLeft);
  drawBumper(node.halfLen - 2, rightIsExit, node.bumperFlashRight);

  // Direction alignment chevron on the switchback exit lip
  if (leftIsExit || rightIsExit) {
    const dir = rightIsExit ? 1 : -1;
    const chevX = dir * (node.halfLen - 24);
    const pulse = 0.55 + 0.45 * Math.sin(state.ambientPhase * 6.5);
    ctx.strokeStyle = node.alignedWithTarget
      ? `rgba(116, 210, 153, ${(0.72 + pulse * 0.28).toFixed(2)})`
      : `rgba(246, 184, 76, ${(0.45 + pulse * 0.35).toFixed(2)})`;
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(chevX - dir * 7, -6);
    ctx.lineTo(chevX + dir * 3, 0);
    ctx.lineTo(chevX - dir * 7, 6);
    ctx.stroke();
  }

  ctx.restore(); // exit beam rotation

  // Brass fulcrum hub pin
  const hubGrad = ctx.createRadialGradient(-3, -3, 2, 0, 0, 14);
  hubGrad.addColorStop(0, PALETTE.brassBright);
  hubGrad.addColorStop(0.65, PALETTE.brassMid);
  hubGrad.addColorStop(1, PALETTE.brassDark);
  ctx.fillStyle = hubGrad;
  ctx.beginPath();
  ctx.arc(0, 0, isActive ? 13 : 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#24150c';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Tiny active indicator ring around selected node
  if (isActive && state.mode === 'playing') {
    const pulse = 0.55 + 0.35 * Math.sin(state.ambientPhase * 5.2);
    ctx.strokeStyle = `rgba(241, 208, 123, ${pulse.toFixed(2)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 19 + pulse * 3, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Compact node label + live degree badge mounted as an engraved brass side plate
  const deg = radToDeg(node.angle);
  const labelText = `${node.label}  ${deg >= 0 ? '+' : ''}${deg.toFixed(1)}°`;
  ctx.font = '700 10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  const plateX = node.exitDir === 'right' ? -node.halfLen + 48 : node.halfLen - 48;
  const plateY = node.thickness * 0.5 + 16;
  ctx.fillStyle = 'rgba(18, 11, 8, 0.78)';
  drawRoundRect(ctx, plateX - 46, plateY - 11, 92, 16, 4);
  ctx.fill();
  ctx.strokeStyle = isActive ? 'rgba(241, 208, 123, 0.45)' : 'rgba(184, 136, 54, 0.22)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = isActive ? PALETTE.brassBright : PALETTE.textMuted;
  ctx.fillText(labelText, plateX, plateY + 1);

  ctx.restore();
}

function drawDecorativeWalls(ctx, state) {
  for (const w of state.walls) {
    ctx.save();
    ctx.strokeStyle = '#6f5543';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(w.x1, w.y1);
    ctx.lineTo(w.x2, w.y2);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.brassMid;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }
}

function drawThermalCracks(ctx, state, overSpotlight = false) {
  if (!state.hasThermalCracks || state.cracks.length === 0) return;

  for (const crack of state.cracks) {
    if (crack.state === 'dormant' && crack.intensity < 0.04) continue;
    if (overSpotlight && crack.state !== 'active' && crack.state !== 'telegraph') continue;

    const pts = crack.points;
    const drawCount = Math.max(2, Math.floor(pts.length * crack.progress));

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const alphaBase = overSpotlight
      ? crack.state === 'active'
        ? 0.58 * crack.intensity
        : 0.28 * crack.intensity
      : 0.95 * crack.intensity;

    const strokePoly = (arr, maxCount) => {
      ctx.beginPath();
      ctx.moveTo(arr[0].x, arr[0].y);
      for (let i = 1; i < Math.min(arr.length, maxCount); i++) {
        ctx.lineTo(arr[i].x, arr[i].y);
      }
      ctx.stroke();
    };

    // Scorch halo
    ctx.strokeStyle =
      crack.state === 'active'
        ? `rgba(255, 86, 22, ${(alphaBase * 0.42).toFixed(2)})`
        : `rgba(232, 138, 42, ${(alphaBase * 0.28).toFixed(2)})`;
    ctx.lineWidth = crack.state === 'active' ? 18 : 10;
    strokePoly(pts, drawCount);

    // Outer fissure ember rim
    ctx.strokeStyle =
      crack.state === 'active'
        ? `rgba(255, 118, 34, ${alphaBase.toFixed(2)})`
        : `rgba(246, 178, 72, ${(alphaBase * 0.85).toFixed(2)})`;
    ctx.lineWidth = crack.state === 'active' ? 6.5 : 3.2;
    if (crack.state === 'telegraph') {
      ctx.setLineDash([7, 7]);
    }
    strokePoly(pts, drawCount);

    // Branch fissure
    if (drawCount >= Math.floor(pts.length * 0.5) && crack.branchPoints.length >= 2) {
      ctx.lineWidth = crack.state === 'active' ? 3.4 : 1.8;
      strokePoly(crack.branchPoints, crack.branchPoints.length);
    }

    // Blazing white-gold fissure core
    ctx.setLineDash([]);
    ctx.strokeStyle = `rgba(255, 245, 210, ${(alphaBase * (crack.state === 'active' ? 0.98 : 0.6)).toFixed(2)})`;
    ctx.lineWidth = crack.state === 'active' ? 2.4 : 1.1;
    strokePoly(pts, drawCount);

    ctx.restore();
  }
}

export function renderScene(ctx, state) {
  ctx.save();

  // Micro screen shake on bumper hits, thermal snaps, or vessel shatter
  if (state.shakeIntensity > 0.15) {
    const sx = (Math.random() - 0.5) * state.shakeIntensity * 2;
    const sy = (Math.random() - 0.5) * state.shakeIntensity * 2;
    ctx.translate(sx, sy);
  }

  drawKilnBackdrop(ctx, state);
  drawThermalCracks(ctx, state, false);
  drawCouplingRods(ctx, state);
  drawSwitchbackChutes(ctx, state);
  drawDecorativeWalls(ctx, state);
  drawGoalCradle(ctx, state);

  for (const node of state.nodes) {
    drawPlumbBob(ctx, node, node.id === state.activeNodeIndex);
    drawInclinometerBeam(ctx, node, node.id === state.activeNodeIndex, state);
  }

  drawCeramicVessel(ctx, state);
  drawParticles(ctx, state);
  drawSpotlightOverlay(ctx, state);
  // Let incandescent thermal fissures shimmer faintly through the smoke veil
  drawThermalCracks(ctx, state, true);

  // Subtle kiln-frame inner vignette
  const vig = ctx.createRadialGradient(WORLD.width / 2, WORLD.height / 2, 410, WORLD.width / 2, WORLD.height / 2, 760);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(8,4,2,0.52)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);

  ctx.restore();
}

export function getHitNodeId(state, worldX, worldY) {
  let bestId = null;
  let bestDist = Infinity;
  for (const node of state.nodes) {
    const dx = worldX - node.x;
    const dy = worldY - node.y;
    const c = Math.cos(-node.angle);
    const s = Math.sin(-node.angle);
    const lx = dx * c - dy * s;
    const ly = dx * s + dy * c;
    if (Math.abs(lx) <= node.halfLen + 26 && Math.abs(ly) <= node.thickness + 38) {
      const dist = Math.hypot(dx, dy);
      if (dist < bestDist) {
        bestDist = dist;
        bestId = node.id;
      }
    }
  }
  return bestId;
}
