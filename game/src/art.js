// Procedural brushwork for THE QUIET ORRERY. Nothing is loaded: every clock, gear, moth,
// drape, rug and tile is drawn here with Canvas 2D vector paths. The static layer is cached
// once per room; the dynamic renderer adds light, motion and living characters on top.
import { FONTS, VIEW } from './config.js';
import { seededRandom, TAU } from './utils.js';

export function pathRoundRect(ctx, x, y, w, h, r) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export function drawStar(ctx, x, y, outer, inner = outer * 0.42, points = 4, rotation = -Math.PI / 2) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = rotation + (i * Math.PI) / points;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

export function drawGear(ctx, x, y, outer, inner, teeth = 8, rotation = 0) {
  ctx.beginPath();
  for (let i = 0; i < teeth; i++) {
    const a = rotation + (i / teeth) * TAU;
    const step = TAU / teeth;
    const pts = [
      [inner, a - step * 0.27],
      [outer, a - step * 0.2],
      [outer, a + step * 0.2],
      [inner, a + step * 0.27],
    ];
    for (let j = 0; j < pts.length; j++) {
      const [r, ang] = pts[j];
      const px = x + Math.cos(ang) * r;
      const py = y + Math.sin(ang) * r;
      if (i === 0 && j === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
  }
  ctx.closePath();
}

export function drawSpaced(ctx, text, x, y, spacing = 2, color = null, align = 'left') {
  ctx.save();
  ctx.textAlign = 'left';
  if (color) ctx.fillStyle = color;
  let total = 0;
  for (const ch of text) total += ctx.measureText(ch).width + spacing;
  total -= spacing;
  let start = x;
  if (align === 'center') start = x - total / 2;
  else if (align === 'right') start = x - total;
  let cursor = start;
  for (const ch of text) {
    ctx.fillText(ch, cursor, y);
    cursor += ctx.measureText(ch).width + spacing;
  }
  ctx.restore();
  return total;
}

// ---------------------------------------------------------------------------
// Exhibit emblems (brass line-work on glass)
// ---------------------------------------------------------------------------
export function drawExhibit(ctx, type, cx, cy, s = 1, brass = '#f0cb85', accent = '#74ead5') {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const stroke = (w = 1.8, color = brass) => {
    ctx.lineWidth = w / s;
    ctx.strokeStyle = color;
  };
  const glow = accent;
  switch (type) {
    case 'clocks': {
      const watch = (x, y, r) => {
        ctx.beginPath(); ctx.arc(x, y, r + 2.8, 0, TAU); stroke(1.7); ctx.stroke();
        ctx.fillStyle = 'rgba(7,15,25,0.75)'; ctx.fill();
        ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); stroke(1.1, 'rgba(240,203,133,0.75)'); ctx.stroke();
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * TAU;
          ctx.beginPath();
          ctx.moveTo(x + Math.cos(a) * (r - 2.5), y + Math.sin(a) * (r - 2.5));
          ctx.lineTo(x + Math.cos(a) * (r - 0.8), y + Math.sin(a) * (r - 0.8));
          stroke(0.8, 'rgba(240,203,133,0.65)'); ctx.stroke();
        }
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + r * 0.42, y - r * 0.5); stroke(1.6, accent); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - r * 0.58, y + r * 0.18); stroke(1.3); ctx.stroke();
        ctx.beginPath(); ctx.arc(x, y, 1.6, 0, TAU); ctx.fillStyle = brass; ctx.fill();
        ctx.beginPath(); ctx.arc(x, y - r - 4.2, 2, 0, TAU); stroke(1.2); ctx.stroke();
      };
      watch(-15, 1, 8.5); watch(15, 1, 8.5); watch(0, 3, 11.5);
      break;
    }
    case 'orrery': {
      ctx.save();
      ctx.rotate(-0.24);
      ctx.beginPath(); ctx.ellipse(0, 0, 36, 12.5, 0, 0, TAU); stroke(1.5, 'rgba(240,203,133,0.75)'); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, 0, 25, 23, 0, 0, TAU); stroke(1.2, 'rgba(116,234,213,0.58)'); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, 0, 38, 8, 0, 0, TAU); stroke(0.9, 'rgba(240,203,133,0.35)'); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 5.2, 0, TAU); ctx.fillStyle = brass; ctx.fill();
      ctx.beginPath(); ctx.arc(0, 0, 8.5, 0, TAU); stroke(1.2, accent); ctx.stroke();
      const planets = [[-36, 0, 2.8, accent], [24.5, 7, 3.4, brass], [6, -22.5, 2.4, '#ffffff'], [33, -11, 2, accent]];
      for (const [x, y, r, c] of planets) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = c; ctx.fill(); }
      ctx.restore();
      break;
    }
    case 'armillary': {
      const halo = ctx.createRadialGradient(-5, -6, 2, 0, 0, 26);
      halo.addColorStop(0, 'rgba(116,234,213,0.38)'); halo.addColorStop(1, 'rgba(11,30,40,0.05)');
      ctx.beginPath(); ctx.arc(0, 0, 24, 0, TAU); ctx.fillStyle = halo; ctx.fill();
      ctx.beginPath(); ctx.arc(0, 0, 24, 0, TAU); stroke(1.2, 'rgba(116,234,213,0.6)'); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, 0, 33, 34, 0, 0, TAU); stroke(2.1); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, 0, 33, 11, -0.45, 0, TAU); stroke(1.8); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, 0, 13, 33, 0.38, 0, TAU); stroke(1.7, 'rgba(240,203,133,0.9)'); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, 0, 29, 7, 0.42, 0, TAU); stroke(1.3, accent); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 6.5, 0, TAU); ctx.fillStyle = '#eac078'; ctx.fill();
      ctx.beginPath(); ctx.arc(0, 0, 2.6, 0, TAU); ctx.fillStyle = '#6f4e2c'; ctx.fill();
      // Axis rod and finial.
      ctx.beginPath(); ctx.moveTo(0, -41); ctx.lineTo(0, 41); stroke(1.3, 'rgba(240,203,133,0.8)'); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -42, 2.8, 0, TAU); ctx.fillStyle = accent; ctx.fill();
      for (const a of [0.45, 2.1, 3.7, 5.1]) {
        ctx.beginPath(); ctx.arc(Math.cos(a) * 33, Math.sin(a) * 33, 1.7, 0, TAU); ctx.fillStyle = '#fff1c5'; ctx.fill();
      }
      break;
    }
    case 'hourglass': {
      ctx.save();
      ctx.rotate(-0.12);
      ctx.beginPath(); ctx.roundRect(-19, -24, 38, 48, 4); stroke(2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-13, -18); ctx.lineTo(13, -18); ctx.lineTo(2, 0); ctx.lineTo(13, 18); ctx.lineTo(-13, 18); ctx.lineTo(-2, 0); ctx.closePath(); stroke(1.5, accent); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-10, -16); ctx.lineTo(10, -16); ctx.lineTo(1, -2); ctx.lineTo(-1, -2); ctx.closePath(); ctx.fillStyle = 'rgba(240,203,133,0.8)'; ctx.fill();
      ctx.beginPath(); ctx.moveTo(-9, 15); ctx.lineTo(9, 15); ctx.lineTo(3, 8); ctx.lineTo(-3, 8); ctx.closePath(); ctx.fillStyle = 'rgba(240,203,133,0.6)'; ctx.fill();
      ctx.beginPath(); ctx.moveTo(0, -1); ctx.lineTo(0, 8); stroke(1, brass); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-22, -25); ctx.lineTo(22, -25); ctx.moveTo(-22, 25); ctx.lineTo(22, 25); stroke(2.4); ctx.stroke();
      ctx.restore();
      break;
    }
    case 'moths': {
      const wing = (sign) => {
        ctx.beginPath();
        ctx.moveTo(0, -2);
        ctx.bezierCurveTo(sign * 10, -30, sign * 37, -34, sign * 35, -10);
        ctx.bezierCurveTo(sign * 34, 2, sign * 21, 6, sign * 6, 3);
        ctx.bezierCurveTo(sign * 30, 10, sign * 28, 27, sign * 15, 24);
        ctx.bezierCurveTo(sign * 6, 21, sign * 2, 11, 0, 7);
        ctx.closePath();
        ctx.fillStyle = 'rgba(214,170,98,0.15)'; ctx.fill();
        stroke(1.8); ctx.stroke();
        ctx.beginPath(); ctx.arc(sign * 22, -13, 4.2, 0, TAU); stroke(1.2, accent); ctx.stroke();
        ctx.beginPath(); ctx.arc(sign * 15, 12, 2.8, 0, TAU); ctx.fillStyle = accent; ctx.fill();
      };
      wing(-1); wing(1);
      ctx.beginPath(); ctx.ellipse(0, -2, 3.8, 15, 0, 0, TAU); ctx.fillStyle = '#e9c17a'; ctx.fill();
      ctx.beginPath(); ctx.arc(0, -18, 4, 0, TAU); ctx.fillStyle = '#f4d69c'; ctx.fill();
      ctx.beginPath(); ctx.moveTo(-1, -21); ctx.quadraticCurveTo(-10, -34, -16, -29); ctx.moveTo(1, -21); ctx.quadraticCurveTo(10, -34, 16, -29); stroke(1.4); ctx.stroke();
      ctx.beginPath(); ctx.arc(-16, -29, 1.8, 0, TAU); ctx.arc(16, -29, 1.8, 0, TAU); ctx.fillStyle = accent; ctx.fill();
      break;
    }
    case 'globe': {
      const body = ctx.createRadialGradient(-8, -9, 2, 0, 0, 30);
      body.addColorStop(0, 'rgba(94,183,188,0.65)'); body.addColorStop(1, 'rgba(13,36,53,0.9)');
      ctx.beginPath(); ctx.arc(0, -2, 26, 0, TAU); ctx.fillStyle = body; ctx.fill(); stroke(2.1); ctx.stroke();
      for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.ellipse(0, -2, (26 * i) / 4, 26, 0, 0, TAU); stroke(1, 'rgba(240,203,133,0.55)'); ctx.stroke(); }
      for (const dy of [-14, -2, 10]) { const rx = Math.sqrt(26 * 26 - dy * dy); ctx.beginPath(); ctx.ellipse(0, -2 + dy, rx, rx * 0.24, 0, 0, TAU); stroke(0.9, 'rgba(240,203,133,0.45)'); ctx.stroke(); }
      for (const [x, y, r] of [[-10, -12, 1.8], [8, 2, 1.5], [12, -15, 1.2], [-4, 12, 1.6]]) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = '#fff2c8'; ctx.fill(); }
      ctx.beginPath(); ctx.arc(26, 2, 2.3, 0, TAU); ctx.fillStyle = accent; ctx.fill();
      ctx.beginPath(); ctx.moveTo(-18, 23); ctx.quadraticCurveTo(0, 37, 18, 23); stroke(2.2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 24); ctx.lineTo(0, 34); stroke(2); ctx.stroke();
      break;
    }
    case 'astrolabe': {
      ctx.beginPath(); ctx.arc(0, 0, 36, 0, TAU); stroke(2.2); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 30, 0, TAU); stroke(1.2, 'rgba(240,203,133,0.65)'); ctx.stroke();
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * TAU, r1 = i % 2 === 0 ? 31.5 : 33.5;
        ctx.beginPath(); ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1); ctx.lineTo(Math.cos(a) * 35.5, Math.sin(a) * 35.5); stroke(1.1); ctx.stroke();
      }
      ctx.beginPath(); ctx.arc(-7, 0, 15, 0, TAU); stroke(1.3, accent); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-17, 14); ctx.lineTo(20, -17); stroke(2.3); ctx.stroke();
      ctx.beginPath(); ctx.arc(20, -17, 3.5, 0, TAU); ctx.fillStyle = accent; ctx.fill();
      ctx.beginPath(); ctx.arc(0, 0, 3, 0, TAU); ctx.fillStyle = '#f4d28e'; ctx.fill();
      break;
    }
    case 'musicbox': {
      ctx.beginPath(); ctx.roundRect(-34, -20, 68, 38, 6); stroke(2); ctx.stroke();
      ctx.beginPath(); ctx.arc(-15, -2, 9, 0, TAU); ctx.fillStyle = 'rgba(240,203,133,0.35)'; ctx.fill(); stroke(1.6); ctx.stroke();
      ctx.beginPath(); ctx.arc(-15, -2, 4.2, 0, TAU); ctx.fillStyle = accent; ctx.fill();
      for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.moveTo(3 + i * 3.5, -12 + (i % 3) * 2); ctx.lineTo(3 + i * 3.5, 12); stroke(1.2, 'rgba(116,234,213,0.8)'); ctx.stroke(); }
      ctx.beginPath(); ctx.arc(-15, 0, 19, 0.15, Math.PI - 0.15); stroke(1, 'rgba(240,203,133,0.4)'); ctx.stroke();
      break;
    }
    case 'pendulum': {
      // Long-case clock under glass: an arched hood, a small dial and a swinging gilt bob.
      ctx.beginPath();
      ctx.moveTo(-13, -25); ctx.lineTo(-13, 25); ctx.quadraticCurveTo(0, 29, 13, 25); ctx.lineTo(13, -25);
      ctx.quadraticCurveTo(0, -31, -13, -25); ctx.closePath();
      ctx.fillStyle = 'rgba(11,30,42,0.72)'; ctx.fill(); stroke(1.8); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -9, 8.7, 0, TAU); ctx.fillStyle = 'rgba(8,18,29,0.85)'; ctx.fill(); stroke(1.2, accent); ctx.stroke();
      for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 6.4, -9 + Math.sin(a) * 6.4); ctx.lineTo(Math.cos(a) * 8, -9 + Math.sin(a) * 8); stroke(0.8, 'rgba(240,203,133,0.75)'); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(4, -14); ctx.moveTo(0, -9); ctx.lineTo(-3.4, -5.5); stroke(1.35); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 1); ctx.lineTo(0, 19); stroke(1.15, 'rgba(240,203,133,0.72)'); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 19, 5.3, 0, TAU); ctx.fillStyle = 'rgba(240,203,133,0.88)'; ctx.fill();
      ctx.beginPath(); ctx.arc(-1.6, 17.3, 1.7, 0, TAU); ctx.fillStyle = '#fff6d6'; ctx.fill();
      ctx.beginPath(); ctx.moveTo(-11, -24); ctx.quadraticCurveTo(0, -28, 11, -24); ctx.moveTo(-11, 25); ctx.quadraticCurveTo(0, 28.5, 11, 25); stroke(2); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -29, 2.4, 0, TAU); ctx.fillStyle = accent; ctx.fill();
      break;
    }
    case 'telescope': {
      ctx.save(); ctx.rotate(-0.46);
      ctx.beginPath(); ctx.roundRect(-35, -6.5, 60, 13, 5); ctx.fillStyle = 'rgba(214,170,98,0.22)'; ctx.fill(); stroke(2); ctx.stroke();
      ctx.beginPath(); ctx.roundRect(19, -10, 15, 20, 3); ctx.fillStyle = 'rgba(116,234,213,0.22)'; ctx.fill(); stroke(2); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(33, 0, 3.6, 9.4, 0, 0, TAU); ctx.fillStyle = accent; ctx.globalAlpha = 0.72; ctx.fill(); ctx.globalAlpha = 1; stroke(1.4); ctx.stroke();
      ctx.beginPath(); ctx.roundRect(-39, -4.5, 8, 9, 2); ctx.fillStyle = brass; ctx.fill();
      for (const xx of [-19, -4, 10]) { ctx.beginPath(); ctx.moveTo(xx, -6); ctx.lineTo(xx, 6); stroke(1.2, 'rgba(240,203,133,0.66)'); ctx.stroke(); }
      ctx.restore();
      ctx.beginPath(); ctx.moveTo(-2, 10); ctx.lineTo(-12, 27); ctx.moveTo(1, 11); ctx.lineTo(9, 27); ctx.moveTo(0, 11); ctx.lineTo(0, 28); stroke(1.7); ctx.stroke();
      drawStar(ctx, 22, -23, 5.2, 1.6, 4, 0); ctx.fillStyle = '#fff0c2'; ctx.fill();
      drawStar(ctx, 33, -16, 2.6, 0.9, 4, 0.3); ctx.fillStyle = accent; ctx.fill();
      break;
    }
    case 'comet': {
      // Frozen comet: a bright nucleus with a fan of ribbon tails.
      for (const [i, col, w] of [[0, accent, 1.7], [1, 'rgba(240,203,133,0.88)', 1.5], [2, 'rgba(240,203,133,0.52)', 1.2]]) {
        ctx.beginPath(); ctx.moveTo(-4, 7);
        ctx.bezierCurveTo(4 + i * 3, 8, 21 + i * 3, 12 - i * 11, 31 + i * 3, -28 + i * 8);
        stroke(w, col); ctx.stroke();
      }
      ctx.beginPath(); ctx.arc(-10, 11, 8.5, 0, TAU); ctx.fillStyle = 'rgba(255,228,160,0.9)'; ctx.fill();
      ctx.beginPath(); ctx.arc(-12.5, 8.5, 3.2, 0, TAU); ctx.fillStyle = '#fffbe8'; ctx.fill();
      ctx.beginPath(); ctx.arc(-10, 11, 12, 0, TAU); stroke(1.1, accent); ctx.stroke();
      for (const [x, y, r] of [[21, -16, 1.8], [-24, -10, 2.2], [10, 24, 1.5], [-25, 21, 1.4]]) { drawStar(ctx, x, y, r * 2.1, r * 0.8, 4, 0.25); ctx.fillStyle = '#ffeab6'; ctx.fill(); }
      break;
    }
    case 'crown': {
      // A clockwork crown: five gilt points over a jewelled band.
      ctx.beginPath();
      ctx.moveTo(-23, 12); ctx.lineTo(-26, -11); ctx.lineTo(-12, 1); ctx.lineTo(0, -20); ctx.lineTo(12, 1); ctx.lineTo(26, -11); ctx.lineTo(23, 12); ctx.closePath();
      ctx.fillStyle = 'rgba(214,170,98,0.22)'; ctx.fill(); stroke(2.1); ctx.stroke();
      ctx.beginPath(); ctx.roundRect(-25, 12, 50, 10, 3); ctx.fillStyle = 'rgba(214,170,98,0.38)'; ctx.fill(); stroke(1.8); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-23, 17); ctx.lineTo(23, 17); stroke(1, 'rgba(240,203,133,0.55)'); ctx.stroke();
      for (const [x, y, c] of [[-25, -12, accent], [0, -21, '#fff3c9'], [25, -12, accent], [-14, 17, '#f3c578'], [0, 17, accent], [14, 17, '#f3c578']]) {
        ctx.beginPath(); ctx.arc(x, y, x === 0 && y === -21 ? 3.4 : 2.4, 0, TAU); ctx.fillStyle = c; ctx.fill(); ctx.strokeStyle = '#102330'; ctx.lineWidth = 0.8; ctx.stroke();
      }
      drawGear(ctx, 0, 5, 5.2, 3.7, 8, 0); ctx.fillStyle = '#f4d494'; ctx.fill();
      break;
    }
    default: {
      drawGear(ctx, 0, 0, 24, 17, 10, 0.2); ctx.fillStyle = 'rgba(240,203,133,0.25)'; ctx.fill(); stroke(2); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 7, 0, TAU); stroke(1.8, accent); ctx.stroke();
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Floor, rugs, room architecture
// ---------------------------------------------------------------------------
function drawRug(ctx, rug) {
  const { x, y, w, h, fill, border, accent, motif } = rug;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 5;
  pathRoundRect(ctx, x, y, w, h, 5); ctx.fillStyle = fill; ctx.fill();
  ctx.restore();
  ctx.save();
  pathRoundRect(ctx, x, y, w, h, 5); ctx.clip();
  const grad = ctx.createLinearGradient(x, y, x + w, y + h);
  grad.addColorStop(0, 'rgba(255,255,255,0.09)'); grad.addColorStop(0.45, 'rgba(255,255,255,0)'); grad.addColorStop(1, 'rgba(0,0,0,0.24)');
  ctx.fillStyle = grad; ctx.fillRect(x, y, w, h);
  // Woven horizontal threads.
  ctx.strokeStyle = 'rgba(255,255,255,0.028)'; ctx.lineWidth = 1;
  for (let yy = y + 5; yy < y + h; yy += 6) { ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x + w, yy); ctx.stroke(); }
  ctx.strokeStyle = border; ctx.lineWidth = 2; ctx.globalAlpha = 0.85;
  ctx.strokeRect(x + 6.5, y + 6.5, w - 13, h - 13);
  ctx.lineWidth = 1; ctx.globalAlpha = 0.55;
  ctx.strokeRect(x + 12.5, y + 12.5, w - 25, h - 25);
  ctx.strokeStyle = accent; ctx.lineWidth = 1.1; ctx.globalAlpha = 0.48;
  ctx.strokeRect(x + 17.5, y + 17.5, w - 35, h - 35);
  ctx.globalAlpha = 1;
  const cx = x + w / 2, cy = y + h / 2;
  if (motif === 'orrery') {
    ctx.strokeStyle = 'rgba(214,170,98,0.28)';
    for (const r of [32, 58, 86]) { ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.lineWidth = r === 58 ? 1.6 : 1; ctx.stroke(); }
    ctx.save(); ctx.translate(cx, cy);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU, r1 = 34, r2 = i % 2 === 0 ? 104 : 82;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1); ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2); ctx.strokeStyle = 'rgba(214,170,98,0.2)'; ctx.lineWidth = 1; ctx.stroke();
      if (i % 4 === 2) { drawStar(ctx, Math.cos(a) * 124, Math.sin(a) * 124, 5, 2, 4, a + Math.PI / 4); ctx.fillStyle = 'rgba(214,170,98,0.38)'; ctx.fill(); }
    }
    ctx.rotate(0.3); ctx.beginPath(); ctx.ellipse(0, 0, 152, 64, 0, 0, TAU); ctx.strokeStyle = 'rgba(111,231,210,0.18)'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.restore();
    for (const [dx, dy] of [[0, 0], [0, -116], [0, 118], [-92, 0], [94, 0]]) { drawStar(ctx, cx + dx, cy + dy, 7, 3, 4, Math.PI / 4); ctx.fillStyle = 'rgba(214,170,98,0.4)'; ctx.fill(); }
  } else if (motif === 'diamonds') {
    ctx.strokeStyle = 'rgba(214,170,98,0.33)'; ctx.lineWidth = 1.2;
    for (let i = 0; i < 6; i++) {
      const yy = y + 34 + i * ((h - 68) / 5);
      ctx.save(); ctx.translate(cx, yy); ctx.rotate(Math.PI / 4); ctx.strokeRect(-11, -11, 22, 22); ctx.restore();
    }
    ctx.beginPath(); ctx.moveTo(cx, y + 18); ctx.lineTo(cx, y + h - 18); ctx.strokeStyle = 'rgba(111,231,210,0.16)'; ctx.stroke();
  } else if (motif === 'stars') {
    const rng = seededRandom(773 + w);
    for (let i = 0; i < 20; i++) {
      const px = x + 22 + rng() * (w - 44), py = y + 24 + rng() * (h - 48);
      drawStar(ctx, px, py, 1.4 + rng() * 2.8, 0.8, 4, rng() * TAU); ctx.fillStyle = `rgba(240,221,180,${0.16 + rng() * 0.25})`; ctx.fill();
    }
    ctx.beginPath(); ctx.moveTo(cx, y + 26); ctx.quadraticCurveTo(cx + 24, cy, cx, y + h - 26); ctx.strokeStyle = 'rgba(111,231,210,0.18)'; ctx.lineWidth = 1.2; ctx.stroke();
  }
  ctx.restore();
  // Fringe at both short ends.
  ctx.save();
  ctx.strokeStyle = border; ctx.globalAlpha = 0.5; ctx.lineWidth = 1;
  const horizontal = w >= h;
  if (horizontal) {
    for (let xx = x + 8; xx < x + w - 4; xx += 6) {
      ctx.beginPath(); ctx.moveTo(xx, y); ctx.lineTo(xx, y - 4); ctx.moveTo(xx, y + h); ctx.lineTo(xx, y + h + 4); ctx.stroke();
    }
  } else {
    for (let yy = y + 8; yy < y + h - 4; yy += 6) {
      ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x - 4, yy); ctx.moveTo(x + w, yy); ctx.lineTo(x + w + 4, yy); ctx.stroke();
    }
  }
  ctx.restore();
}

function drawHide(ctx, hide) {
  const { x, y, w, h } = hide;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 5;
  pathRoundRect(ctx, x, y, w, h, 9); ctx.fillStyle = '#0b1622'; ctx.fill();
  ctx.restore();
  ctx.save();
  pathRoundRect(ctx, x, y, w, h, 9); ctx.clip();
  // Curtain folds: alternating velvet bands widening toward the hem.
  const fold = ctx.createLinearGradient(x, y, x + w, y + h);
  fold.addColorStop(0, '#1e6f79'); fold.addColorStop(0.46, '#11505d'); fold.addColorStop(1, '#0a2d3b');
  ctx.fillStyle = fold; ctx.fillRect(x, y, w, h);
  const folds = Math.max(5, Math.round(w / 11));
  for (let i = 0; i < folds; i++) {
    const fx = x + ((i + 0.5) / folds) * w;
    ctx.beginPath(); ctx.moveTo(fx, y); ctx.quadraticCurveTo(fx + (i % 2 ? 5 : -5), y + h / 2, fx, y + h);
    ctx.strokeStyle = i % 2 ? 'rgba(0,15,25,0.34)' : 'rgba(170,246,233,0.14)'; ctx.lineWidth = 2.4; ctx.stroke();
  }
  // Central dark opening; draws read as a place a small person could vanish into.
  const opening = ctx.createLinearGradient(x + w * 0.3, 0, x + w * 0.7, 0);
  opening.addColorStop(0, 'rgba(3,9,17,0)'); opening.addColorStop(0.5, 'rgba(3,9,17,0.72)'); opening.addColorStop(1, 'rgba(3,9,17,0)');
  ctx.fillStyle = opening; ctx.fillRect(x + w * 0.28, y + 10, w * 0.44, h - 10);
  // Pleated pelmet along the top.
  const pelmet = ctx.createLinearGradient(0, y, 0, y + 15);
  pelmet.addColorStop(0, '#32a3a3'); pelmet.addColorStop(1, '#15525f');
  ctx.fillStyle = pelmet; ctx.fillRect(x + 1, y + 1, w - 2, 13);
  ctx.beginPath();
  ctx.moveTo(x, y + 14);
  for (let i = 0; i < folds; i++) {
    const x1 = x + ((i + 0.5) / folds) * w;
    const x2 = x + ((i + 1) / folds) * w;
    ctx.quadraticCurveTo(x1, y + 25 + (i % 2) * 3, x2, y + 14);
  }
  ctx.lineTo(x + w, y + 8); ctx.lineTo(x, y + 8); ctx.closePath(); ctx.fillStyle = pelmet; ctx.fill();
  // Gold braid and tassels.
  ctx.strokeStyle = 'rgba(224,183,112,0.8)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(x + 2, y + 15); ctx.lineTo(x + w - 2, y + 15); ctx.stroke();
  for (const tx of [x + 9, x + w - 9]) {
    ctx.beginPath(); ctx.moveTo(tx, y + 15); ctx.lineTo(tx, y + 25); ctx.strokeStyle = '#e3b86d'; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(tx, y + 28, 2.6, 4.2, 0, 0, TAU); ctx.fillStyle = '#e3b86d'; ctx.fill();
  }
  ctx.restore();
  pathRoundRect(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 9);
  ctx.strokeStyle = 'rgba(208,166,100,0.78)'; ctx.lineWidth = 1.6; ctx.stroke();
  // Small brass crescent badge: the game's shorthand for a hiding nook.
  ctx.save();
  ctx.translate(x + w - 10, y + h - 10);
  ctx.beginPath(); ctx.arc(0, 0, 8.2, 0, TAU); ctx.fillStyle = 'rgba(5,12,22,0.9)'; ctx.fill();
  ctx.strokeStyle = '#e0b770'; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, 4.6, 0.55, TAU - 0.15); ctx.strokeStyle = '#f6dca6'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.restore();
}

function drawObstacle(ctx, o) {
  const { x, y, w, h } = o;
  if (o.style === 'wall') {
    ctx.save();
    pathRoundRect(ctx, x + 4, y + 6, w, h, 8); ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fill();
    const grad = ctx.createLinearGradient(x, y, x + w, y + h);
    grad.addColorStop(0, '#2b3d56'); grad.addColorStop(0.52, '#182739'); grad.addColorStop(1, '#0d1726');
    pathRoundRect(ctx, x, y, w, h, 8); ctx.fillStyle = grad; ctx.fill();
    ctx.strokeStyle = '#c29a5f'; ctx.lineWidth = 1.8; ctx.stroke();
    pathRoundRect(ctx, x + 5, y + 5, w - 10, h - 10, 5); ctx.strokeStyle = 'rgba(214,170,98,0.36)'; ctx.lineWidth = 1; ctx.stroke();
    const cx = x + w / 2, cy = y + h / 2;
    ctx.strokeStyle = 'rgba(240,203,133,0.62)'; ctx.lineWidth = 1.3;
    if (h > w) {
      for (let yy = y + 16; yy < y + h - 10; yy += 16) {
        ctx.beginPath(); ctx.moveTo(cx - 9, yy + 6); ctx.lineTo(cx, yy - 3); ctx.lineTo(cx + 9, yy + 6); ctx.stroke();
      }
      ctx.beginPath(); ctx.arc(cx, cy, 7, 0, TAU); ctx.fillStyle = 'rgba(7,15,25,0.8)'; ctx.fill(); ctx.strokeStyle = '#6fe7d2'; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + 4, cy - 4); ctx.strokeStyle = '#f4e8d0'; ctx.lineWidth = 1; ctx.stroke();
    } else {
      for (let xx = x + 16; xx < x + w - 10; xx += 16) { ctx.beginPath(); ctx.moveTo(xx + 6, cy - 7); ctx.lineTo(xx - 3, cy); ctx.lineTo(xx + 6, cy + 7); ctx.stroke(); }
    }
    ctx.restore();
    return;
  }
  if (o.style === 'plinth') {
    ctx.save();
    pathRoundRect(ctx, x + 5, y + 8, w, h, 13); ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fill();
    const base = ctx.createLinearGradient(x, y, x, y + h);
    base.addColorStop(0, '#34516a'); base.addColorStop(0.16, '#1d3045'); base.addColorStop(1, '#0c1725');
    pathRoundRect(ctx, x, y, w, h, 13); ctx.fillStyle = base; ctx.fill();
    ctx.strokeStyle = '#c9a164'; ctx.lineWidth = 2; ctx.stroke();
    pathRoundRect(ctx, x + 7, y + 7, w - 14, h - 14, 9);
    const top = ctx.createRadialGradient(x + w * 0.42, y + h * 0.35, 4, x + w / 2, y + h / 2, Math.max(w, h) * 0.62);
    top.addColorStop(0, '#253f56'); top.addColorStop(1, '#0c1a2a');
    ctx.fillStyle = top; ctx.fill();
    ctx.strokeStyle = 'rgba(214,170,98,0.5)'; ctx.lineWidth = 1.2; ctx.stroke();
    // Spotlight glow inside the plinth.
    const glow = ctx.createRadialGradient(x + w / 2, y + h / 2, 2, x + w / 2, y + h / 2, Math.min(w, h) * 0.52);
    glow.addColorStop(0, 'rgba(94,209,202,0.19)'); glow.addColorStop(1, 'rgba(94,209,202,0)');
    ctx.fillStyle = glow; ctx.fillRect(x + 7, y + 7, w - 14, h - 14);
    // Corner rivets.
    for (const [rx, ry] of [[x + 4, y + 4], [x + w - 4, y + 4], [x + 4, y + h - 4], [x + w - 4, y + h - 4]]) {
      ctx.beginPath(); ctx.arc(rx + Math.sign(x + w / 2 - rx) * 5, ry + Math.sign(y + h / 2 - ry) * 5, 1.7, 0, TAU); ctx.fillStyle = '#f1d090'; ctx.fill();
    }
    ctx.restore();
    const scale = o.exhibit === 'armillary' ? Math.min(1.28, (h - 18) / 78) : Math.min(1.1, (h - 22) / 62);
    drawExhibit(ctx, o.exhibit, x + w / 2, y + h / 2, scale);
    return;
  }
  // Glass exhibition cabinet.
  ctx.save();
  pathRoundRect(ctx, x + 5, y + 7, w, h, 11); ctx.fillStyle = 'rgba(0,0,0,0.46)'; ctx.fill();
  const wood = ctx.createLinearGradient(x, y, x, y + h);
  wood.addColorStop(0, '#35506b'); wood.addColorStop(0.12, '#21364d'); wood.addColorStop(0.5, '#172739'); wood.addColorStop(1, '#0b1422');
  pathRoundRect(ctx, x, y, w, h, 11); ctx.fillStyle = wood; ctx.fill();
  ctx.strokeStyle = '#c29a5f'; ctx.lineWidth = 1.9; ctx.stroke();
  const ix = x + 8, iy = y + 8, iw = w - 16, ih = h - 16;
  pathRoundRect(ctx, ix, iy, iw, ih, 7);
  const glass = ctx.createLinearGradient(ix, iy, ix + iw, iy + ih);
  glass.addColorStop(0, 'rgba(27,60,77,0.95)'); glass.addColorStop(0.55, 'rgba(10,27,41,0.96)'); glass.addColorStop(1, 'rgba(7,18,31,0.98)');
  ctx.fillStyle = glass; ctx.fill();
  ctx.strokeStyle = 'rgba(112,222,210,0.25)'; ctx.lineWidth = 1.1; ctx.stroke();
  ctx.save();
  pathRoundRect(ctx, ix, iy, iw, ih, 7); ctx.clip();
  ctx.globalAlpha = 0.09; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(ix + 18, iy - 12); ctx.lineTo(ix - 10, iy + ih + 10); ctx.moveTo(ix + 38, iy - 12); ctx.lineTo(ix + 10, iy + ih + 10); ctx.stroke();
  ctx.restore();
  // Brass rivets at the cabinet ends.
  for (const [rx, ry] of [[x + 3.5, y + 4.5], [x + w - 3.5, y + 4.5], [x + 3.5, y + h - 4.5], [x + w - 3.5, y + h - 4.5]]) {
    ctx.beginPath(); ctx.arc(rx + Math.sign(x + w / 2 - rx) * 3.2, ry + Math.sign(y + h / 2 - ry) * 3.2, 1.4, 0, TAU); ctx.fillStyle = 'rgba(244,214,155,0.9)'; ctx.fill();
  }
  ctx.restore();
  const compact = w > h * 2.08 ? 0.78 : 1;
  drawExhibit(ctx, o.exhibit, x + w / 2, y + h / 2, Math.min((h - 18) / 63, 1.05) * compact);
}

function drawExitFrame(ctx, exit, room) {
  // Set into the east wall: an arched moon gate of brass and glass.
  const gx = room.x + room.w - 28;
  const gy = exit.y - 10;
  const gw = 46;
  const gh = exit.h + 20;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.65)'; ctx.shadowBlur = 16; ctx.shadowOffsetX = -3;
  pathRoundRect(ctx, gx, gy, gw, gh, 18);
  ctx.fillStyle = '#07111d'; ctx.fill();
  ctx.shadowColor = 'transparent';
  const arch = ctx.createLinearGradient(gx, gy, gx + gw, gy);
  arch.addColorStop(0, '#183548'); arch.addColorStop(0.55, '#0d2132'); arch.addColorStop(1, '#07121d');
  ctx.fillStyle = arch; ctx.fill();
  ctx.strokeStyle = '#cba05e'; ctx.lineWidth = 2.4; ctx.stroke();
  pathRoundRect(ctx, gx + 5, gy + 5, gw - 10, gh - 10, 14);
  ctx.strokeStyle = 'rgba(244,203,124,0.42)'; ctx.lineWidth = 1.2; ctx.stroke();
  // Double door seam and bolts.
  ctx.beginPath(); ctx.moveTo(gx + gw / 2, gy + 10); ctx.lineTo(gx + gw / 2, gy + gh - 10);
  ctx.strokeStyle = 'rgba(244,203,124,0.35)'; ctx.lineWidth = 1.2; ctx.stroke();
  for (const yy of [gy + gh * 0.3, gy + gh * 0.7]) {
    for (const xx of [gx + gw * 0.32, gx + gw * 0.68]) { ctx.beginPath(); ctx.arc(xx, yy, 2.2, 0, TAU); ctx.fillStyle = 'rgba(214,170,98,0.75)'; ctx.fill(); }
  }
  // Little portico crown.
  ctx.beginPath(); ctx.moveTo(gx - 5, gy + 3); ctx.quadraticCurveTo(gx + gw / 2, gy - 20, gx + gw + 5, gy + 3);
  ctx.strokeStyle = '#d6aa62'; ctx.lineWidth = 2.1; ctx.stroke();
  ctx.beginPath(); ctx.arc(gx + gw / 2, gy - 11, 3.4, 0, TAU); ctx.fillStyle = '#6fe7d2'; ctx.fill();
  ctx.restore();
}

function drawFloorBackdrop(ctx, level) {
  const { room } = level;
  // Abyssal surround and beveled room frame.
  const surround = ctx.createRadialGradient(640, 430, 180, 640, 430, 820);
  surround.addColorStop(0, '#0b1220'); surround.addColorStop(0.6, '#060a13'); surround.addColorStop(1, '#03050a');
  ctx.fillStyle = surround; ctx.fillRect(0, 0, VIEW.w, VIEW.h);

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.8)'; ctx.shadowBlur = 28; ctx.shadowOffsetY = 12;
  pathRoundRect(ctx, room.x - 12, room.y - 12, room.w + 24, room.h + 24, 26);
  ctx.fillStyle = '#0a111d'; ctx.fill();
  ctx.restore();
  const frame = ctx.createLinearGradient(room.x, room.y, room.x, room.y + room.h);
  frame.addColorStop(0, '#3a465f'); frame.addColorStop(0.07, '#1c2a41'); frame.addColorStop(1, '#101a2c');
  pathRoundRect(ctx, room.x - 12, room.y - 12, room.w + 24, room.h + 24, 26);
  ctx.fillStyle = frame; ctx.fill();
  ctx.strokeStyle = '#d3ab6b'; ctx.lineWidth = 2.2; ctx.stroke();
  pathRoundRect(ctx, room.x - 6, room.y - 6, room.w + 12, room.h + 12, 22);
  ctx.strokeStyle = 'rgba(214,170,98,0.34)'; ctx.lineWidth = 1; ctx.stroke();

  ctx.save();
  pathRoundRect(ctx, room.x, room.y, room.w, room.h, 18); ctx.clip();
  const base = ctx.createLinearGradient(room.x, room.y, room.x + room.w * 0.4, room.y + room.h);
  base.addColorStop(0, '#16263b'); base.addColorStop(0.46, '#0f1c2f'); base.addColorStop(1, '#0a1322');
  ctx.fillStyle = base; ctx.fillRect(room.x, room.y, room.w, room.h);

  // Individually tinted parquet tiles.
  const rng = seededRandom(level.floorSeed || 17);
  const cell = 52;
  for (let gy = 0; gy < Math.ceil(room.h / cell); gy++) {
    for (let gx = 0; gx < Math.ceil(room.w / cell); gx++) {
      const tx = room.x + gx * cell, ty = room.y + gy * cell;
      const tone = rng();
      if ((gx + gy) % 2 === 0) { ctx.fillStyle = `rgba(115,155,190,${0.012 + tone * 0.012})`; ctx.fillRect(tx, ty, cell, cell); }
      else if (tone > 0.72) { ctx.fillStyle = `rgba(255,206,140,${0.01 + tone * 0.012})`; ctx.fillRect(tx, ty, cell, cell); }
    }
  }
  ctx.strokeStyle = 'rgba(158,192,224,0.06)'; ctx.lineWidth = 1;
  for (let gx = 0; gx <= room.w; gx += cell) { ctx.beginPath(); ctx.moveTo(room.x + gx + 0.5, room.y); ctx.lineTo(room.x + gx + 0.5, room.y + room.h); ctx.stroke(); }
  for (let gy = 0; gy <= room.h; gy += cell) { ctx.beginPath(); ctx.moveTo(room.x, room.y + gy + 0.5); ctx.lineTo(room.x + room.w, room.y + gy + 0.5); ctx.stroke(); }
  // Tiny brass pins at tile crossings.
  ctx.fillStyle = 'rgba(214,170,98,0.16)';
  for (let gx = cell; gx < room.w; gx += cell) for (let gy = cell; gy < room.h; gy += cell) {
    drawStar(ctx, room.x + gx, room.y + gy, 2.2, 0.9, 4, Math.PI / 4); ctx.fill();
  }

  // A giant astrolabe inlaid into the parquet, centred on the hall.
  const cx = 640, cy = 436;
  ctx.save();
  ctx.translate(cx, cy);
  for (const [r, alpha, width] of [[404, 0.09, 1.2], [344, 0.13, 1.6], [272, 0.11, 1.1], [214, 0.08, 1]]) {
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.strokeStyle = `rgba(214,170,98,${alpha})`; ctx.lineWidth = width; ctx.stroke();
  }
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * TAU;
    const r1 = 344, r2 = i % 4 === 0 ? 366 : i % 2 === 0 ? 357 : 352;
    ctx.beginPath(); ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1); ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
    ctx.strokeStyle = `rgba(214,170,98,${i % 4 === 0 ? 0.22 : 0.12})`; ctx.lineWidth = i % 4 === 0 ? 1.7 : 1; ctx.stroke();
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + 0.13;
    drawStar(ctx, Math.cos(a) * 318, Math.sin(a) * 318, i % 3 === 0 ? 9 : 6, i % 3 === 0 ? 4.2 : 2.5, 4, Math.PI / 4 + a);
    ctx.fillStyle = `rgba(214,170,98,${i % 3 === 0 ? 0.32 : 0.22})`; ctx.fill();
  }
  ctx.rotate(0.24);
  ctx.beginPath(); ctx.ellipse(0, 0, 392, 172, 0, 0, TAU); ctx.strokeStyle = 'rgba(111,231,210,0.085)'; ctx.lineWidth = 1.8; ctx.stroke();
  ctx.beginPath(); ctx.ellipse(0, 0, 210, 386, 0, 0, TAU); ctx.strokeStyle = 'rgba(111,231,210,0.06)'; ctx.lineWidth = 1.3; ctx.stroke();
  ctx.restore();

  for (const rug of level.rugs || []) drawRug(ctx, rug);

  // Moonlit dust and scuffs: barely-there flecks from a seeded brush.
  const fleck = seededRandom(913 + (level.floorSeed || 0));
  for (let i = 0; i < 260; i++) {
    const px = room.x + fleck() * room.w, py = room.y + fleck() * room.h;
    const rr = 0.4 + fleck() * 1.1;
    ctx.beginPath(); ctx.arc(px, py, rr, 0, TAU);
    ctx.fillStyle = fleck() > 0.45 ? `rgba(208,224,235,${0.03 + fleck() * 0.07})` : `rgba(244,203,124,${0.025 + fleck() * 0.05})`;
    ctx.fill();
  }
  // Inner shadow cast by the walls onto the floor.
  const wallShade = ctx.createLinearGradient(0, room.y, 0, room.y + 32);
  wallShade.addColorStop(0, 'rgba(0,0,0,0.55)'); wallShade.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = wallShade; ctx.fillRect(room.x, room.y, room.w, 32);
  const leftShade = ctx.createLinearGradient(room.x, 0, room.x + 28, 0);
  leftShade.addColorStop(0, 'rgba(0,0,0,0.42)'); leftShade.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = leftShade; ctx.fillRect(room.x, room.y, 28, room.h);
  ctx.restore();

  // Brassy corner medallions on the wall frame.
  for (const [cx, cy, sx, sy] of [[room.x - 7, room.y - 7, 1, 1], [room.x + room.w + 7, room.y - 7, -1, 1], [room.x - 7, room.y + room.h + 7, 1, -1], [room.x + room.w + 7, room.y + room.h + 7, -1, -1]]) {
    ctx.save(); ctx.translate(cx, cy); ctx.scale(sx, sy);
    drawGear(ctx, 0, 0, 13, 9.2, 10, 0.2); ctx.fillStyle = 'rgba(17,27,43,0.96)'; ctx.fill(); ctx.strokeStyle = 'rgba(214,170,98,0.7)'; ctx.lineWidth = 1.3; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 3, 0, TAU); ctx.fillStyle = '#d6aa62'; ctx.fill();
    ctx.restore();
  }

  // Hides sit over the parquet (and before props) so they feel built into the room.
  for (const hide of level.hides || []) drawHide(ctx, hide);

  // Props, then the moon gate on the wall.
  for (const obstacle of level.obstacles || []) drawObstacle(ctx, obstacle);
  drawExitFrame(ctx, level.exit, room);

  // Deep vignette over the corners for a nocturnal, framed feel.
  ctx.save();
  const vig = ctx.createRadialGradient(640, 430, 320, 640, 430, 720);
  vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(0.72, 'rgba(0,0,0,0.1)'); vig.addColorStop(1, 'rgba(0,0,0,0.52)');
  ctx.fillStyle = vig; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.restore();
}

export function createStaticLayer(level) {
  const canvas = document.createElement('canvas');
  canvas.width = VIEW.w;
  canvas.height = VIEW.h;
  const ctx = canvas.getContext('2d');
  drawFloorBackdrop(ctx, level);
  return canvas;
}

export { FONTS };
