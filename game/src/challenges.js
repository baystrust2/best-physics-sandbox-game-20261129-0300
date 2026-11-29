// Tumbleworks challenges: goals beyond free play. Each challenge builds its
// own scene, watches the world every frame, and reports live progress plus a
// star rating when it is won. Progress is measured from real physics — a part
// really has to reach the star line, a target really has to fall off its
// perch, the ball really has to reach the flag.

import { WORLD, MATERIALS, YARD } from './config.js';
import { makeBody } from './physics.js';

function box(world, x, y, w, h, materialKey, opts = {}) {
  const b = makeBody({
    shape: 'box', x, y, w, h,
    material: MATERIALS[materialKey], materialKey,
    angle: opts.angle ?? 0, label: opts.label ?? '',
    static: opts.static ?? false,
    pickable: opts.static ? false : true,
  });
  world.addBody(b);
  return b;
}

function ball(world, x, y, r, materialKey, opts = {}) {
  const b = makeBody({
    shape: 'circle', x, y, r,
    material: MATERIALS[materialKey], materialKey,
    label: opts.label ?? '',
  });
  world.addBody(b);
  return b;
}

export const CHALLENGE_DEFS = {
  skyhigh: {
    setup(world) {
      // A few starter parts and a star line drawn by the renderer.
      box(world, 480, WORLD.floorY - 26, 52, 52, 'wood');
      box(world, 532, WORLD.floorY - 26, 52, 52, 'wood');
      box(world, 506, WORLD.floorY - 78, 52, 52, 'metal');
      ball(world, 820, WORLD.floorY - 26, 26, 'rubber');
      return { holdTime: 0, bestY: WORLD.floorY };
    },
    progress(world, state) {
      let bestY = WORLD.floorY;
      for (const b of world.bodies) {
        if (b.static || b.label === 'ground') continue;
        if (b.y < bestY) bestY = b.y;
      }
      state.bestY = Math.min(state.bestY, bestY);
      const reached = bestY <= YARD.starLineY;
      state.holdTime = reached ? state.holdTime + 1 / 60 : 0;
      const done = state.holdTime >= 2;
      const pct = Math.round(
        Math.min(1, (WORLD.floorY - bestY) / (WORLD.floorY - YARD.starLineY)) * 100,
      );
      return {
        done,
        text: done
          ? 'Tower held at the star line!'
          : `Highest part: ${Math.round(WORLD.floorY - bestY)}px up — ${pct}% to the star line`,
        stars: done ? (state.bestY <= 150 ? 3 : state.bestY <= 180 ? 2 : 1) : 0,
      };
    },
  },

  demolition: {
    setup(world) {
      // A high stone perch with five targets on top, all in ONE row.
      // The targets are BALLS: a box resting on a flat perch slowly tips
      // (the face contact's point sits off-centre and torques it) and
      // rolls off on its own, but a ball's contact is centred under it
      // so it sits still until the player knocks it off. The perch is
      // STATIC: a dynamic perch overhangs the floor gap and tips under
      // the targets' weight, rolling them all off by itself.
      box(world, 900, WORLD.floorY - 60, 400, 120, 'stone', { static: true });
      ball(world, 820, WORLD.floorY - 146, 26, 'wood', { label: 'target' });
      ball(world, 874, WORLD.floorY - 146, 26, 'rubber', { label: 'target' });
      ball(world, 928, WORLD.floorY - 146, 26, 'wood', { label: 'target' });
      ball(world, 982, WORLD.floorY - 146, 26, 'metal', { label: 'target' });
      ball(world, 1036, WORLD.floorY - 146, 26, 'rubber', { label: 'target' });
      ball(world, 260, WORLD.floorY - 26, 26, 'metal');
      ball(world, 200, WORLD.floorY - 26, 26, 'rubber');
      return { knocked: 0 };
    },
    progress(world, state) {
      // A target counts as knocked off once it has left the perch's top
      // (x outside 700–1100 while low) or fallen to the floor.
      let remaining = 0;
      for (const b of world.bodies) {
        if (b.label !== 'target') continue;
        const onPerch = b.x > 700 && b.x < 1100 && b.y < WORLD.floorY - 100;
        if (onPerch) remaining++;
      }
      const knocked = 5 - remaining;
      state.knocked = knocked;
      const done = remaining === 0;
      return {
        done,
        text: done ? 'All 5 targets knocked off!' : `${knocked} of 5 targets knocked off`,
        stars: done ? 3 : 0,
      };
    },
  },

  bridgegap: {
    setup(world) {
      // The steel ball starts left of the gap; the flag waits on the right.
      const roller = ball(world, 380, WORLD.floorY - 26, 26, 'metal', { label: 'roller' });
      box(world, 300, WORLD.floorY - 26, 52, 52, 'wood');
      box(world, 240, WORLD.floorY - 26, 52, 52, 'wood');
      box(world, 950, WORLD.floorY - 26, 52, 52, 'stone');
      return { roller, crossed: false, t: 0 };
    },
    progress(world, state) {
      state.t += 1 / 60;
      const b = state.roller;
      const inWorld = b && world.bodies.includes(b);
      if (!inWorld) {
        return {
          done: false,
          text: 'The ball fell into the pit! Press ↻ Reset to try again.',
          stars: 0,
        };
      }
      const crossed = b.x > 900 && b.y > WORLD.floorY - 120;
      state.crossed = state.crossed || crossed;
      const done = !!state.crossed;
      const dist = b ? Math.max(0, Math.round(b.x - 380)) : 0;
      return {
        done,
        text: done
          ? `Ball reached the flag in ${state.t.toFixed(1)}s!`
          : `Ball has rolled ${dist}px toward the flag (gap at ${YARD.gapX0}–${YARD.gapX1})`,
        stars: done ? (state.t < 25 ? 3 : state.t < 45 ? 2 : 1) : 0,
      };
    },
  },
};

export function startChallenge(world, key) {
  world.clearDynamic();
  const def = CHALLENGE_DEFS[key];
  if (!def) return null;
  const state = def.setup(world);
  return { key, def, state, won: false, stars: 0 };
}

export function challengeProgress(challenge, world) {
  if (!challenge) return null;
  const result = challenge.def.progress(world, challenge.state);
  if (result.done && !challenge.won) {
    challenge.won = true;
    challenge.stars = result.stars;
  }
  return result;
}
