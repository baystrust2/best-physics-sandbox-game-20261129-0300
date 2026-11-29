// Tumbleworks input: pointer and keyboard handling. The canvas maps pointer
// positions into world coordinates (the renderer letterboxes the 1280×800
// yard inside the canvas), and dispatches clicks by the active tool. The
// grab tool holds a body with a springy mouse joint; the other tools act on
// a single click.

export class InputHandler {
  constructor(canvas, hooks) {
    this.canvas = canvas;
    this.hooks = hooks;
    this.pointer = null; // {x, y} in world coords, or null when off-canvas
    this.grabJoint = null;
    this.mouseDown = false;

    canvas.addEventListener('pointerdown', (e) => this.onDown(e));
    canvas.addEventListener('pointermove', (e) => this.onMove(e));
    canvas.addEventListener('pointerup', (e) => this.onUp(e));
    canvas.addEventListener('pointerleave', () => this.onLeave());
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  // Convert a client position to yard coordinates using the same transform
  // the renderer uses: uniform scale + centering offset.
  toWorld(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / 1280, rect.height / 800);
    const ox = (rect.width - 1280 * scale) / 2;
    const oy = (rect.height - 800 * scale) / 2;
    return {
      x: (clientX - rect.left - ox) / scale,
      y: (clientY - rect.top - oy) / scale,
    };
  }

  onDown(e) {
    e.preventDefault();
    this.canvas.setPointerCapture(e.pointerId);
    const p = this.toWorld(e.clientX, e.clientY);
    this.pointer = p;
    this.mouseDown = true;
    this.hooks.onPointerDown(p, e);
  }

  onMove(e) {
    const p = this.toWorld(e.clientX, e.clientY);
    this.pointer = p;
    this.hooks.onPointerMove(p, e);
  }

  onUp(e) {
    this.mouseDown = false;
    this.hooks.onPointerUp(this.pointer, e);
  }

  onLeave() {
    this.pointer = null;
    this.hooks.onPointerLeave();
  }
}

// Keyboard shortcuts, mapped to action names the main loop handles.
export const KEY_ACTIONS = {
  '1': 'shape:ball',
  '2': 'shape:box',
  '3': 'shape:plank',
  '4': 'shape:wheel',
  '5': 'shape:bouncy',
  '6': 'shape:crate',
  '7': 'shape:balloon',
  g: 'tool:grab',
  s: 'tool:spawn',
  w: 'tool:weld',
  p: 'tool:pin',
  e: 'tool:erase',
  b: 'tool:blast',
  ' ': 'pause',
  c: 'clear',
  r: 'reset-challenge',
};

export function bindKeys(onAction) {
  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    const action = KEY_ACTIONS[e.key.toLowerCase()];
    if (!action) return;
    e.preventDefault();
    onAction(action);
  });
}
