// Tumbleworks configuration: world constants, materials, shapes, tools,
// presets and challenge definitions. One place for every tunable number so
// the physics, the renderer and the UI all agree.

export const WORLD = {
  width: 1280,
  height: 800,
  gravity: 1500, // px / s^2 at 1.0x
  floorY: 740, // top of the ground strip
  wallThickness: 60,
  maxBodies: 240,
  stepDt: 1 / 120, // fixed physics step
  airDrag: 0.12, // per second, mild
  maxSpeed: 2400,
};

// Materials: density scales mass, restitution is bounciness, friction is grip.
// Each material also carries its palette so the renderer can paint it.
export const MATERIALS = {
  wood: {
    label: 'Wood', density: 0.9, restitution: 0.25, friction: 0.55,
    fill: '#c98f4e', edge: '#8a5a24', grain: '#a06a2e',
  },
  metal: {
    label: 'Metal', density: 2.4, restitution: 0.12, friction: 0.35,
    fill: '#9aa7b4', edge: '#5d6b7a', grain: '#7c8a99',
  },
  rubber: {
    label: 'Rubber', density: 1.1, restitution: 0.82, friction: 0.9,
    fill: '#e05252', edge: '#8f2222', grain: '#c23a3a',
  },
  stone: {
    label: 'Stone', density: 3.2, restitution: 0.05, friction: 0.8,
    fill: '#8d8d94', edge: '#55555c', grain: '#6f6f77',
  },
  glass: {
    label: 'Glass', density: 1.4, restitution: 0.45, friction: 0.2,
    fill: 'rgba(150, 220, 240, 0.55)', edge: '#5aa8c4', grain: 'rgba(255,255,255,0.5)',
  },
};

export const MATERIAL_KEYS = Object.keys(MATERIALS);

// Spawnable shapes. size is the base size in px; each shape knows how to
// build its body from a click point.
export const SHAPES = {
  ball: { label: '⚽ Ball', key: '1', size: 26 },
  box: { label: '▣ Box', key: '2', size: 52 },
  plank: { label: '▬ Plank', key: '3', size: 120 },
  wheel: { label: '⭕ Wheel', key: '4', size: 34 },
  bouncy: { label: '🏀 Bouncy', key: '5', size: 24 },
  crate: { label: '📦 Crate', key: '6', size: 64 },
  balloon: { label: '🎈 Balloon', key: '7', size: 30 },
};

export const SHAPE_KEYS = Object.keys(SHAPES);

// Tools on the left toolbar. `spawn` tools use the selected shape+material.
export const TOOLS = {
  grab: { label: '✋ Grab', key: 'g', hint: 'Drag parts around' },
  spawn: { label: '＋ Spawn', key: 's', hint: 'Click to drop the selected shape' },
  weld: { label: '🔩 Weld', key: 'w', hint: 'Click two parts to bolt them together' },
  pin: { label: '📌 Pin', key: 'p', hint: 'Click a part to freeze it in mid-air' },
  erase: { label: '🧽 Erase', key: 'e', hint: 'Click a part to remove it' },
  blast: { label: '💥 Blast', key: 'b', hint: 'Click to detonate a shockwave' },
};

export const TOOL_KEYS = Object.keys(TOOLS);

// One-click scenes. Each preset is built by presets.js from the same parts
// the player spawns, so everything on screen is real physics.
export const PRESETS = {
  tower: { label: '🏗 Tower', hint: 'A tall stack, ready to topple' },
  domino: { label: '🎲 Domino Run', hint: 'A chain of dominoes and a rolling ball' },
  bridge: { label: '🌉 Bridge', hint: 'Planks spanning the gap' },
  catapult: { label: '🚀 Catapult', hint: 'A seesaw launcher and a target' },
  pendulum: { label: '🕰 Pendulum', hint: 'Wrecking balls on chains' },
  marble: { label: '🎢 Marble Run', hint: 'Ramps, funnels and bouncing balls' },
};

export const PRESET_KEYS = Object.keys(PRESETS);

// Challenges: goals beyond free play, each with a live progress check and
// stars. `target` is what the challenge measures.
export const CHALLENGES = {
  skyhigh: {
    label: 'Sky High',
    desc: 'Build a tower of parts that reaches the ★ star line near the top of the yard. Weld parts together so it holds!',
    target: 'Reach the star line (y ≤ 210) with any part and hold it for 2 seconds.',
  },
  demolition: {
    label: 'Demolition',
    desc: 'Five targets sit on the high perch. Knock every one off — blast, catapult or drop a crate on them.',
    target: 'Knock all 5 targets off the perch.',
  },
  bridgegap: {
    label: 'Bridge the Gap',
    desc: 'A gap splits the ground. Build a bridge across it and roll the steel ball to the green flag.',
    target: 'Get the steel ball to the flag on the far side.',
  },
};

export const CHALLENGE_KEYS = Object.keys(CHALLENGES);

// Colours for the yard itself.
export const YARD = {
  skyTop: '#7ec8e3',
  skyBottom: '#dceef7',
  ground: '#6b8e4e',
  groundEdge: '#4c6b34',
  gapX0: 560,
  gapX1: 760,
  starLineY: 210,
};
