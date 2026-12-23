import { PALETTE } from './config.js';
import { clamp } from './math.js';

export function spawnAmbientEmber(state, width = 1280, height = 720) {
  if (state.particles.length > 220) return;
  state.particles.push({
    kind: 'ember',
    x: 80 + Math.random() * (width - 160),
    y: height - 20 + Math.random() * 25,
    vx: (Math.random() - 0.5) * 26,
    vy: -(24 + Math.random() * 44),
    size: 1.5 + Math.random() * 2.5,
    life: 0,
    maxLife: 4.5 + Math.random() * 4.5,
    color: Math.random() > 0.35 ? PALETTE.emberHot : PALETTE.emberGlow,
    gravity: -8,
    alpha: 0.3 + Math.random() * 0.55,
  });
}

export function emitGlazeSparks(state, x, y, count = 12, color = PALETTE.brassBright) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 45 + Math.random() * 145;
    state.particles.push({
      kind: 'spark',
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 35,
      size: 2 + Math.random() * 2.8,
      life: 0,
      maxLife: 0.35 + Math.random() * 0.45,
      color,
      gravity: 260,
      alpha: 0.95,
    });
  }
}

export function emitClayDust(state, x, y, dirX = 0, count = 7) {
  for (let i = 0; i < count; i++) {
    state.particles.push({
      kind: 'dust',
      x: x + (Math.random() - 0.5) * 16,
      y: y + (Math.random() - 0.5) * 8,
      vx: dirX * (20 + Math.random() * 45) + (Math.random() - 0.5) * 35,
      vy: -(18 + Math.random() * 38),
      size: 4 + Math.random() * 6,
      life: 0,
      maxLife: 0.5 + Math.random() * 0.45,
      color: '#c9b393',
      gravity: -12,
      alpha: 0.42,
    });
  }
}

export function emitShatterShards(state, x, y, count = 26) {
  const colors = [PALETTE.celadonGlaze, PALETTE.celadonBright, PALETTE.cobaltAccent, PALETTE.stonewareLight, PALETTE.brassMid];
  for (let i = 0; i < count; i++) {
    const angle = -Math.PI + Math.random() * Math.PI * 1.45 - 0.22;
    const speed = 90 + Math.random() * 260;
    state.particles.push({
      kind: 'shard',
      x: x + (Math.random() - 0.5) * 14,
      y: y + (Math.random() - 0.5) * 18,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 60,
      size: 5 + Math.random() * 8,
      rot: Math.random() * Math.PI * 2,
      rotVel: (Math.random() - 0.5) * 14,
      life: 0,
      maxLife: 1.0 + Math.random() * 0.9,
      color: colors[i % colors.length],
      gravity: 580,
      alpha: 1,
    });
  }
}

export function emitCrackSteam(state, x, y, count = 5) {
  for (let i = 0; i < count; i++) {
    state.particles.push({
      kind: 'spark',
      x: x + (Math.random() - 0.5) * 20,
      y: y + (Math.random() - 0.5) * 20,
      vx: (Math.random() - 0.5) * 70,
      vy: -(40 + Math.random() * 90),
      size: 1.8 + Math.random() * 2.5,
      life: 0,
      maxLife: 0.38 + Math.random() * 0.4,
      color: Math.random() > 0.4 ? PALETTE.crackCore : PALETTE.crackEdge,
      gravity: -20,
      alpha: 0.9,
    });
  }
}

export function emitKilnVictoryBurst(state, x, y) {
  emitGlazeSparks(state, x, y - 10, 32, PALETTE.brassBright);
  emitGlazeSparks(state, x, y - 16, 20, PALETTE.celadonBright);
  emitGlazeSparks(state, x, y - 8, 16, PALETTE.emberHot);
}

export function updateParticles(state, dt) {
  if (Math.random() < dt * 7.5) {
    spawnAmbientEmber(state);
  }

  const list = state.particles;
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i];
    p.life += dt;
    if (p.life >= p.maxLife) {
      list.splice(i, 1);
      continue;
    }
    p.vy += p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind === 'ember') {
      p.vx += Math.sin(state.ambientPhase * 1.9 + i * 0.7) * 10 * dt;
    }
    if (p.kind === 'shard') {
      p.rot += p.rotVel * dt;
    }
  }
}

export function drawParticles(ctx, state) {
  for (const p of state.particles) {
    const t = p.life / p.maxLife;
    const fade = p.kind === 'ember' ? Math.sin(clamp(t, 0, 1) * Math.PI) : 1 - t;
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.alpha * fade);
    if (p.kind === 'shard') {
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(-p.size * 0.6, -p.size * 0.4);
      ctx.lineTo(p.size * 0.7, -p.size * 0.15);
      ctx.lineTo(p.size * 0.25, p.size * 0.65);
      ctx.lineTo(-p.size * 0.45, p.size * 0.35);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(20, 10, 6, 0.5)';
      ctx.lineWidth = 1;
      ctx.stroke();
    } else if (p.kind === 'dust') {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.7 + t * 0.9), 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = p.kind === 'ember' ? 8 : 6;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
