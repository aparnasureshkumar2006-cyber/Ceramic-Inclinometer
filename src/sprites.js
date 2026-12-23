import { PALETTE, WORLD } from './config.js';
import { seededNoise } from './math.js';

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
