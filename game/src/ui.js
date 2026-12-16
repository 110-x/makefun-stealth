// Canvas-drawn interface: title parlour, how-to-play notes, HUD, toasts and result curtains.
// Everything here is vector typography and geometry so the game has zero external assets.
import { FONTS, GRADE_COPY, HUD_H, PALETTE, VIEW } from './config.js';
import { drawGear, drawSpaced, drawStar, pathRoundRect } from './art.js';
import { LEVELS } from './levels.js';
import { clamp, countStars, formatTime, museumStarTotal, pointInRect, seededRandom, TAU } from './utils.js';

const GOLD = '#f2c778';
const GOLD_BRIGHT = '#ffe5b0';
const CREAM = '#f5e8cd';
const TEAL = '#73ead6';
const CORAL = '#ff7669';
const MUTED = '#a7b9c6';

// ---------------------------------------------------------------------------
// Button layout (shared by pointer hit-testing and the painter)
// ---------------------------------------------------------------------------
export function getButtons(game) {
  if (game.ui.help) {
    return [{ id: 'help-close', label: '×', kind: 'close', x: 1026, y: 142, w: 40, h: 40 }];
  }
  const mode = game.mode;
  const buttons = [];
  if (mode === 'title') {
    const hasProgress = Object.keys(game.save.best).length > 0;
    buttons.push({ id: 'begin', label: hasProgress ? 'CONTINUE THE NIGHT' : 'BEGIN THE NIGHT', kind: 'button', style: 'primary', x: 88, y: 542, w: 326, h: 58 });
    buttons.push({ id: 'help', label: 'HOW TO PLAY', kind: 'button', style: 'secondary', x: 428, y: 542, w: 176, h: 58 });
    LEVELS.forEach((lvl, i) => {
      buttons.push({
        id: `chapter-${i}`, kind: 'chapter', index: i, x: 88 + i * 217, y: 620, w: 207, h: 68,
        roman: lvl.roman, name: lvl.name, unlocked: i < game.save.unlocked, best: game.save.best[lvl.id] || null,
        disabled: i >= game.save.unlocked,
      });
    });
    buttons.push({ id: 'mute', kind: 'mute', x: 1080, y: 752, w: 142, h: 30 });
    return buttons;
  }
  if (mode === 'playing') return [];
  if (mode === 'paused') {
    buttons.push({ id: 'resume', label: 'RESUME', kind: 'button', style: 'primary', x: 350, y: 534, w: 218, h: 56 });
    buttons.push({ id: 'restart', label: 'RESTART ROOM', kind: 'button', style: 'secondary', x: 582, y: 534, w: 168, h: 56 });
    buttons.push({ id: 'title', label: 'TITLE', kind: 'button', style: 'secondary', x: 764, y: 534, w: 168, h: 56 });
    return buttons;
  }
  if (mode === 'caught') {
    buttons.push({ id: 'retry', label: 'TRY AGAIN', hint: 'R', kind: 'button', style: 'primary', x: 398, y: 540, w: 224, h: 56 });
    buttons.push({ id: 'title', label: 'WITHDRAW TO TITLE', kind: 'button', style: 'secondary', x: 636, y: 540, w: 246, h: 56 });
    return buttons;
  }
  if (mode === 'victory') {
    const r = game.result;
    if (r?.unlockedNext) {
      buttons.push({ id: 'next', label: 'NEXT ROOM  →', kind: 'button', style: 'primary', x: 326, y: 614, w: 220, h: 54 });
      buttons.push({ id: 'retry', label: 'RUN IT AGAIN', kind: 'button', style: 'secondary', x: 560, y: 614, w: 190, h: 54 });
      buttons.push({ id: 'title', label: 'CHAPTER SELECT', kind: 'button', style: 'secondary', x: 764, y: 614, w: 190, h: 54 });
    } else {
      buttons.push({ id: 'title', label: 'RETURN TO TITLE', kind: 'button', style: 'primary', x: 396, y: 614, w: 250, h: 54 });
      buttons.push({ id: 'retry', label: 'RUN IT AGAIN', kind: 'button', style: 'secondary', x: 660, y: 614, w: 224, h: 54 });
    }
    return buttons;
  }
  return buttons;
}

export function pointInButtons(buttons, x, y) {
  for (let i = buttons.length - 1; i >= 0; i--) {
    const b = buttons[i];
    if (pointInRect(x, y, b)) return b;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Small painting helpers
// ---------------------------------------------------------------------------
function gradient(ctx, x0, y0, x1, y1, stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [t, c] of stops) g.addColorStop(t, c);
  return g;
}

function fillSpaced(ctx, text, x, y, spacing, color, align = 'left') {
  ctx.save(); ctx.fillStyle = color; ctx.textBaseline = 'alphabetic';
  drawSpaced(ctx, text, x, y, spacing, color, align);
  ctx.restore();
}

function panel(ctx, x, y, w, h, r, top, bottom, border, glow = null) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.72)'; ctx.shadowBlur = 42; ctx.shadowOffsetY = 18;
  pathRoundRect(ctx, x, y, w, h, r);
  ctx.fillStyle = gradient(ctx, x, y, x, y + h, [[0, top], [1, bottom]]);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  if (glow) {
    ctx.save(); pathRoundRect(ctx, x, y, w, h, r); ctx.clip();
    const g = ctx.createRadialGradient(x + w / 2, y, 10, x + w / 2, y, w * 0.7);
    g.addColorStop(0, glow); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    ctx.restore();
  }
  pathRoundRect(ctx, x + 0.75, y + 0.75, w - 1.5, h - 1.5, r);
  ctx.strokeStyle = border; ctx.lineWidth = 1.5; ctx.stroke();
  pathRoundRect(ctx, x + 7.5, y + 7.5, w - 15, h - 15, Math.max(2, r - 6));
  ctx.strokeStyle = 'rgba(255,231,183,0.11)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.restore();
}

function wrapLines(ctx, text, maxWidth) {
  const words = text.split(/\s+/);
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? line + ' ' + word : word;
    if (ctx.measureText(trial).width > maxWidth && line) { lines.push(line); line = word; }
    else line = trial;
  }
  if (line) lines.push(line);
  return lines;
}

function drawParagraph(ctx, text, x, y, maxWidth, lineHeight, font, color) {
  ctx.save(); ctx.font = font; ctx.fillStyle = color; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  const lines = wrapLines(ctx, text, maxWidth);
  lines.forEach((l, i) => ctx.fillText(l, x, y + i * lineHeight));
  ctx.restore();
  return y + lines.length * lineHeight;
}

function drawButton(ctx, b, hovered, now = 0) {
  const { x, y, w, h } = b;
  ctx.save();
  ctx.textBaseline = 'middle';
  if (b.kind === 'close') {
    const hot = hovered;
    ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, w / 2 - 1, 0, TAU);
    ctx.fillStyle = hot ? 'rgba(244,203,124,0.22)' : 'rgba(9,18,31,0.8)'; ctx.fill();
    ctx.strokeStyle = hot ? GOLD_BRIGHT : 'rgba(214,170,98,0.65)'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.font = `400 26px ${FONTS.body}`; ctx.textAlign = 'center'; ctx.fillStyle = hot ? '#fff0cb' : '#e3c38d';
    ctx.fillText('×', x + w / 2, y + h / 2 + 1);
    ctx.restore(); return;
  }
  const primary = b.style === 'primary';
  const lift = hovered ? -1.5 : 0;
  ctx.translate(0, lift);
  ctx.save();
  ctx.shadowColor = primary ? (hovered ? 'rgba(244,203,124,0.46)' : 'rgba(0,0,0,0.55)') : 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = primary ? (hovered ? 24 : 14) : 10; ctx.shadowOffsetY = hovered ? 6 : 4;
  pathRoundRect(ctx, x, y, w, h, 7);
  if (primary) {
    ctx.fillStyle = gradient(ctx, x, y, x, y + h, hovered
      ? [[0, '#ffe6b0'], [0.46, '#f0c375'], [1, '#c28b4b']]
      : [[0, '#f4d28f'], [0.48, '#dea864'], [1, '#b17b41']]);
  } else {
    ctx.fillStyle = hovered ? 'rgba(39,66,91,0.92)' : 'rgba(13,26,43,0.9)';
  }
  ctx.fill();
  ctx.restore();
  pathRoundRect(ctx, x + 0.75, y + 0.75, w - 1.5, h - 1.5, 7);
  ctx.strokeStyle = primary ? (hovered ? '#fff2d3' : 'rgba(255,233,189,0.7)') : (hovered ? 'rgba(244,203,124,0.95)' : 'rgba(214,170,98,0.55)');
  ctx.lineWidth = 1.35; ctx.stroke();
  if (!primary) {
    pathRoundRect(ctx, x + 4.5, y + 4.5, w - 9, h - 9, 4);
    ctx.strokeStyle = hovered ? 'rgba(111,231,210,0.25)' : 'rgba(111,231,210,0.1)'; ctx.lineWidth = 1; ctx.stroke();
  }
  ctx.font = primary ? `700 14px ${FONTS.mono}` : `700 11.5px ${FONTS.mono}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = primary ? '#1c130a' : (hovered ? '#fff0c8' : '#efd8ae');
  const labelWidth = ctx.measureText(b.label).width;
  if (primary) {
    // Tiny lantern-dot ornament before the primary label.
    ctx.beginPath(); ctx.arc(x + w / 2 - labelWidth / 2 - 14, y + h / 2 + 0.5, 3, 0, TAU); ctx.fillStyle = '#7a4d22'; ctx.fill();
    ctx.beginPath(); ctx.arc(x + w / 2 - labelWidth / 2 - 14, y + h / 2 + 0.5, 1.4, 0, TAU); ctx.fillStyle = '#fff3cb'; ctx.fill();
  }
  drawSpaced(ctx, b.label, x + w / 2 + (primary ? 4 : 0), y + h / 2 + 1, primary ? 1.3 : 0.9, ctx.fillStyle, 'center');
  if (b.hint) {
    ctx.font = `700 9px ${FONTS.mono}`; ctx.fillStyle = 'rgba(34,24,12,0.62)';
    ctx.fillText(`[${b.hint}]`, x + w - 26, y + h - 13);
  }
  ctx.restore();
}

function drawKeycap(ctx, label, x, y, minW = 26) {
  ctx.save();
  ctx.font = `700 11px ${FONTS.mono}`;
  const w = Math.max(minW, ctx.measureText(label).width + 16);
  pathRoundRect(ctx, x, y - 12, w, 24, 5);
  ctx.fillStyle = gradient(ctx, x, y - 12, x, y + 12, [[0, '#2a4058'], [1, '#132337']]); ctx.fill();
  ctx.strokeStyle = 'rgba(196,166,112,0.75)'; ctx.lineWidth = 1.1; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.1)'; ctx.beginPath(); ctx.moveTo(x + 5, y - 8); ctx.lineTo(x + w - 5, y - 8); ctx.stroke();
  ctx.fillStyle = '#f8e6bd'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + 0.5);
  ctx.restore();
  return w;
}

// ---------------------------------------------------------------------------
// Title screen
// ---------------------------------------------------------------------------
function drawTitleArtwork(ctx, now) {
  const cx = 956, cy = 370;
  ctx.save();
  // Lamp-glow behind the instrument.
  const halo = ctx.createRadialGradient(cx, cy, 20, cx, cy, 300);
  halo.addColorStop(0, 'rgba(246,186,100,0.23)'); halo.addColorStop(0.4, 'rgba(76,157,165,0.12)'); halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(cx, cy, 300, 0, TAU); ctx.fill();

  // Slow lighthouse beam sweeping from the instrument.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(cx, cy); ctx.rotate(now * 0.045);
  for (const [off, width, alpha] of [[0, 0.38, 0.075], [2.5, 0.28, 0.05]]) {
    const beam = ctx.createRadialGradient(0, 0, 40, 0, 0, 560);
    beam.addColorStop(0, `rgba(116,228,211,${alpha})`); beam.addColorStop(1, 'rgba(116,228,211,0)');
    ctx.fillStyle = beam;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 560, off, off + width); ctx.closePath(); ctx.fill();
  }
  ctx.restore();

  // Interlocking fly-wheels peeking from behind the dial.
  const wheel = (gx, gy, outer, inner, teeth, speed, phase, tint) => {
    ctx.save(); ctx.translate(gx, gy); ctx.rotate(now * speed + phase);
    drawGear(ctx, 0, 0, outer, inner, teeth, 0);
    const gg = ctx.createLinearGradient(-outer, -outer, outer, outer);
    gg.addColorStop(0, tint[0]); gg.addColorStop(0.5, tint[1]); gg.addColorStop(1, tint[2]);
    ctx.fillStyle = gg; ctx.fill(); ctx.strokeStyle = 'rgba(255,230,172,0.46)'; ctx.lineWidth = 1.3; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, outer * 0.42, 0, TAU); ctx.fillStyle = 'rgba(7,14,25,0.88)'; ctx.fill();
    ctx.strokeStyle = 'rgba(214,170,98,0.6)'; ctx.lineWidth = 1.5; ctx.stroke();
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * outer * 0.15, Math.sin(a) * outer * 0.15); ctx.lineTo(Math.cos(a) * inner * 0.78, Math.sin(a) * inner * 0.78);
      ctx.strokeStyle = 'rgba(225,188,122,0.62)'; ctx.lineWidth = 3.4; ctx.lineCap = 'round'; ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(0, 0, outer * 0.17, 0, TAU); ctx.fillStyle = GOLD; ctx.fill();
    ctx.restore();
  };
  wheel(cx - 156, cy - 100, 58, 43, 14, 0.09, 0.2, ['#3b5b6b', '#243e4c', '#122431']);
  wheel(cx + 168, cy + 108, 72, 54, 16, -0.065, 0.4, ['#7b6038', '#493721', '#281c11']);
  wheel(cx + 154, cy - 130, 33, 24, 11, 0.16, 1.1, ['#6a5132', '#3e3020', '#241a11']);

  // Outer astrolabe dial.
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.65)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 14;
  ctx.beginPath(); ctx.arc(cx, cy, 202, 0, TAU);
  const dial = ctx.createRadialGradient(cx - 50, cy - 64, 10, cx, cy, 216);
  dial.addColorStop(0, '#183a4e'); dial.addColorStop(0.42, '#0f2438'); dial.addColorStop(0.82, '#0a1524'); dial.addColorStop(1, '#070f1c');
  ctx.fillStyle = dial; ctx.fill();
  ctx.restore();
  const rim = ctx.createLinearGradient(cx - 200, cy - 200, cx + 200, cy + 200);
  rim.addColorStop(0, '#ffe0a0'); rim.addColorStop(0.3, '#a5753c'); rim.addColorStop(0.55, '#e9bb72'); rim.addColorStop(0.8, '#7f592f'); rim.addColorStop(1, '#d7a35d');
  ctx.strokeStyle = rim; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(cx, cy, 202, 0, TAU); ctx.stroke();
  ctx.strokeStyle = 'rgba(244,210,150,0.35)'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.arc(cx, cy, 193, 0, TAU); ctx.stroke();
  ctx.strokeStyle = 'rgba(244,210,150,0.24)'; ctx.beginPath(); ctx.arc(cx, cy, 169, 0, TAU); ctx.stroke();
  ctx.strokeStyle = 'rgba(111,231,210,0.16)'; ctx.beginPath(); ctx.arc(cx, cy, 135, 0, TAU); ctx.stroke();

  // 60 minute ticks, with gilt stars every five minutes.
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * TAU - Math.PI / 2;
    const major = i % 5 === 0;
    const r1 = major ? 173 : 182, r2 = 191;
    ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
    ctx.strokeStyle = major ? 'rgba(255,222,158,0.82)' : 'rgba(214,170,98,0.46)'; ctx.lineWidth = major ? 2 : 1; ctx.stroke();
    if (major) {
      drawStar(ctx, cx + Math.cos(a) * 163, cy + Math.sin(a) * 163, i % 15 === 0 ? 4.4 : 2.6, i % 15 === 0 ? 2 : 1.2, 4, a + Math.PI / 2);
      ctx.fillStyle = i % 15 === 0 ? '#ffe1a0' : 'rgba(244,203,124,0.75)'; ctx.fill();
    }
  }
  // Roman hours on the chapter ring.
  const romans = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  ctx.save(); ctx.font = `600 15px ${FONTS.display}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = 'rgba(246,220,170,0.82)';
  romans.forEach((r, i) => {
    const a = (i / 12) * TAU - Math.PI / 2;
    ctx.save(); ctx.translate(cx + Math.cos(a) * 146, cy + Math.sin(a) * 146); ctx.rotate(a + Math.PI / 2); ctx.fillText(r, 0, 0); ctx.restore();
  });
  ctx.restore();

  // Orbits: brass ellipses with their planets at different speeds.
  const orbits = [
    { rx: 128, ry: 84, rot: -0.34, planet: { r: 6.2, color: '#72ead6', phase: 0.4, speed: 0.42 }, color: 'rgba(111,231,210,0.44)' },
    { rx: 92, ry: 98, rot: 0.55, planet: { r: 8, color: '#f2b668', phase: 2.4, speed: -0.3 }, color: 'rgba(244,203,124,0.4)' },
    { rx: 118, ry: 57, rot: 1.2, planet: { r: 4.8, color: '#f5ead0', phase: 4.4, speed: 0.58 }, color: 'rgba(244,203,124,0.28)' },
  ];
  for (const orbit of orbits) {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(orbit.rot);
    ctx.beginPath(); ctx.ellipse(0, 0, orbit.rx, orbit.ry, 0, 0, TAU); ctx.strokeStyle = orbit.color; ctx.lineWidth = 1.25; ctx.stroke();
    const a = orbit.planet.phase + now * orbit.planet.speed;
    const px = Math.cos(a) * orbit.rx, py = Math.sin(a) * orbit.ry;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const pg = ctx.createRadialGradient(px, py, 0, px, py, 25);
    pg.addColorStop(0, orbit.planet.color); pg.addColorStop(0.25, orbit.planet.color + '88'); pg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(px, py, 25, 0, TAU); ctx.fill(); ctx.restore();
    ctx.beginPath(); ctx.arc(px, py, orbit.planet.r, 0, TAU); ctx.fillStyle = orbit.planet.color; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 0.8; ctx.stroke();
    ctx.restore();
  }

  // Inner turned-brass rotor with slow gear teeth.
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(-now * 0.055);
  drawGear(ctx, 0, 0, 68, 58, 20, 0);
  ctx.fillStyle = 'rgba(211,164,96,0.22)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,222,158,0.65)'; ctx.lineWidth = 1.3; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, 48, 0, TAU); ctx.fillStyle = '#0b1b2b'; ctx.fill(); ctx.strokeStyle = 'rgba(244,203,124,0.65)'; ctx.stroke();
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; ctx.beginPath(); ctx.arc(Math.cos(a) * 34, Math.sin(a) * 34, 2.6, 0, TAU); ctx.fillStyle = i % 2 ? '#72ead6' : '#f4cb7c'; ctx.fill(); }
  ctx.restore();

  // The central sun-wheel.
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const sun = ctx.createRadialGradient(cx, cy, 1, cx, cy, 56);
  sun.addColorStop(0, 'rgba(255,248,219,0.95)'); sun.addColorStop(0.22, 'rgba(255,210,125,0.65)'); sun.addColorStop(0.6, 'rgba(255,166,84,0.18)'); sun.addColorStop(1, 'rgba(255,166,84,0)');
  ctx.fillStyle = sun; ctx.beginPath(); ctx.arc(cx, cy, 56, 0, TAU); ctx.fill(); ctx.restore();
  ctx.beginPath(); ctx.arc(cx, cy, 19, 0, TAU);
  const core = ctx.createRadialGradient(cx - 5, cy - 6, 1, cx, cy, 20);
  core.addColorStop(0, '#fffbe9'); core.addColorStop(0.5, '#ffd587'); core.addColorStop(1, '#c98b4a');
  ctx.fillStyle = core; ctx.fill(); ctx.strokeStyle = '#fff1c8'; ctx.lineWidth = 1.2; ctx.stroke();
  drawGear(ctx, cx, cy, 13, 9.5, 8, now * 0.08); ctx.fillStyle = 'rgba(123,82,41,0.68)'; ctx.fill();

  // Little moon glyph floating near the instrument.
  ctx.save(); ctx.translate(cx + 178, cy - 162);
  ctx.beginPath(); ctx.arc(0, 0, 16, 0.5, TAU - 0.25); ctx.strokeStyle = 'rgba(255,224,164,0.82)'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.stroke();
  ctx.restore();
  // Engraving under the dial.
  ctx.save(); ctx.font = `600 9.5px ${FONTS.mono}`;
  fillSpaced(ctx, 'THE MASTER ORRERY  ·  EST. MDCCXCI', cx, 633, 1.9, 'rgba(228,196,137,0.62)', 'center');
  ctx.restore();
  ctx.restore();
}

function drawChapterCard(ctx, b, hovered) {
  const { x, y, w, h } = b;
  const unlocked = b.unlocked;
  ctx.save();
  const hot = hovered && unlocked;
  ctx.translate(0, hot ? -2 : 0);
  ctx.shadowColor = hot ? 'rgba(111,231,210,0.25)' : 'rgba(0,0,0,0.45)'; ctx.shadowBlur = hot ? 16 : 9; ctx.shadowOffsetY = 4;
  pathRoundRect(ctx, x, y, w, h, 8);
  ctx.fillStyle = unlocked
    ? gradient(ctx, x, y, x + w, y + h, [[0, hot ? 'rgba(35,64,78,0.97)' : 'rgba(20,39,57,0.95)'], [1, 'rgba(9,20,34,0.96)']])
    : 'rgba(10,17,28,0.72)';
  ctx.fill(); ctx.shadowColor = 'transparent';
  ctx.strokeStyle = hot ? 'rgba(122,238,220,0.85)' : unlocked ? 'rgba(214,170,98,0.54)' : 'rgba(126,146,165,0.22)'; ctx.lineWidth = hot ? 1.5 : 1.1; ctx.stroke();
  // Left seal.
  ctx.save(); ctx.translate(x + 25, y + 33);
  ctx.beginPath(); ctx.arc(0, 0, 15.5, 0, TAU); ctx.fillStyle = unlocked ? 'rgba(214,170,98,0.14)' : 'rgba(255,255,255,0.03)'; ctx.fill();
  ctx.strokeStyle = unlocked ? 'rgba(214,170,98,0.7)' : 'rgba(160,175,190,0.25)'; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.font = `600 13px ${FONTS.display}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = unlocked ? GOLD_BRIGHT : 'rgba(170,185,198,0.42)';
  ctx.fillText(b.roman, 0, 0.5);
  ctx.restore();
  // Room name (wrap into at most two lines if needed).
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.font = `600 14px ${FONTS.body}`;
  ctx.fillStyle = unlocked ? '#f4e5c8' : 'rgba(168,183,197,0.42)';
  const nameLines = wrapLines(ctx, b.name, w - 62);
  const firstTwo = nameLines.slice(0, 2);
  firstTwo.forEach((line, i) => ctx.fillText(line, x + 49, y + (firstTwo.length === 1 ? 32 : 25) + i * 17));
  // Star row or locked label.
  if (unlocked) {
    const got = countStars(b.best?.stars);
    for (let i = 0; i < 3; i++) {
      drawStar(ctx, x + 54 + i * 16, y + 54, 5.3, 2.3, 5, -Math.PI / 2);
      ctx.fillStyle = i < got ? '#f6cf82' : 'rgba(214,170,98,0.18)'; ctx.fill();
      if (i >= got) { ctx.strokeStyle = 'rgba(214,170,98,0.4)'; ctx.lineWidth = 0.9; ctx.stroke(); }
    }
    ctx.font = `600 9px ${FONTS.mono}`; ctx.fillStyle = 'rgba(170,198,204,0.75)'; ctx.textAlign = 'right';
    ctx.fillText(b.best ? formatTime(b.best.time) : 'UNPLAYED', x + w - 10, y + 57);
  } else {
    // Padlock glyph.
    ctx.strokeStyle = 'rgba(160,180,195,0.42)'; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.roundRect(x + 50, y + 49, 10, 8, 1.5); ctx.stroke();
    ctx.beginPath(); ctx.arc(x + 55, y + 49, 3.5, Math.PI, 0); ctx.stroke();
    ctx.font = `600 9px ${FONTS.mono}`; ctx.textAlign = 'right'; ctx.fillStyle = 'rgba(160,180,195,0.42)';
    ctx.fillText('SEALED', x + w - 10, y + 57);
  }
  ctx.restore();
}

function drawTitle(ctx, game, now) {
  const ctxAll = ctx;
  const bg = ctxAll.createRadialGradient(700, 360, 80, 700, 420, 820);
  bg.addColorStop(0, '#122136'); bg.addColorStop(0.45, '#0a1322'); bg.addColorStop(1, '#03060d');
  ctxAll.fillStyle = bg; ctxAll.fillRect(0, 0, VIEW.w, VIEW.h);

  // Tiny stars brushed across the upper dark.
  const rng = seededRandom(2309);
  for (let i = 0; i < 120; i++) {
    const sx = rng() * VIEW.w, sy = rng() * 610;
    const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(now * (0.5 + rng() * 0.9) + rng() * 8));
    ctxAll.beginPath(); ctxAll.arc(sx, sy, 0.4 + rng() * 1.1, 0, TAU);
    ctxAll.fillStyle = `rgba(226,226,210,${0.035 + tw * 0.12})`; ctxAll.fill();
  }
  // Faint architectural arches in the dark left background.
  ctxAll.save();
  ctxAll.strokeStyle = 'rgba(141,176,200,0.035)'; ctxAll.lineWidth = 1.3;
  for (const [ax, aw, ah] of [[-20, 190, 390], [126, 150, 330], [238, 110, 285]]) {
    ctxAll.beginPath(); ctxAll.moveTo(ax, 800); ctxAll.lineTo(ax, 800 - ah); ctxAll.quadraticCurveTo(ax + aw / 2, 800 - ah - aw * 0.5, ax + aw, 800 - ah); ctxAll.lineTo(ax + aw, 800); ctxAll.stroke();
  }
  ctxAll.restore();

  // Floor-level atmospheric haze at the bottom.
  const haze = ctxAll.createLinearGradient(0, 560, 0, 800);
  haze.addColorStop(0, 'rgba(4,9,17,0)'); haze.addColorStop(1, 'rgba(2,5,11,0.9)');
  ctxAll.fillStyle = haze; ctxAll.fillRect(0, 540, VIEW.w, 260);

  drawTitleArtwork(ctxAll, now);

  // Overline.
  ctxAll.save();
  ctxAll.font = `700 10.5px ${FONTS.mono}`;
  fillSpaced(ctxAll, 'MUSEUM OF HOROLOGICAL WONDERS  ·  AFTER CLOSING', 91, 82, 2.0, 'rgba(236,199,137,0.84)');
  const lineG = ctxAll.createLinearGradient(88, 0, 665, 0);
  lineG.addColorStop(0, 'rgba(214,170,98,0.7)'); lineG.addColorStop(1, 'rgba(214,170,98,0)');
  ctxAll.strokeStyle = lineG; ctxAll.lineWidth = 1;
  ctxAll.beginPath(); ctxAll.moveTo(89, 98); ctxAll.lineTo(665, 98); ctxAll.stroke();
  ctxAll.restore();

  // Display title.
  ctxAll.save();
  ctxAll.textAlign = 'left'; ctxAll.textBaseline = 'alphabetic';
  ctxAll.font = `700 94px ${FONTS.display}`;
  ctxAll.shadowColor = 'rgba(0,0,0,0.72)'; ctxAll.shadowBlur = 22; ctxAll.shadowOffsetY = 7;
  ctxAll.fillStyle = gradient(ctxAll, 0, 143, 0, 232, [[0, '#fff0d0'], [0.55, '#f1cd8a'], [1, '#c9975a']]);
  ctxAll.fillText('THE QUIET', 86, 222);
  ctxAll.font = `700 136px ${FONTS.display}`;
  ctxAll.fillStyle = gradient(ctxAll, 0, 238, 0, 352, [[0, '#fff3d6'], [0.42, '#f5d38d'], [0.72, '#e1b36a'], [1, '#b48145']]);
  ctxAll.fillText('ORRERY', 84, 351);
  ctxAll.shadowColor = 'transparent'; ctxAll.shadowBlur = 0; ctxAll.shadowOffsetY = 0;
  // Fine highlight edge along the base of ORRERY.
  ctxAll.strokeStyle = 'rgba(255,243,212,0.2)'; ctxAll.lineWidth = 1;
  ctxAll.beginPath(); ctxAll.moveTo(90, 368); ctxAll.lineTo(628, 368); ctxAll.stroke();
  // A tiny gilt gear punctuating the rule.
  ctxAll.save(); ctxAll.translate(648, 368); ctxAll.rotate(now * 0.15);
  drawGear(ctxAll, 0, 0, 8.5, 5.9, 10, 0); ctxAll.fillStyle = 'rgba(244,203,124,0.8)'; ctxAll.fill();
  ctxAll.beginPath(); ctxAll.arc(0, 0, 2.2, 0, TAU); ctxAll.fillStyle = '#0b1424'; ctxAll.fill();
  ctxAll.restore();
  ctxAll.font = `italic 400 25px ${FONTS.body}`; ctxAll.fillStyle = '#cfd0b9';
  ctxAll.fillText('A Nocturne in Three Rooms', 92, 406);
  const subtitleWidth = ctxAll.measureText('A Nocturne in Three Rooms').width;
  if (Object.keys(game.save.best).length > 0) {
    // A quiet gilt tally of every star already gathered in the museum.
    const tallyX = 92 + subtitleWidth + 24;
    drawStar(ctxAll, tallyX, 397.5, 6, 2.6, 5, -Math.PI / 2); ctxAll.fillStyle = GOLD; ctxAll.fill();
    ctxAll.font = `700 9.8px ${FONTS.mono}`;
    const got = museumStarTotal(game.save.best);
    drawSpaced(ctxAll, `${got} / ${LEVELS.length * 3} STARS GATHERED`, tallyX + 13, 401.5, 1.05, 'rgba(236,204,148,0.76)');
  }
  ctxAll.restore();

  // Fable paragraph.
  const body = 'The museum has fallen asleep. Its wardens have not. Slip between the lantern light, wind the three escapement keys, and wake the Master Orrery before dawn.';
  drawParagraph(ctxAll, body, 92, 453, 600, 28.5, `400 17.5px ${FONTS.body}`, 'rgba(185,204,215,0.9)');

  // Buttons and chapter shelf.
  const buttons = getButtons(game);
  for (const b of buttons) {
    const hot = game.ui.hover === b.id;
    if (b.kind === 'button') drawButton(ctxAll, b, hot, now);
    else if (b.kind === 'chapter') drawChapterCard(ctxAll, b, hot);
    else if (b.kind === 'mute') {
      ctxAll.save();
      ctxAll.font = `700 10px ${FONTS.mono}`; ctxAll.textAlign = 'right'; ctxAll.textBaseline = 'middle';
      const label = game.audio.muted ? 'SOUND OFF  [M]' : 'SOUND ON  [M]';
      ctxAll.fillStyle = hot ? GOLD_BRIGHT : 'rgba(205,192,160,0.57)';
      drawSpaced(ctxAll, label, b.x + b.w, b.y + b.h / 2, 1.05, ctxAll.fillStyle, 'right');
      // Speaker glyph.
      const sx = b.x + 8, sy = b.y + b.h / 2;
      ctxAll.strokeStyle = ctxAll.fillStyle; ctxAll.fillStyle = ctxAll.fillStyle; ctxAll.lineWidth = 1.3;
      ctxAll.beginPath(); ctxAll.moveTo(sx, sy - 3); ctxAll.lineTo(sx + 4, sy - 3); ctxAll.lineTo(sx + 8, sy - 7); ctxAll.lineTo(sx + 8, sy + 7); ctxAll.lineTo(sx + 4, sy + 3); ctxAll.lineTo(sx, sy + 3); ctxAll.closePath(); ctxAll.stroke();
      if (!game.audio.muted) { ctxAll.beginPath(); ctxAll.arc(sx + 10, sy, 5.5, -0.8, 0.8); ctxAll.stroke(); } else { ctxAll.beginPath(); ctxAll.moveTo(sx + 11, sy - 4); ctxAll.lineTo(sx + 18, sy + 4); ctxAll.moveTo(sx + 18, sy - 4); ctxAll.lineTo(sx + 11, sy + 4); ctxAll.stroke(); }
      ctxAll.restore();
    }
  }

  // Footer controls whisper.
  ctxAll.save();
  ctxAll.font = `600 10px ${FONTS.mono}`; ctxAll.fillStyle = 'rgba(173,193,204,0.52)';
  drawSpaced(ctxAll, 'WASD  MOVE   ·   MOUSE  CAST ECHO PEARL   ·   E  INTERACT   ·   ESC  PAUSE', 91, 782, 1.05, ctxAll.fillStyle);
  ctxAll.restore();

  if (game.titleNote && game.now - (game.titleNoteAt ?? -99) < 2.4) { /* optional transient note, kept quiet */ }
  if (game.ui.help) drawHelp(ctxAll, game, now);
}

// ---------------------------------------------------------------------------
// How-to-play card
// ---------------------------------------------------------------------------
function drawHelp(ctx, game, now) {
  ctx.save();
  ctx.fillStyle = 'rgba(2,5,11,0.79)'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const x = 190, y = 108, w = 900, h = 616;
  panel(ctx, x, y, w, h, 16, '#12213a', '#08111e', 'rgba(214,170,98,0.72)', 'rgba(96,210,199,0.09)');
  const buttons = getButtons(game);
  for (const b of buttons) drawButton(ctx, b, game.ui.hover === b.id, now);

  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.font = `700 11px ${FONTS.mono}`;
  fillSpaced(ctx, 'THE HOUR-KEEPER’S NOTES', 250, 158, 2.3, GOLD);
  ctx.font = `600 43px ${FONTS.body}`; ctx.fillStyle = CREAM;
  ctx.fillText('How to keep the night', 248, 211);
  const hg = ctx.createLinearGradient(248, 0, 1030, 0); hg.addColorStop(0, 'rgba(214,170,98,0.68)'); hg.addColorStop(1, 'rgba(214,170,98,0.02)');
  ctx.strokeStyle = hg; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(248, 231); ctx.lineTo(1030, 231); ctx.stroke();

  // Left column: three short lessons.
  const colL = 248, colLw = 362;
  let ly = 266;
  const section = (title, text) => {
    ctx.font = `700 11px ${FONTS.mono}`; ctx.fillStyle = GOLD;
    ctx.fillText(title, colL, ly);
    ly += 25;
    ctx.font = `400 15.6px ${FONTS.body}`; ctx.fillStyle = 'rgba(220,229,228,0.91)';
    const lines = wrapLines(ctx, text, colLw);
    for (const l of lines) { ctx.fillText(l, colL, ly); ly += 23; }
    ly += 19;
  };
  section('THE ERRAND', 'Recover all three escapement keys — they leap to your hand when you brush them — then slip into the glowing moon gate in the east wall. The gate stays sealed until every key is wound.');
  section('LANTERNS & COVER', 'Amber cones are a warden’s sight; solid cabinets and plinths carve holes in their light. A filling ring means you are being noticed, and once it closes the warden hunts. Break line of sight and the search will fade.');
  section('VELVET & ECHOES', 'Press E beside a teal drape to vanish completely. Left-click casts an echo pearl toward the cursor. Its chime draws nearby wardens to the noise instead of to you. Sprinting is fast, loud and short of breath.');

  // Right column: controls card.
  const colR = 666, colRw = 366;
  pathRoundRect(ctx, colR - 16, 252, colRw + 32, 274, 10);
  ctx.fillStyle = 'rgba(6,14,25,0.55)'; ctx.fill(); ctx.strokeStyle = 'rgba(132,166,184,0.2)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.font = `700 11px ${FONTS.mono}`; ctx.fillStyle = GOLD; ctx.fillText('THE THIEF’S HANDS', colR, 281);
  const controls = [
    [['W', 'A', 'S', 'D'], 'Move quietly (or arrow keys)'],
    [['SHIFT'], 'Hurry — noisy, burns your breath'],
    [['CTRL'], 'Creep — slower, smaller, harder to see'],
    [['LMB'], 'Cast an echo pearl toward the cursor'],
    [['E'], 'Hide in / leave a drape, pull levers'],
    [['ESC'], 'Pause   ·   [R] retry from a result'],
    [['M'], 'Mute / restore the museum’s music'],
  ];
  let cy = 309;
  for (const [keys, desc] of controls) {
    let kx = colR;
    for (const k of keys) kx += drawKeycap(ctx, k, kx, cy) + 4;
    ctx.font = `400 14.5px ${FONTS.body}`; ctx.fillStyle = 'rgba(234,229,211,0.91)'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(desc, colR + 130, cy + 0.5);
    cy += 31;
  }

  // Star rubric band across the bottom of the right column.
  const by = 548;
  ctx.font = `700 11px ${FONTS.mono}`; ctx.fillStyle = GOLD; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillText('THREE STARS, THREE QUIET VIRTUES', colR, by + 8);
  const rubric = [
    ['UNSEEN', 'Never let a warden raise the alarm'],
    ['SWIFT', 'Finish inside the room’s par time'],
    ['STARGAZER', 'Recover all three hidden star seals'],
  ];
  rubric.forEach(([name, desc], i) => {
    const yy = by + 36 + i * 26;
    drawStar(ctx, colR + 7, yy - 4, 6.2, 2.7, 5, -Math.PI / 2); ctx.fillStyle = i === 2 ? '#92f3e5' : '#f6cf82'; ctx.fill();
    ctx.font = `700 10.5px ${FONTS.mono}`; ctx.fillStyle = CREAM; ctx.fillText(name, colR + 22, yy);
    ctx.font = `400 14.5px ${FONTS.body}`; ctx.fillStyle = 'rgba(194,212,216,0.88)'; ctx.fillText(desc, colR + 108, yy);
  });

  ctx.font = `italic 400 14.5px ${FONTS.body}`; ctx.fillStyle = 'rgba(185,204,208,0.7)'; ctx.textAlign = 'center';
  ctx.fillText('Every room remembers your best stars and fastest time.  ·  Press Esc to close these notes', 640, 698);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// In-game HUD and feedback
// ---------------------------------------------------------------------------
function moodColors(text) {
  switch (text) {
    case 'HUNTED': return { dot: '#ff7669', text: '#ffd7d0', bg: 'rgba(170,46,48,0.34)', border: 'rgba(255,118,105,0.8)' };
    case 'NOTICED': return { dot: '#ffba6b', text: '#ffe3ae', bg: 'rgba(166,94,32,0.26)', border: 'rgba(255,186,107,0.7)' };
    case 'SEARCHING': return { dot: '#ffa45f', text: '#ffe0bd', bg: 'rgba(156,84,35,0.26)', border: 'rgba(255,164,95,0.68)' };
    case 'HIDDEN': return { dot: '#73ead6', text: '#c7fff4', bg: 'rgba(25,111,116,0.3)', border: 'rgba(115,234,214,0.65)' };
    default: return { dot: '#73ead6', text: '#cbfff1', bg: 'rgba(25,98,101,0.24)', border: 'rgba(115,234,214,0.58)' };
  }
}

function drawHud(ctx, game, now) {
  const level = game.level;
  ctx.save();
  // Solid-enough command bar.
  const grad = ctx.createLinearGradient(0, 0, 0, HUD_H);
  grad.addColorStop(0, 'rgba(10,19,33,0.985)'); grad.addColorStop(0.7, 'rgba(7,14,26,0.975)'); grad.addColorStop(1, 'rgba(6,12,22,0.93)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, VIEW.w, HUD_H);
  ctx.strokeStyle = 'rgba(255,255,255,0.022)'; ctx.lineWidth = 1;
  for (let xx = -90; xx < VIEW.w + 90; xx += 28) { ctx.beginPath(); ctx.moveTo(xx, HUD_H); ctx.lineTo(xx + HUD_H, 0); ctx.stroke(); }
  const rule = ctx.createLinearGradient(0, 0, VIEW.w, 0);
  rule.addColorStop(0, 'rgba(214,170,98,0.28)'); rule.addColorStop(0.25, 'rgba(244,203,124,0.75)'); rule.addColorStop(0.75, 'rgba(244,203,124,0.75)'); rule.addColorStop(1, 'rgba(214,170,98,0.28)');
  ctx.strokeStyle = rule; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(0, HUD_H - 2.5); ctx.lineTo(VIEW.w, HUD_H - 2.5); ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.beginPath(); ctx.moveTo(0, HUD_H - 0.5); ctx.lineTo(VIEW.w, HUD_H - 0.5); ctx.stroke();

  // Sigil + wordmark.
  ctx.save(); ctx.translate(44, 45);
  ctx.beginPath(); ctx.arc(0, 0, 19, 0, TAU); ctx.fillStyle = 'rgba(214,170,98,0.1)'; ctx.fill(); ctx.strokeStyle = 'rgba(214,170,98,0.7)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.save(); ctx.rotate(now * 0.08); drawGear(ctx, 0, 0, 15.5, 12.4, 12, 0); ctx.strokeStyle = 'rgba(244,203,124,0.78)'; ctx.lineWidth = 1.2; ctx.stroke(); ctx.restore();
  ctx.beginPath(); ctx.ellipse(0, 0, 14, 5.6, -0.55, 0, TAU); ctx.strokeStyle = '#73ead6'; ctx.lineWidth = 1.25; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, 4.1, 0, TAU); ctx.fillStyle = '#f5cd82'; ctx.fill();
  ctx.beginPath(); ctx.arc(11.2, -6.5, 1.9, 0, TAU); ctx.fillStyle = '#73ead6'; ctx.fill();
  ctx.restore();
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.font = `700 21px ${FONTS.display}`; ctx.fillStyle = gradient(ctx, 66, 24, 286, 56, [[0, '#fff0d0'], [1, '#e4b96e']]);
  drawSpaced(ctx, 'THE QUIET ORRERY', 69, 43, 1.05, ctx.fillStyle);
  ctx.font = `700 9.6px ${FONTS.mono}`; ctx.fillStyle = 'rgba(224,185,120,0.9)';
  drawSpaced(ctx, `ROOM ${level.roman}  ·  ${level.name.toUpperCase()}`, 70, 64, 0.72, ctx.fillStyle);

  // Escapement keys.
  const kx = 370;
  ctx.font = `700 9px ${FONTS.mono}`; drawSpaced(ctx, 'ESCAPEMENT KEYS', kx, 35, 1.1, 'rgba(170,195,202,0.82)');
  ctx.font = `700 9px ${FONTS.mono}`; ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(255,225,158,0.78)';
  ctx.fillText(`${game.keysCollected.length}/${level.keys.length}`, kx + 139, 35);
  for (let i = 0; i < level.keys.length; i++) {
    const cx = kx + 10 + i * 31, got = game.keysCollected.includes(i);
    ctx.save(); ctx.translate(cx, 60);
    if (got) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const gl = ctx.createRadialGradient(0, 0, 0, 0, 0, 18); gl.addColorStop(0, 'rgba(255,211,130,0.42)'); gl.addColorStop(1, 'rgba(255,211,130,0)');
      ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(0, 0, 18, 0, TAU); ctx.fill(); ctx.restore();
      drawGear(ctx, 0, 0, 10.3, 7, 8, 0); ctx.fillStyle = '#f2c36e'; ctx.fill(); ctx.strokeStyle = '#fff0bd'; ctx.lineWidth = 1; ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 4.1, 0, TAU); ctx.fillStyle = '#124651'; ctx.fill(); ctx.beginPath(); ctx.arc(0, 0, 1.4, 0, TAU); ctx.fillStyle = '#a9f7ea'; ctx.fill();
    } else {
      drawGear(ctx, 0, 0, 9.4, 6.4, 8, 0); ctx.fillStyle = 'rgba(12,24,38,0.8)'; ctx.fill(); ctx.strokeStyle = 'rgba(214,170,98,0.36)'; ctx.lineWidth = 1.1; ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 2.6, 0, TAU); ctx.strokeStyle = 'rgba(214,170,98,0.3)'; ctx.lineWidth = 1; ctx.stroke();
    }
    ctx.restore();
  }

  // Optional star seals.
  const sx = 568;
  ctx.font = `700 9px ${FONTS.mono}`; ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(170,195,202,0.82)';
  drawSpaced(ctx, 'STAR SEALS', sx, 35, 1.1, ctx.fillStyle);
  ctx.fillStyle = 'rgba(137,232,217,0.8)'; ctx.font = `700 9px ${FONTS.mono}`;
  ctx.fillText(`${game.sealsCollected.length}/${level.seals.length}`, sx + 81, 35);
  for (let i = 0; i < level.seals.length; i++) {
    const cx = sx + 10 + i * 26, got = game.sealsCollected.includes(i);
    drawStar(ctx, cx, 60, 8, 3.3, 4, -Math.PI / 2 + (i * 0.07));
    if (got) {
      const sg = ctx.createLinearGradient(cx - 6, 52, cx + 6, 68); sg.addColorStop(0, '#fff7dc'); sg.addColorStop(1, '#7de9d8');
      ctx.fillStyle = sg; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 0.8; ctx.stroke();
    } else { ctx.fillStyle = 'rgba(10,22,33,0.7)'; ctx.fill(); ctx.strokeStyle = 'rgba(128,220,210,0.34)'; ctx.lineWidth = 1; ctx.stroke(); }
  }

  // Mood chip.
  const colors = moodColors(game.statusText);
  const chipX = 724, chipY = 25, chipW = 156, chipH = 41;
  ctx.save();
  if (game.statusText === 'HUNTED') {
    ctx.shadowColor = 'rgba(255,90,78,0.55)'; ctx.shadowBlur = 12 + Math.sin(now * 9) * 5;
  }
  pathRoundRect(ctx, chipX, chipY, chipW, chipH, 20.5);
  ctx.fillStyle = colors.bg; ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = colors.border; ctx.lineWidth = 1.25; ctx.stroke();
  ctx.restore();
  const pulse = 0.65 + 0.35 * Math.sin(now * (game.statusText === 'HUNTED' ? 9 : 2.4));
  ctx.beginPath(); ctx.arc(chipX + 25, chipY + chipH / 2, 4.5, 0, TAU); ctx.fillStyle = colors.dot; ctx.shadowColor = colors.dot; ctx.shadowBlur = 9 * pulse; ctx.fill(); ctx.shadowBlur = 0;
  if (game.statusText === 'HUNTED' || game.statusText === 'NOTICED') {
    ctx.beginPath(); ctx.arc(chipX + 25, chipY + chipH / 2, 8 + (1 - pulse) * 3, 0, TAU); ctx.strokeStyle = colors.dot; ctx.globalAlpha = 0.3 * pulse; ctx.lineWidth = 1.2; ctx.stroke(); ctx.globalAlpha = 1;
  }
  ctx.font = `700 12px ${FONTS.mono}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  drawSpaced(ctx, game.statusText, chipX + 42, chipY + chipH / 2 + 0.5, 1.45, colors.text);
  // Breath bar tucked beneath the mood chip.
  const breathW = chipW, bx = chipX, by = chipY + chipH + 5;
  pathRoundRect(ctx, bx, by, breathW, 3.2, 1.6); ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fill();
  if (game.player.stamina > 0.01) {
    const sw = Math.max(3, breathW * game.player.stamina);
    pathRoundRect(ctx, bx, by, sw, 3.2, 1.6);
    ctx.fillStyle = game.player.stamina < 0.25 ? '#ff8a6b' : '#8ce9d8'; ctx.fill();
  }

  // Echo pearl inventory.
  const ex = 908;
  ctx.font = `700 9px ${FONTS.mono}`; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = 'rgba(170,195,202,0.82)';
  drawSpaced(ctx, 'ECHO PEARLS', ex, 35, 1.08, ctx.fillStyle);
  const maxEchoes = Math.max(level.echoes, game.echoes);
  for (let i = 0; i < maxEchoes; i++) {
    const cx = ex + 8 + i * 22, filled = i < game.echoes;
    ctx.save(); ctx.translate(cx, 60); ctx.rotate(Math.PI / 4);
    pathRoundRect(ctx, -5.4, -5.4, 10.8, 10.8, 2);
    if (filled) {
      ctx.fillStyle = '#8ff0df'; ctx.shadowColor = 'rgba(111,231,210,0.75)'; ctx.shadowBlur = 7; ctx.fill(); ctx.shadowBlur = 0;
      ctx.strokeStyle = '#e2fff8'; ctx.lineWidth = 1; ctx.stroke();
    } else { ctx.fillStyle = 'rgba(11,26,39,0.75)'; ctx.fill(); ctx.strokeStyle = 'rgba(111,231,210,0.34)'; ctx.lineWidth = 1.1; ctx.stroke(); }
    ctx.restore();
  }
  if (game.echoCooldown > 0.01) {
    ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(ex + 8, 60, 12, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - game.echoCooldown / 0.32)); ctx.stroke();
  }

  // Clock.
  ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
  ctx.font = `700 27px ${FONTS.mono}`; ctx.fillStyle = game.threat === 2 ? '#ffb9b1' : '#f5e8cd';
  ctx.fillText(formatTime(game.time), 1238, 46);
  ctx.font = `600 9px ${FONTS.mono}`; ctx.fillStyle = 'rgba(190,186,160,0.68)';
  drawSpaced(ctx, `PAR ${formatTime(level.parTime)}  ·  ${game.time <= level.parTime ? 'IN TIME' : 'PAST PAR'}`, 1238, 66, 0.65, ctx.fillStyle, 'right');
  ctx.restore();

  // Bottom control compass.
  ctx.save();
  ctx.font = `600 9.5px ${FONTS.mono}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  drawSpaced(ctx, 'WASD  MOVE   ·   SHIFT  HURRY   ·   CTRL  CREEP   ·   LMB  ECHO   ·   E  INTERACT   ·   ESC  PAUSE   ·   M  SOUND', 640, 786, 0.55, 'rgba(222,224,207,0.55)', 'center');
  ctx.restore();

  // Start-of-room billboard, if still lingering.
  if (game.mode === 'playing' && game.introTime > 0) {
    const a = clamp(Math.min(game.introTime / 0.7, (2.9 - game.introTime) / 0.35 + 0.08), 0, 1);
    ctx.save(); ctx.globalAlpha = a;
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.font = `700 11px ${FONTS.mono}`;
    ctx.shadowColor = 'rgba(0,0,0,0.9)'; ctx.shadowBlur = 10;
    drawSpaced(ctx, `ROOM ${level.roman}`, 640, 136, 4.6, GOLD, 'center');
    ctx.font = `italic 400 42px ${FONTS.body}`; ctx.fillStyle = '#fff0d2';
    ctx.shadowBlur = 18; ctx.fillText(level.name, 640, 187);
    ctx.shadowBlur = 0;
    // Thin rules either side of the room numeral.
    ctx.strokeStyle = 'rgba(214,170,98,0.6)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(532, 132); ctx.lineTo(598, 132); ctx.moveTo(682, 132); ctx.lineTo(748, 132); ctx.stroke();
    ctx.restore();
  }

  // Contextual E prompt anchored to the world object.
  if (game.mode === 'playing' && game.prompt) {
    const p = game.prompt;
    ctx.save();
    ctx.font = `600 13px ${FONTS.body}`;
    const textW = ctx.measureText(p.text).width;
    const pw = textW + 58, ph = 32;
    const px = clamp(p.x - pw / 2, 16, VIEW.w - pw - 16);
    const py = clamp(p.y - 48, HUD_H + 22, VIEW.h - 80);
    ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 3;
    pathRoundRect(ctx, px, py, pw, ph, 16); ctx.fillStyle = 'rgba(5,13,23,0.93)'; ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = 'rgba(111,231,210,0.55)'; ctx.lineWidth = 1.1; ctx.stroke();
    pathRoundRect(ctx, px + 7, py + 5, 22, 22, 5); ctx.fillStyle = gradient(ctx, 0, py + 5, 0, py + 27, [[0, '#f7d794'], [1, '#c89554']]); ctx.fill();
    ctx.font = `700 12px ${FONTS.mono}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#1a130b'; ctx.fillText(p.key, px + 18, py + 16.8);
    ctx.font = `600 13px ${FONTS.body}`; ctx.textAlign = 'left'; ctx.fillStyle = '#f3ebd7'; ctx.fillText(p.text, px + 38, py + 16.8);
    // Little pointer.
    ctx.beginPath(); ctx.moveTo(p.x - 5, py + ph - 0.5); ctx.lineTo(p.x + 5, py + ph - 0.5); ctx.lineTo(p.x, py + ph + 5); ctx.closePath();
    ctx.fillStyle = 'rgba(5,13,23,0.93)'; ctx.fill();
    ctx.restore();
  }

  // Toasts drift down under the HUD.
  if (game.toasts.length) {
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let i = 0; i < game.toasts.length; i++) {
      const t = game.toasts[i];
      const fadeIn = clamp((t.maxLife - t.life) / 0.18, 0, 1);
      const fadeOut = clamp(t.life / 0.36, 0, 1);
      const alpha = Math.min(fadeIn, fadeOut);
      const accent = t.kind === 'good' ? '#f6cf82' : t.kind === 'teal' ? '#7fead9' : t.kind === 'danger' ? '#ff8376' : t.kind === 'warn' ? '#ffba72' : '#d9d6c7';
      ctx.globalAlpha = alpha;
      ctx.font = `600 13px ${FONTS.body}`;
      const tw = ctx.measureText(t.text).width + 46;
      const tx = 640 - tw / 2, ty = HUD_H + 16 + i * 35 - (1 - fadeIn) * 6;
      ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 9; ctx.shadowOffsetY = 2;
      pathRoundRect(ctx, tx, ty, tw, 30, 15); ctx.fillStyle = 'rgba(5,12,21,0.9)'; ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = accent + '66'; ctx.lineWidth = 1; ctx.stroke();
      ctx.beginPath(); ctx.arc(tx + 17, ty + 15, 3, 0, TAU); ctx.fillStyle = accent; ctx.fill();
      ctx.fillStyle = '#f3ead6'; ctx.textAlign = 'left'; ctx.fillText(t.text, tx + 29, ty + 15.8);
    }
    ctx.restore();
  }
}

// ---------------------------------------------------------------------------
// Result curtains
// ---------------------------------------------------------------------------
function drawPause(ctx, game, now) {
  ctx.save();
  ctx.fillStyle = 'rgba(2,6,12,0.72)'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const x = 308, y = 150, w = 664, h = 498;
  panel(ctx, x, y, w, h, 16, '#11203a', '#07101e', 'rgba(214,170,98,0.68)', 'rgba(111,231,210,0.06)');
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.font = `700 11px ${FONTS.mono}`; fillSpaced(ctx, 'INTERMISSION', 640, y + 54, 3.6, GOLD, 'center');
  ctx.font = `italic 400 44px ${FONTS.body}`; ctx.fillStyle = CREAM; ctx.fillText('The clock holds its breath.', 640, y + 112);
  ctx.strokeStyle = 'rgba(214,170,98,0.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(500, y + 136); ctx.lineTo(780, y + 136); ctx.stroke();
  ctx.save(); ctx.translate(640, y + 136); ctx.rotate(now * 0.18); drawGear(ctx, 0, 0, 7, 4.8, 10, 0); ctx.fillStyle = GOLD; ctx.fill(); ctx.beginPath(); ctx.arc(0, 0, 2, 0, TAU); ctx.fillStyle = '#0b1526'; ctx.fill(); ctx.restore();

  const level = game.level;
  // Three quiet stats.
  const stats = [
    ['ELAPSED', formatTime(game.time)],
    ['KEYS WOUND', `${game.keysCollected.length} / ${level.keys.length}`],
    ['ECHOES LEFT', String(game.echoes)],
  ];
  stats.forEach(([label, value], i) => {
    const cx = 458 + i * 182;
    ctx.font = `700 9px ${FONTS.mono}`; drawSpaced(ctx, label, cx, y + 190, 1.7, 'rgba(170,195,202,0.75)', 'center');
    ctx.font = `700 25px ${FONTS.mono}`; ctx.fillStyle = '#f5e4c3'; ctx.fillText(value, cx, y + 224);
  });
  ctx.font = `400 16px ${FONTS.body}`; ctx.fillStyle = 'rgba(197,213,217,0.86)';
  ctx.fillText('The wardens keep their rounds while you catch your breath.', 640, y + 278);
  ctx.font = `400 15px ${FONTS.body}`; ctx.fillStyle = 'rgba(197,213,217,0.74)';
  ctx.fillText('Use the pause to read a lantern’s sweep. Your escape is waiting.', 640, y + 304);

  for (const b of getButtons(game)) drawButton(ctx, b, game.ui.hover === b.id, now);
  ctx.font = `600 10px ${FONTS.mono}`; ctx.fillStyle = 'rgba(170,188,196,0.54)';
  drawSpaced(ctx, 'ESC / P  RESUME   ·   R  RESTART   ·   M  SOUND', 640, y + 460, 0.9, ctx.fillStyle, 'center');
  ctx.restore();
}

function easeOutBack(t) {
  const c1 = 1.70158, c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function drawVictory(ctx, game, now) {
  const r = game.result;
  if (!r) return;
  const age = clamp(game.resultAge, 0, 2);
  ctx.save();
  ctx.fillStyle = 'rgba(2,7,14,0.76)'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const warm = ctx.createRadialGradient(640, 250, 20, 640, 360, 520);
  warm.addColorStop(0, `rgba(246,196,116,${0.13 + Math.min(age, 1) * 0.05})`); warm.addColorStop(0.6, 'rgba(111,231,210,0.035)'); warm.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = warm; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const isFinal = !r.unlockedNext && game.levelIndex === LEVELS.length - 1;
  const x = 244, y = 100, w = 792, h = 600;
  const slide = (1 - Math.min(age / 0.35, 1)) * 14;
  ctx.translate(0, slide);
  panel(ctx, x, y, w, h, 16, '#13283a', '#08111f', 'rgba(244,203,124,0.77)', 'rgba(247,197,110,0.13)');
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.font = `700 11px ${FONTS.mono}`; fillSpaced(ctx, `ROOM ${game.level.roman}  ·  COMPLETE`, 640, y + 44, 3.1, GOLD, 'center');
  ctx.font = `italic 400 51px ${FONTS.body}`; ctx.fillStyle = '#fff2d8';
  ctx.shadowColor = 'rgba(246,201,122,0.28)'; ctx.shadowBlur = 18;
  ctx.fillText(isFinal ? 'Dawn finds the gears turning.' : 'The hour is kept.', 640, y + 106);
  ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0;
  ctx.font = `600 14px ${FONTS.body}`; ctx.fillStyle = 'rgba(201,218,217,0.84)';
  ctx.fillText(game.level.name, 640, y + 136);

  // Stars, popped in sequence according to the result.
  const starXs = [540, 640, 740];
  const keys = ['unseen', 'swift', 'stargazer'];
  for (let i = 0; i < 3; i++) {
    const earned = Boolean(r.stars[keys[i]]);
    const start = 0.22 + i * 0.24;
    const k = clamp((age - start) / 0.38, 0, 1);
    const sc = earned ? Math.max(0.001, easeOutBack(k)) : 1;
    const yy = y + 202;
    ctx.save(); ctx.translate(starXs[i], yy); ctx.scale(sc, sc);
    if (earned) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, 46);
      glow.addColorStop(0, 'rgba(255,217,143,0.42)'); glow.addColorStop(1, 'rgba(255,217,143,0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, 46, 0, TAU); ctx.fill(); ctx.restore();
    }
    drawStar(ctx, 0, 0, 29, 12.5, 5, -Math.PI / 2);
    if (earned) {
      const sg = ctx.createLinearGradient(0, -28, 0, 28); sg.addColorStop(0, '#fff5d2'); sg.addColorStop(0.48, '#f5ca74'); sg.addColorStop(1, '#c88f4a');
      ctx.fillStyle = sg; ctx.fill(); ctx.strokeStyle = '#fff0bd'; ctx.lineWidth = 1.4; ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(8,17,29,0.72)'; ctx.fill(); ctx.strokeStyle = 'rgba(214,170,98,0.27)'; ctx.lineWidth = 1.4; ctx.stroke();
    }
    ctx.restore();
  }
  // Criteria ledger.
  const rows = [
    ['unseen', 'UNSEEN', `no warden raised the alarm`],
    ['swift', 'SWIFT', `finished within par (${formatTime(r.parTime)})`],
    ['stargazer', 'STARGAZER', `all ${r.sealsTotal} star seals recovered`],
  ];
  rows.forEach(([key, title, desc], i) => {
    const yy = y + 268 + i * 27;
    const earned = Boolean(r.stars[key]);
    ctx.save();
    drawStar(ctx, 432, yy - 4, 5.6, 2.4, 5, -Math.PI / 2);
    if (earned) { ctx.fillStyle = '#f6cf82'; ctx.fill(); } else { ctx.strokeStyle = 'rgba(214,170,98,0.38)'; ctx.lineWidth = 1; ctx.stroke(); }
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.font = `700 10.5px ${FONTS.mono}`; ctx.fillStyle = earned ? '#f6e5c1' : 'rgba(170,186,196,0.5)';
    drawSpaced(ctx, title, 448, yy, 1.05, ctx.fillStyle);
    ctx.font = `400 15.5px ${FONTS.body}`; ctx.fillStyle = earned ? 'rgba(227,236,231,0.9)' : 'rgba(165,184,194,0.55)';
    ctx.fillText('— ' + desc, 552, yy);
    ctx.restore();
  });

  // Stat line.
  ctx.save();
  ctx.strokeStyle = 'rgba(214,170,98,0.24)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(350, y + 359); ctx.lineTo(930, y + 359); ctx.stroke();
  const stat = (cx, label, value, accent = '#f8e7c8') => {
    ctx.textAlign = 'center'; ctx.font = `700 9px ${FONTS.mono}`; ctx.fillStyle = 'rgba(170,194,201,0.75)';
    drawSpaced(ctx, label, cx, y + 386, 1.8, ctx.fillStyle, 'center');
    ctx.font = `700 23px ${FONTS.mono}`; ctx.fillStyle = accent; ctx.fillText(value, cx, y + 416);
  };
  stat(440, 'TIME', formatTime(r.time));
  stat(640, 'ALARMS RAISED', String(r.alarms), r.alarms === 0 ? '#8ff2df' : '#ffb08d');
  stat(840, 'STAR SEALS', `${r.sealsFound} / ${r.sealsTotal}`, r.sealsFound >= r.sealsTotal ? '#8ff2df' : '#f8e7c8');
  if (r.isNewBest) {
    ctx.font = `700 9px ${FONTS.mono}`; const badge = 'NEW BEST';
    const bw = 88;
    pathRoundRect(ctx, 440 - bw / 2, y + 427, bw, 19, 9.5); ctx.fillStyle = 'rgba(111,231,210,0.14)'; ctx.fill();
    ctx.strokeStyle = 'rgba(111,231,210,0.42)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = '#a5f8e9'; drawSpaced(ctx, badge, 440, y + 440, 1.1, ctx.fillStyle, 'center');
  }
  ctx.restore();

  // A closing epigraph for the final room; when every room has a record, it becomes the museum's ledger.
  if (isFinal) {
    const restored = Boolean(r.museumRestored);
    const line = restored
      ? `Museum restored — ${r.totalStars} of ${r.totalPossible} stars. The city’s clocks remember their time.`
      : 'The Master Orrery turns. Somewhere above, the city’s clocks remember their time.';
    let epigraphSize = 16;
    ctx.textAlign = 'center';
    do {
      ctx.font = `italic 400 ${epigraphSize}px ${FONTS.body}`;
      if (ctx.measureText(line).width <= 700) break;
      epigraphSize -= 0.5;
    } while (epigraphSize > 11);
    ctx.fillStyle = restored ? 'rgba(250,224,167,0.9)' : 'rgba(233,215,177,0.83)';
    ctx.fillText(line, 640, y + 485);
  }

  for (const b of getButtons(game)) drawButton(ctx, b, game.ui.hover === b.id, now);
  ctx.font = `600 9.5px ${FONTS.mono}`; ctx.fillStyle = 'rgba(170,188,196,0.5)';
  drawSpaced(ctx, 'ENTER  CONTINUE   ·   R  RUN AGAIN   ·   M  SOUND', 640, y + 588, 0.85, ctx.fillStyle, 'center');
  ctx.restore();
}

function drawCaught(ctx, game, now) {
  const age = clamp(game.resultAge, 0, 1.5);
  ctx.save();
  const scrim = ctx.createRadialGradient(640, 380, 80, 640, 380, 650);
  scrim.addColorStop(0, 'rgba(60,12,20,0.62)'); scrim.addColorStop(0.4, 'rgba(14,7,15,0.8)'); scrim.addColorStop(1, 'rgba(3,4,9,0.88)');
  ctx.fillStyle = scrim; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // Trembling crimson vignette.
  const tremble = Math.sin(now * 17) * 0.015;
  ctx.strokeStyle = `rgba(255,105,92,${0.22 + tremble})`; ctx.lineWidth = 34; ctx.strokeRect(0, 0, VIEW.w, VIEW.h);
  const x = 300, y = 160, w = 680, h = 480;
  const slide = (1 - Math.min(age / 0.3, 1)) * 17;
  ctx.translate(0, slide);
  panel(ctx, x, y, w, h, 16, '#261521', '#0e0c17', 'rgba(255,118,105,0.62)', 'rgba(255,100,84,0.1)');
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.font = `700 11px ${FONTS.mono}`; fillSpaced(ctx, 'THE WATCH HAS CAUGHT YOU', 640, y + 54, 3.2, '#ff9d8f', 'center');
  // A broken lantern glyph.
  ctx.save(); ctx.translate(640, y + 100);
  ctx.beginPath(); ctx.arc(0, 0, 21, 0, TAU); ctx.fillStyle = 'rgba(255,107,93,0.12)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,139,123,0.68)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.font = `700 21px ${FONTS.body}`; ctx.fillStyle = '#ffc0b6'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('!', 0, 1); ctx.restore();
  ctx.font = `600 53px ${FONTS.body}`; ctx.fillStyle = '#ffe4d1'; ctx.shadowColor = 'rgba(255,92,80,0.36)'; ctx.shadowBlur = 18; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.fillText('Taken by the Watch', 640, y + 175); ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0;
  drawParagraph(ctx, `${game.caughtBy} closes a brass hand around your cloak. The museum keeps you until morning, and the Orrery sleeps on.`, 376, y + 216, 528, 26, `400 17px ${FONTS.body}`, 'rgba(225,217,209,0.88)');
  ctx.save(); ctx.font = `400 17px ${FONTS.body}`; ctx.fillStyle = 'rgba(225,217,209,0.88)';
  // Re-centre wrapped line manually for a balanced ragged edge.
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,141,124,0.23)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(444, y + 298); ctx.lineTo(836, y + 298); ctx.stroke();
  ctx.font = `700 9px ${FONTS.mono}`; ctx.fillStyle = 'rgba(255,185,171,0.7)';
  drawSpaced(ctx, 'TIME SURVIVED', 506, y + 326, 1.5, ctx.fillStyle, 'center');
  drawSpaced(ctx, 'KEYS RECOVERED', 642, y + 326, 1.5, ctx.fillStyle, 'center');
  drawSpaced(ctx, 'ECHOES LEFT', 778, y + 326, 1.5, ctx.fillStyle, 'center');
  ctx.font = `700 23px ${FONTS.mono}`; ctx.fillStyle = '#fbe4d4';
  ctx.fillText(formatTime(game.time), 506, y + 355); ctx.fillText(`${game.keysCollected.length} / ${game.level.keys.length}`, 642, y + 355); ctx.fillText(String(game.echoes), 778, y + 355);
  for (const b of getButtons(game)) drawButton(ctx, b, game.ui.hover === b.id, now);
  ctx.font = `600 9.5px ${FONTS.mono}`; ctx.fillStyle = 'rgba(204,172,162,0.52)';
  drawSpaced(ctx, 'R  RETRY   ·   ESC  WITHDRAW   ·   HOLD SHIFT ONLY WHEN THE PATH IS CLEAR', 640, y + 459, 0.78, ctx.fillStyle, 'center');
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Top-level interface painter
// ---------------------------------------------------------------------------
export function drawInterface(ctx, game, now) {
  if (game.mode === 'title') { drawTitle(ctx, game, now); return; }
  drawHud(ctx, game, now);
  if (game.ui.help) { drawHelp(ctx, game, now); return; }
  if (game.mode === 'paused') drawPause(ctx, game, now);
  else if (game.mode === 'caught') drawCaught(ctx, game, now);
  else if (game.mode === 'victory') drawVictory(ctx, game, now);
}
