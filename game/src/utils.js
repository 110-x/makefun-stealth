// Pure mathematics, geometry and scoring helpers. No DOM access: importable by Node tests.
export const TAU = Math.PI * 2;

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
export const dist2 = (ax, ay, bx, by) => (bx - ax) * (bx - ax) + (by - ay) * (by - ay);

export function approach(cur, target, maxDelta) {
  if (cur < target) return Math.min(cur + maxDelta, target);
  return Math.max(cur - maxDelta, target);
}

/** Signed shortest rotation from a to b, in (-PI, PI]. */
export function angleDelta(a, b) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d <= -Math.PI) d += TAU;
  return d;
}

export function turnToward(cur, target, maxStep) {
  const d = angleDelta(cur, target);
  return cur + clamp(d, -maxStep, maxStep);
}

export function pointInRect(x, y, r) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

export function pointInCircle(x, y, c) {
  return dist2(x, y, c.x, c.y) <= c.r * c.r;
}

/** True when a circle centred at (cx,cy) overlaps an axis-aligned rectangle. */
export function circleHitsRect(cx, cy, radius, r) {
  const nx = clamp(cx, r.x, r.x + r.w);
  const ny = clamp(cy, r.y, r.y + r.h);
  return dist2(cx, cy, nx, ny) < radius * radius;
}

/**
 * Move a circle by (dx,dy), separating it from solid rectangles axis by axis.
 * Returns the new position; mutates nothing. `bounds` = {minX,minY,maxX,maxY} for the centre.
 */
export function moveCircle(x, y, dx, dy, radius, rects, bounds) {
  let px = x + dx;
  for (const r of rects) {
    if (circleHitsRect(px, y, radius, r)) {
      if (dx > 0) px = Math.min(px, r.x - radius);
      else if (dx < 0) px = Math.max(px, r.x + r.w + radius);
    }
  }
  px = clamp(px, bounds.minX + radius, bounds.maxX - radius);

  let py = y + dy;
  for (const r of rects) {
    if (circleHitsRect(px, py, radius, r)) {
      if (dy > 0) py = Math.min(py, r.y - radius);
      else if (dy < 0) py = Math.max(py, r.y + r.h + radius);
    }
  }
  py = clamp(py, bounds.minY + radius, bounds.maxY - radius);
  return { x: px, y: py };
}

/**
 * Ray vs axis-aligned rectangle using the slab method.
 * Returns the entry distance in (0, maxT] or Infinity. A ray starting inside returns 0.
 */
export function rayRect(ox, oy, dx, dy, rect, maxT = Infinity) {
  let tmin = 0;
  let tmax = maxT;
  if (Math.abs(dx) < 1e-9) {
    if (ox < rect.x || ox > rect.x + rect.w) return Infinity;
  } else {
    let t1 = (rect.x - ox) / dx;
    let t2 = (rect.x + rect.w - ox) / dx;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return Infinity;
  }
  if (Math.abs(dy) < 1e-9) {
    if (oy < rect.y || oy > rect.y + rect.h) return Infinity;
  } else {
    let t1 = (rect.y - oy) / dy;
    let t2 = (rect.y + rect.h - oy) / dy;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return Infinity;
  }
  return tmin <= tmax ? tmin : Infinity;
}

/**
 * Cast a ray from (ox,oy) at `angle` for at most maxDist. Stops at any solid rect and
 * at the room's playable inset boundary. Returns the distance to the first hit.
 */
export function raycast(ox, oy, angle, maxDist, rects, room, inset = 14) {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  let best = maxDist;
  const minX = room.x + inset;
  const maxX = room.x + room.w - inset;
  const minY = room.y + inset;
  const maxY = room.y + room.h - inset;
  if (dx > 1e-9) best = Math.min(best, (maxX - ox) / dx);
  else if (dx < -1e-9) best = Math.min(best, (minX - ox) / dx);
  if (dy > 1e-9) best = Math.min(best, (maxY - oy) / dy);
  else if (dy < -1e-9) best = Math.min(best, (minY - oy) / dy);
  for (const r of rects) {
    const t = rayRect(ox, oy, dx, dy, r, best);
    if (t < best) best = t;
  }
  return Math.max(0, best);
}

/** True if segment p1→p2 is interrupted by any solid rect. */
export function segmentBlocked(ax, ay, bx, by, rects) {
  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.hypot(dx, dy);
  if (len < 1e-9) return false;
  const ux = dx / len;
  const uy = dy / len;
  for (const r of rects) {
    const t = rayRect(ax, ay, ux, uy, r, len);
    if (t <= len && t >= 0) {
      // rayRect returns 0 when starting inside; for our uses both endpoints are outside solids.
      if (t < len - 0.001) return true;
    }
  }
  return false;
}

/** Clear line of sight between two points. */
export function hasLineOfSight(ax, ay, bx, by, rects) {
  return !segmentBlocked(ax, ay, bx, by, rects);
}

/** The world-space point reached by a ray before it strikes cover or the room boundary. */
export function rayEnd(ox, oy, angle, maxDist, rects, room, inset = 14) {
  const d = raycast(ox, oy, angle, maxDist, rects, room, inset);
  return { x: ox + Math.cos(angle) * d, y: oy + Math.sin(angle) * d, dist: d };
}

/** Deterministic PRNG (mulberry32) so every procedural brushstroke is repeatable. */
export function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function formatTime(seconds) {
  const s = Math.max(0, seconds);
  const mins = Math.floor(s / 60);
  const rest = s - mins * 60;
  return `${String(mins).padStart(2, '0')}:${rest.toFixed(1).padStart(4, '0')}`;
}

/** Star three: unseen, swift, stargazer. Pure so the rule is unit-testable. */
export function evaluateStars({ time, parTime, alarmRaised, sealsFound, sealsTotal }) {
  return {
    unseen: !alarmRaised,
    swift: time <= parTime,
    stargazer: sealsFound >= sealsTotal && sealsTotal > 0,
  };
}

export function countStars(stars) {
  return Number(Boolean(stars?.unseen)) + Number(Boolean(stars?.swift)) + Number(Boolean(stars?.stargazer));
}

/** Total gilt stars across every saved room record; safe with missing or partial data. */
export function museumStarTotal(best) {
  if (!best || typeof best !== 'object') return 0;
  let total = 0;
  for (const id of Object.keys(best)) total += countStars(best[id]?.stars);
  return total;
}
