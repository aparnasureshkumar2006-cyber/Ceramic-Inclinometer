import { PALETTE, PHYSICS, WORLD } from './config.js';
import { clamp, seededNoise } from './math.js';

let backdropCache = null;

function createBrickBackdrop() {
  const off = document.createElement('canvas');
  off.width = WORLD.width;
  off.height = WORLD.height;
  const ctx = off.getContext('2d');

  // Deep smoked kiln backdrop gradient
  const bg = ctx.createRadialGradient(WORLD.width * 0.5, WORLD.height * 0.62, 60, WORLD.width * 0.5, WORLD.height * 0.45, 760);
  bg.addColorStop(0, '#3a2318');
  bg.addColorStop(0.5, '#221610');
  bg.addColorStop(1, '#100a08');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);

  // Subtle refractory brick masonry courses
  const brickH = 26;
  const brickW = 68;
  for (let row = 0; row < Math.ceil(WORLD.height / brickH); row++) {
    const y = row * brickH;
    const offset = row % 2 === 0 ? 0 : brickW * 0.5;
    for (let col = -1; col <= Math.ceil(WORLD.width / brickW) + 1; col++) {
      const x = col * brickW + offset;
      const n = seededNoise(row * 17.3 + col * 9.7);
      const tone = n > 0.66 ? PALETTE.brickWarm : n > 0.3 ? PALETTE.brickMid : PALETTE.brickDeep;
      ctx.fillStyle = tone;
      ctx.globalAlpha = 0.28 + n * 0.16;
      ctx.fillRect(x + 1, y + 1, brickW - 2, brickH - 2);
      // Warm ash edge highlight
      ctx.fillStyle = 'rgba(218, 165, 108, 0.045)';
      ctx.fillRect(x + 2, y + 2, brickW - 4, 2);
    }
  }
  ctx.globalAlpha = 1;

  // Recessed grand pottery kiln arches framing the chamber
  const arches = [
    { cx: WORLD.width * 0.5, cy: 760, rx: 560, ry: 660, color: 'rgba(18, 11, 8, 0.52)', rim: 'rgba(116, 74, 48, 0.34)' },
    { cx: WORLD.width * 0.5, cy: 765, rx: 410, ry: 520, color: 'rgba(26, 16, 11, 0.24)', rim: 'rgba(148, 92, 54, 0.24)' },
  ];
  for (const a of arches) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(a.cx, a.cy, a.rx, a.ry, 0, Math.PI, Math.PI * 2);
    ctx.strokeStyle = a.rim;
    ctx.lineWidth = 24;
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(a.cx, a.cy, a.rx - 14, a.ry - 14, 0, Math.PI, Math.PI * 2);
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();
  }

  // Side refractory stone buttresses
  const pillarGradL = ctx.createLinearGradient(0, 0, 125, 0);
  pillarGradL.addColorStop(0, 'rgba(12, 8, 6, 0.88)');
  pillarGradL.addColorStop(0.6, 'rgba(34, 22, 16, 0.45)');
  pillarGradL.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = pillarGradL;
  ctx.fillRect(0, 0, 125, WORLD.height);

  const pillarGradR = ctx.createLinearGradient(WORLD.width, 0, WORLD.width - 125, 0);
  pillarGradR.addColorStop(0, 'rgba(12, 8, 6, 0.88)');
  pillarGradR.addColorStop(0.6, 'rgba(34, 22, 16, 0.45)');
  pillarGradR.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = pillarGradR;
  ctx.fillRect(WORLD.width - 125, 0, 125, WORLD.height);

  // Kiln shelf horizontal stone shadows
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.fillRect(0, 610, WORLD.width, 110);

  // Glowing lower ash bed warmth
  const floorGlow = ctx.createRadialGradient(WORLD.width * 0.5, WORLD.height + 20, 40, WORLD.width * 0.5, WORLD.height, 560);
  floorGlow.addColorStop(0, 'rgba(232, 111, 36, 0.28)');
  floorGlow.addColorStop(0.45, 'rgba(140, 45, 19, 0.14)');
  floorGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = floorGlow;
  ctx.fillRect(0, 380, WORLD.width, 340);

  return off;
}

export function drawKilnBackdrop(ctx, state) {
  if (!backdropCache) {
    backdropCache = createBrickBackdrop();
  }
  ctx.drawImage(backdropCache, 0, 0);

  // Subtle living ember floor breathe
  const pulse = 0.08 + 0.05 * Math.sin(state.ambientPhase * 1.8);
  const breath = ctx.createRadialGradient(
    WORLD.width * 0.5,
    WORLD.height + 10,
    30,
    WORLD.width * 0.5,
    WORLD.height - 20,
    520
  );
  breath.addColorStop(0, `rgba(255, 152, 64, ${pulse.toFixed(3)})`);
  breath.addColorStop(1, 'rgba(255, 100, 30, 0)');
  ctx.fillStyle = breath;
  ctx.fillRect(0, 360, WORLD.width, 360);

  // Danger thermal rim pulse in Level 2 when cracks near 100%
  if (state.thermalDangerPulse > 0.01) {
    const dangerGrad = ctx.createRadialGradient(
      WORLD.width * 0.5,
      WORLD.height * 0.5,
      260,
      WORLD.width * 0.5,
      WORLD.height * 0.5,
      740
    );
    dangerGrad.addColorStop(0, 'rgba(255, 68, 28, 0)');
    dangerGrad.addColorStop(1, `rgba(215, 42, 18, ${(state.thermalDangerPulse * 0.24).toFixed(3)})`);
    ctx.fillStyle = dangerGrad;
    ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  }
}

/**
 * Draws the brass plumb-bob hanging from a braided linen cord beneath each node pivot.
 */
export function drawPlumbBob(ctx, node, isActive) {
  const len = PHYSICS.plumbLength;
  const anchorX = node.x;
  const anchorY = node.y + node.thickness * 0.42;
  // Plumb-bob swings smoothly in world space
  const bobAngle = node.plumbAngle;
  const bobX = anchorX + Math.sin(bobAngle) * len;
  const bobY = anchorY + Math.cos(bobAngle) * len;

  ctx.save();

  // Reference vertical plumb-line ghost
  ctx.strokeStyle = 'rgba(241, 208, 123, 0.22)';
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 4]);
  ctx.beginPath();
  ctx.moveTo(anchorX, anchorY);
  ctx.lineTo(anchorX, anchorY + len + 10);
  ctx.stroke();
  ctx.setLineDash([]);

  // Braided linen cord
  ctx.strokeStyle = isActive ? '#e9d2aa' : '#b79c73';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(anchorX, anchorY);
  ctx.lineTo(bobX, bobY);
  ctx.stroke();

  // Swing motion glow arc when deflecting hard
  const absDeflect = Math.abs(bobAngle);
  if (absDeflect > 0.1) {
    ctx.strokeStyle = absDeflect > 0.38 ? 'rgba(239, 83, 64, 0.45)' : 'rgba(246, 184, 76, 0.32)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(anchorX, anchorY, len, Math.PI / 2, Math.PI / 2 - bobAngle, bobAngle > 0);
    ctx.stroke();
  }

  // Spun brass teardrop bob
  ctx.translate(bobX, bobY);
  ctx.rotate(-bobAngle);

  const bobGrad = ctx.createLinearGradient(-8, -6, 8, 14);
  bobGrad.addColorStop(0, PALETTE.brassBright);
  bobGrad.addColorStop(0.55, PALETTE.brassMid);
  bobGrad.addColorStop(1, PALETTE.brassDark);
  ctx.fillStyle = bobGrad;

  ctx.beginPath();
  ctx.moveTo(0, -6);
  ctx.quadraticCurveTo(9, 2, 7, 9);
  ctx.quadraticCurveTo(3, 14, 0, 17); // pointed plumb tip
  ctx.quadraticCurveTo(-3, 14, -7, 9);
  ctx.quadraticCurveTo(-9, 2, 0, -6);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#2a180d';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Specular brass highlight
  ctx.fillStyle = 'rgba(255, 248, 224, 0.72)';
  ctx.beginPath();
  ctx.ellipse(-2.5, 4, 2, 4.5, 0.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Draws the fragile celadon-and-cobalt glazed amphora strapped to a brass kiln sled.
 */
export function drawCeramicVessel(ctx, state) {
  const v = state.vessel;
  if (v.mode === 'shattered') return;

  const tipRatio = clamp(Math.abs(v.tipAngle) / PHYSICS.tipCriticalAngle, 0, 1);
  const integrityRatio = clamp(v.integrity / 100, 0, 1);

  ctx.save();
  ctx.translate(v.x, v.y);
  ctx.rotate(v.worldAngle);

  // Brake clamp golden aura when Space stabilizer is held
  if (v.braking) {
    const bGlow = ctx.createRadialGradient(0, -10, 8, 0, -10, 38);
    bGlow.addColorStop(0, 'rgba(150, 197, 186, 0.42)');
    bGlow.addColorStop(1, 'rgba(150, 197, 186, 0)');
    ctx.fillStyle = bGlow;
    ctx.beginPath();
    ctx.arc(0, -10, 38, 0, Math.PI * 2);
    ctx.fill();
  }

  // Danger tip warning halo when rocking near critical angle
  if (tipRatio > 0.52) {
    ctx.save();
    ctx.strokeStyle = `rgba(239, 83, 64, ${((tipRatio - 0.5) * 1.4).toFixed(2)})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, -22, 32, -Math.PI * 0.9, -Math.PI * 0.1);
    ctx.stroke();
    ctx.restore();
  }

  // Brass kiln sled casters resting directly on the glazed beam
  ctx.fillStyle = '#2d1c12';
  ctx.strokeStyle = PALETTE.brassMid;
  ctx.lineWidth = 1.6;
  for (const cx of [-13, 13]) {
    ctx.beginPath();
    ctx.arc(cx, -3, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Strapped timber & brass cradle tray
  ctx.fillStyle = '#68442a';
  ctx.strokeStyle = PALETTE.brassBright;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(-21, -12, 42, 7, 3);
  ctx.fill();
  ctx.stroke();

  // Celadon-glazed ceramic amphora vessel silhouette
  const vaseGrad = ctx.createLinearGradient(-15, -42, 16, -8);
  vaseGrad.addColorStop(0, v.scorchFlash > 0.15 ? '#ffb982' : '#c9e6de');
  vaseGrad.addColorStop(0.35, v.scorchFlash > 0.15 ? '#e86a32' : PALETTE.celadonBright);
  vaseGrad.addColorStop(0.75, PALETTE.celadonGlaze);
  vaseGrad.addColorStop(1, PALETTE.celadonDeep);

  ctx.fillStyle = vaseGrad;
  ctx.beginPath();
  ctx.moveTo(-9, -11); // foot
  ctx.bezierCurveTo(-18, -19, -17, -33, -7, -38); // left belly
  ctx.lineTo(-9, -45); // left neck rim
  ctx.lineTo(9, -45); // right neck rim
  ctx.lineTo(7, -38); // right neck
  ctx.bezierCurveTo(17, -33, 18, -19, 9, -11); // right belly
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = v.impactFlash > 0.2 ? '#fff4da' : '#1b312d';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Decorative cobalt glaze wax-resist band around the amphora belly
  ctx.fillStyle = PALETTE.cobaltAccent;
  ctx.globalAlpha = 0.78;
  ctx.beginPath();
  ctx.ellipse(0, -25, 13.5, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Delicate twin kiln handles
  ctx.strokeStyle = PALETTE.stonewareLight;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(-11, -33, 5, Math.PI * 0.65, Math.PI * 1.55);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(11, -33, 5, -Math.PI * 0.55, Math.PI * 0.35);
  ctx.stroke();

  // Clay rim highlight
  ctx.fillStyle = PALETTE.stonewareLight;
  ctx.beginPath();
  ctx.roundRect(-10.5, -47, 21, 4, 2);
  ctx.fill();

  // Specular kiln sheen
  ctx.fillStyle = 'rgba(255, 250, 232, 0.52)';
  ctx.beginPath();
  ctx.ellipse(-5.5, -28, 2.5, 7, -0.25, 0, Math.PI * 2);
  ctx.fill();

  // Leather/brass strap holding vessel into cradle
  ctx.strokeStyle = PALETTE.brassBright;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-14, -12);
  ctx.lineTo(-10, -17);
  ctx.lineTo(10, -17);
  ctx.lineTo(14, -12);
  ctx.stroke();

  // Visible hairline craze cracks when vessel integrity drops below 75%
  if (integrityRatio < 0.75) {
    ctx.strokeStyle = integrityRatio < 0.35 ? '#ffae5c' : 'rgba(24, 14, 10, 0.75)';
    ctx.lineWidth = integrityRatio < 0.35 ? 1.5 : 1.1;
    ctx.beginPath();
    ctx.moveTo(-2, -37);
    ctx.lineTo(3, -30);
    ctx.lineTo(-1, -24);
    if (integrityRatio < 0.45) {
      ctx.lineTo(5, -18);
      ctx.moveTo(3, -30);
      ctx.lineTo(-7, -28);
    }
    ctx.stroke();
  }

  // Soft white-gold victory shimmer inside goal kiln
  if (v.mode === 'goal') {
    const winGlow = ctx.createRadialGradient(0, -28, 4, 0, -28, 42);
    winGlow.addColorStop(0, 'rgba(255, 240, 186, 0.65)');
    winGlow.addColorStop(1, 'rgba(255, 190, 90, 0)');
    ctx.fillStyle = winGlow;
    ctx.beginPath();
    ctx.arc(0, -28, 42, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}
