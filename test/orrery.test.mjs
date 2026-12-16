// Pure-rule regression tests. Run: node --test test/orrery.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clamp, approach, angleDelta, turnToward, circleHitsRect, moveCircle, rayRect,
  raycast, hasLineOfSight, evaluateStars, countStars, museumStarTotal, formatTime, pointInRect, seededRandom,
} from '../game/src/utils.js';
import { LEVELS } from '../game/src/levels.js';

test('clamp, approach and angleDelta behave monotonically', () => {
  assert.equal(clamp(5, 0, 3), 3);
  assert.equal(approach(0, 10, 3), 3);
  assert.equal(approach(10, 0, 4), 6);
  assert.ok(Math.abs(angleDelta(Math.PI - 0.1, -Math.PI + 0.1) - 0.2) < 1e-9);
  assert.equal(turnToward(0, Math.PI / 2, 100), Math.PI / 2);
});

test('rayRect returns the first entry distance and misses cleanly', () => {
  const r = { x: 100, y: 0, w: 40, h: 100 };
  assert.equal(rayRect(0, 50, 1, 0, r), 100);
  assert.equal(rayRect(50, 150, 1, 0, r), Infinity);
  const diag = rayRect(0, 0, Math.SQRT1_2, Math.SQRT1_2, { x: 20, y: 20, w: 10, h: 10 });
  assert.ok(Math.abs(diag - 20 * Math.SQRT2) < 1e-6);
});

test('a wall blocks sight and a ray stops at its face, not inside it', () => {
  const wall = { x: 100, y: 40, w: 30, h: 80 };
  assert.equal(hasLineOfSight(0, 70, 50, 70, [wall]), true);
  assert.equal(hasLineOfSight(0, 70, 150, 70, [wall]), false);
  const room = { x: 0, y: 0, w: 300, h: 200 };
  const d = raycast(10, 70, 0, 250, [wall], room, 10);
  assert.ok(Math.abs(d - 90) < 1e-9, `expected ray to stop at x=100 (distance 90), got ${d}`);
});

test('rays are stopped by the room boundary when no obstacle lies ahead', () => {
  const room = { x: 0, y: 0, w: 300, h: 200 };
  assert.ok(Math.abs(raycast(50, 100, Math.PI, 250, [], room, 10) - 40) < 1e-9);
  assert.ok(Math.abs(raycast(50, 100, -Math.PI / 2, 250, [], room, 10) - 90) < 1e-9);
});

test('circle collision pushes a walker flush to a cabinet and lets it slide', () => {
  const box = { x: 100, y: 100, w: 50, h: 50 };
  assert.equal(circleHitsRect(88, 125, 11, box), false);
  assert.equal(circleHitsRect(90, 125, 11, box), true);
  const bounds = { minX: 0, minY: 0, maxX: 300, maxY: 300 };
  const moved = moveCircle(80, 125, 40, 0, 10, [box], bounds);
  assert.ok(moved.x <= 90.0001, `x should stop at left face: ${moved.x}`);
  const slid = moveCircle(80, 125, 40, 0.01, 10, [box], bounds);
  assert.equal(slid.y, 125.01);
});

test('movement is clamped to the playable bounds', () => {
  const moved = moveCircle(5, 5, -50, -50, 11, [], { minX: 0, minY: 0, maxX: 100, maxY: 100 });
  assert.deepEqual(moved, { x: 11, y: 11 });
});

test('star evaluation maps one-to-one to unseen, swift and stargazer', () => {
  const all = evaluateStars({ time: 80, parTime: 100, alarmRaised: false, sealsFound: 3, sealsTotal: 3 });
  assert.deepEqual(all, { unseen: true, swift: true, stargazer: true });
  assert.equal(countStars(all), 3);
  const none = evaluateStars({ time: 101, parTime: 100, alarmRaised: true, sealsFound: 2, sealsTotal: 3 });
  assert.deepEqual(none, { unseen: false, swift: false, stargazer: false });
  assert.equal(countStars(none), 0);
  const boundary = evaluateStars({ time: 100, parTime: 100, alarmRaised: false, sealsFound: 0, sealsTotal: 0 });
  assert.equal(boundary.swift, true);
  assert.equal(boundary.stargazer, false);
});

test('museum star total sums saved rooms and tolerates partial saves', () => {
  assert.equal(museumStarTotal(null), 0);
  assert.equal(museumStarTotal({}), 0);
  const best = {
    vestibule: { stars: { unseen: true, swift: true, stargazer: false } },
    gallery: { stars: { unseen: true, swift: false, stargazer: true } },
    meridian: { stars: { unseen: true, swift: true, stargazer: true } },
  };
  assert.equal(museumStarTotal(best), 7);
  assert.equal(museumStarTotal({ broken: {}, also: { stars: null } }), 0);
});

test('clock formatting pads minutes and tenths', () => {
  assert.equal(formatTime(0), '00:00.0');
  assert.equal(formatTime(105), '01:45.0');
  assert.equal(formatTime(47.1778), '00:47.2');
});

test('seeded random is repeatable', () => {
  const a = seededRandom(42), b = seededRandom(42);
  for (let i = 0; i < 12; i++) assert.equal(a(), b());
});

// ---------------------------------------------------------------------------
// Blueprint sanity: a broken patrol path or an item inside furniture is a
// gameplay bug tests can catch without a browser.
// ---------------------------------------------------------------------------
const solid = (level, x, y, radius = 0) => level.obstacles.some((o) => circleHitsRect(x, y, Math.max(radius, 0.01), o));

for (const level of LEVELS) {
  test(`blueprint ${level.id}: spawn, keys, seals, hides and exit are on open floor`, () => {
    assert.ok(!solid(level, level.spawn.x, level.spawn.y, 12), 'spawn inside an obstacle');
    assert.ok(pointInRect(level.spawn.x, level.spawn.y, level.room), 'spawn outside room');
    for (const k of level.keys) assert.ok(!solid(level, k.x, k.y, 10), `key ${k.id} overlaps furniture`);
    for (const s of level.seals) assert.ok(!solid(level, s.x, s.y, 8), `seal ${s.id} overlaps furniture`);
    for (const h of level.hides) assert.ok(!solid(level, h.x + h.w / 2, h.y + h.h / 2, 6), `hide ${h.id} overlaps furniture`);
    const exitCentre = { x: Math.min(level.room.x + level.room.w - 24, level.exit.x + level.exit.w), y: level.exit.y + level.exit.h / 2 };
    assert.ok(!solid(level, exitCentre.x, exitCentre.y, 11), 'exit entrance blocked');
    assert.equal(level.keys.length, 3, 'every room should ask for three keys');
    assert.equal(level.seals.length, 3, 'every room should hide three seals');
  });

  test(`blueprint ${level.id}: every patrol follows free floor at walking radius`, () => {
    for (const g of level.guards) {
      assert.ok(!solid(level, g.x, g.y, 12), `${g.id} starts inside furniture`);
      if (g.waypoints.length === 1) continue;
      for (let i = 0; i < g.waypoints.length; i++) {
        const a = g.waypoints[i], b = g.waypoints[(i + 1) % g.waypoints.length];
        const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 6));
        for (let s = 0; s <= steps; s++) {
          const t = s / steps;
          const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
          assert.ok(!solid(level, x, y, 12), `${g.id} leg ${i} passes through furniture at ${x.toFixed(0)},${y.toFixed(0)}`);
        }
      }
    }
  });

  test(`blueprint ${level.id}: guards, lamps and levers are well-formed`, () => {
    assert.ok(level.guards.length >= 1);
    for (const g of level.guards) {
      assert.ok(g.range > 60 && g.range < 400, 'vision range plausible');
      assert.ok(g.halfFov > 0.1 && g.halfFov < 1.4, 'vision half-angle plausible');
      assert.ok(g.chaseSpeed > g.speed, 'chase speed exceeds patrol speed');
      assert.ok(g.waypoints.length >= 1);
    }
    for (const l of level.levers || []) assert.ok(!solid(level, l.x, l.y, 10), `lever ${l.id} overlaps furniture`);
    for (const lamp of level.lamps) assert.ok(lamp.radius > 40);
  });
}
