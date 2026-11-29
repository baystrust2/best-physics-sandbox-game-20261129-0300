// Tumbleworks physics engine: a small 2D rigid-body engine written for this
// game — circles and oriented boxes, SAT collision, impulse resolution with
// restitution and friction, pin/weld/spring joints, gravity, wind and blasts.
// Fixed timestep (WORLD.stepDt) with a deterministic solver, so the same
// scene and inputs always simulate the same way.

import { WORLD } from './config.js';

let nextBodyId = 1;
let nextJointId = 1;

export function vec(x, y) {
  return { x, y };
}

export function makeBody(opts) {
  const material = opts.material;
  const shape = opts.shape; // 'circle' | 'box'
  const density = material.density * 0.001;
  let area;
  let inertia;
  if (shape === 'circle') {
    area = Math.PI * opts.r * opts.r;
    inertia = 0.5 * area * density * opts.r * opts.r;
  } else {
    area = opts.w * opts.h;
    inertia = (area * density * (opts.w * opts.w + opts.h * opts.h)) / 12;
  }
  const mass = area * density;
  const body = {
    id: nextBodyId++,
    shape,
    x: opts.x,
    y: opts.y,
    vx: opts.vx ?? 0,
    vy: opts.vy ?? 0,
    angle: opts.angle ?? 0,
    av: opts.av ?? 0,
    r: opts.r ?? 0,
    w: opts.w ?? 0,
    h: opts.h ?? 0,
    mass,
    invMass: opts.static ? 0 : 1 / mass,
    inertia,
    invInertia: opts.static ? 0 : 1 / inertia,
    restitution: material.restitution,
    friction: material.friction,
    material: opts.materialKey,
    static: !!opts.static,
    pickable: opts.pickable !== false,
    pinned: !!opts.pinned,
    balloon: !!opts.balloon,
    label: opts.label ?? '',
    color: opts.color ?? null,
    // Render helpers, recomputed each step.
    cos: 1,
    sin: 0,
  };
  body.invMass = body.pinned || body.static ? 0 : body.invMass;
  body.invInertia = body.pinned || body.static ? 0 : body.invInertia;
  return body;
}

export function bodyCorners(b) {
  const hw = b.w / 2;
  const hh = b.h / 2;
  const c = Math.cos(b.angle);
  const s = Math.sin(b.angle);
  return [
    { x: b.x + (-hw * c - -hh * s), y: b.y + (-hw * s + -hh * c) },
    { x: b.x + (hw * c - -hh * s), y: b.y + (hw * s + -hh * c) },
    { x: b.x + (hw * c - hh * s), y: b.y + (hw * s + hh * c) },
    { x: b.x + (-hw * c - hh * s), y: b.y + (-hw * s + hh * c) },
  ];
}

function toLocal(b, px, py) {
  const c = Math.cos(-b.angle);
  const s = Math.sin(-b.angle);
  const dx = px - b.x;
  const dy = py - b.y;
  return { x: dx * c - dy * s, y: dx * s + dy * c };
}

function toWorld(b, lx, ly) {
  const c = Math.cos(b.angle);
  const s = Math.sin(b.angle);
  return { x: b.x + lx * c - ly * s, y: b.y + lx * s + ly * c };
}

function pointInBody(b, px, py) {
  if (b.shape === 'circle') {
    const dx = px - b.x;
    const dy = py - b.y;
    return dx * dx + dy * dy <= b.r * b.r;
  }
  const l = toLocal(b, px, py);
  return Math.abs(l.x) <= b.w / 2 && Math.abs(l.y) <= b.h / 2;
}

export class World {
  constructor() {
    this.bodies = [];
    this.joints = [];
    this.gravityScale = 1;
    this.wind = 0; // px/s^2 sideways push
    this.time = 0;
    this.events = []; // impact events for sound/particles: {x, y, speed}
    this.impactCount = 0;
    this.chaos = 0; // decays; grows with hard impacts
  }

  addBody(body) {
    if (this.bodies.length >= WORLD.maxBodies) return null;
    this.bodies.push(body);
    return body;
  }

  removeBody(body) {
    this.bodies = this.bodies.filter((b) => b !== body);
    this.joints = this.joints.filter((j) => j.a !== body && j.b !== body);
  }

  clearDynamic() {
    this.bodies = this.bodies.filter((b) => b.static);
    this.joints = [];
    this.chaos = 0;
  }

  bodyAt(px, py) {
    for (let i = this.bodies.length - 1; i >= 0; i--) {
      const b = this.bodies[i];
      if (!b.pickable || b.static) continue;
      if (pointInBody(b, px, py)) return b;
    }
    return null;
  }

  addWeld(a, b, ax, ay) {
    // A rigid weld: the two bodies keep their relative positions and
    // angles. The anchor is a world point — pass the exact contact point
    // (e.g. where a small part sits on a big one), or it defaults to the
    // midpoint between the two centres. Never weld at a point far from a
    // small body's centre: the anchor's lever arm turns every tiny
    // correction into a huge torque and the pair spins itself apart.
    const mx = ax ?? (a.x + b.x) / 2;
    const my = ay ?? (a.y + b.y) / 2;
    const la = toLocal(a, mx, my);
    const lb = toLocal(b, mx, my);
    const joint = {
      id: nextJointId++,
      type: 'weld',
      a, b,
      ax: la.x, ay: la.y,
      bx: lb.x, by: lb.y,
      restAngle: b.angle - a.angle,
    };
    this.joints.push(joint);
    return joint;
  }

  addPin(a, b, ax, ay, opts = {}) {
    // A hinge: the two bodies stay pinned at one shared point but rotate
    // freely around it (a seesaw pivot). Unlike a weld, the relative angle
    // is left alone. The anchor is a world point — pass the exact contact
    // point (e.g. where a plank rests on its fulcrum), or it defaults to
    // the midpoint between the two centres. opts.minAngle / maxAngle (in
    // radians, relative to the angle at creation) stop the hinge from
    // spinning past them — a seesaw plank can only tip until its ends
    // meet the ground, it must not propeller through its own fulcrum.
    const mx = ax ?? (a.x + b.x) / 2;
    const my = ay ?? (a.y + b.y) / 2;
    const la = toLocal(a, mx, my);
    const lb = toLocal(b, mx, my);
    const joint = {
      id: nextJointId++,
      type: 'pin',
      a, b,
      ax: la.x, ay: la.y,
      bx: lb.x, by: lb.y,
      restAngle: b.angle - a.angle,
      minAngle: opts.minAngle,
      maxAngle: opts.maxAngle,
    };
    this.joints.push(joint);
    return joint;
  }

  addSpring(a, b, restLength, stiffness) {
    const joint = {
      id: nextJointId++,
      type: 'spring',
      a, b,
      ax: 0, ay: 0, bx: 0, by: 0,
      restLength: restLength ?? Math.hypot(b.x - a.x, b.y - a.y),
      stiffness: stiffness ?? 0.12,
    };
    this.joints.push(joint);
    return joint;
  }

  addMouse(body, px, py) {
    const local = toLocal(body, px, py);
    const joint = {
      id: nextJointId++,
      type: 'mouse',
      a: body, b: null,
      ax: local.x, ay: local.y,
      tx: px, ty: py,
      stiffness: 0.35,
    };
    this.joints.push(joint);
    return joint;
  }

  removeJoint(joint) {
    this.joints = this.joints.filter((j) => j !== joint);
  }

  blast(x, y, radius, power) {
    const hit = [];
    for (const b of this.bodies) {
      if (b.static || b.invMass === 0) continue;
      const dx = b.x - x;
      const dy = b.y - y;
      const d = Math.hypot(dx, dy) || 1;
      if (d > radius + Math.max(b.r, b.w / 2, b.h / 2)) continue;
      const fall = Math.max(0, 1 - d / radius);
      // Velocity kick, scaled by inverse mass so heavy parts move less.
      // (A factor near 2 turns a power-1500 blast into ~900 px/s on a
      // wooden box at the centre — dramatic, not orbital.)
      const imp = power * fall * b.invMass * 2.2;
      const nx = dx / d;
      const ny = dy / d;
      b.vx += nx * imp - 30 * fall;
      b.vy += (ny - 0.55) * imp;
      b.av += (Math.random() - 0.5) * 6 * fall;
      hit.push(b);
    }
    this.events.push({ x, y, speed: 900, blast: true });
    return hit;
  }

  step(dt) {
    this.time += dt;
    const g = WORLD.gravity * this.gravityScale;
    for (const b of this.bodies) {
      if (b.invMass === 0) continue;
      // Balloons float up; everything else falls.
      const gy = b.balloon ? -g * 0.55 : g;
      b.vy += gy * dt;
      b.vx += this.wind * dt;
      // Mild air drag so nothing accelerates forever.
      const drag = Math.max(0, 1 - WORLD.airDrag * dt);
      b.vx *= drag;
      b.vy *= drag;
      b.av *= Math.max(0, 1 - 0.4 * dt);
      const sp = Math.hypot(b.vx, b.vy);
      if (sp > WORLD.maxSpeed) {
        b.vx *= WORLD.maxSpeed / sp;
        b.vy *= WORLD.maxSpeed / sp;
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.angle += b.av * dt;
      b.cos = Math.cos(b.angle);
      b.sin = Math.sin(b.angle);
    }

    // Two contact passes per step: a dynamic body resting on another
    // dynamic body (a ball on a plank) shares each impulse with it, so one
    // pass leaves downward velocity behind and the ball sinks and drags.
    this.collide();
    this.collide();
    this.solveJoints(dt);
    this.chaos = Math.max(0, this.chaos - dt * 14);
    // Parts that fall into the pit are gone for good: cull anything far
    // below the yard so it stops simulating (and stops counting).
    const before = this.bodies.length;
    this.bodies = this.bodies.filter((b) => b.static || b.y < WORLD.height + 400);
    if (this.bodies.length !== before) {
      const kept = new Set(this.bodies);
      this.joints = this.joints.filter((j) => kept.has(j.a) && (!j.b || kept.has(j.b)));
    }
  }

  collide() {
    const list = this.bodies;
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        if (a.invMass === 0 && b.invMass === 0) continue;
        const contact = this.narrowphase(a, b);
        if (contact) this.resolveContact(a, b, contact);
      }
    }
  }

  narrowphase(a, b) {
    if (a.shape === 'circle' && b.shape === 'circle') {
      return circleCircle(a, b);
    }
    if (a.shape === 'circle' && b.shape === 'box') {
      const c = circleBox(a, b);
      if (c) { c.nx = -c.nx; c.ny = -c.ny; }
      return c;
    }
    if (a.shape === 'box' && b.shape === 'circle') {
      return circleBox(b, a);
    }
    return boxBox(a, b);
  }

  resolveContact(a, b, c) {
    // Relative velocity at the contact point.
    const rax = c.px - a.x;
    const ray = c.py - a.y;
    const rbx = c.px - b.x;
    const rby = c.py - b.y;
    const avx = a.vx - a.av * ray;
    const avy = a.vy + a.av * rax;
    const bvx = b.vx - b.av * rby;
    const bvy = b.vy + b.av * rbx;
    const rvx = bvx - avx;
    const rvy = bvy - avy;
    const vn = rvx * c.nx + rvy * c.ny;
    const restitution = Math.max(a.restitution, b.restitution);
    const invMassSum =
      a.invMass + b.invMass +
      a.invInertia * cross2(rax, ray, c.nx, c.ny) ** 2 +
      b.invInertia * cross2(rbx, rby, c.nx, c.ny) ** 2;
    if (invMassSum === 0) return;

    if (vn < 0) {
      const jn = (-(1 + restitution) * vn) / invMassSum;
      const ix = jn * c.nx;
      const iy = jn * c.ny;
      applyImpulse(a, -ix, -iy, rax, ray);
      applyImpulse(b, ix, iy, rbx, rby);
      const impact = -vn;
      if (impact > 160) {
        this.events.push({ x: c.px, y: c.py, speed: impact });
        this.impactCount++;
        this.chaos = Math.min(100, this.chaos + impact / 60);
      }
    }

    // Friction (Coulomb, tangent direction).
    const tx = -c.ny;
    const ty = c.nx;
    const rvt = rvx * tx + rvy * ty;
    const mu = Math.sqrt(a.friction * b.friction);
    const jt = Math.max(-mu * Math.abs(vn), Math.min(mu * Math.abs(vn), -rvt / invMassSum));
    if (Number.isFinite(jt) && jt !== 0) {
      applyImpulse(a, -jt * tx, -jt * ty, rax, ray);
      applyImpulse(b, jt * tx, jt * ty, rbx, rby);
    }

    // Positional correction so parts never sink into each other.
    const percent = 0.55;
    const slop = 0.5;
    const corr = (Math.max(c.depth - slop, 0) / (a.invMass + b.invMass || 1)) * percent;
    if (a.invMass > 0) {
      a.x -= c.nx * corr * a.invMass;
      a.y -= c.ny * corr * a.invMass;
    }
    if (b.invMass > 0) {
      b.x += c.nx * corr * b.invMass;
      b.y += c.ny * corr * b.invMass;
    }
  }

  solveJoints(dt) {
    for (let iter = 0; iter < 3; iter++) {
      for (const j of this.joints) {
        if (j.type === 'weld') solveWeld(j);
        else if (j.type === 'pin') solvePin(j);
        else if (j.type === 'spring') solveSpring(j, dt);
        else if (j.type === 'mouse') solveMouse(j, dt);
      }
    }
  }
}

function cross2(rx, ry, nx, ny) {
  return rx * ny - ry * nx;
}

function applyImpulse(b, ix, iy, rx, ry) {
  if (b.invMass === 0) return;
  b.vx += ix * b.invMass;
  b.vy += iy * b.invMass;
  b.av += b.invInertia * (rx * iy - ry * ix);
}

function circleCircle(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const rSum = a.r + b.r;
  const d2 = dx * dx + dy * dy;
  if (d2 >= rSum * rSum || d2 === 0) return null;
  const d = Math.sqrt(d2);
  const nx = dx / d;
  const ny = dy / d;
  return { nx, ny, depth: rSum - d, px: a.x + nx * a.r, py: a.y + ny * a.r };
}

function circleBox(circle, box) {
  // Normal points from the box toward the circle.
  const l = toLocal(box, circle.x, circle.y);
  const hw = box.w / 2;
  const hh = box.h / 2;
  const cx = Math.max(-hw, Math.min(hw, l.x));
  const cy = Math.max(-hh, Math.min(hh, l.y));
  let nx;
  let ny;
  let depth;
  let px;
  let py;
  if (cx === l.x && cy === l.y) {
    // Circle centre is inside the box: push out along the smallest axis.
    const dx = hw - Math.abs(l.x);
    const dy = hh - Math.abs(l.y);
    if (dx < dy) {
      nx = l.x >= 0 ? 1 : -1;
      ny = 0;
      depth = dx + circle.r;
    } else {
      nx = 0;
      ny = l.y >= 0 ? 1 : -1;
      depth = dy + circle.r;
    }
    const w = toWorld(box, cx, cy);
    px = w.x;
    py = w.y;
  } else {
    const ddx = l.x - cx;
    const ddy = l.y - cy;
    const d = Math.hypot(ddx, ddy);
    if (d >= circle.r) return null;
    const c = Math.cos(box.angle);
    const s = Math.sin(box.angle);
    nx = (ddx * c - ddy * s) / d;
    ny = (ddx * s + ddy * c) / d;
    depth = circle.r - d;
    const w = toWorld(box, cx, cy);
    px = w.x;
    py = w.y;
  }
  return { nx, ny, depth, px, py };
}

function projectCorners(corners, ax, ay) {
  let min = Infinity;
  let max = -Infinity;
  for (const p of corners) {
    const d = p.x * ax + p.y * ay;
    if (d < min) min = d;
    if (d > max) max = d;
  }
  return { min, max };
}

function boxBox(a, b) {
  const ca = bodyCorners(a);
  const cb = bodyCorners(b);
  const axes = [
    { x: a.cos, y: a.sin },
    { x: -a.sin, y: a.cos },
    { x: b.cos, y: b.sin },
    { x: -b.sin, y: b.cos },
  ];
  let bestDepth = Infinity;
  let bestAxis = null;
  for (const ax of axes) {
    const pa = projectCorners(ca, ax.x, ax.y);
    const pb = projectCorners(cb, ax.x, ax.y);
    const overlap = Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
    if (overlap <= 0) return null;
    if (overlap < bestDepth) {
      bestDepth = overlap;
      bestAxis = ax;
    }
  }
  // Normal points from a toward b.
  let nx = bestAxis.x;
  let ny = bestAxis.y;
  if ((b.x - a.x) * nx + (b.y - a.y) * ny < 0) {
    nx = -nx;
    ny = -ny;
  }
  // Contact point: average of the deepest vertices of both boxes.
  let px = 0;
  let py = 0;
  let count = 0;
  for (const p of [...ca, ...cb]) {
    const d = (p.x - (a.x + b.x) / 2) * nx + (p.y - (a.y + b.y) / 2) * ny;
    if (Math.abs(d) < bestDepth * 0.6) {
      px += p.x;
      py += p.y;
      count++;
    }
  }
  if (count === 0) {
    px = (a.x + b.x) / 2;
    py = (a.y + b.y) / 2;
  } else {
    px /= count;
    py /= count;
  }
  return { nx, ny, depth: bestDepth, px, py };
}

function anchorWorld(body, lx, ly) {
  return toWorld(body, lx, ly);
}

function solvePin(j) {
  // Like a weld but without the angle lock: the anchors stay together and
  // the bodies spin freely around them — a hinge.
  const a = j.a;
  const b = j.b;
  const pa = anchorWorld(a, j.ax, j.ay);
  const pb = anchorWorld(b, j.bx, j.by);
  const dx = pb.x - pa.x;
  const dy = pb.y - pa.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.01) return;
  const nx = dx / dist;
  const ny = dy / dist;
  const totalInv = a.invMass + b.invMass;
  if (totalInv === 0) return;
  const corr = dist * 0.4;
  const move = corr / totalInv;
  if (a.invMass > 0) {
    a.x += nx * move * a.invMass;
    a.y += ny * move * a.invMass;
  }
  if (b.invMass > 0) {
    b.x -= nx * move * b.invMass;
    b.y -= ny * move * b.invMass;
  }
  const rax = pa.x - a.x;
  const ray = pa.y - a.y;
  const rbx = pb.x - b.x;
  const rby = pb.y - b.y;
  const rvx = (b.vx - b.av * rby) - (a.vx - a.av * ray);
  const rvy = (b.vy + b.av * rbx) - (a.vy + a.av * rax);
  const vn = rvx * nx + rvy * ny;
  const imp = (-vn * 0.35) / (totalInv || 1);
  if (a.invMass > 0) { a.vx -= imp * nx * a.invMass; a.vy -= imp * ny * a.invMass; }
  if (b.invMass > 0) { b.vx += imp * nx * b.invMass; b.vy += imp * ny * b.invMass; }

  // Angle limits (a seesaw's travel): if the relative angle has passed a
  // limit, stop it dead and drift it gently back — a hard stop, never a
  // bounce. (Reversing the spin here injects energy and the hinge
  // propellers itself apart: the old version set the relative spin to a
  // velocity that flipped sign each pass and the plank spun to 500 rad.)
  if (j.minAngle !== undefined && j.maxAngle !== undefined) {
    let rel = (b.angle - a.angle - (j.restAngle ?? 0));
    rel = Math.atan2(Math.sin(rel), Math.cos(rel));
    if (rel < j.minAngle || rel > j.maxAngle) {
      const target = rel < j.minAngle ? j.minAngle : j.maxAngle;
      const relAv = b.av - a.av;
      // Drift back toward the limit at most 2 rad/s, and never push
      // outwards: the hinge stops at the limit instead of bouncing off it.
      const clamped = rel < j.minAngle
        ? Math.max(0, (target - rel) * 2)
        : Math.min(0, (target - rel) * 2);
      const totalInvInertia = a.invInertia + b.invInertia;
      if (totalInvInertia > 0) {
        const angImp = (clamped - relAv) / totalInvInertia;
        if (a.invInertia > 0) a.av -= angImp * a.invInertia;
        if (b.invInertia > 0) b.av += angImp * b.invInertia;
      }
    }
  }
}

function solveWeld(j) {
  const a = j.a;
  const b = j.b;
  const pa = anchorWorld(a, j.ax, j.ay);
  const pb = anchorWorld(b, j.bx, j.by);
  const dx = pb.x - pa.x;
  const dy = pb.y - pa.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.01) {
    // Anchors coincide: just lock the relative spin.
    const rel = b.av - a.av;
    const corr = rel * 0.2;
    if (a.invInertia > 0) a.av += corr * 0.5;
    if (b.invInertia > 0) b.av -= corr * 0.5;
    return;
  }
  const nx = dx / dist;
  const ny = dy / dist;
  const totalInv = a.invMass + b.invMass;
  if (totalInv === 0) return;
  // Positional pull (Baumgarte-style) plus a velocity impulse.
  const corr = dist * 0.4;
  const move = corr / totalInv;
  if (a.invMass > 0) {
    a.x += nx * move * a.invMass;
    a.y += ny * move * a.invMass;
  }
  if (b.invMass > 0) {
    b.x -= nx * move * b.invMass;
    b.y -= ny * move * b.invMass;
  }
  // Damp the relative velocity at the anchor so the weld stops wobbling.
  const rax = pa.x - a.x;
  const ray = pa.y - a.y;
  const rbx = pb.x - b.x;
  const rby = pb.y - b.y;
  const rvx = (b.vx - b.av * rby) - (a.vx - a.av * ray);
  const rvy = (b.vy + b.av * rbx) - (a.vy + a.av * rax);
  const vn = rvx * nx + rvy * ny;
  const imp = (-vn * 0.35) / (totalInv || 1);
  if (a.invMass > 0) { a.vx -= imp * nx * a.invMass; a.vy -= imp * ny * a.invMass; }
  if (b.invMass > 0) { b.vx += imp * nx * b.invMass; b.vy += imp * ny * b.invMass; }
  // Keep the relative angle from drifting.
  const angleErr = (b.angle - a.angle - j.restAngle) * 0.02;
  if (a.invInertia > 0) a.av += angleErr;
  if (b.invInertia > 0) b.av -= angleErr;
}

function solveSpring(j, dt) {
  const a = j.a;
  const b = j.b;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy) || 0.001;
  const stretch = dist - j.restLength;
  const nx = dx / dist;
  const ny = dy / dist;
  const force = stretch * j.stiffness * 60 * dt;
  const rvx = b.vx - a.vx;
  const rvy = b.vy - a.vy;
  const damp = (rvx * nx + rvy * ny) * 0.02;
  const imp = force + damp;
  if (a.invMass > 0) { a.vx += imp * nx * a.invMass * 60 * dt; a.vy += imp * ny * a.invMass * 60 * dt; }
  if (b.invMass > 0) { b.vx -= imp * nx * b.invMass * 60 * dt; b.vy -= imp * ny * b.invMass * 60 * dt; }
}

function solveMouse(j, dt) {
  const b = j.a;
  if (b.invMass === 0) return;
  const p = anchorWorld(b, j.ax, j.ay);
  const dx = j.tx - p.x;
  const dy = j.ty - p.y;
  // Springy drag: strong pull, damped so parts trail the cursor.
  b.vx += dx * j.stiffness * 60 * dt * 8;
  b.vy += dy * j.stiffness * 60 * dt * 8;
  b.vx *= Math.max(0, 1 - 6 * dt);
  b.vy *= Math.max(0, 1 - 6 * dt);
  b.av *= Math.max(0, 1 - 8 * dt);
}
