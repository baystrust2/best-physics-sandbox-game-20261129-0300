// Tumbleworks presets: one-click scenes built from the same parts the player
// spawns, using the seeded RNG so a shot rebuilds the same scene every time.
// Every preset clears the dynamic bodies first, then builds its scene on the
// yard floor (floorY) — the gap in the floor is left for the bridge preset.

import { WORLD, MATERIALS, YARD } from './config.js';
import { makeBody } from './physics.js';
import { makeRng, range } from './random.js';

function spawnBox(world, x, y, w, h, materialKey, opts = {}) {
  const body = makeBody({
    shape: 'box', x, y, w, h,
    material: MATERIALS[materialKey],
    materialKey,
    angle: opts.angle ?? 0,
    label: opts.label ?? '',
    static: opts.static ?? false,
    pickable: opts.static ? false : true,
  });
  if (opts.pin) pinBody(body, opts.hidePin);
  world.addBody(body);
  return body;
}

function spawnBall(world, x, y, r, materialKey, opts = {}) {
  const body = makeBody({
    shape: 'circle', x, y, r,
    material: MATERIALS[materialKey],
    materialKey,
    label: opts.label ?? '',
    balloon: opts.balloon ?? false,
  });
  if (opts.pin) pinBody(body, opts.hidePin);
  world.addBody(body);
  return body;
}

// Freeze a body in mid-air (a ramp, a perch): it never moves, but parts
// can rest and roll on it.
function pinBody(body, hidePin) {
  body.pinned = true;
  body.invMass = 0;
  body.invInertia = 0;
  if (hidePin) body.hidePin = true;
}

function groundBodies(world) {
  // Floor in two slabs with a gap between gapX0 and gapX1, plus side walls.
  const floor = WORLD.floorY;
  const leftW = YARD.gapX0;
  const rightX = YARD.gapX1;
  const rightW = WORLD.width - YARD.gapX1;
  const slab = (x, w) => {
    const b = makeBody({
      shape: 'box', x: x + w / 2, y: floor + 30, w, h: 60,
      material: MATERIALS.stone, materialKey: 'stone',
      static: true, pickable: false, label: 'ground',
    });
    world.addBody(b);
  };
  slab(0, leftW);
  slab(rightX, rightW);
  const wall = (x) => {
    const b = makeBody({
      shape: 'box', x, y: WORLD.height / 2, w: WORLD.wallThickness, h: WORLD.height,
      material: MATERIALS.stone, materialKey: 'stone',
      static: true, pickable: false, label: 'wall',
    });
    world.addBody(b);
  };
  wall(-WORLD.wallThickness / 2 + 1);
  wall(WORLD.width + WORLD.wallThickness / 2 - 1);
  // Ceiling, so balloons and blasts stay in the yard.
  const ceil = makeBody({
    shape: 'box', x: WORLD.width / 2, y: -31, w: WORLD.width + 120, h: 60,
    material: MATERIALS.stone, materialKey: 'stone',
    static: true, pickable: false, label: 'ceiling',
  });
  world.addBody(ceil);
}

export function buildGround(world) {
  groundBodies(world);
}

// One long plank laid across the whole gap, resting on both floor edges:
// a real bridge deck a ball can roll over. Short planks dropped across the
// gap would fall straight in. (A steel spine under the deck was tried and
// removed: it stuck up above the deck and blocked the ball.)
export function buildBridgeDeck(world) {
  spawnBox(world, 660, WORLD.floorY - 7, 280, 14, 'wood');
  // Approach ramps dive below floor level at their outer ends and stop
  // exactly where the deck begins, so a ball rolls up a smooth slope onto
  // the deck instead of meeting a vertical face and stopping dead. (Pinned
  // bodies never collide with the static ground, so the buried ends are
  // harmless. They must not overlap the deck, or the solver shoves it.)
  spawnBox(world, 495, WORLD.floorY - 4, 50, 12, 'wood', { angle: -0.22, pin: true, hidePin: true });
  spawnBox(world, 825, WORLD.floorY - 4, 50, 12, 'wood', { angle: 0.22, pin: true, hidePin: true });
}

export const PRESET_BUILDERS = {
  tower(world, seed) {
    const rng = makeRng(seed);
    // Built on the left slab (the floor gap is 560–760, so never centre
    // a tower over it — its base would fall straight into the pit).
    const cx = 340;
    const box = 64;
    const floors = 9;
    for (let f = 0; f < floors; f++) {
      const y = WORLD.floorY - box / 2 - f * box;
      // Tiny jitter only: a tall tower must stack true to stand on its own.
      const jitter = range(rng, -2, 2);
      if (f % 2 === 0) {
        spawnBox(world, cx + jitter, y, box, box, f % 3 === 0 ? 'metal' : 'wood');
        spawnBox(world, cx - box + jitter, y, box, box, 'wood');
        spawnBox(world, cx + box + jitter, y, box, box, 'wood');
      } else {
        // One wide plank spanning the full three-box row, so the load sits
        // flat instead of teetering on the middle box.
        spawnBox(world, cx + jitter, y, box * 3, box * 0.5, 'wood');
      }
    }
    spawnBall(world, cx + 130, WORLD.floorY - 30, 30, 'rubber');
    spawnBall(world, cx - 170, WORLD.floorY - 24, 24, 'metal');
    return 'Tower built — grab a ball and throw it, or hit Blast!';
  },

  domino(world, seed) {
    const rng = makeRng(seed);
    // A ball rolls down a pinned ramp onto the first dominoes; the chain
    // runs along the left slab and ends on a small stack.
    spawnBox(world, 180, WORLD.floorY - 140, 170, 16, 'metal', { angle: 0.35, pin: true });
    spawnBall(world, 140, WORLD.floorY - 185, 26, 'metal');
    let x = 100;
    for (let i = 0; i < 9; i++) {
      spawnBox(world, x, WORLD.floorY - 40, 14, 80, i % 4 === 0 ? 'rubber' : 'wood', {
        angle: range(rng, -0.04, 0.04),
      });
      x += 44;
    }
    spawnBox(world, 520, WORLD.floorY - 26, 52, 52, 'wood');
    spawnBox(world, 520, WORLD.floorY - 78, 52, 52, 'wood');
    spawnBox(world, 520, WORLD.floorY - 130, 52, 52, 'rubber');
    return 'Domino run ready — the ball starts the chain!';
  },

  bridge(world, seed) {
    const rng = makeRng(seed);
    void rng;
    buildBridgeDeck(world);
    spawnBall(world, 380, WORLD.floorY - 26, 26, 'metal', { label: 'roller' });
    spawnBall(world, 300, WORLD.floorY - 24, 24, 'rubber');
    spawnBox(world, 300, WORLD.floorY - 26, 52, 52, 'wood');
    spawnBox(world, 950, WORLD.floorY - 26, 52, 52, 'stone');
    return 'Bridge laid — roll the steel ball across the gap!';
  },

  catapult(world, seed) {
    const rng = makeRng(seed);
    void rng;
    // Fulcrum + long plank seesaw on the left slab. The fulcrum is a static
    // stone block; the plank is PINNED to it at the exact point it rests
    // on it, so it pivots instead of sliding off. The plank starts level
    // and carries a little lip at each end — a spoon for the ball, a stop
    // for the crate — so nothing rolls off before the launch. The crate
    // drops on the far end and launches the ball over the gap.
    // The arm rests on TWO supports: the fulcrum (pinned, centre) and a
    // short static block under its left end. A seesaw balanced on a single
    // pin tips under ANY off-centre weight, so the arm must start on two
    // supports and only tip when the crate lands on its free right end —
    // then it pivots on the fulcrum and the left end lifts off its block.
    // The arm is a THICK plank (340x28): a thin arm has so little inertia
    // that the crate's impact spins it like a propeller, and no hinge
    // limit can absorb that energy gracefully. A heavy arm tips slowly.
    const support = spawnBox(world, 230, WORLD.floorY - 40, 60, 80, 'stone', { static: true, pickable: false });
    const fulcrum = spawnBox(world, 380, WORLD.floorY - 40, 90, 80, 'stone', { static: true, pickable: false });
    const plank = spawnBox(world, 380, WORLD.floorY - 94, 340, 28, 'wood', { angle: 0 });
    // The hinge stops at ±0.45 rad: the arm tips until its right end
    // meets the floor, then stops. (0.45 rad is the most the arm can tip
    // before its right end digs into the floor and the floor shoves it
    // back, spinning the hinge apart.)
    world.addPin(fulcrum, plank, 380, WORLD.floorY - 80, { minAngle: -0.45, maxAngle: 0.45 });
    // The lips are welded at their own centres: welding a small part at
    // the midpoint to a big plank puts the anchor a full body-length from
    // the lip's centre and the weld spins the pair apart on its own.
    // The lips sit symmetric about the pin (212 / 542) so their weight
    // does not tip the plank either way on its own. They sit on the
    // plank's top (632): lip centre y = 632 - 14 = 618.
    const lipL = spawnBox(world, 212, WORLD.floorY - 122, 24, 28, 'wood');
    world.addWeld(plank, lipL, 212, WORLD.floorY - 122);
    const lipR = spawnBox(world, 542, WORLD.floorY - 122, 24, 28, 'wood');
    world.addWeld(plank, lipR, 542, WORLD.floorY - 122);
    // The ball starts RESTING on the plank's top (centre y = plank top
    // 632 - radius 26 = 606), not dropped onto it: a ball dropping even
    // 30px onto the arm's end kicks the plank over before the crate
    // arrives, and the arm tips the wrong way.
    spawnBall(world, 260, WORLD.floorY - 134, 26, 'rubber');
    // A WOOD crate dropped from a modest height (150px): a heavy metal
    // crate falling 280px carries so much energy that the arm spins out
    // of control. The wood crate still tips the arm firmly and launches
    // the ball in a clean arc over the gap.
    spawnBox(world, 480, WORLD.floorY - 290, 64, 64, 'wood');
    // Target stack on the far side: two stable columns.
    spawnBox(world, 1020, WORLD.floorY - 26, 52, 52, 'wood', { label: 'target' });
    spawnBox(world, 1020, WORLD.floorY - 78, 52, 52, 'rubber', { label: 'target' });
    spawnBox(world, 1072, WORLD.floorY - 26, 52, 52, 'wood', { label: 'target' });
    spawnBox(world, 1072, WORLD.floorY - 78, 52, 52, 'stone');
    return 'Catapult armed — drop the crate on the plank!';
  },

  pendulum(world, seed) {
    const rng = makeRng(seed);
    void rng;
    // Three wrecking balls hung from springs off the ceiling over a stack
    // on the right slab, clear of the floor gap.
    for (let i = 0; i < 3; i++) {
      const x = 820 + i * 180;
      const ball = spawnBall(world, x, 330, 42, 'metal');
      const anchor = makeBody({
        shape: 'box', x, y: 60, w: 10, h: 10,
        material: MATERIALS.metal, materialKey: 'metal',
        static: true, pickable: false, label: 'anchor',
      });
      world.addBody(anchor);
      world.addSpring(anchor, ball, 260, 0.25);
    }
    for (let i = 0; i < 4; i++) {
      spawnBox(world, 1000, WORLD.floorY - 26 - i * 52, 52, 52, i % 2 ? 'wood' : 'rubber');
    }
    spawnBox(world, 948, WORLD.floorY - 26, 52, 52, 'wood');
    spawnBox(world, 1052, WORLD.floorY - 26, 52, 52, 'wood');
    return 'Pendulum swinging — grab a wrecking ball and let go!';
  },

  marble(world, seed) {
    const rng = makeRng(seed);
    // Zig-zag ramps down the left slab with balls funnelled through them.
    const ramps = [
      [300, 220, 0.45], [300, 360, -0.45], [300, 500, 0.45],
    ];
    for (const [x, y, angle] of ramps) {
      spawnBox(world, x, y, 420, 16, 'metal', { angle, pin: true });
    }
    for (let i = 0; i < 5; i++) {
      spawnBall(world, 150 + i * 26, 90 + range(rng, 0, 40), 20, i % 2 ? 'rubber' : 'metal');
    }
    spawnBox(world, 460, WORLD.floorY - 26, 120, 52, 'wood');
    return 'Marble run set — watch the balls cascade down!';
  },
};

export function buildPreset(world, name, seed) {
  world.clearDynamic();
  const fn = PRESET_BUILDERS[name];
  if (!fn) return 'Unknown preset.';
  return fn(world, seed);
}
