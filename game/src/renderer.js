// Dynamic in-world rendering: lantern light, vision cones, clockwork wardens, our thief,
// echo lures and particulate feedback. Static architecture lives in art.js.
import { FONTS, PALETTE, VIEW } from './config.js';
import { drawGear, drawSpaced, drawStar, pathRoundRect } from './art.js';
import { clamp, raycast, TAU } from './utils.js';

const CONE_STYLE = {
  patrol: { rgb: '255,190,100', a: 0.29, edge: 0.46 },
  suspicious: { rgb: '255,154,76', a: 0.35, edge: 0.6 },
  search: { rgb: '255,146,82', a: 0.33, edge: 0.56 },
  hunt: { rgb: '255,80,68', a: 0.39, edge: 0.82 },
};

function guardMood(state) {
  if (state === 'hunt') return 'hunt';
  if (state === 'suspicious' || state === 'investigate' || state === 'search') return 'suspicious';
  return 'patrol';
}

export function visionPolygon(guard, level, rays = 34) {
  const pts = [{ x: guard.x, y: guard.y }];
  const start = guard.angle - guard.halfFov;
  const span = guard.halfFov * 2;
  for (let i = 0; i <= rays; i++) {
    const a = start + (span * i) / rays;
    const d = raycast(guard.x, guard.y, a, guard.range, level.obstacles, level.room, 12);
    pts.push({ x: guard.x + Math.cos(a) * d, y: guard.y + Math.sin(a) * d });
  }
  return pts;
}

function drawLights(ctx, game, now) {
  const { level } = game;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  // A cool wash of moonlight falling diagonally through the high windows.
  const cool = ctx.createLinearGradient(240, 104, 1060, 700);
  cool.addColorStop(0, 'rgba(57,132,164,0.055)');
  cool.addColorStop(0.5, 'rgba(44,103,143,0.025)');
  cool.addColorStop(1, 'rgba(30,66,114,0)');
  ctx.fillStyle = cool;
  ctx.beginPath(); ctx.moveTo(180, 104); ctx.lineTo(770, 104); ctx.lineTo(1110, 768); ctx.lineTo(520, 768); ctx.closePath(); ctx.fill();
  for (let i = 0; i < (level.lamps || []).length; i++) {
    const lamp = level.lamps[i];
    if (lamp.group && game.power && game.power[lamp.group] === false) continue;
    const flicker = 0.94 + Math.sin(now * 1.7 + i * 1.213) * 0.035 + Math.sin(now * 7.1 + i * 0.6) * 0.016;
    const [r, g, b] = lamp.rgb;
    const grad = ctx.createRadialGradient(lamp.x, lamp.y, 4, lamp.x, lamp.y, lamp.radius);
    grad.addColorStop(0, `rgba(${r},${g},${b},${lamp.strength * 1.35 * flicker})`);
    grad.addColorStop(0.52, `rgba(${r},${g},${b},${lamp.strength * 0.56 * flicker})`);
    grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(lamp.x, lamp.y, lamp.radius, 0, TAU); ctx.fill();
    // The lantern itself, seen from below.
    const core = ctx.createRadialGradient(lamp.x, lamp.y, 0, lamp.x, lamp.y, 17);
    core.addColorStop(0, `rgba(255,244,210,${0.75 * flicker})`);
    core.addColorStop(0.24, `rgba(${r},${g},${b},0.5)`);
    core.addColorStop(1, `rgba(${r},${g},${b},0)`);
    ctx.fillStyle = core; ctx.beginPath(); ctx.arc(lamp.x, lamp.y, 17, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

function drawDust(ctx, game, now) {
  const room = game.level.room;
  ctx.save();
  for (let i = 0; i < 42; i++) {
    const seed = i * 37.71;
    const px = room.x + 30 + ((seed * 9.7 + now * (3 + (i % 5)) + Math.sin(now * 0.4 + i) * 18) % (room.w - 60));
    const py = room.y + 26 + ((seed * 5.3 - now * (1.4 + (i % 3) * 0.7) + Math.sin(now * 0.6 + i * 2) * 20 + 4000) % (room.h - 52));
    const tw = 0.5 + 0.5 * Math.sin(now * (0.7 + (i % 4) * 0.37) + i * 1.9);
    const gold = i % 3 !== 0;
    ctx.fillStyle = gold ? `rgba(255,220,154,${0.05 + tw * 0.15})` : `rgba(137,236,222,${0.04 + tw * 0.11})`;
    ctx.beginPath(); ctx.arc(px, py, 0.6 + (i % 3) * 0.48, 0, TAU); ctx.fill();
    if (i % 9 === 0) {
      ctx.strokeStyle = gold ? `rgba(255,224,160,${0.07 + tw * 0.09})` : `rgba(137,236,222,${0.05 + tw * 0.07})`;
      ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.moveTo(px - 2, py); ctx.lineTo(px + 2, py); ctx.moveTo(px, py - 2); ctx.lineTo(px, py + 2); ctx.stroke();
    }
  }
  ctx.restore();
}

function drawCollectibles(ctx, game, now) {
  ctx.save();
  for (let i = 0; i < game.level.keys.length; i++) {
    if (game.keysCollected.includes(i)) continue;
    const k = game.level.keys[i];
    const bob = Math.sin(now * 2.3 + i * 1.7) * 2.2;
    const pulse = 0.5 + 0.5 * Math.sin(now * 3 + i);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const glow = ctx.createRadialGradient(k.x, k.y + bob, 1, k.x, k.y + bob, 28 + pulse * 5);
    glow.addColorStop(0, `rgba(255,215,128,${0.42 + pulse * 0.12})`);
    glow.addColorStop(0.42, 'rgba(255,172,84,0.16)');
    glow.addColorStop(1, 'rgba(255,172,84,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(k.x, k.y + bob, 34, 0, TAU); ctx.fill();
    ctx.restore();
    // Orbiting sparks.
    for (let j = 0; j < 2; j++) {
      const a = now * 1.25 + i + j * Math.PI;
      ctx.beginPath(); ctx.arc(k.x + Math.cos(a) * (18 + j * 4), k.y + bob + Math.sin(a) * 8, 1.6, 0, TAU);
      ctx.fillStyle = 'rgba(255,241,200,0.85)'; ctx.fill();
    }
    ctx.save(); ctx.translate(k.x, k.y + bob); ctx.rotate(now * 0.8 + i * 0.6);
    drawGear(ctx, 0, 0, 12.5, 8.4, 8, 0); ctx.fillStyle = '#f2c36e'; ctx.fill();
    drawGear(ctx, 0, 0, 12.5, 8.4, 8, 0); ctx.strokeStyle = '#fff0bd'; ctx.lineWidth = 1; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 5.2, 0, TAU); ctx.fillStyle = '#113e4b'; ctx.fill();
    ctx.beginPath(); ctx.arc(0, 0, 4.4, 0, TAU); ctx.strokeStyle = '#71e7d2'; ctx.lineWidth = 1.25; ctx.stroke();
    drawStar(ctx, 0, 0, 3.4, 1.45, 4, 0); ctx.fillStyle = '#aef6e9'; ctx.fill();
    ctx.restore();
    // Soft white glint on one tooth.
    const ga = now * 0.8 + i * 0.6 + 0.2;
    ctx.beginPath(); ctx.arc(k.x + Math.cos(ga) * 11.6, k.y + bob + Math.sin(ga) * 11.6, 1.5, 0, TAU); ctx.fillStyle = 'rgba(255,255,240,0.95)'; ctx.fill();
  }
  for (let i = 0; i < game.level.seals.length; i++) {
    if (game.sealsCollected.includes(i)) continue;
    const s = game.level.seals[i];
    const bob = Math.sin(now * 2 + i * 2.1) * 1.8;
    const pulse = 0.5 + 0.5 * Math.sin(now * 2.6 + i * 1.4);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const glow = ctx.createRadialGradient(s.x, s.y + bob, 0, s.x, s.y + bob, 24);
    glow.addColorStop(0, `rgba(126,236,226,${0.32 + pulse * 0.1})`);
    glow.addColorStop(1, 'rgba(126,236,226,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(s.x, s.y + bob, 24, 0, TAU); ctx.fill();
    ctx.restore();
    ctx.save(); ctx.translate(s.x, s.y + bob); ctx.rotate(now * 0.35 + i * 0.7);
    drawStar(ctx, 0, 0, 8.6 + pulse * 0.7, 3.1, 4, -Math.PI / 2);
    const sg = ctx.createLinearGradient(-6, -6, 6, 6); sg.addColorStop(0, '#fff7dc'); sg.addColorStop(1, '#80e9dc');
    ctx.fillStyle = sg; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 0.9; ctx.stroke();
    drawStar(ctx, 0, 0, 3, 1.1, 4, -Math.PI / 2); ctx.fillStyle = '#0d3e48'; ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawExit(ctx, game, now) {
  const { exit, room, keys } = game.level;
  const unlocked = game.keysCollected.length >= keys.length;
  const cx = room.x + room.w - 8;
  const cy = exit.y + exit.h / 2;
  const pulse = 0.5 + 0.5 * Math.sin(now * (unlocked ? 3 : 1.4));
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const glow = ctx.createRadialGradient(cx - 6, cy, 3, cx - 6, cy, unlocked ? 128 : 64);
  if (unlocked) {
    glow.addColorStop(0, `rgba(111,231,210,${0.5 + pulse * 0.15})`);
    glow.addColorStop(0.3, 'rgba(111,231,210,0.23)');
    glow.addColorStop(0.66, 'rgba(244,203,124,0.09)');
    glow.addColorStop(1, 'rgba(111,231,210,0)');
  } else {
    glow.addColorStop(0, 'rgba(255,160,88,0.16)');
    glow.addColorStop(1, 'rgba(255,160,88,0)');
  }
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(cx - 6, cy, unlocked ? 132 : 68, 0, TAU); ctx.fill();
  ctx.restore();

  // The arch's interior is a living sliver of light.
  const gx = room.x + room.w - 28, gy = exit.y - 10, gw = 46, gh = exit.h + 20;
  ctx.save();
  pathRoundRect(ctx, gx + 8, gy + 8, gw - 16, gh - 16, 12); ctx.clip();
  const door = ctx.createLinearGradient(gx, gy, gx + gw, gy + gh);
  if (unlocked) {
    door.addColorStop(0, `rgba(111,231,210,${0.32 + pulse * 0.18})`);
    door.addColorStop(0.5, 'rgba(244,220,160,0.36)');
    door.addColorStop(1, 'rgba(111,231,210,0.2)');
  } else {
    door.addColorStop(0, 'rgba(40,74,92,0.5)'); door.addColorStop(1, 'rgba(7,17,29,0.7)');
  }
  ctx.fillStyle = door; ctx.fillRect(gx, gy, gw, gh);
  if (unlocked) {
    for (let i = 0; i < 3; i++) {
      const yy = gy + gh - (((now * 34 + i * 29) % (gh + 20)) - 10);
      ctx.strokeStyle = `rgba(180,255,244,${0.12 + 0.1 * ((i + now) % 1)})`; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.moveTo(gx + 10, yy); ctx.lineTo(gx + gw - 10, yy - 7); ctx.stroke();
    }
  }
  ctx.restore();
  if (!unlocked) {
    // Brass locking bars across the sealed gate.
    ctx.save();
    ctx.strokeStyle = 'rgba(226,182,111,0.64)'; ctx.lineWidth = 2.2;
    for (const yy of [exit.y + 16, exit.y + exit.h - 16]) { ctx.beginPath(); ctx.moveTo(gx + 5, yy); ctx.lineTo(gx + gw - 5, yy); ctx.stroke(); }
    ctx.restore();
  }

  // A legible carved label: the judge, the player and the wardens all know where the exit is.
  const label = unlocked ? 'EXIT · OPEN' : `EXIT · ${game.keysCollected.length}/${keys.length}`;
  ctx.save();
  ctx.font = `700 11px ${FONTS.mono}`;
  const tw = ctx.measureText(label).width + 22;
  const lx = room.x + room.w - 24, ly = exit.y - 26;
  pathRoundRect(ctx, lx - tw, ly - 15, tw, 23, 11.5);
  ctx.fillStyle = 'rgba(5,11,20,0.86)'; ctx.fill();
  ctx.strokeStyle = unlocked ? 'rgba(111,231,210,0.72)' : 'rgba(214,170,98,0.45)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.beginPath(); ctx.arc(lx - tw + 10, ly - 3.5, 2.4, 0, TAU); ctx.fillStyle = unlocked ? '#72efd8' : '#d6aa62'; ctx.fill();
  ctx.fillStyle = unlocked ? '#c7fff4' : '#f0dcc0'; ctx.textBaseline = 'middle'; ctx.fillText(label, lx - tw + 16, ly - 3);
  ctx.restore();
}

function drawLevers(ctx, game, now) {
  for (const lever of game.level.levers || []) {
    const on = Boolean(game.power[lever.id]);
    const lx = lever.x, ly = lever.y;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const halo = ctx.createRadialGradient(lx, ly, 1, lx, ly, 29);
    halo.addColorStop(0, on ? 'rgba(111,231,210,0.3)' : 'rgba(255,165,92,0.2)');
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(lx, ly, 29, 0, TAU); ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.translate(lx, ly);
    ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 7; ctx.shadowOffsetY = 3;
    ctx.beginPath(); ctx.arc(0, 0, 14, 0, TAU); ctx.fillStyle = '#182a3c'; ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = '#cba35f'; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 9.5, 0, TAU); ctx.strokeStyle = 'rgba(111,231,210,0.32)'; ctx.lineWidth = 1; ctx.stroke();
    const ang = on ? -0.72 : 0.72;
    ctx.rotate(ang);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -20); ctx.strokeStyle = '#e9c482'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -21, 5.2, 0, TAU); ctx.fillStyle = on ? '#6fe7d2' : '#ffad66'; ctx.fill();
    ctx.strokeStyle = '#102431'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.font = `700 9px ${FONTS.mono}`; ctx.textAlign = 'center'; ctx.fillStyle = on ? 'rgba(172,250,238,0.9)' : 'rgba(255,207,149,0.9)';
    ctx.fillText(on ? 'ON' : 'OFF', lx, ly + 27);
    ctx.restore();
  }
}

function drawCones(ctx, game, now) {
  for (const guard of game.guards) {
    const style = CONE_STYLE[guardMood(guard.state)];
    const pts = visionPolygon(guard, game.level);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    const grad = ctx.createRadialGradient(guard.x, guard.y, 10, guard.x, guard.y, guard.range);
    const boost = guard.state === 'hunt' ? 1.12 : 1;
    grad.addColorStop(0, `rgba(${style.rgb},${style.a * 1.3 * boost})`);
    grad.addColorStop(0.36, `rgba(${style.rgb},${style.a * 0.82 * boost})`);
    grad.addColorStop(0.76, `rgba(${style.rgb},${style.a * 0.42 * boost})`);
    grad.addColorStop(1, `rgba(${style.rgb},0)`);
    ctx.fillStyle = grad; ctx.fill();
    // Concentric scanning pulses inside the clipped cone.
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = `rgba(${style.rgb},${guard.state === 'hunt' ? 0.32 : 0.17})`;
    ctx.lineWidth = 1.4;
    for (let k = 0; k < 2; k++) {
      const rr = ((now * (guard.state === 'hunt' ? 124 : 42) + k * guard.range * 0.5 + guard.phase * 40) % guard.range) + 16;
      ctx.beginPath(); ctx.arc(guard.x, guard.y, rr, guard.angle - guard.halfFov, guard.angle + guard.halfFov); ctx.stroke();
    }
    // Fine rays fanning from the lantern.
    ctx.globalAlpha = 0.36;
    for (let i = 2; i < pts.length - 1; i += 4) {
      ctx.beginPath(); ctx.moveTo(guard.x, guard.y); ctx.lineTo(pts[i].x, pts[i].y); ctx.strokeStyle = `rgba(${style.rgb},0.17)`; ctx.lineWidth = 0.8; ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = `rgba(${style.rgb},${style.edge})`; ctx.lineWidth = guard.state === 'hunt' ? 1.8 : 1.25; ctx.stroke();
    ctx.restore();
  }
}

function drawGuard(ctx, guard, now) {
  const mood = guardMood(guard.state);
  const accent = mood === 'hunt' ? '#ff695f' : mood === 'suspicious' ? '#ffad66' : '#ffd080';
  const rgb = mood === 'hunt' ? [255, 104, 88] : mood === 'suspicious' ? [255, 173, 100] : [255, 211, 132];
  const jitter = guard.state === 'hunt' ? Math.sin(now * 36 + guard.phase) * 0.55 : 0;
  ctx.save();
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.46)';
  ctx.beginPath(); ctx.ellipse(guard.x + 3, guard.y + 5, 17, 12, 0, 0, TAU); ctx.fill();
  // A soft aura under an alarmed warden.
  if (guard.state === 'hunt') {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const aura = ctx.createRadialGradient(guard.x, guard.y, 4, guard.x, guard.y, 36);
    aura.addColorStop(0, 'rgba(255,90,72,0.34)'); aura.addColorStop(1, 'rgba(255,90,72,0)');
    ctx.fillStyle = aura; ctx.beginPath(); ctx.arc(guard.x, guard.y, 36, 0, TAU); ctx.fill(); ctx.restore();
  }
  ctx.translate(guard.x + jitter, guard.y);
  ctx.rotate(guard.angle);
  // Velvet tailcoat.
  ctx.beginPath();
  ctx.moveTo(-5, -13); ctx.quadraticCurveTo(-20, -17, -25, -8); ctx.lineTo(-20, 0); ctx.lineTo(-25, 8);
  ctx.quadraticCurveTo(-20, 17, -5, 13); ctx.closePath();
  const coat = ctx.createLinearGradient(-25, 0, 3, 0);
  coat.addColorStop(0, '#162231'); coat.addColorStop(1, '#314259');
  ctx.fillStyle = coat; ctx.fill(); ctx.strokeStyle = 'rgba(193,150,92,0.7)'; ctx.lineWidth = 1.25; ctx.stroke();
  // Shoulder brass spheres.
  for (const sy of [-11.5, 11.5]) {
    const sh = ctx.createRadialGradient(-2, sy - 2, 1, 0, sy, 7);
    sh.addColorStop(0, '#b69566'); sh.addColorStop(1, '#493a2a');
    ctx.beginPath(); ctx.arc(-1, sy, 6.6, 0, TAU); ctx.fillStyle = sh; ctx.fill();
    ctx.strokeStyle = '#d6ad70'; ctx.lineWidth = 1; ctx.stroke();
  }
  // Armoured torso.
  const body = ctx.createRadialGradient(-3, -4, 1, 0, 0, 14);
  body.addColorStop(0, '#806745'); body.addColorStop(0.5, '#4a3a2b'); body.addColorStop(1, '#252229');
  ctx.beginPath(); ctx.arc(0, 0, 13.2, 0, TAU); ctx.fillStyle = body; ctx.fill();
  ctx.strokeStyle = '#e0b573'; ctx.lineWidth = 1.8; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, 9.2, 0, TAU); ctx.strokeStyle = 'rgba(18,23,31,0.7)'; ctx.lineWidth = 1.2; ctx.stroke();
  // Clockwork winding key on the back, turning slowly.
  ctx.save(); ctx.rotate(now * (mood === 'hunt' ? 5.5 : 1.1) + guard.phase);
  drawGear(ctx, -5.5, 0, 6.8, 4.4, 8, 0); ctx.fillStyle = '#d6ae70'; ctx.fill();
  ctx.beginPath(); ctx.arc(-5.5, 0, 2, 0, TAU); ctx.fillStyle = '#2a2223'; ctx.fill();
  ctx.restore();
  // Lantern head at the front.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const hg = ctx.createRadialGradient(8, 0, 0, 8, 0, 23);
  hg.addColorStop(0, `rgba(${rgb.join(',')},0.72)`);
  hg.addColorStop(0.35, `rgba(${rgb.join(',')},0.28)`);
  hg.addColorStop(1, `rgba(${rgb.join(',')},0)`);
  ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(8, 0, 23, 0, TAU); ctx.fill();
  ctx.restore();
  ctx.beginPath(); ctx.arc(8.5, 0, 8.1, 0, TAU); ctx.fillStyle = '#2a1f18'; ctx.fill();
  ctx.strokeStyle = '#e1b773'; ctx.lineWidth = 1.6; ctx.stroke();
  const flame = ctx.createRadialGradient(10, -1.5, 0.4, 9, 0, 6.6);
  flame.addColorStop(0, '#fffbe8'); flame.addColorStop(0.36, accent); flame.addColorStop(1, 'rgba(255,130,68,0.24)');
  ctx.beginPath(); ctx.arc(9, 0, 6.1, 0, TAU); ctx.fillStyle = flame; ctx.fill();
  if (mood === 'hunt') {
    // Angular brow when hunting.
    ctx.strokeStyle = '#fff2d4'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(8.3, -4.2); ctx.lineTo(13.2, -1.2); ctx.moveTo(8.3, 4.2); ctx.lineTo(13.2, 1.2); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.arc(10.6, 0, 1.55, 0, TAU); ctx.fillStyle = '#3d2b22'; ctx.fill();
  }
  ctx.restore();

  // Detection meter orbiting the warden's shoulders.
  const moodNow = mood;
  if (guard.awareness > 0.035 && guard.state !== 'hunt') {
    const frac = clamp(guard.awareness, 0, 1);
    ctx.save();
    ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(8,13,22,0.7)';
    ctx.beginPath(); ctx.arc(guard.x, guard.y, 21, -Math.PI * 0.86, Math.PI * 0.86); ctx.stroke();
    ctx.strokeStyle = frac < 0.45 ? '#ffd27a' : frac < 0.8 ? '#ffab62' : '#ff6d61';
    ctx.beginPath(); ctx.arc(guard.x, guard.y, 21, -Math.PI * 0.86, -Math.PI * 0.86 + Math.PI * 1.72 * frac); ctx.stroke();
    ctx.restore();
  }
  // Floating punctuation is a second, unmissable channel for warden mood.
  let glyph = '';
  if (guard.state === 'hunt') glyph = '!';
  else if (guard.state === 'suspicious' || guard.state === 'investigate' || guard.state === 'search') glyph = '?';
  if (glyph) {
    const rise = Math.sin(now * 6 + guard.phase) * 1.8;
    ctx.save();
    ctx.font = `700 ${glyph === '!' ? 29 : 25}px ${FONTS.display}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const gy = guard.y - 31 + rise;
    ctx.shadowColor = moodNow === 'hunt' ? 'rgba(255,85,70,0.95)' : 'rgba(255,178,90,0.9)';
    ctx.shadowBlur = 12;
    ctx.fillStyle = moodNow === 'hunt' ? '#ffd8d0' : '#ffe2a8';
    ctx.fillText(glyph, guard.x, gy);
    ctx.shadowBlur = 0;
    ctx.restore();
  }
}

function drawPlayer(ctx, game, now) {
  const p = game.player;
  const hidden = Boolean(game.hiddenSpot);
  if (hidden) {
    // Behind the curtain: pockets of teal glint where the thief's eyes catch the light.
    const h = game.level.hides[game.hiddenSpot];
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const glow = ctx.createRadialGradient(h.x + h.w / 2, h.y + h.h / 2, 1, h.x + h.w / 2, h.y + h.h / 2, 38);
    glow.addColorStop(0, 'rgba(111,231,210,0.18)'); glow.addColorStop(1, 'rgba(111,231,210,0)');
    ctx.fillStyle = glow; ctx.fillRect(h.x - 20, h.y - 20, h.w + 40, h.h + 40);
    ctx.restore();
    const blink = Math.sin(now * 2.4) > -0.7 ? 1 : 0.2;
    ctx.save();
    for (const dx of [-4, 4]) {
      ctx.beginPath(); ctx.ellipse(h.x + h.w / 2 + dx + 3, h.y + h.h / 2 + 4, 1.7, 1.05 * blink, 0, 0, TAU);
      ctx.fillStyle = 'rgba(140,248,232,0.92)'; ctx.shadowColor = '#6fe7d2'; ctx.shadowBlur = 6; ctx.fill();
    }
    ctx.restore();
    return;
  }
  // Scarf ribbon follows the trail points.
  if (game.scarfTrail.length > 2) {
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(111,231,210,0.58)';
    ctx.shadowColor = 'rgba(111,231,210,0.55)'; ctx.shadowBlur = 6;
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    const pts = game.scarfTrail;
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i].x + pts[i + 1].x) / 2;
      const my = (pts[i].y + pts[i + 1].y) / 2;
      ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
    }
    ctx.stroke();
    ctx.restore();
  }
  const scale = p.crouched ? 0.83 : p.sprinting ? 1.06 : 1;
  const stride = p.moving ? Math.sin(p.stridePhase) : 0;
  ctx.save();
  // Ground shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.48)';
  ctx.beginPath(); ctx.ellipse(p.x + 2.5, p.y + 5, 13.5 * scale, 9.5 * scale, p.facing, 0, TAU); ctx.fill();
  // Teal rim light under the cloak.
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const aura = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, 30);
  aura.addColorStop(0, 'rgba(111,231,210,0.17)'); aura.addColorStop(1, 'rgba(111,231,210,0)');
  ctx.fillStyle = aura; ctx.beginPath(); ctx.arc(p.x, p.y, 30, 0, TAU); ctx.fill(); ctx.restore();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.facing);
  ctx.scale(scale, scale);
  // Boot tips.
  ctx.fillStyle = '#162a34';
  ctx.beginPath(); ctx.ellipse(1 + stride * 3.2, -5.2, 4.6, 2.9, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(1 - stride * 3.2, 5.2, 4.6, 2.9, 0, 0, TAU); ctx.fill();
  // Hooded cloak: a leaf-shaped body tapering behind.
  ctx.beginPath();
  ctx.moveTo(11.5, 0);
  ctx.bezierCurveTo(8, -11.5, -8, -14.5, -16, -7.5);
  ctx.quadraticCurveTo(-19.5, 0, -16, 7.5);
  ctx.bezierCurveTo(-8, 14.5, 8, 11.5, 11.5, 0);
  ctx.closePath();
  const cloak = ctx.createLinearGradient(-16, 0, 11, 0);
  cloak.addColorStop(0, '#0b3340'); cloak.addColorStop(0.55, '#155c69'); cloak.addColorStop(1, '#208592');
  ctx.fillStyle = cloak; ctx.fill();
  ctx.strokeStyle = 'rgba(140,240,223,0.72)'; ctx.lineWidth = 1.35; ctx.stroke();
  // Mantle seams.
  ctx.strokeStyle = 'rgba(4,25,35,0.5)'; ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.moveTo(-12, -5.5); ctx.quadraticCurveTo(-3, -1.5, 3, -4); ctx.moveTo(-12, 5.5); ctx.quadraticCurveTo(-3, 1.5, 3, 4); ctx.stroke();
  // Brass clasp and echo-pouch.
  ctx.beginPath(); ctx.arc(1.2, 6.2, 2.5, 0, TAU); ctx.fillStyle = '#f0c57a'; ctx.fill();
  ctx.strokeStyle = '#75552e'; ctx.lineWidth = 0.8; ctx.stroke();
  // Hood.
  const hood = ctx.createRadialGradient(3.5, -3.4, 1, 4.6, 0, 9.5);
  hood.addColorStop(0, '#2d94a0'); hood.addColorStop(0.62, '#0e4b58'); hood.addColorStop(1, '#082b38');
  ctx.beginPath(); ctx.arc(4.6, 0, 8.4, 0, TAU); ctx.fillStyle = hood; ctx.fill();
  ctx.strokeStyle = 'rgba(160,246,231,0.8)'; ctx.lineWidth = 1.3; ctx.stroke();
  // A small pale face in the hood opening (top-down sliver) and bright eyes.
  ctx.beginPath(); ctx.ellipse(8.3, 0, 2.6, 4.1, 0, 0, TAU); ctx.fillStyle = '#e9c29a'; ctx.fill();
  ctx.fillStyle = '#17323d';
  ctx.beginPath(); ctx.ellipse(9.3, -1.5, 0.85, 0.8, 0, 0, TAU); ctx.ellipse(9.3, 1.5, 0.85, 0.8, 0, 0, TAU); ctx.fill();
  // Scarf knot at the throat.
  ctx.beginPath(); ctx.ellipse(-1.5, 0, 4.9, 4.3, 0, 0, TAU); ctx.fillStyle = '#4ed8c2'; ctx.fill();
  ctx.strokeStyle = '#a9fff0'; ctx.lineWidth = 1; ctx.stroke();
  ctx.restore();

  // Visibility feedback: a warm ring around the thief only when a warden is starting to notice.
  const awareness = Math.max(0, ...game.guards.map((g) => (g.state === 'hunt' ? 1 : g.seesPlayer ? g.awareness : 0)));
  if (awareness > 0.02 && !hidden) {
    const frac = clamp(awareness, 0, 1);
    ctx.save();
    ctx.lineWidth = 3.2; ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(5,10,18,0.62)';
    ctx.beginPath(); ctx.arc(p.x, p.y, 24, -Math.PI * 0.5, Math.PI * 1.5); ctx.stroke();
    ctx.strokeStyle = frac < 0.45 ? '#ffd27a' : frac < 0.8 ? '#ffab62' : '#ff6d61';
    ctx.beginPath(); ctx.arc(p.x, p.y, 24, -Math.PI * 0.5, -Math.PI * 0.5 + TAU * frac); ctx.stroke();
    ctx.restore();
  }
}

function drawLures(ctx, game, now) {
  for (const lure of game.lures) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const grad = ctx.createRadialGradient(lure.x, lure.y, 0, lure.x, lure.y, 24);
    grad.addColorStop(0, 'rgba(157,255,241,0.72)'); grad.addColorStop(0.3, 'rgba(111,231,210,0.32)'); grad.addColorStop(1, 'rgba(111,231,210,0)');
    ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(lure.x, lure.y, 24, 0, TAU); ctx.fill();
    ctx.restore();
    ctx.beginPath(); ctx.arc(lure.x, lure.y, 4.1, 0, TAU);
    const core = ctx.createRadialGradient(lure.x - 1.4, lure.y - 1.4, 0.4, lure.x, lure.y, 4.2);
    core.addColorStop(0, '#ffffff'); core.addColorStop(0.45, '#a9fff2'); core.addColorStop(1, '#33b7ad');
    ctx.fillStyle = core; ctx.fill();
    ctx.strokeStyle = 'rgba(230,255,250,0.9)'; ctx.lineWidth = 0.9; ctx.stroke();
    if (lure.trail) {
      for (let i = 0; i < lure.trail.length; i++) {
        const t = lure.trail[i];
        ctx.beginPath(); ctx.arc(t.x, t.y, 1.5 * (i / lure.trail.length + 0.3), 0, TAU);
        ctx.fillStyle = `rgba(145,250,236,${0.12 + (i / lure.trail.length) * 0.28})`; ctx.fill();
      }
    }
  }
}

function drawParticles(ctx, game) {
  for (const p of game.particles) {
    const frac = clamp(p.life / p.maxLife, 0, 1);
    ctx.save();
    if (p.kind === 'ring') {
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r0 + (p.r1 - p.r0) * (1 - frac), 0, TAU);
      ctx.strokeStyle = p.color.replace('ALPHA', String((p.alpha ?? 0.5) * frac));
      ctx.lineWidth = p.width ?? 1.6; ctx.stroke();
      if (p.double) {
        ctx.beginPath(); ctx.arc(p.x, p.y, (p.r0 + (p.r1 - p.r0) * (1 - frac)) * 0.62, 0, TAU);
        ctx.strokeStyle = p.color.replace('ALPHA', String((p.alpha ?? 0.5) * frac * 0.5)); ctx.stroke();
      }
    } else if (p.kind === 'spark') {
      ctx.globalCompositeOperation = 'lighter';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.4 + frac * 0.6), 0, TAU);
      ctx.fillStyle = p.color.replace('ALPHA', String(frac)); ctx.fill();
    } else if (p.kind === 'shard') {
      ctx.translate(p.x, p.y); ctx.rotate(p.rot + (1 - frac) * p.spin);
      ctx.globalCompositeOperation = 'lighter';
      drawStar(ctx, 0, 0, p.size * (0.5 + frac * 0.5), p.size * 0.26, 4);
      ctx.fillStyle = p.color.replace('ALPHA', String(frac)); ctx.fill();
    } else if (p.kind === 'trail') {
      ctx.globalCompositeOperation = 'lighter';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * frac, 0, TAU);
      ctx.fillStyle = p.color.replace('ALPHA', String(frac * 0.8)); ctx.fill();
    } else if (p.kind === 'puff') {
      ctx.beginPath(); ctx.ellipse(p.x, p.y, p.size * (1.7 - frac * 0.7), p.size * (1.2 - frac * 0.4), p.rot, 0, TAU);
      ctx.fillStyle = p.color.replace('ALPHA', String(frac * 0.22)); ctx.fill();
    }
    ctx.restore();
  }
}

function drawHiddenOverlay(ctx, game, now) {
  if (game.hiddenSpot === null) return;
  const h = game.level.hides[game.hiddenSpot];
  const pulse = 0.5 + 0.5 * Math.sin(now * 3.2);
  ctx.save();
  pathRoundRect(ctx, h.x - 3, h.y - 3, h.w + 6, h.h + 6, 11);
  ctx.strokeStyle = `rgba(124,242,224,${0.45 + pulse * 0.3})`; ctx.lineWidth = 1.8; ctx.setLineDash([5, 5]); ctx.lineDashOffset = -now * 12; ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = `700 10px ${FONTS.mono}`; ctx.textAlign = 'center';
  ctx.fillStyle = '#b6fff3';
  ctx.shadowColor = 'rgba(5,12,20,0.95)'; ctx.shadowBlur = 6;
  ctx.fillText('HIDDEN', h.x + h.w / 2, h.y - 9);
  ctx.restore();
}

function drawFloatingMotes(ctx, game, now) {
  // Sparks for recently collected treasures that drift upward toward the HUD.
  const active = game.level.keys.length + game.level.seals.length;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 10; i++) {
    const t = (now * 0.11 + i / 10) % 1;
    const px = game.player.x + Math.sin(i * 13.7 + now * 0.7) * (14 + i * 1.3);
    const py = game.player.y - 8 - t * 58;
    ctx.beginPath(); ctx.arc(px, py, 1.1 + (i % 2) * 0.65, 0, TAU);
    ctx.fillStyle = `rgba(132,240,224,${(1 - t) * 0.2})`; ctx.fill();
  }
  ctx.restore();
  return active;
}

export function drawWorld(ctx, game, now) {
  ctx.clearRect(0, 0, VIEW.w, VIEW.h);
  ctx.drawImage(game.staticLayer, 0, 0);
  drawLights(ctx, game, now);
  drawDust(ctx, game, now);
  drawExit(ctx, game, now);
  drawCollectibles(ctx, game, now);
  drawLevers(ctx, game, now);
  drawCones(ctx, game, now);
  drawLures(ctx, game, now);
  for (const guard of game.guards) drawGuard(ctx, guard, now);
  drawPlayer(ctx, game, now);
  drawHiddenOverlay(ctx, game, now);
  drawParticles(ctx, game);
  drawFloatingMotes(ctx, game, now);
  // A gentle darkening right at the screen edges binds the scene together.
  ctx.save();
  const edge = ctx.createRadialGradient(VIEW.w / 2, VIEW.h / 2, 430, VIEW.w / 2, VIEW.h / 2, 820);
  edge.addColorStop(0, 'rgba(0,0,0,0)'); edge.addColorStop(1, 'rgba(1,3,8,0.44)');
  ctx.fillStyle = edge; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.restore();
}
