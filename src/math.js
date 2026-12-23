export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function damp(current, target, lambda, dt) {
  return lerp(current, target, 1 - Math.exp(-lambda * dt));
}

export function radToDeg(rad) {
  return (rad * 180) / Math.PI;
}

export function degToRad(deg) {
  return (deg * Math.PI) / 180;
}

export function distance(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

export function beamPointToWorld(node, localX, localY = 0) {
  const c = Math.cos(node.angle);
  const s = Math.sin(node.angle);
  return {
    x: node.x + localX * c - localY * s,
    y: node.y + localX * s + localY * c,
  };
}

export function beamEndpoints(node) {
  const left = beamPointToWorld(node, -node.halfLen, 0);
  const right = beamPointToWorld(node, node.halfLen, 0);
  return { left, right };
}

export function pointToSegmentDistance(px, py, ax, ay, bx, by) {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  if (lenSq <= 1e-6) {
    return {
      dist: Math.hypot(px - ax, py - ay),
      cx: ax,
      cy: ay,
      t: 0,
    };
  }
  const t = clamp(((px - ax) * abx + (py - ay) * aby) / lenSq, 0, 1);
  const cx = ax + abx * t;
  const cy = ay + aby * t;
  return {
    dist: Math.hypot(px - cx, py - cy),
    cx,
    cy,
    t,
  };
}

export function formatTime(seconds) {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const tenths = Math.floor((safe * 10) % 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export function seededNoise(seed) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}
