import assert from 'node:assert/strict';
import test from 'node:test';
import { createMonster, createGroundCache } from '../monster.mjs';

// Drives the monster truck's physics in Node: node tools/check-monster.mjs
const H = 1 / 60, deg = 180 / Math.PI;
function drive(ground, secs, input, setup) {
  const s = createMonster(ground); s.place(0, ground(0, 0, 9), 0, 0); s.on = true; s.rpm = 1150; if (setup) setup(s); const log = [];
  for (let i = 0; i < secs / H; i++) { s.step(H, { throttle: 0, steer: 0, brake: 0, ...input(i * H, s) }); assert.ok(s.ok, 'finite'); log.push({ t: i * H, ...s.pose(), v: s.vF * 3.6, yr: s.w[1] * deg, up: s.up, air: s.air, s: s.wheels.map(k => k.s) }); }
  return { s, log, end: log.at(-1) };
}
const flat = () => 0;

test('stands level and stays put', () => {
  const { end } = drive(flat, 4, () => ({})); assert.ok(Math.abs(end.y) < 0.02 && Math.abs(end.pitch) < 0.02 && Math.abs(end.v) < 0.05 && Math.abs(end.z) < 0.05);
});
test('pulls hard, tops out near 108 km/h and stops', () => {
  const { log } = drive(flat, 14, t => t < 9 ? { throttle: 1 } : { brake: 1 }), top = Math.max(...log.map(e => e.v)), to60 = log.find(e => e.v > 60).t; assert.ok(to60 > 1.8 && to60 < 4, `0-60 ${to60}`); assert.ok(top > 95 && top < 115, `top ${top}`);
  const a = log.find(e => e.t >= 9), b = log.find(e => e.t > 9 && e.v < 1); assert.ok(b.z - a.z > 25 && b.z - a.z < 70, `stops in ${b.z - a.z}`);
});
test('turns like five tonnes: no snap, no roll-over', () => {
  for (const v of [4, 8, 12, 18, 26]) { const { log } = drive(flat, 10, (t, s) => ({ throttle: Math.max(0, Math.min(1, (v - s.vF) * 0.8 + 0.12)), steer: t > 5 ? 1 : 0 })); const yr = Math.max(...log.map(e => Math.abs(e.yr))); assert.ok(yr < 75, `${v} m/s: ${yr.toFixed(0)} deg/s`); assert.ok(Math.min(...log.map(e => e.up)) > 0.9, `${v} m/s leans too far`); }
});
test('a launch lifts the nose and puts it back', () => {
  const { log } = drive(flat, 7, t => t < 1.2 ? { throttle: 1, hold: true, brake: 1 } : { throttle: 1 }), p = Math.min(...log.map(e => e.pitch)) * deg; assert.ok(p < -20 && p > -50, `nose ${p.toFixed(0)}`); assert.ok(log.at(-1).pitch * deg > -12);
});
test('jumps and lands on its wheels', () => {
  const ramp = (x, z) => z > 30 && z < 38 ? (z - 30) * 0.32 : 0;
  for (const v of [10, 15, 20]) { const { log, end } = drive(ramp, 14, (t, s) => ({ throttle: s.air ? 0.15 : Math.max(0, Math.min(1, (v - s.vF) * 0.8 + 0.15)) })); assert.ok(log.filter(e => e.air).length * H > 0.6); assert.ok(Math.min(...log.map(e => e.up)) > 0.6, `${v} m/s`); assert.ok(end.up > 0.98 && Math.max(...log.flatMap(e => e.s)) < 0.53); }
});
test('rights itself from its roof', () => {
  const { end } = drive(flat, 9, () => ({}), s => s.place(0, 3.2, 0, 0, 0, 3.1)); assert.ok(end.up > 0.98);
});
test('the ground cache reads each square once and refreshes it', () => {
  let n = 0; const g = createGroundCache((x, z) => (n++, x * 0.1)); assert.ok(Math.abs(g.at(1.1, 2, 5) - 0.11) < 1e-6); const m = n; g.at(1.1, 2, 5); assert.equal(n, m); g.now += 3; g.at(1.1, 2, 5); assert.ok(n > m);
});
