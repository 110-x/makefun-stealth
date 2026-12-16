// THE QUIET ORRERY — game state, rules and clockwork wardens.
// One class owns the whole simulation; rendering is delegated to renderer.js / ui.js.
import { OrreryAudio } from './audio.js';
import { createStaticLayer } from './art.js';
import { HUD_H, SAVE_KEY, VIEW } from './config.js';
import { LEVELS, getLevel } from './levels.js';
import { drawWorld } from './renderer.js';
import { drawInterface, getButtons, pointInButtons } from './ui.js';
import {
  approach, clamp, dist, evaluateStars, countStars, museumStarTotal, formatTime, hasLineOfSight,
  moveCircle, pointInRect, raycast, TAU, turnToward, angleDelta,
} from './utils.js';

const MOVE_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight']);
const GUARD_DEFAULTS = { radius: 12, searchDuration: 3.4 };

export class OrreryGame {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.audio = new OrreryAudio();
    this.mode = 'title';
    this.now = 0;
    this.levelIndex = 0;
    this.level = LEVELS[0];
    this.staticLayer = createStaticLayer(this.level);
    this.ui = { hover: null, help: false };
    this.keysDown = new Set();
    this.mouse = { x: 640, y: 400, inside: false };
    this.save = this.loadSave();
    this.audio.muted = Boolean(this.save.muted);
    this.titleNote = '';
    this.titleNoteTime = 0;
    this.frame = 0;
    this.resetRun(0);
  }

  // ------------------------------------------------------------------ progress
  loadSave() {
    const fallback = { unlocked: 1, best: {}, muted: false };
    try {
      const raw = globalThis.localStorage?.getItem(SAVE_KEY);
      if (!raw) return fallback;
      const data = JSON.parse(raw);
      const best = {};
      if (data.best && typeof data.best === 'object') {
        for (const id of Object.keys(data.best)) {
          const b = data.best[id];
          if (b && typeof b.time === 'number' && b.stars) best[id] = { time: b.time, stars: b.stars };
        }
      }
      return { unlocked: clamp(Math.floor(Number(data.unlocked) || 1), 1, LEVELS.length), best, muted: Boolean(data.muted) };
    } catch {
      return fallback;
    }
  }

  persist() {
    try { globalThis.localStorage?.setItem(SAVE_KEY, JSON.stringify(this.save)); } catch { /* private mode: play still works */ }
  }

  resetProgress() {
    this.save = { unlocked: 1, best: {}, muted: this.audio.muted };
    this.persist();
  }

  startRecommended() {
    let pick = 0;
    for (let i = 0; i < LEVELS.length && i < this.save.unlocked; i++) {
      if (!this.save.best[LEVELS[i].id]) { pick = i; break; }
    }
    this.startChapter(pick);
  }

  // ------------------------------------------------------------------ run setup
  resetRun(index) {
    this.levelIndex = clamp(index, 0, LEVELS.length - 1);
    this.level = getLevel(this.levelIndex);
    this.staticLayer = createStaticLayer(this.level);
    const sp = this.level.spawn;
    this.player = {
      x: sp.x, y: sp.y, r: 11, vx: 0, vy: 0, facing: -Math.PI / 2,
      stamina: 1, exhausted: false, crouched: false, sprinting: false, moving: false,
      stridePhase: 0, stepClock: 0, trailClock: 0,
    };
    this.guards = this.level.guards.map((g) => ({
      ...GUARD_DEFAULTS, ...g,
      waypoints: g.waypoints.map((w) => ({ ...w })),
      x: g.x, y: g.y, awareness: 0, state: 'patrol', stateTime: 0, lostTimer: 0,
      pathIndex: g.waypoints.length > 1 ? 1 : 0, waiting: 0, lastSeen: null,
      targetX: g.x, targetY: g.y, returnIndex: 0, searchBaseAngle: 0,
      baseAngle: g.waypoints.length > 1
        ? Math.atan2(g.waypoints[1].y - g.waypoints[0].y, g.waypoints[1].x - g.waypoints[0].x)
        : (g.waypoints[0].baseAngle ?? 0),
      angle: g.waypoints.length > 1
        ? Math.atan2(g.waypoints[1].y - g.waypoints[0].y, g.waypoints[1].x - g.waypoints[0].x)
        : (g.waypoints[0].baseAngle ?? 0),
      lastHeading: 0, angleAtSpawn: 0, noiseReacted: false, seesPlayer: false,
    }));
    this.power = {};
    for (const lever of this.level.levers || []) this.power[lever.id] = Boolean(lever.startOn);
    this.keysCollected = [];
    this.sealsCollected = [];
    this.echoes = this.level.echoes;
    this.lures = [];
    this.particles = [];
    this.toasts = [];
    this.scarfTrail = [];
    for (let i = 0; i < 10; i++) this.scarfTrail.push({ x: sp.x - i * 1.2, y: sp.y + i * 2.4 });
    this.hiddenSpot = null;
    this.prompt = null;
    this.levelTime = 0;
    this.time = 0;
    this.alarmRaised = false;
    this.alertsCount = 0;
    this.echoCooldown = 0;
    this.exitHintCooldown = 0;
    this.introTime = 2.9;
    this.result = null;
    this.resultAge = 0;
    this.caughtBy = '';
    this.caughtAt = null;
    this.shake = 0;
    this.lastNoticeAt = -10;
    this.lit = true;
    this.threat = 0;
    this.statusText = 'UNSEEN';
  }

  startChapter(index) {
    this.audio.ensure();
    this.audio.select();
    this.ui.help = false;
    this.ui.hover = null;
    this.resetRun(index);
    this.mode = 'playing';
    this.keysDown.clear();
    this.announce(this.level.roman + ' · ' + this.level.name);
  }

  retry() {
    const i = this.levelIndex;
    this.resetRun(i);
    this.mode = 'playing';
    this.ui.hover = null;
    this.keysDown.clear();
    this.audio.click();
    this.announce('Try again — the night is not over');
  }

  toTitle() {
    this.mode = 'title';
    this.ui.help = false;
    this.ui.hover = null;
    this.keysDown.clear();
    this.audio.click();
  }

  nextChapter() {
    if (this.levelIndex + 1 < LEVELS.length) this.startChapter(this.levelIndex + 1);
    else this.toTitle();
  }

  togglePause() {
    if (this.mode === 'playing') {
      this.mode = 'paused';
      this.keysDown.clear();
      this.ui.hover = null;
      this.audio.click();
      this.announce('Paused');
    } else if (this.mode === 'paused') {
      this.mode = 'playing';
      this.keysDown.clear();
      this.ui.hover = null;
      this.audio.click();
    }
  }

  announce(text) {
    this.domStatus = text;
  }

  addToast(text, kind = 'info', duration = 2.9) {
    this.toasts.push({ text, kind, life: duration, maxLife: duration });
    if (this.toasts.length > 3) this.toasts.shift();
    this.announce(text);
  }

  toggleMute() {
    const muted = this.audio.toggleMuted();
    this.save.muted = muted;
    this.persist();
    if (this.mode === 'playing') this.addToast(muted ? 'Sound muted' : 'Sound restored', 'info', 1.6);
    else this.titleNote = muted ? 'Sound muted' : 'Sound restored';
    return muted;
  }

  // ------------------------------------------------------------------ input entry points
  onKeyDown(code) {
    if (this.ui.help) {
      if (code === 'Escape' || code === 'Enter' || code === 'KeyH') { this.ui.help = false; this.audio.click(); }
      return;
    }
    if (MOVE_KEYS.has(code)) {
      this.keysDown.add(code);
      if (this.mode === 'playing') this.audio.ensure();
      return;
    }
    if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'ControlLeft' || code === 'ControlRight' || code === 'KeyC') {
      if (code === 'KeyC') { if (this.mode === 'playing') this.keysDown.has('ControlLeft') ? this.keysDown.delete('ControlLeft') : this.keysDown.add('ControlLeft'); }
      else this.keysDown.add(code);
      return;
    }
    if (code === 'KeyM') { this.toggleMute(); return; }
    if (code === 'Escape' || code === 'KeyP') {
      if (this.mode === 'playing' || this.mode === 'paused') this.togglePause();
      else if (this.mode === 'caught' || this.mode === 'victory') this.toTitle();
      return;
    }
    if (code === 'KeyR') {
      if (this.mode === 'paused' || this.mode === 'caught' || this.mode === 'victory') this.retry();
      return;
    }
    if (code === 'KeyE') { if (this.mode === 'playing') this.interact(); return; }
    if (code === 'Enter' || code === 'Space') {
      if (this.mode === 'title') { this.audio.ensure(); this.startRecommended(); }
      else if (this.mode === 'caught') this.retry();
      else if (this.mode === 'victory') this.nextChapter();
      else if (this.mode === 'paused') this.togglePause();
    }
  }

  onKeyUp(code) { this.keysDown.delete(code); }
  clearInput() { this.keysDown.clear(); }

  onPointerMove(x, y) {
    this.mouse.x = x; this.mouse.y = y; this.mouse.inside = true;
    const b = pointInButtons(getButtons(this), x, y);
    this.ui.hover = b ? b.id : null;
  }

  onPointerLeave() { this.mouse.inside = false; this.ui.hover = null; }

  onPointerDown(x, y, button = 0) {
    this.audio.ensure();
    const b = pointInButtons(getButtons(this), x, y);
    if (b) {
      if (button !== 0) return;
      this.activateButton(b.id);
      return;
    }
    if (this.ui.help) { this.ui.help = false; this.audio.click(); return; }
    if (this.mode === 'playing' && button === 0) this.throwEcho(x, y);
  }

  activateButton(id) {
    const b = getButtons(this).find((x) => x.id === id);
    if (!b) return;
    if (b.disabled) { this.audio.deny(); return; }
    this.audio.ensure();
    if (id === 'begin') this.startRecommended();
    else if (id === 'help') { this.audio.click(); this.ui.help = true; }
    else if (id === 'help-close') { this.audio.click(); this.ui.help = false; }
    else if (id === 'mute') { this.audio.click(); this.toggleMute(); }
    else if (id.startsWith('chapter-')) { this.audio.select(); const i = Number(id.split('-')[1]); if (i < this.save.unlocked) this.startChapter(i); else this.audio.deny(); }
    else if (id === 'resume') this.togglePause();
    else if (id === 'restart' || id === 'retry') this.retry();
    else if (id === 'title') this.toTitle();
    else if (id === 'next') this.nextChapter();
  }

  // ------------------------------------------------------------------ actions
  interact() {
    if (this.mode !== 'playing') return;
    if (this.hiddenSpot !== null) {
      this.hiddenSpot = null;
      this.audio.hide();
      this.addToast('You slip out of the drape.', 'info', 1.6);
      return;
    }
    const action = this.nearestInteraction();
    if (!action) return;
    if (action.kind === 'hide') {
      this.hiddenSpot = action.index;
      const h = this.level.hides[action.index];
      this.player.x = h.x + h.w / 2;
      this.player.y = h.y + h.h / 2;
      this.player.vx = 0; this.player.vy = 0; this.player.moving = false;
      this.audio.hide();
      this.addToast(`Hidden in the ${h.label.toLowerCase()}.`, 'teal', 1.8);
    } else if (action.kind === 'lever') {
      const lever = this.level.levers[action.index];
      this.power[lever.id] = !this.power[lever.id];
      this.audio.lever(this.power[lever.id]);
      this.addToast(lever.onText && this.power[lever.id] ? lever.onText : (lever.offText || 'The brass lever clicks.'), 'teal', 2.4);
      this.spawnRing(lever.x, lever.y, { r0: 6, r1: 52, duration: 0.5, color: 'rgba(111,231,210,ALPHA)', alpha: 0.6 });
    }
  }

  nearestInteraction() {
    if (!this.player) return null;
    const p = this.player;
    if (this.hiddenSpot !== null) return { kind: 'leave', index: this.hiddenSpot };
    let best = null;
    for (let i = 0; i < (this.level.hides || []).length; i++) {
      const h = this.level.hides[i];
      const cx = h.x + h.w / 2, cy = h.y + h.h / 2;
      const d = dist(p.x, p.y, cx, cy);
      if (d < Math.max(h.w, h.h) / 2 + 46 && (!best || d < best.d)) best = { kind: 'hide', index: i, d, x: cx, y: h.y };
    }
    for (let i = 0; i < (this.level.levers || []).length; i++) {
      const l = this.level.levers[i];
      const d = dist(p.x, p.y, l.x, l.y);
      if (d < 52 && (!best || d < best.d)) best = { kind: 'lever', index: i, d, x: l.x, y: l.y };
    }
    return best;
  }

  throwEcho(targetX, targetY) {
    if (this.mode !== 'playing' || this.echoCooldown > 0) return;
    if (this.echoes <= 0) {
      this.audio.deny();
      this.addToast('No echo pearls remain in your pouch.', 'warn', 1.9);
      return;
    }
    const p = this.player;
    const dx = targetX - p.x, dy = targetY - p.y;
    const len = Math.hypot(dx, dy);
    if (len < 8) return;
    const angle = Math.atan2(dy, dx);
    const hitDist = raycast(p.x, p.y, angle, 310, this.level.obstacles, this.level.room, 14);
    const travel = Math.max(18, Math.min(300, hitDist - 7));
    this.lures.push({
      x: p.x + Math.cos(angle) * 12, y: p.y + Math.sin(angle) * 12,
      sx: p.x + Math.cos(angle) * 12, sy: p.y + Math.sin(angle) * 12,
      tx: p.x + Math.cos(angle) * (12 + travel), ty: p.y + Math.sin(angle) * (12 + travel),
      ux: Math.cos(angle), uy: Math.sin(angle), dist: 0, total: travel, speed: 500, trail: [],
    });
    this.echoes -= 1;
    this.echoCooldown = 0.32;
    this.audio.echoThrow();
    for (let i = 0; i < 6; i++) {
      this.particles.push({
        kind: 'spark', x: p.x + Math.cos(angle) * 12, y: p.y + Math.sin(angle) * 12,
        vx: Math.cos(angle + (Math.random() - 0.5) * 1.4) * (25 + Math.random() * 35),
        vy: Math.sin(angle + (Math.random() - 0.5) * 1.4) * (25 + Math.random() * 35),
        life: 0.35, maxLife: 0.35, size: 1.2 + Math.random() * 1.3, color: 'rgba(145,250,236,ALPHA)',
      });
    }
  }

  emitNoise(x, y, radius, kind = 'echo') {
    let reacted = false;
    for (const g of this.guards) {
      if (g.state === 'hunt') continue;
      const d = dist(g.x, g.y, x, y);
      if (d <= radius) {
        g.state = 'investigate';
        g.targetX = x; g.targetY = y;
        g.stateTime = 0; g.lostTimer = 0;
        g.awareness = Math.max(g.awareness, kind === 'echo' ? 0.42 : 0.3);
        g.lastSeen = null;
        g.noiseReacted = true;
        reacted = true;
      }
    }
    if (kind === 'echo') {
      this.audio.echoLand();
      this.spawnRing(x, y, { r0: 6, r1: radius, duration: 0.72, color: 'rgba(111,231,210,ALPHA)', alpha: 0.58, width: 2, double: true });
      this.spawnBurst(x, y, ['rgba(160,255,242,ALPHA)', 'rgba(111,231,210,ALPHA)', 'rgba(255,236,185,ALPHA)'], 10, 70, 0.5, 2.1);
      this.addToast(reacted ? 'The echo sings. A warden turns to listen.' : 'You cast an echo pearl into the dark.', reacted ? 'teal' : 'info', 2.1);
    } else if (kind === 'steps' && reacted) {
      // Sprint footsteps are subtle: only a sentry close enough notices the patter.
    }
    return reacted;
  }

  // ------------------------------------------------------------------ particles
  spawnRing(x, y, { r0 = 4, r1 = 40, duration = 0.5, color = 'rgba(244,214,155,ALPHA)', alpha = 0.5, width = 1.5, double = false } = {}) {
    this.particles.push({ kind: 'ring', x, y, r0, r1, life: duration, maxLife: duration, color, alpha, width, double });
  }

  spawnBurst(x, y, colors, count = 12, speed = 90, life = 0.6, size = 2.2) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * TAU, v = speed * (0.35 + Math.random() * 0.8);
      this.particles.push({
        kind: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 12,
        life: life * (0.6 + Math.random() * 0.55), maxLife: life, size: size * (0.55 + Math.random() * 0.8),
        color: colors[i % colors.length], drag: 2.2,
      });
    }
  }

  spawnStars(x, y, count = 14, colors = ['rgba(244,203,124,ALPHA)', 'rgba(255,241,204,ALPHA)', 'rgba(111,231,210,ALPHA)']) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * TAU, v = 50 + Math.random() * 125;
      this.particles.push({
        kind: 'shard', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        rot: Math.random() * TAU, spin: (Math.random() - 0.5) * 7, life: 0.7 + Math.random() * 0.5, maxLife: 1.1,
        size: 3 + Math.random() * 4, color: colors[i % colors.length], drag: 1.5,
      });
    }
  }

  updateParticles(dt) {
    for (const p of this.particles) {
      p.life -= dt;
      if (p.vx !== undefined) {
        p.x += p.vx * dt; p.y += p.vy * dt;
        const drag = p.drag ?? 1.8;
        const f = Math.max(0, 1 - drag * dt);
        p.vx *= f; p.vy *= f;
      }
      if (p.kind === 'shard') p.rot += p.spin * dt;
    }
    if (this.particles.length > 0) this.particles = this.particles.filter((p) => p.life > 0);
  }

  // ------------------------------------------------------------------ frame update
  update(dt) {
    const step = clamp(dt, 0, 0.05);
    this.now += step;
    this.frame += 1;
    if (this.mode === 'playing') {
      const d = Math.min(step, 0.033);
      this.levelTime += d;
      this.time = this.levelTime;
      this.introTime = Math.max(0, this.introTime - d);
      this.echoCooldown = Math.max(0, this.echoCooldown - d);
      this.exitHintCooldown = Math.max(0, this.exitHintCooldown - d);
      this.updatePlayer(d);
      if (this.mode !== 'playing') {
        this.updateParticles(d);
        this.updateToasts(d);
        return;
      }
      this.updateGuards(d);
      this.updateLures(d);
      this.updateParticles(d);
      this.updateToasts(d);
      if (this.mode === 'playing') this.checkCaptures();
      if (this.mode === 'playing') { this.updateThreat(); this.audio.tick(d, this.threat); }
    } else {
      this.resultAge += step;
      this.updateParticles(step);
      this.updateToasts(step);
      this.shake = Math.max(0, this.shake - step * 26);
      if (this.mode === 'title' || this.mode === 'paused') { /* ambience keeps breathing */ }
    }
  }

  updateToasts(dt) {
    for (const t of this.toasts) t.life -= dt;
    this.toasts = this.toasts.filter((t) => t.life > 0);
  }

  movementInput() {
    const k = this.keysDown;
    let dx = 0, dy = 0;
    if (k.has('KeyA') || k.has('ArrowLeft')) dx -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) dx += 1;
    if (k.has('KeyW') || k.has('ArrowUp')) dy -= 1;
    if (k.has('KeyS') || k.has('ArrowDown')) dy += 1;
    const len = Math.hypot(dx, dy);
    if (len > 0) { dx /= len; dy /= len; }
    return { dx, dy, moving: len > 0 };
  }

  isLitAt(x, y) {
    for (let i = 0; i < this.level.lamps.length; i++) {
      const l = this.level.lamps[i];
      if (l.group && this.power[l.group] === false) continue;
      if (dist(x, y, l.x, l.y) < l.radius * 0.88) return true;
    }
    return false;
  }

  onCarpet(x, y) {
    return (this.level.rugs || []).some((r) => pointInRect(x, y, r));
  }

  updatePlayer(dt) {
    const p = this.player;
    const input = this.movementInput();
    if (this.hiddenSpot !== null) {
      if (input.moving) {
        this.hiddenSpot = null;
        this.audio.hide();
      } else {
        p.vx = 0; p.vy = 0; p.moving = false; p.sprinting = false;
        p.stamina = Math.min(1, p.stamina + dt * 0.16);
        this.prompt = { key: 'E', text: 'Leave hiding place', x: p.x, y: p.y };
        return;
      }
    }
    const wantCrouch = this.keysDown.has('ControlLeft') || this.keysDown.has('ControlRight');
    const wantSprint = (this.keysDown.has('ShiftLeft') || this.keysDown.has('ShiftRight')) && input.moving && !wantCrouch && !p.exhausted && p.stamina > 0.01;
    p.crouched = wantCrouch;
    p.sprinting = wantSprint;
    const speed = wantCrouch ? 74 : wantSprint ? 212 : 138;
    const desiredVx = input.dx * speed, desiredVy = input.dy * speed;
    const accel = (wantSprint ? 1500 : wantCrouch ? 820 : 1180) * dt;
    p.vx = approach(p.vx, desiredVx, accel);
    p.vy = approach(p.vy, desiredVy, accel);
    if (!input.moving) {
      p.vx = approach(p.vx, 0, 1700 * dt);
      p.vy = approach(p.vy, 0, 1700 * dt);
    }
    if (input.moving) p.facing = turnToward(p.facing, Math.atan2(input.dy, input.dx), dt * 13.5);

    const room = this.level.room;
    const bounds = { minX: room.x + 16, maxX: room.x + room.w - 16, minY: room.y + 16, maxY: room.y + room.h - 16 };
    const moved = moveCircle(p.x, p.y, p.vx * dt, p.vy * dt, p.r, this.level.obstacles, bounds);
    p.x = moved.x; p.y = moved.y;
    const actualSpeed = Math.hypot(p.vx, p.vy);
    p.moving = actualSpeed > 16;
    if (p.moving) {
      p.stridePhase += actualSpeed * dt * 0.082;
      p.trailClock -= dt;
      if (p.trailClock <= 0) {
        this.scarfTrail.push({ x: p.x - Math.cos(p.facing) * 8, y: p.y - Math.sin(p.facing) * 8 });
        if (this.scarfTrail.length > 12) this.scarfTrail.shift();
        p.trailClock = 0.028;
      }
    }

    // Stamina: a short sprint, then a breathless recovery.
    if (wantSprint) {
      p.stamina = Math.max(0, p.stamina - dt / 3.3);
      if (p.stamina <= 0.001) p.exhausted = true;
    } else {
      p.stamina = Math.min(1, p.stamina + dt * (wantCrouch ? 0.15 : 0.115));
      if (p.stamina >= 0.24) p.exhausted = false;
    }

    // Footsteps: sound and little rings of pressure on the parquet.
    if (p.moving) {
      p.stepClock -= dt * (actualSpeed / 138);
      if (p.stepClock <= 0) {
        const onRug = this.onCarpet(p.x, p.y);
        const mode = p.sprinting ? 'sprint' : p.crouched ? 'creep' : 'walk';
        this.audio.footstep(mode, onRug);
        p.stepClock = p.sprinting ? 0.225 : p.crouched ? 0.43 : 0.32;
        this.spawnRing(p.x, p.y + 7, {
          r0: 2, r1: p.sprinting ? 17 : p.crouched ? 7 : 11, duration: p.sprinting ? 0.38 : 0.3,
          color: onRug ? 'rgba(120,210,205,ALPHA)' : 'rgba(244,222,180,ALPHA)', alpha: p.sprinting ? 0.35 : p.crouched ? 0.12 : 0.22, width: 1.2,
        });
        if (p.sprinting && !onRug) {
          const heard = this.emitNoise(p.x, p.y, 132, 'steps');
          if (heard && this.now - this.lastNoticeAt > 5) {
            this.lastNoticeAt = this.now;
            this.addToast('Quick heels on marble — a warden heard that.', 'warn', 2.0);
          }
        }
      }
    } else {
      p.stepClock = Math.min(p.stepClock, 0.08);
    }

    this.lit = this.isLitAt(p.x, p.y);

    // Keys are gathered on touch.
    for (let i = 0; i < this.level.keys.length; i++) {
      if (this.keysCollected.includes(i)) continue;
      const k = this.level.keys[i];
      if (dist(p.x, p.y, k.x, k.y) < 24) {
        this.keysCollected.push(i);
        this.audio.pickup();
        this.spawnBurst(k.x, k.y, ['rgba(255,224,145,ALPHA)', 'rgba(244,203,124,ALPHA)', 'rgba(160,255,242,ALPHA)'], 18, 120, 0.72, 2.3);
        this.spawnRing(k.x, k.y, { r0: 6, r1: 58, duration: 0.55, color: 'rgba(244,203,124,ALPHA)', alpha: 0.65, width: 2 });
        const count = this.keysCollected.length;
        if (count === this.level.keys.length) this.addToast('All three escapement keys sing. The moon gate is open.', 'good', 3.4);
        else this.addToast(`${k.name} recovered · ${count}/${this.level.keys.length}`, 'good', 2.5);
        this.announce(`${k.name} recovered. ${count} of ${this.level.keys.length} keys.`);
      }
    }
    // Optional star seals.
    for (let i = 0; i < this.level.seals.length; i++) {
      if (this.sealsCollected.includes(i)) continue;
      const s = this.level.seals[i];
      if (dist(p.x, p.y, s.x, s.y) < 21) {
        this.sealsCollected.push(i);
        this.audio.seal();
        this.spawnStars(s.x, s.y, 10);
        this.spawnRing(s.x, s.y, { r0: 4, r1: 38, duration: 0.5, color: 'rgba(140,245,232,ALPHA)', alpha: 0.6 });
        this.addToast(`Star seal recovered · ${this.sealsCollected.length}/${this.level.seals.length}`, 'teal', 2.2);
      }
    }

    // Prompt for E interactions.
    const action = this.nearestInteraction();
    if (action && action.kind === 'hide') {
      const h = this.level.hides[action.index];
      this.prompt = { key: 'E', text: `Hide in the ${h.label.toLowerCase()}`, x: action.x, y: action.y - 6 };
    } else if (action && action.kind === 'lever') {
      const l = this.level.levers[action.index];
      this.prompt = { key: 'E', text: this.power[l.id] ? (l.offAction || 'Douse the brass lamp-bank') : (l.onAction || 'Relight the brass lamp-bank'), x: l.x, y: l.y - 8 };
    } else {
      this.prompt = null;
    }

    // Moon gate: stepping into an open one completes the room.
    const ex = this.level.exit;
    const inGate = p.x >= ex.x && p.x <= ex.x + ex.w + 16 && p.y >= ex.y && p.y <= ex.y + ex.h;
    if (inGate) {
      if (this.keysCollected.length >= this.level.keys.length) {
        this.win();
        return;
      }
      if (this.exitHintCooldown <= 0) {
        this.exitHintCooldown = 1.8;
        this.audio.deny();
        this.addToast(`The moon gate is sealed. Wind all ${this.level.keys.length} escapement keys.`, 'warn', 2.3);
      }
    }
  }

  // ------------------------------------------------------------------ warden logic
  guardWalkSpeed(g) { return g.speed > 0 ? g.speed : 58; }

  setGuardPatrol(g) {
    g.state = 'patrol'; g.stateTime = 0; g.lostTimer = 0; g.lastSeen = null; g.waiting = 0;
  }

  startHunt(g) {
    if (g.state === 'hunt') return;
    g.state = 'hunt'; g.awareness = 1; g.lostTimer = 0; g.stateTime = 0; g.lastSeen = { x: this.player.x, y: this.player.y };
    this.alarmRaised = true;
    this.alertsCount += 1;
    this.shake = Math.max(this.shake, 9);
    this.lastNoticeAt = this.now;
    this.audio.alert();
    this.addToast(`${g.name} has seen you. Break line of sight!`, 'danger', 2.8);
    this.announce(`Alarm! ${g.name} is hunting you.`);
    this.spawnRing(g.x, g.y, { r0: 12, r1: 92, duration: 0.5, color: 'rgba(255,105,95,ALPHA)', alpha: 0.8, width: 2.4 });
  }

  becomeSuspicious(g) {
    if (g.state === 'suspicious' || g.state === 'hunt') return;
    g.state = 'suspicious'; g.stateTime = 0; g.lostTimer = 0;
    this.audio.suspicious();
    if (this.now - this.lastNoticeAt > 3.5) {
      this.lastNoticeAt = this.now;
      this.addToast(`${g.name} catches a glint of you — slip out of the light.`, 'warn', 2.1);
    }
  }

  beginInvestigate(g) {
    const target = g.lastSeen || { x: g.x, y: g.y };
    g.state = 'investigate'; g.stateTime = 0; g.targetX = target.x; g.targetY = target.y; g.lostTimer = 0;
  }

  updateGuards(dt) {
    const p = this.player;
    const visibility = (p.crouched ? 0.68 : p.sprinting ? 1.12 : 0.9) * (this.lit ? 1 : 0.56);
    for (const g of this.guards) {
      g.stateTime += dt;
      // --- What can the lantern see right now?
      let canSee = false;
      let dPlayer = Infinity;
      if (this.hiddenSpot === null) {
        const dx = p.x - g.x, dy = p.y - g.y;
        dPlayer = Math.hypot(dx, dy);
        if (dPlayer <= g.range && dPlayer > 0.001) {
          const bearing = Math.atan2(dy, dx);
          const diff = Math.abs(angleDelta(g.angle, bearing));
          if (diff <= g.halfFov && hasLineOfSight(g.x, g.y, p.x, p.y, this.level.obstacles)) canSee = true;
        }
      }
      g.seesPlayer = canSee;
      if (canSee) {
        g.lastSeen = { x: p.x, y: p.y };
        g.lostTimer = 0;
        if (g.state !== 'hunt') {
          const rate = (0.57 + 1.28 * (1 - dPlayer / g.range)) * visibility;
          const prev = g.awareness;
          g.awareness = Math.min(1, g.awareness + rate * dt);
          if (g.state === 'patrol' || g.state === 'return') {
            if (g.awareness >= 0.3) this.becomeSuspicious(g);
          } else if (g.state !== 'suspicious' && g.awareness >= 0.32) {
            this.becomeSuspicious(g);
          }
          if (g.state === 'suspicious') {
            // Track the intruder with the lantern while the meter fills.
            const bearing = Math.atan2(p.y - g.y, p.x - g.x);
            g.angle = turnToward(g.angle, bearing, dt * 2.4);
            g.baseAngle = g.angle;
          }
          if (g.awareness >= 1) this.startHunt(g);
          void prev;
        }
      } else {
        if (g.state !== 'hunt') g.awareness = Math.max(0, g.awareness - dt * (g.state === 'search' ? 0.3 : 0.36));
      }

      // --- State behaviour.
      if (g.state === 'hunt') {
        if (canSee) { g.lostTimer = 0; g.lastSeen = { x: p.x, y: p.y }; }
        else g.lostTimer += dt;
        const target = canSee ? p : g.lastSeen || p;
        const dx = target.x - g.x, dy = target.y - g.y;
        const d = Math.hypot(dx, dy);
        if (d > 1) {
          const bearing = Math.atan2(dy, dx);
          g.angle = turnToward(g.angle, bearing, dt * 9);
          g.baseAngle = g.angle;
          const stepSpeed = g.chaseSpeed * (canSee ? 1 : 0.88);
          if (canSee || d > 16) {
            const step = Math.min(d, stepSpeed * dt);
            g.x += (dx / d) * step; g.y += (dy / d) * step;
            const room = this.level.room;
            g.x = clamp(g.x, room.x + 30, room.x + room.w - 30);
            g.y = clamp(g.y, room.y + 30, room.y + room.h - 30);
          }
        }
        if (!canSee && (g.lostTimer > 1.35 || d <= 16)) {
          g.state = 'search'; g.stateTime = 0; g.searchBaseAngle = g.angle; g.awareness = 0.55;
        }
      } else if (g.state === 'suspicious') {
        if (!canSee) {
          g.lostTimer += dt;
          if (g.lastSeen) {
            const bearing = Math.atan2(g.lastSeen.y - g.y, g.lastSeen.x - g.x);
            g.angle = turnToward(g.angle, bearing, dt * 2.1);
            g.baseAngle = g.angle;
          }
          if (g.lostTimer > 0.55 || g.awareness <= 0.1) {
            if (g.lastSeen) this.beginInvestigate(g);
            else this.setGuardPatrol(g);
          }
        }
      } else if (g.state === 'investigate') {
        const dx = g.targetX - g.x, dy = g.targetY - g.y;
        const d = Math.hypot(dx, dy);
        if (d <= 7) {
          g.state = 'search'; g.stateTime = 0; g.searchBaseAngle = g.angle;
          g.lastSeen = null;
        } else {
          const bearing = Math.atan2(dy, dx);
          g.baseAngle = turnToward(g.baseAngle, bearing, dt * 5.2);
          g.angle = g.baseAngle;
          const speed = this.guardWalkSpeed(g) * 1.28;
          const step = Math.min(d, speed * dt);
          g.x += (dx / d) * step; g.y += (dy / d) * step;
        }
      } else if (g.state === 'search') {
        // Sweep twice across the spot, then wander back to the round.
        g.angle = g.searchBaseAngle + Math.sin(g.stateTime * 2.7) * 0.95;
        if (g.stateTime > g.searchDuration) {
          g.state = 'return'; g.stateTime = 0;
          let bestI = 0, bestD = Infinity;
          for (let i = 0; i < g.waypoints.length; i++) {
            const dd = dist(g.x, g.y, g.waypoints[i].x, g.waypoints[i].y);
            if (dd < bestD) { bestD = dd; bestI = i; }
          }
          g.returnIndex = bestI;
        }
      } else if (g.state === 'return') {
        const wp = g.waypoints[g.returnIndex];
        const dx = wp.x - g.x, dy = wp.y - g.y, d = Math.hypot(dx, dy);
        if (d <= 5) {
          g.pathIndex = g.waypoints.length > 1 ? (g.returnIndex + 1) % g.waypoints.length : 0;
          g.waiting = wp.wait || 0;
          g.baseAngle = wp.baseAngle ?? g.baseAngle;
          g.angle = g.baseAngle;
          this.setGuardPatrol(g);
        } else {
          const bearing = Math.atan2(dy, dx);
          g.baseAngle = turnToward(g.baseAngle, bearing, dt * 5.2);
          g.angle = g.baseAngle;
          const speed = this.guardWalkSpeed(g) * 1.05;
          const step = Math.min(d, speed * dt);
          g.x += (dx / d) * step; g.y += (dy / d) * step;
        }
      } else {
        // patrol
        this.stepPatrol(g, dt);
      }
    }
  }

  stepPatrol(g, dt) {
    const wps = g.waypoints;
    const t = this.levelTime;
    if (wps.length === 1) {
      const wp = wps[0];
      g.baseAngle = wp.baseAngle ?? g.baseAngle;
      g.angle = g.baseAngle + Math.sin((t * TAU) / g.period + g.phase) * g.sweep;
      return;
    }
    if (g.waiting > 0) {
      g.waiting -= dt;
      g.angle = g.baseAngle + Math.sin((t * TAU) / g.period + g.phase) * g.sweep;
      if (g.waiting <= 0) {
        g.waiting = 0;
        g.pathIndex = (g.pathIndex + 1) % wps.length;
      }
      return;
    }
    const wp = wps[g.pathIndex];
    const dx = wp.x - g.x, dy = wp.y - g.y, d = Math.hypot(dx, dy);
    if (d <= 3.5) {
      g.x = wp.x; g.y = wp.y;
      g.waiting = wp.wait || 0;
      g.angle = g.baseAngle + Math.sin((t * TAU) / g.period + g.phase) * g.sweep * 0.45;
      if (g.waiting <= 0) g.pathIndex = (g.pathIndex + 1) % wps.length;
      return;
    }
    const bearing = Math.atan2(dy, dx);
    g.baseAngle = turnToward(g.baseAngle, bearing, dt * 4.6);
    const speed = Math.max(18, g.speed);
    const step = Math.min(d, speed * dt);
    g.x += (dx / d) * step; g.y += (dy / d) * step;
    g.angle = g.baseAngle + Math.sin((t * TAU) / g.period + g.phase) * g.sweep;
  }

  updateLures(dt) {
    for (const lure of this.lures) {
      const step = Math.min(lure.total - lure.dist, lure.speed * dt);
      lure.dist += step;
      lure.x = lure.sx + lure.ux * lure.dist;
      lure.y = lure.sy + lure.uy * lure.dist;
      lure.trail.push({ x: lure.x, y: lure.y });
      if (lure.trail.length > 9) lure.trail.shift();
      if (lure.dist >= lure.total - 0.001) {
        lure.landed = true;
        this.spawnBurst(lure.x, lure.y, ['rgba(160,255,242,ALPHA)', 'rgba(255,240,196,ALPHA)'], 7, 65, 0.42, 1.8);
      }
    }
    const landed = this.lures.filter((l) => l.landed);
    if (landed.length) {
      this.lures = this.lures.filter((l) => !l.landed);
      for (const l of landed) this.emitNoise(l.x, l.y, 250, 'echo');
    }
  }

  checkCaptures() {
    if (this.mode !== 'playing' || this.hiddenSpot !== null) return;
    const p = this.player;
    for (const g of this.guards) {
      if (g.state === 'hunt' && dist(g.x, g.y, p.x, p.y) < 25) {
        this.lose(g);
        return;
      }
    }
  }

  updateThreat() {
    const hidden = this.hiddenSpot !== null;
    let hunting = false, suspicious = false, searching = false, noticed = false;
    for (const g of this.guards) {
      if (g.state === 'hunt') hunting = true;
      else if (g.state === 'suspicious') suspicious = true;
      else if (g.state === 'investigate' || g.state === 'search') searching = true;
      if (g.awareness > 0.035) noticed = true;
    }
    this.threat = hunting ? 2 : (suspicious || searching || noticed) ? 1 : 0;
    if (hunting) this.statusText = 'HUNTED';
    else if (hidden) this.statusText = 'HIDDEN';
    else if (suspicious) this.statusText = 'NOTICED';
    else if (searching) this.statusText = 'SEARCHING';
    else this.statusText = 'UNSEEN';
  }

  // ------------------------------------------------------------------ outcomes
  win() {
    if (this.mode !== 'playing') return;
    this.mode = 'victory';
    this.resultAge = 0;
    const stars = evaluateStars({
      time: this.time, parTime: this.level.parTime, alarmRaised: this.alarmRaised,
      sealsFound: this.sealsCollected.length, sealsTotal: this.level.seals.length,
    });
    const prev = this.save.best[this.level.id];
    const starCount = countStars(stars);
    const isNewBest = !prev || starCount > countStars(prev.stars) || (starCount === countStars(prev.stars) && this.time < prev.time);
    if (isNewBest) this.save.best[this.level.id] = { time: this.time, stars: { ...stars }, starCount };
    this.save.unlocked = Math.max(this.save.unlocked, Math.min(LEVELS.length, this.levelIndex + 2));
    this.persist();
    const roomsCompleted = LEVELS.filter((room) => Boolean(this.save.best[room.id])).length;
    this.result = {
      stars, starCount, time: this.time, parTime: this.level.parTime, alarms: this.alertsCount,
      sealsFound: this.sealsCollected.length, sealsTotal: this.level.seals.length,
      keys: this.keysCollected.length, isNewBest, unlockedNext: this.levelIndex + 1 < LEVELS.length,
      nextIndex: this.levelIndex + 1, hidden: this.alarmRaised ? 0 : this.alertsCount,
      roomsCompleted, totalStars: museumStarTotal(this.save.best), totalPossible: LEVELS.length * 3,
      museumRestored: roomsCompleted === LEVELS.length,
    };
    this.audio.victory(starCount);
    this.spawnStars(this.player.x, this.player.y, 26);
    this.spawnRing(this.player.x, this.player.y, { r0: 12, r1: 180, duration: 1.0, color: 'rgba(244,203,124,ALPHA)', alpha: 0.7, width: 2.2, double: true });
    this.addToast('The moon gate closes softly behind you.', 'good', 3.2);
    this.keysDown.clear();
    this.announce(`Room complete. ${starCount} stars. Time ${formatTime(this.time)}.`);
  }

  lose(guard) {
    if (this.mode !== 'playing') return;
    this.mode = 'caught';
    this.resultAge = 0;
    this.caughtBy = guard.name;
    this.caughtAt = { x: this.player.x, y: this.player.y };
    this.shake = 16;
    this.audio.caught();
    this.spawnRing(this.player.x, this.player.y, { r0: 10, r1: 130, duration: 0.55, color: 'rgba(255,105,95,ALPHA)', alpha: 0.85, width: 2.8 });
    this.spawnBurst(this.player.x, this.player.y, ['rgba(255,120,102,ALPHA)', 'rgba(255,205,140,ALPHA)'], 16, 140, 0.6, 2.2);
    this.keysDown.clear();
    this.addToast('Caught in the lantern light.', 'danger', 2.8);
    this.announce(`Caught by ${guard.name}.`);
  }

  // ------------------------------------------------------------------ rendering
  render() {
    const ctx = this.ctx;
    if (this.mode === 'title') {
      drawInterface(ctx, this, this.now);
      return;
    }
    ctx.save();
    if (this.shake > 0.1) {
      const sx = (Math.random() - 0.5) * this.shake, sy = (Math.random() - 0.5) * this.shake;
      ctx.translate(sx, sy);
    }
    drawWorld(ctx, this, this.now);
    ctx.restore();
    drawInterface(ctx, this, this.now);
  }
}

export { LEVELS, VIEW, HUD_H };
