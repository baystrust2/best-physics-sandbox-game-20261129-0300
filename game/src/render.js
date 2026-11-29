// Tumbleworks renderer: draws the yard, every body, joints, particles and
// effects on a 2D canvas. Materials get texture and weight — wood grain,
// metal shine, rubber gloss, stone speckle — and impacts throw dust, sparks
// and confetti. The renderer never changes the simulation; it only reads it.

import { WORLD, MATERIALS, YARD } from './config.js';

export class Particles {
  constructor() {
    this.list = [];
  }

  burst(x, y, opts = {}) {
    const n = opts.n ?? 12;
    const color = opts.color ?? '#d8c9a3';
    const speed = opts.speed ?? 260;
    const size = opts.size ?? 4;
    const life = opts.life ?? 0.7;
    const gravity = opts.gravity ?? 900;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.7);
      this.list.push({
        x, y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - speed * 0.25,
        life: life * (0.6 + Math.random() * 0.6),
        maxLife: life,
        size: size * (0.6 + Math.random() * 0.8),
        color,
        gravity,
      });
    }
  }

  confetti(x, y) {
    const colors = ['#ffd166', '#ef476f', '#06d6a0', '#118ab2', '#f78c6b'];
    for (let i = 0; i < 90; i++) {
      this.list.push({
        x: x + (Math.random() - 0.5) * 120,
        y: y + (Math.random() - 0.5) * 40,
        vx: (Math.random() - 0.5) * 420,
        vy: -Math.random() * 420 - 60,
        life: 1.6 + Math.random(),
        maxLife: 2.4,
        size: 5 + Math.random() * 5,
        color: colors[i % colors.length],
        gravity: 620,
        spin: Math.random() * 10,
      });
    }
  }

  update(dt) {
    for (const p of this.list) {
      p.life -= dt;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 1 - 0.6 * dt;
    }
    this.list = this.list.filter((p) => p.life > 0 && p.y < WORLD.height + 40);
  }

  draw(ctx) {
    for (const p of this.list) {
      const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size * 0.7);
    }
    ctx.globalAlpha = 1;
  }
}

function drawSky(ctx) {
  const grad = ctx.createLinearGradient(0, 0, 0, WORLD.height);
  grad.addColorStop(0, YARD.skyTop);
  grad.addColorStop(0.75, YARD.skyBottom);
  grad.addColorStop(1, '#cfe8d8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  // Soft clouds.
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (const [x, y, s] of [[180, 110, 1], [520, 70, 0.7], [900, 130, 0.9], [1150, 80, 0.6]]) {
    ctx.beginPath();
    ctx.ellipse(x, y, 70 * s, 20 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 40 * s, y + 6, 46 * s, 16 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Distant hills.
  ctx.fillStyle = 'rgba(107, 142, 78, 0.35)';
  ctx.beginPath();
  ctx.moveTo(0, WORLD.floorY);
  ctx.quadraticCurveTo(320, WORLD.floorY - 120, 640, WORLD.floorY - 20);
  ctx.quadraticCurveTo(960, WORLD.floorY - 110, 1280, WORLD.floorY - 30);
  ctx.lineTo(1280, WORLD.floorY);
  ctx.closePath();
  ctx.fill();
}

function drawGround(ctx) {
  const floor = WORLD.floorY;
  ctx.fillStyle = YARD.ground;
  ctx.fillRect(0, floor, YARD.gapX0, WORLD.height - floor);
  ctx.fillRect(YARD.gapX1, floor, WORLD.width - YARD.gapX1, WORLD.height - floor);
  ctx.fillStyle = YARD.groundEdge;
  ctx.fillRect(0, floor, YARD.gapX0, 8);
  ctx.fillRect(YARD.gapX1, floor, WORLD.width - YARD.gapX1, 8);
  // Grass tufts on the ground edges.
  ctx.strokeStyle = '#3f5c2a';
  ctx.lineWidth = 2;
  for (let x = 20; x < YARD.gapX0 - 10; x += 46) {
    ctx.beginPath();
    ctx.moveTo(x, floor);
    ctx.lineTo(x + 4, floor - 9);
    ctx.moveTo(x + 8, floor);
    ctx.lineTo(x + 10, floor - 7);
    ctx.stroke();
  }
  for (let x = YARD.gapX1 + 20; x < WORLD.width - 10; x += 46) {
    ctx.beginPath();
    ctx.moveTo(x, floor);
    ctx.lineTo(x + 4, floor - 9);
    ctx.moveTo(x + 8, floor);
    ctx.lineTo(x + 10, floor - 7);
    ctx.stroke();
  }
  // The gap: dark pit with a warning stripe.
  const gapGrad = ctx.createLinearGradient(0, floor, 0, WORLD.height);
  gapGrad.addColorStop(0, '#233018');
  gapGrad.addColorStop(1, '#10160c');
  ctx.fillStyle = gapGrad;
  ctx.fillRect(YARD.gapX0, floor, YARD.gapX1 - YARD.gapX0, WORLD.height - floor);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('⚠ GAP ⚠', (YARD.gapX0 + YARD.gapX1) / 2, floor + 34);
}

function drawStarLine(ctx, challengeKey) {
  if (challengeKey !== 'skyhigh') return;
  ctx.save();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  ctx.setLineDash([12, 8]);
  ctx.beginPath();
  ctx.moveTo(0, YARD.starLineY);
  ctx.lineTo(WORLD.width, YARD.starLineY);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = 'bold 15px sans-serif';
  ctx.fillStyle = '#8a5a00';
  ctx.textAlign = 'left';
  ctx.fillText('★ STAR LINE — build up to here!', 16, YARD.starLineY - 10);
  ctx.restore();
}

function drawFlag(ctx, challengeKey) {
  if (challengeKey !== 'bridgegap') return;
  const fx = 1020;
  const fy = WORLD.floorY;
  ctx.save();
  ctx.strokeStyle = '#2f6b2f';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(fx, fy);
  ctx.lineTo(fx, fy - 110);
  ctx.stroke();
  ctx.fillStyle = '#06d6a0';
  ctx.beginPath();
  ctx.moveTo(fx, fy - 110);
  ctx.lineTo(fx + 62, fy - 92);
  ctx.lineTo(fx, fy - 74);
  ctx.closePath();
  ctx.fill();
  ctx.font = 'bold 13px sans-serif';
  ctx.fillStyle = '#1d5c33';
  ctx.textAlign = 'center';
  ctx.fillText('FLAG', fx + 4, fy + 18);
  ctx.restore();
}

function drawBody(ctx, b) {
  const mat = MATERIALS[b.material] || MATERIALS.wood;
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.angle);
  ctx.fillStyle = b.color || mat.fill;
  ctx.strokeStyle = mat.edge;
  ctx.lineWidth = 3;
  if (b.shape === 'circle') {
    ctx.beginPath();
    ctx.arc(0, 0, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Spokes so spin reads clearly; balloon strings for balloons.
    if (b.balloon) {
      ctx.strokeStyle = '#5a4632';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, b.r);
      ctx.lineTo(6, b.r + 34);
      ctx.lineTo(-6, b.r + 34);
      ctx.closePath();
      ctx.stroke();
    } else {
      ctx.strokeStyle = mat.grain;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(b.r * 0.8, 0);
      ctx.moveTo(0, 0);
      ctx.lineTo(-b.r * 0.55, b.r * 0.55);
      ctx.stroke();
      // Gloss highlight.
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.beginPath();
      ctx.ellipse(-b.r * 0.35, -b.r * 0.4, b.r * 0.4, b.r * 0.24, -0.6, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    const hw = b.w / 2;
    const hh = b.h / 2;
    ctx.beginPath();
    ctx.roundRect(-hw, -hh, b.w, b.h, Math.min(6, hh));
    ctx.fill();
    ctx.stroke();
    // Material texture: wood grain lines, metal rivets, stone speckles.
    ctx.strokeStyle = mat.grain;
    ctx.lineWidth = 1.5;
    if (b.material === 'wood') {
      ctx.beginPath();
      ctx.moveTo(-hw + 5, 0);
      ctx.lineTo(hw - 5, 0);
      ctx.moveTo(-hw + 5, -hh / 2);
      ctx.lineTo(hw - 5, -hh / 2);
      ctx.moveTo(-hw + 5, hh / 2);
      ctx.lineTo(hw - 5, hh / 2);
      ctx.stroke();
    } else if (b.material === 'metal') {
      ctx.fillStyle = mat.grain;
      for (const [rx, ry] of [[-hw + 8, -hh + 8], [hw - 8, -hh + 8], [-hw + 8, hh - 8], [hw - 8, hh - 8]]) {
        ctx.beginPath();
        ctx.arc(rx, ry, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.moveTo(-hw + 4, -hh + 4);
      ctx.lineTo(hw - 4, -hh + 4);
      ctx.stroke();
    } else if (b.material === 'stone') {
      ctx.fillStyle = mat.grain;
      for (const [rx, ry] of [[-hw / 2, -hh / 3], [hw / 3, hh / 4], [0, -hh / 2]]) {
        ctx.beginPath();
        ctx.arc(rx, ry, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Top shine so stacked parts read as separate.
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(-hw + 3, -hh + 3, b.w - 6, Math.min(8, hh));
  }
  ctx.restore();

  // Labels: targets get a red ring, the roller ball a flag marker.
  if (b.label === 'target') {
    ctx.save();
    ctx.strokeStyle = '#ef476f';
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    const r = Math.max(b.r || 0, b.w / 2, b.h / 2) + 8;
    ctx.arc(b.x, b.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  if (b.label === 'roller') {
    ctx.save();
    ctx.fillStyle = '#118ab2';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ROLL ME →', b.x, b.y - (b.r || 30) - 10);
    ctx.restore();
  }
  if (b.pinned && !b.hidePin) {
    ctx.save();
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('📌', b.x, b.y - Math.max(b.r || 0, b.h / 2) - 6);
    ctx.restore();
  }
}

function drawJoints(ctx, world) {
  for (const j of world.joints) {
    if (j.type === 'weld') {
      const ax = j.a.x + j.ax * j.a.cos - j.ay * j.a.sin;
      const ay = j.a.y + j.ax * j.a.sin + j.ay * j.a.cos;
      const bx = j.b.x + j.bx * j.b.cos - j.by * j.b.sin;
      const by = j.b.y + j.bx * j.b.sin + j.by * j.b.cos;
      ctx.save();
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc((ax + bx) / 2, (ay + by) / 2, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1a2632';
      ctx.font = 'bold 8px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('×', (ax + bx) / 2, (ay + by) / 2 + 3);
      ctx.restore();
    } else if (j.type === 'spring') {
      const ax = j.a.x;
      const ay = j.a.y;
      const bx = j.b.x;
      const by = j.b.y;
      ctx.save();
      ctx.strokeStyle = '#8d99ae';
      ctx.lineWidth = 2;
      ctx.beginPath();
      const segs = 12;
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const px = ax + (bx - ax) * t + (i % 2 === 0 ? 5 : -5) * Math.sin(t * Math.PI);
        const py = ay + (by - ay) * t;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();
    } else if (j.type === 'mouse') {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 209, 102, 0.9)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(j.tx, j.ty);
      const p = {
        x: j.a.x + j.ax * j.a.cos - j.ay * j.a.sin,
        y: j.a.y + j.ax * j.a.sin + j.ay * j.a.cos,
      };
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      ctx.restore();
    }
  }
}

export function drawWorld(ctx, world, particles, opts = {}) {
  const shake = opts.shake ?? 0;
  ctx.save();
  if (shake > 0.2) {
    ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
  }
  drawSky(ctx);
  drawGround(ctx);
  drawStarLine(ctx, opts.challengeKey);
  drawFlag(ctx, opts.challengeKey);
  for (const b of world.bodies) {
    if (b.static && b.label !== 'ground' && b.label !== 'wall' && b.label !== 'ceiling') {
      drawBody(ctx, b);
    }
  }
  for (const b of world.bodies) {
    if (!b.static) drawBody(ctx, b);
  }
  drawJoints(ctx, world);
  particles.draw(ctx);

  // Spawn ghost preview: where the next part will land.
  if (opts.ghost) {
    const g = opts.ghost;
    ctx.save();
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    if (g.shape === 'circle') {
      ctx.beginPath();
      ctx.arc(g.x, g.y, g.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.rotate(g.angle ?? 0);
      ctx.fillRect(-g.w / 2, -g.h / 2, g.w, g.h);
      ctx.strokeRect(-g.w / 2, -g.h / 2, g.w, g.h);
      ctx.restore();
    }
    ctx.restore();
  }

  // Blast ring flash.
  if (opts.blastFlash) {
    const f = opts.blastFlash;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - f.age / 0.45);
    ctx.strokeStyle = '#ffb703';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(f.x, f.y, 30 + (f.age / 0.45) * 320, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}
