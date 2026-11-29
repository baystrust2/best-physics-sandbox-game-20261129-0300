// Tumbleworks — bootstrap, game loop and tool actions.
// The world is a fixed 1280×800 yard. The loop runs the physics at a fixed
// 1/120 s step with an accumulator, renders every animation frame, and turns
// impact events into dust, sound and screen shake. Shot mode (?shot=<name>)
// builds a scene, steps it a fixed number of times and freezes it, so the
// screenshots in screenshots/ are reproducible renders of the real game.

import { WORLD, MATERIALS, SHAPES, CHALLENGES } from './config.js';
import { World, makeBody } from './physics.js';
import { buildGround, buildPreset, buildBridgeDeck } from './presets.js';
import { startChallenge, challengeProgress } from './challenges.js';
import { drawWorld, Particles } from './render.js';
import { SoundBank } from './audio.js';
import { InputHandler, bindKeys } from './input.js';
import { UI } from './ui.js';
import { makeRng, range } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const world = new World();
const particles = new Particles();
const sounds = new SoundBank();
const statusEl = document.getElementById('status');

const game = {
  paused: false,
  slow: false,
  soundOn: true,
  challenge: null,
  challengeKey: null,
  pendingWeld: null,
  grabJoint: null,
  shake: 0,
  blastFlash: null,
  ghost: null,
  fps: 60,
  frames: 0,
  fpsTime: 0,
  statsTime: 0,
};

buildGround(world);

const ui = new UI({
  onTool: (tool) => {
    game.pendingWeld = null;
    game.grabJoint = null;
  },
  onPreset: (name) => {
    clearChallenge();
    const msg = buildPreset(world, name, 7);
    ui.showToast(msg);
    sounds.pop();
  },
  onChallenge: (key) => startChallengeMode(key),
  onGravity: (v) => { world.gravityScale = v; },
  onWind: (v) => { world.wind = v; },
  onPause: () => togglePause(),
  onSlow: () => {
    game.slow = !game.slow;
    ui.setSlow(game.slow);
    ui.showToast(game.slow ? 'Slow motion ¼×' : 'Normal speed');
  },
  onSound: () => {
    game.soundOn = !game.soundOn;
    sounds.setEnabled(game.soundOn);
    ui.setSound(game.soundOn);
  },
  onClear: () => {
    clearChallenge();
    world.clearDynamic();
    ui.showToast('Yard cleared — build something new!');
  },
  onChallengeReset: () => {
    if (game.challengeKey) startChallengeMode(game.challengeKey);
  },
  onChallengeClose: () => {
    clearChallenge();
    ui.showToast('Free play — no challenge running.');
  },
});

function togglePause() {
  game.paused = !game.paused;
  ui.setPaused(game.paused);
}

function clearChallenge() {
  game.challenge = null;
  game.challengeKey = null;
  ui.hideChallengeCard();
}

function startChallengeMode(key) {
  const def = CHALLENGES[key];
  const ch = startChallenge(world, key);
  if (!ch) return;
  game.challenge = ch;
  game.challengeKey = key;
  ui.showChallengeCard(def.label, def.desc);
  ui.showToast(`${def.label} — ${def.target}`);
  sounds.pop();
}

// ---- spawning -------------------------------------------------------------

function spawnBody(shapeKey, materialKey, x, y) {
  const rng = makeRng((Math.random() * 1e9) | 0);
  const matKey = shapeKey === 'bouncy' ? 'rubber'
    : shapeKey === 'crate' ? 'wood'
    : shapeKey === 'balloon' ? 'glass'
    : materialKey;
  const mat = MATERIALS[matKey];
  const angle = shapeKey === 'plank' || shapeKey === 'box'
    ? range(rng, -0.06, 0.06) : 0;
  let body;
  if (shapeKey === 'ball' || shapeKey === 'bouncy' || shapeKey === 'wheel') {
    const r = shapeKey === 'wheel' ? SHAPES.wheel.size : shapeKey === 'bouncy' ? SHAPES.bouncy.size : SHAPES.ball.size;
    body = makeBody({ shape: 'circle', x, y, r, material: mat, materialKey: matKey, angle });
  } else if (shapeKey === 'balloon') {
    body = makeBody({
      shape: 'circle', x, y, r: SHAPES.balloon.size,
      material: mat, materialKey: matKey, balloon: true,
      color: '#ff8fa3',
    });
  } else if (shapeKey === 'plank') {
    body = makeBody({ shape: 'box', x, y, w: SHAPES.plank.size, h: 16, material: mat, materialKey: matKey, angle });
  } else if (shapeKey === 'crate') {
    body = makeBody({ shape: 'box', x, y, w: SHAPES.crate.size, h: SHAPES.crate.size, material: mat, materialKey: matKey, angle });
  } else {
    body = makeBody({ shape: 'box', x, y, w: SHAPES.box.size, h: SHAPES.box.size, material: mat, materialKey: matKey, angle });
  }
  return world.addBody(body);
}

// ---- tool actions ---------------------------------------------------------

function doSpawn(p) {
  if (world.bodies.filter((b) => !b.static).length >= WORLD.maxBodies) {
    ui.showToast('The yard is full — erase something first!');
    return;
  }
  const body = spawnBody(ui.state.shape, ui.state.material, p.x, p.y);
  if (body) {
    sounds.pop();
    particles.burst(p.x, p.y, { n: 8, color: '#ffffff', speed: 120, size: 3, life: 0.4 });
  }
}

function doGrab(p) {
  const body = world.bodyAt(p.x, p.y);
  if (!body) return;
  game.grabJoint = world.addMouse(body, p.x, p.y);
  sounds.ensure();
}

function doWeld(p) {
  const body = world.bodyAt(p.x, p.y);
  if (!body) return;
  if (!game.pendingWeld) {
    game.pendingWeld = body;
    ui.showToast('First part picked — now click a second part to weld it.');
    sounds.pop();
    return;
  }
  if (game.pendingWeld === body) {
    game.pendingWeld = null;
    ui.showToast('Weld cancelled.');
    return;
  }
  world.addWeld(game.pendingWeld, body);
  game.pendingWeld = null;
  sounds.pop();
  ui.showToast('Bolted together! Welded parts move as one.');
}

function doPin(p) {
  const body = world.bodyAt(p.x, p.y);
  if (!body) return;
  body.pinned = !body.pinned;
  body.invMass = body.pinned ? 0 : 1 / body.mass;
  body.invInertia = body.pinned ? 0 : 1 / body.inertia;
  body.vx = 0;
  body.vy = 0;
  body.av = 0;
  sounds.pop();
  ui.showToast(body.pinned ? 'Pinned in mid-air.' : 'Unpinned — it can fall now.');
}

function doErase(p) {
  const body = world.bodyAt(p.x, p.y);
  if (!body) return;
  particles.burst(body.x, body.y, { n: 14, color: '#9aa7b4', speed: 200, size: 4 });
  world.removeBody(body);
  sounds.pop();
}

function doBlast(p) {
  const hit = world.blast(p.x, p.y, 300, 1500);
  game.blastFlash = { x: p.x, y: p.y, age: 0 };
  game.shake = 14;
  particles.burst(p.x, p.y, { n: 40, color: '#ffb703', speed: 520, size: 5, life: 0.8 });
  particles.burst(p.x, p.y, { n: 24, color: '#fb8500', speed: 340, size: 6, life: 0.6 });
  sounds.boom();
  ui.showToast(hit.length ? `💥 Blast threw ${hit.length} parts!` : '💥 Blast! (nothing in range)');
}

// ---- input wiring ---------------------------------------------------------

const input = new InputHandler(canvas, {
  onPointerDown(p) {
    sounds.ensure();
    const tool = ui.state.tool;
    if (tool === 'spawn') doSpawn(p);
    else if (tool === 'grab') doGrab(p);
    else if (tool === 'weld') doWeld(p);
    else if (tool === 'pin') doPin(p);
    else if (tool === 'erase') doErase(p);
    else if (tool === 'blast') doBlast(p);
  },
  onPointerMove(p) {
    if (game.grabJoint) {
      game.grabJoint.tx = p.x;
      game.grabJoint.ty = p.y;
    }
    if (ui.state.tool === 'spawn' && p.x >= 0 && p.x <= WORLD.width && p.y >= 0 && p.y <= WORLD.height) {
      const shape = ui.state.shape;
      if (shape === 'ball' || shape === 'bouncy' || shape === 'wheel' || shape === 'balloon') {
        const r = shape === 'wheel' ? SHAPES.wheel.size : shape === 'bouncy' ? SHAPES.bouncy.size : shape === 'balloon' ? SHAPES.balloon.size : SHAPES.ball.size;
        game.ghost = { shape: 'circle', x: p.x, y: p.y, r };
      } else if (shape === 'plank') {
        game.ghost = { shape: 'box', x: p.x, y: p.y, w: SHAPES.plank.size, h: 16, angle: 0 };
      } else {
        const s = shape === 'crate' ? SHAPES.crate.size : SHAPES.box.size;
        game.ghost = { shape: 'box', x: p.x, y: p.y, w: s, h: s, angle: 0 };
      }
    } else {
      game.ghost = null;
    }
  },
  onPointerUp() {
    if (game.grabJoint) {
      world.removeJoint(game.grabJoint);
      game.grabJoint = null;
    }
  },
  onPointerLeave() {
    game.ghost = null;
  },
});

bindKeys((action) => {
  const [kind, value] = action.split(':');
  if (kind === 'shape') ui.setShape(value);
  else if (kind === 'tool') ui.setTool(value);
  else if (action === 'pause') togglePause();
  else if (action === 'clear') {
    clearChallenge();
    world.clearDynamic();
    ui.showToast('Yard cleared.');
  } else if (action === 'reset-challenge' && game.challengeKey) {
    startChallengeMode(game.challengeKey);
  }
});

// ---- game loop ------------------------------------------------------------

function resizeCanvas() {
  const stage = document.getElementById('stage');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = stage.clientWidth;
  const h = stage.clientHeight;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  canvas._dpr = dpr;
}

window.addEventListener('resize', resizeCanvas);
resizeCanvas();

function stepWorld(n) {
  for (let i = 0; i < n; i++) world.step(WORLD.stepDt);
}

function consumeEvents() {
  for (const ev of world.events) {
    if (ev.blast) continue;
    sounds.thud(ev.speed);
    if (ev.speed > 260) {
      particles.burst(ev.x, ev.y, {
        n: Math.min(14, Math.round(ev.speed / 90)),
        color: '#d8c9a3', speed: Math.min(320, ev.speed / 2), size: 3.5, life: 0.55,
      });
    }
    if (ev.speed > 750) game.shake = Math.max(game.shake, 7);
  }
  world.events.length = 0;
}

let lastTime = performance.now();
let accumulator = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const dtMs = Math.min(100, now - lastTime);
  lastTime = now;

  // FPS meter.
  game.frames++;
  game.fpsTime += dtMs;
  if (game.fpsTime >= 500) {
    game.fps = Math.round((game.frames * 1000) / game.fpsTime);
    game.frames = 0;
    game.fpsTime = 0;
  }

  if (!game.paused) {
    const scale = game.slow ? 0.25 : 1;
    accumulator += (dtMs / 1000) * scale;
    let steps = 0;
    while (accumulator >= WORLD.stepDt && steps < 12) {
      world.step(WORLD.stepDt);
      accumulator -= WORLD.stepDt;
      steps++;
    }
    if (steps === 12) accumulator = 0;
    particles.update(dtMs / 1000);
    if (game.blastFlash) {
      game.blastFlash.age += dtMs / 1000;
      if (game.blastFlash.age > 0.45) game.blastFlash = null;
    }
    game.shake = Math.max(0, game.shake - (dtMs / 1000) * 26);
    consumeEvents();

    if (game.challenge) {
      const result = challengeProgress(game.challenge, world);
      if (result) {
        ui.updateChallengeCard(result.text, game.challenge.won ? game.challenge.stars : 0);
        if (result.done && game.challenge.won && !game.challenge.celebrated) {
          game.challenge.celebrated = true;
          particles.confetti(WORLD.width / 2, 300);
          sounds.win();
          ui.showBanner('🏆 CHALLENGE COMPLETE!', `${'★'.repeat(game.challenge.stars)}${'☆'.repeat(3 - game.challenge.stars)} — ${result.text}`, 4200);
          ui.setChallengeStars(game.challengeKey, game.challenge.stars);
          statusEl.textContent = `Challenge ${game.challengeKey} complete with ${game.challenge.stars} stars.`;
        }
      }
    }
  }

  game.statsTime += dtMs;
  if (game.statsTime >= 250) {
    game.statsTime = 0;
    ui.updateStats({
      bodies: world.bodies.filter((b) => !b.static).length,
      fps: game.fps,
      impacts: world.impactCount,
      chaos: Math.round(world.chaos),
    });
  }

  // Render: uniform scale of the 1280×800 yard into the canvas, centred.
  const dpr = canvas._dpr || 1;
  const cw = canvas.width / dpr;
  const ch = canvas.height / dpr;
  const scale = Math.min(cw / WORLD.width, ch / WORLD.height);
  const ox = (cw - WORLD.width * scale) / 2;
  const oy = (ch - WORLD.height * scale) / 2;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cw, ch);
  ctx.fillStyle = '#0d141b';
  ctx.fillRect(0, 0, cw, ch);
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);
  drawWorld(ctx, world, particles, {
    shake: game.shake,
    challengeKey: game.challengeKey,
    ghost: game.paused ? null : game.ghost,
    blastFlash: game.blastFlash,
  });
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

// ---- shot mode: reproducible scenes for screenshots -----------------------

function runShot(name, seed) {
  if (name === 'tower') {
    buildPreset(world, 'tower', seed);
    stepWorld(120);
    // Blast the tower's base so it topples mid-frame, not flat.
    world.blast(340, 640, 260, 700);
    stepWorld(110);
    game.blastFlash = { x: 340, y: 640, age: 0.22 };
    game.shake = 6;
  } else if (name === 'domino') {
    buildPreset(world, 'domino', seed);
    // The ball rolls down the ramp by itself and starts the chain; catch
    // it while the dominoes are still mid-fall. At 150 steps the chain
    // has already finished and the dominoes lie flat — 100 catches them
    // mid-topple, leaning into each other.
    stepWorld(120);
  } else if (name === 'catapult') {
    buildPreset(world, 'catapult', seed);
    // Catch the ball at step 180: it has cleared the arm, is mid-arc
    // over the gap's left edge, and the arm is tipped at its stop.
    // Later it drops into the pit; earlier it is still on the arm.
    stepWorld(180);
  } else if (name === 'bridge') {
    startChallengeMode('bridgegap');
    // Lay the bridge deck, as the player would, then roll the ball.
    buildBridgeDeck(world);
    stepWorld(120);
    const roller = world.bodies.find((b) => b.label === 'roller');
    if (roller) {
      // Roll, don't slide: match the spin to the speed or sliding
      // friction eats the push before the ball reaches the bridge.
      roller.vx = 420;
      roller.av = 420 / roller.r;
    }
    stepWorld(300);
  }
  game.paused = true;
  ui.setPaused(true);
  consumeEvents();
  particles.update(0.2);
}

// Any pointer gesture unlocks the sound bank (AudioContext needs one).
document.addEventListener('pointerdown', () => sounds.ensure(), { passive: true });

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) {
  const seed = Number(params.get('seed') || 7);
  runShot(shot, seed);
} else {
  // Free play opens on the tower preset so the yard is never empty.
  buildPreset(world, 'tower', 7);
  ui.showToast('Welcome to Tumbleworks! Spawn parts, weld them, then blast it all down.');
}

requestAnimationFrame(frame);
