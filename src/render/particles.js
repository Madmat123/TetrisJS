export function createParticles() {
  return [];
}

export function burst(board, block, x, y, color, count = 14) {
  const particles = [];
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 0.02 + Math.random() * 0.08;
    particles.push({
      x: x + block / 2,
      y: y + block / 2,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 0.02,
      life: 1,
      decay: 0.01 + Math.random() * 0.015,
      size: 2 + Math.random() * 4,
      color,
    });
  }
  return particles;
}

export function updateParticles(particles, dt) {
  for (const p of particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 0.0006;
    p.life -= p.decay * dt;
  }
  return particles.filter((p) => p.life > 0);
}

export function drawParticles(ctx, particles, block) {
  for (const p of particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x * block - p.size / 2, p.y * block - p.size / 2, p.size, p.size);
    ctx.restore();
  }
}