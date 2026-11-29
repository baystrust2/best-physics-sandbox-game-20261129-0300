// Tumbleworks UI: builds the toolbar, preset bar, challenge list and world
// controls from config.js, and exposes the small HUD helpers (toast, banner,
// challenge card, stats) the game loop uses. All buttons are plain DOM so
// they stay crisp and readable in screenshots.

import { TOOLS, SHAPES, MATERIALS, PRESETS, CHALLENGES } from './config.js';

export class UI {
  constructor(callbacks) {
    this.cb = callbacks;
    this.state = { tool: 'grab', shape: 'ball', material: 'wood' };
    this.toastTimer = null;
    this.bannerTimer = null;
    this.buildTools();
    this.buildShapes();
    this.buildMaterials();
    this.buildPresets();
    this.buildChallenges();
    this.buildWorldControls();
  }

  button(parent, label, title, onClick) {
    const b = document.createElement('button');
    b.textContent = label;
    if (title) b.title = title;
    b.addEventListener('click', onClick);
    parent.appendChild(b);
    return b;
  }

  buildTools() {
    const host = document.getElementById('tools');
    this.toolButtons = {};
    for (const [key, def] of Object.entries(TOOLS)) {
      this.toolButtons[key] = this.button(host, def.label, `${def.hint} (${def.key.toUpperCase()})`, () => {
        this.setTool(key);
      });
    }
    this.setTool('grab');
  }

  buildShapes() {
    const host = document.getElementById('shapes');
    this.shapeButtons = {};
    for (const [key, def] of Object.entries(SHAPES)) {
      this.shapeButtons[key] = this.button(host, def.label, `Spawn ${def.label} (${def.key})`, () => {
        this.setShape(key);
      });
    }
    this.setShape('ball');
  }

  buildMaterials() {
    const host = document.getElementById('materials');
    this.materialButtons = {};
    for (const key of Object.keys(MATERIALS)) {
      this.materialButtons[key] = this.button(host, MATERIALS[key].label, `${MATERIALS[key].label} — density ${MATERIALS[key].density}, bounce ${MATERIALS[key].restitution}`, () => {
        this.setMaterial(key);
      });
    }
    this.setMaterial('wood');
  }

  buildPresets() {
    const host = document.getElementById('presets');
    for (const [key, def] of Object.entries(PRESETS)) {
      this.button(host, def.label, def.hint, () => this.cb.onPreset(key)).classList.add('preset');
    }
  }

  buildChallenges() {
    const host = document.getElementById('challenges');
    this.challengeButtons = {};
    for (const [key, def] of Object.entries(CHALLENGES)) {
      const b = this.button(host, def.label, def.desc, () => this.cb.onChallenge(key));
      const stars = document.createElement('span');
      stars.className = 'stars';
      stars.textContent = '☆☆☆';
      stars.id = `stars-${key}`;
      b.appendChild(stars);
      this.challengeButtons[key] = b;
    }
  }

  buildWorldControls() {
    const gravity = document.getElementById('gravity');
    const gravityVal = document.getElementById('gravityVal');
    gravity.addEventListener('input', () => {
      const v = Number(gravity.value) / 100;
      gravityVal.textContent = `${v.toFixed(1)}×`;
      this.cb.onGravity(v);
    });
    const wind = document.getElementById('wind');
    const windVal = document.getElementById('windVal');
    wind.addEventListener('input', () => {
      windVal.textContent = wind.value;
      this.cb.onWind(Number(wind.value) * 6);
    });
    document.getElementById('btnPause').addEventListener('click', () => this.cb.onPause());
    document.getElementById('btnSlow').addEventListener('click', () => this.cb.onSlow());
    document.getElementById('btnSound').addEventListener('click', () => this.cb.onSound());
    document.getElementById('btnClear').addEventListener('click', () => this.cb.onClear());
    document.getElementById('chReset').addEventListener('click', () => this.cb.onChallengeReset());
    document.getElementById('chClose').addEventListener('click', () => this.cb.onChallengeClose());
  }

  setTool(key) {
    this.state.tool = key;
    for (const [k, b] of Object.entries(this.toolButtons)) {
      b.classList.toggle('active', k === key);
    }
    this.cb.onTool(key);
  }

  setShape(key) {
    this.state.shape = key;
    for (const [k, b] of Object.entries(this.shapeButtons)) {
      b.classList.toggle('active', k === key);
    }
    if (this.state.tool !== 'spawn') this.setTool('spawn');
  }

  setMaterial(key) {
    this.state.material = key;
    for (const [k, b] of Object.entries(this.materialButtons)) {
      b.classList.toggle('active', k === key);
    }
  }

  updateStats({ bodies, fps, impacts, chaos }) {
    document.getElementById('statBodies').textContent = bodies;
    document.getElementById('statFps').textContent = fps;
    document.getElementById('statImpacts').textContent = impacts;
    document.getElementById('statChaos').textContent = chaos;
  }

  showToast(msg, ms = 2600) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => el.classList.add('hidden'), ms);
  }

  showBanner(title, sub, ms = 3200) {
    const el = document.getElementById('banner');
    el.innerHTML = `<div class="big">${title}</div>${sub ? `<div class="sub">${sub}</div>` : ''}`;
    el.classList.remove('hidden');
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => el.classList.add('hidden'), ms);
  }

  hideBanner() {
    document.getElementById('banner').classList.add('hidden');
  }

  showChallengeCard(title, desc) {
    document.getElementById('chTitle').textContent = title;
    document.getElementById('chDesc').textContent = desc;
    document.getElementById('chProgress').textContent = '';
    document.getElementById('chStars').textContent = '☆☆☆';
    document.getElementById('challengeCard').classList.remove('hidden');
  }

  updateChallengeCard(progress, stars) {
    document.getElementById('chProgress').textContent = progress;
    document.getElementById('chStars').textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
  }

  hideChallengeCard() {
    document.getElementById('challengeCard').classList.add('hidden');
  }

  setChallengeStars(key, stars) {
    const el = document.getElementById(`stars-${key}`);
    if (el) el.textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
  }

  setPaused(paused) {
    document.getElementById('btnPause').textContent = paused ? '▶ Resume' : '⏸ Pause';
  }

  setSlow(slow) {
    document.getElementById('btnSlow').classList.toggle('active', slow);
  }

  setSound(on) {
    document.getElementById('btnSound').textContent = on ? '🔊' : '🔇';
  }
}
