// Where people sit on every machine, and what their hands and feet are on. Metres, in the machine's own space: +x its left, +z forward,
// y up from the ground.
//   x, hip, z: where the hips go. On a seat they're 7 cm or so above the cushion   k: how big they are beside how they are on foot
//   lean, head: how far forward the back and the head tip   floor: [height, how far forward] of the heels
//   eye: [height, how far forward] of the camera in the cab view
//   wheel: [x, y, z, radius, how far it's laid back in degrees, hands how far round from the top]
//   bars: the two grips, and the line they turn about (a point on it, and how far back it leans)
//   sticks: the tops of the levers or joysticks, left and right (null: that hand's on a knee)
// A bigger or smaller machine only needs its numbers changed here: hands and feet work themselves out.
import * as THREE from 'three';
import { toChest, HOLDS, ARM, armTo } from './hands.mjs?v=3';

const rad = Math.PI / 180, V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp;
export const SEATS = {
  tractor:  { x: 0, hip: 2.468, z: .493, k: .95, lean: .13, floor: [2.178, 1.14], eye: [3.045, .61], wheel: [0, 2.68, 1.02, .178, 30] },
  suv:      { x: -.445, hip: .921, z: 1.37, k: .9, floor: [.555, 2.12], eye: [1.55, 1.43], wheel: [-.445, 1.12, 1.80, .173, 21] },
  tele:     { x: .675, hip: 1.556, z: 1.235, k: 1, lean: .05, floor: [1.13, 1.80], eye: [2.31, 1.34], wheel: [.675, 1.871, 1.766, .172, 39] },
  scooter:  { x: 0, hip: 1.085, z: .42, k: 1, lean: .14, head: -.05, feet: [[.174, .57], [.174, .22]], eye: [1.734, .42], bars: { l: [.21, 1.105, .84], r: [-.21, 1.105, .84], at: [0, .92], tilt: 0 } },
  bike:     { x: 0, hip: 1.05, z: .20, k: 1, lean: .58, head: -.42, pedals: { at: [.33, .42], r: .17 }, eye: [1.86, .26], bars: { l: [.29, 1.105, .86], r: [-.29, 1.105, .86], at: [.9, .98], tilt: 0 } },
  dozer:    { x: 0, hip: 1.811, z: .345, k: .95, floor: [1.375, 1.0], eye: [2.60, .51], sticks: { l: [.27, 2.02, .70], r: [-.27, 2.02, .70] } },
  dirtbike: { x: 0, hip: 1.085, z: .28, k: 1, lean: .44, head: -.32, pegs: [.375, .47], rise: [.19, .12, .32], eye: [2.08, .68], bars: { l: [.325, 1.279, 1.005], r: [-.325, 1.279, 1.005], at: [1.0, 1.06], tilt: -.4465 } },
  bmw:      { x: -.42, hip: .64, z: 1.33, k: .95, lean: -.06, floor: [.46, 2.08], eye: [1.408, 1.31], wheel: [-.432, 1.065, 1.846, .194, 18] },
  buggy:    { x: .35, hip: .91, z: .835, k: .95, floor: [.50, 1.50], eye: [1.575, .79], wheel: [.35, 1.11, 1.189, .19, 25] },
  trophy:   { x: -.42, hip: .907, z: 1.50, k: .9, lean: -.05, floor: [.60, 2.15], eye: [1.60, 1.60], wheel: [-.42, 1.17, 1.95, .165, 20] },
  ute:      { x: -.40, hip: .887, z: 1.625, k: .9, floor: [.66, 2.36], eye: [1.648, 1.70], wheel: [-.40, 1.108, 2.115, .197, 23] },
  deereA:  { x:0,hip:1.53,z:-.515,k:1,lean:.2,floor:[1.01,-.11],eye:[2.25,-.45],wheel:[0,1.844,.177,.213,5,59] },
  evion:   { x:-.05,hip:2.78,z:3.91,k:1,floor:[2.22,4.45],eye:[3.54,4.01],wheel:[-.02,2.98,4.45,.18,50] },
  picker:   { x: -.14, hip: 2.886, z: 5.055, k: 1, floor: [2.375, 5.60], eye: [3.551, 5.15], wheel: [-.111, 3.175, 5.59, .173, 60] },
  rx:       { x: 0, hip: 2.594, z: 2.345, k: 1, floor: [2.07, 2.90], eye: [3.391, 2.57], wheel: [0, 2.947, 2.893, .173, 28] },
  exc:      { x: .417, hip: 1.441, z: -.312, k: 1, floor: [.96, .24], eye: [2.221, -.15], sticks: { l: [.706, 1.63, .087], r: [.127, 1.63, .087] } },
  cx:       { x: .957, hip: 2.236, z: .235, k: 1, floor: [1.65, .80], eye: [2.761, .36], sticks: { l: [1.204, 2.34, .587], r: [.704, 2.34, .587] } },
  mack:     { x: -.525, hip: 1.80, z: 4.44, k: 1, floor: [1.29, 5.02], eye: [2.551, 4.61], wheel: [-.53, 2.132, 4.965, .231, 57] },
  truck:    { x: -.561, hip: 2.21, z: 3.0, k: 1, floor: [1.84, 3.62], eye: [3.081, 3.06], wheel: [-.561, 2.45, 3.44, .173, 30] },
  bomb:     { x: -.40, hip: .545, z: 1.12, k: .9, lean: -.08, floor: [.34, 1.92], eye: [1.17, 1.2], wheel: [-.40, .84, 1.62, .18, 25] },
  monster:  { x: 0, hip: 1.821, z: 1.838, k: 1, floor: [1.30, 2.42], eye: [2.681, 1.86], wheel: [0, 2.07, 2.27, .186, 27] },
  flyer:    { x: 0, hip: .706, z: -.19, k: 1, lean: -.08, head: .06, floor: [.19, .50], eye: [1.421, 0], sticks: { l: [.3, .77, .135], r: [-.3, .80, .18] } },
  gyro:     { x: 0, hip: .98, z: .62, k: .9, lean: -.04, floor: [.755, 1.17], eye: [2.024, .91], sticks: { l: [.24, 1.18, .95], r: [0, 1.24, 1.02] } },
  duster:   { x: 0, hip: 2.0, z: -.19, k: .85, floor: [1.5, .45], eye: [2.494, -.06], sticks: { l: [.24, 2.18, .17], r: [0, 2.22, .24] } },
  cart:     { x: .3, hip: .935, z: -.456, k: 1, floor: [.53, .30], eye: [1.62, -.42], wheel: [.3, 1.13, -.01, .15, 54] },      // the resort's golf buggies
  para:     { x: 0, hip: .735, z: .02, k: 1, eye: [1.562, .08] },
};
SEATS.patrol = SEATS.bomb;
// The passengers': the driver's seat over the other side, hands on their knees
const beside = (n, door, o) => { const { wheel, bars, sticks, ...s } = SEATS[n]; return { ...s, x: -s.x, door, ...o }; };
export const RIDERS = {
  bmw: [beside('bmw', 'FL', { x: .42 }), { x: .38, hip: .76, z: .36, k: .8, floor: [.46, .95], eye: [1.448, .42], door: 'RL' }, { x: -.38, hip: .76, z: .36, k: .8, floor: [.46, .95], eye: [1.448, .42], door: 'RR' }],
  ute: [beside('ute', 'FL')], suv: [beside('suv', 'FL')], buggy: [beside('buggy', 'FR')], trophy: [beside('trophy', 'FL')], truck: [beside('truck', 'FL')], mack: [beside('mack', 'FL')], bomb: [beside('bomb')], patrol: [beside('bomb')], cart: [beside('cart')],
  monster: [{ x: .62, hip: 1.93, z: 1.72, k: .8, floor: [1.62, 2.2], eye: [2.618, 1.76] }],
};
export const eyeOf = s => s.eye || [s.hip + .72 * s.k, s.z + .06];

/* ---------- getting in ---------- */
// Down in the seat. P.root has to be on the machine already. s: which seat   size: how big they are on foot
export function sitDown(P, s, size = .9) {
  const k = size * s.k, R = P.root; R.scale.setScalar(k); R.quaternion.identity(); R.position.set(s.x, s.hip - P.hipY * k, s.z - P.bz * k); P.seat = s; R.userData.sit = P;
}
// (a cab that swings round on its machine takes whoever's in it round too: a, how far, about a point on the ground x, z)
const _q = new THREE.Quaternion(), UP = V(0, 1, 0);
export function swingSeat(P, a, x, z) {
  const s = P.seat, R = P.root, k = R.scale.x, c = Math.cos(a), n = Math.sin(a), dx = s.x - x, dz = s.z - P.bz * k - z;
  R.position.x = x + dx * c + dz * n; R.position.z = z - dx * n + dz * c; R.quaternion.setFromAxisAngle(UP, a);
}
export function swingSeats(body, a, x, z) { for (const R of body.children) { const P = R.userData.sit; if (P && P.seat) swingSeat(P, a, x, z); } }
// Up off the seat, but not let go: the hips moved by d and the whole body tipped (rx, ry, rz) about them
const _e = new THREE.Euler();
export function offSeat(P, d, rx, ry, rz) {
  const s = P.seat, R = P.root, k = R.scale.x; R.quaternion.setFromEuler(_e.set(rx, ry, rz)); R.position.set(0, -P.hipY * k, -P.bz * k).applyQuaternion(R.quaternion); R.position.x += s.x + d[0]; R.position.y += s.hip + d[1]; R.position.z += s.z + d[2];
}

/* ---------- legs ---------- */
// The heel (or the ball of the foot) put somewhere: how far the hip and the knee bend. y, z: from the middle of the hips, his own size
const _l = { hip: 0, knee: 0 }, LEG = { m: [.464, .557, -.0055, -.0119], f: [.449, .535, -.0135, -.0071] };
export function legTo(P, y, z, ball, out) {
  const [a, sole, hy, hz] = LEG[P.look.g === 'f' && !P.look.cr ? 'f' : 'm'], ex = ball ? .10 : -.05, b = Math.hypot(sole, ex), off = -Math.atan2(ex, sole), dy = y - hy, dz = z - hz;
  const d = clamp(Math.hypot(dy, dz), .25, a + b - .004), th = Math.atan2(-dz, -dy), A = Math.acos((a * a + d * d - b * b) / (2 * a * d)), B = Math.acos((b * b + d * d - a * a) / (2 * b * d));
  out.hip = th - A; out.knee = Math.max(0, th + B - off - out.hip); return out;
}

// How high the hips are with whichever foot's lowest flat on the ground, for legs bent like this. His own size
export function hipsUp(P, hipL, kneeL, hipR, kneeR) {
  const [a, sole, hy] = LEG[P.look.g === 'f' && !P.look.cr ? 'f' : 'm'], low = (h, k) => { const c = Math.cos(h + k), s = Math.sin(h + k); return a * Math.cos(h) + sole * c + Math.max(.05 * s, -.10 * s); };      // (its heel, or its ball)
  return Math.max(low(hipL, kneeL), low(hipR, kneeR)) - hy;
}

/* ---------- on something that isn't a machine ---------- */
// In metres, from where they'd be stood:  top: how high the seat is   floor: how high what their feet are on is   z: how far ahead the hips go
// heel: how far ahead of the hips their heels are   lean, head: how far forward the back and the head tip
export const PERCH = {
  bench: { top: .47, floor: .022, z: -.01, heel: .47, lean: -.10 },            // the seats on the main street
  cells: { top: .47, floor: 0, z: .02, heel: .40, lean: .44, head: .1 },       // the same outside the police station, elbows on their knees
  couch: { top: .505, floor: .022, z: -.10, heel: .52, lean: -.42, head: .30 },   // slouched right back in it
  sauna: { top: .45, floor: 0, z: 0, heel: .45, lean: .04 },                   // the top bench, feet on the one below
  ground: { top: .02, floor: 0, z: 0, heel: .74, lean: -.12 },                 // on their backside in the dirt, knees half up
  squat: { top: .20, floor: 0, z: -.12, heel: .16, lean: .50 },                // down on their haunches
};
export function perch(P, sc, S, q = {}, up = 0) {      // (up: how much higher the ground is out at their feet)
  q.sat = 1; const hip = (S.top - .01) / sc + .095; q.bodyY = hip - P.hipY; q.bodyZ = (S.z || 0) / sc; q.torsoX = S.lean || 0; q.headX = S.head || 0;
  for (let i = 0; i < 2; i++) { const K = i ? 'R' : 'L', l = legTo(P, (S.floor + up) / sc - hip, (S.heel + (i ? .04 : -.02)) / sc, false, _l); q['hip' + K] = l.hip; q['knee' + K] = l.knee; } return q;
}
// down on both knees, toes tucked under
export function kneel(P, q = {}) { q.sat = 1; q.hipL = q.hipR = 0; q.kneeL = q.kneeR = 1.78; q.bodyY = .53 - P.hipY; return q; }

/* ---------- hands on the controls ---------- */
const _a = V(0, 0, 0), _b = V(0, 0, 0), _c = new THREE.Quaternion();
// a place on the machine, in their own space (free: they're up off the seat, so it goes by where they really are)
const own = (P, S, x, y, z, out, free) => { const R = P.root, k = R.scale.x; return free ? out.set(x, y, z).sub(R.position).applyQuaternion(_c.copy(R.quaternion).conjugate()).divideScalar(k) : out.set((x - S.x) / k, (y - S.hip) / k + P.hipY, (z - S.z) / k + P.bz); };
// and in the chest's space (see hands.mjs), x out to that arm's own side. ways: the same for which way a hand points
const chest = (P, s, S, x, y, z, out, free) => { own(P, S, x, y, z, out, free).x *= s; return toChest(P, s, 'root', out); };
const ways = (P, s, t, free) => { for (const v of [t.f, t.p]) { if (free) { v.x *= s; v.applyQuaternion(_c.copy(P.root.quaternion).conjugate()); v.x *= s; } toChest(P, s, 'root', v, true); } };
// a steering wheel, and round with it as far as they go without letting go
function onWheel(P, s, t, { S, steer }) {
  const [x, y, z, R, tilt, at = 72] = S.wheel, T = tilt * rad, a = at * rad + s * clamp(steer * 2.2, -.75, .75), sa = Math.sin(a), ca = Math.cos(a), cT = Math.cos(T), sT = Math.sin(T);
  chest(P, s, S, x + s * sa * R, y + ca * cT * R, z + ca * sT * R, t.at);
  // the fingers go round the far side; the flatter the wheel's laid, the more they just rest over it
  t.f.set(-.12, -sT * (1 - .55 * sT), cT + (1 - cT) * .55 * sT); t.p.set(-sa, -ca * cT, -ca * sT); ways(P, s, t); t.e.set(.55, -.8, -.25); t.part = 'bar'; return ['fist', .85];
}
// a pair of grips that turn with the front wheel
function onBars(P, s, t, { S, steer, free }) {
  const B = S.bars, g = s > 0 ? B.l : B.r, [ay, az] = B.at; _q.setFromAxisAngle(_b.set(0, Math.cos(B.tilt), Math.sin(B.tilt)), steer);
  _a.set(g[0], g[1] - ay, g[2] - az).applyQuaternion(_q); chest(P, s, S, _a.x, _a.y + ay, _a.z + az, t.at, free);
  t.f.set(-.10 + s * Math.sin(steer), -.30, .95); t.p.set(0, -1, -.35); ways(P, s, t, free); t.e.set(.85, -.25, -.3); t.part = 'bar'; return ['fist', 1];
}
// the top of a lever
function onStick(P, s, t, { S }) {
  const q = s > 0 ? S.sticks.l : S.sticks.r; if (!q) return HOLDS.thigh(P, s, t);
  chest(P, s, S, q[0], q[1], q[2], t.at); t.f.set(-.28, -.18, .94); t.p.set(-.95, -.1, -.3); ways(P, s, t); t.e.set(.6, -.75, -.3); t.part = 'bar'; return ['fist', .9];
}

// How far he's on his own feet under the paraglider (1), rather than sat back in the harness (0)
export const standing = A => A.landed || A.wing === undefined ? 1 : Math.min(1, A.flare * 1.3);
// its brake handles, on their lines. w: how far the wing's up, b: how hard that side's pulled, st: how far he's standing. x out to that side
export const brakeAt = (w, b, st, out) => { const u = Math.min(1, w * 1.5); return out.set(.37 - .09 * u + .04 * b * u, .95 + (.55 + .17 * st - .55 * b) * u, .16 - .03 * u + .05 * b * u); };
function onBrakes(P, s, t, { S, A }) {
  let b = Math.min(1, (s > 0 ? A.brkL : A.brkR) || 0); brakeAt(A.wing || 0, b, standing(A), _a); b = Math.max(b, 1 - Math.min(1, (A.wing || 0) * 1.5));      // (hanging down by his sides, he holds them like he does pulled)
  chest(P, s, S, _a.x * s, _a.y, _a.z, t.at);
  t.f.set(0, .93 - .85 * b, .35 + .65 * b); t.p.set(0, -.35 - .65 * b, .93 - .85 * b); ways(P, s, t); t.e.set(.6, -.8 + b, -.2 - .6 * b); t.part = 'bar'; return ['fist', 1];
}

/* ---------- getting close enough ---------- */
// Not everybody's arms are as long, and with the wheel or the bars hard over one hand's a long way off. So they slide up till they can
// reach (on a bike they lean), and as it turns they go after it with that shoulder. How far, for these arms in this seat: [slid up,
// leant forward, turned to the left], for every TURN the front wheels are round to the left. Worked out the first time anybody sits there
const FITS = new WeakMap(), TURN = .17, _f = { at: V(0, 0, 0), f: V(0, 0, 0), p: V(0, 0, 0), e: V(0, 0, 0), part: 'palm' };
function fit(P, S, fn) {
  let M = FITS.get(S); if (!M) FITS.set(S, M = new Map()); const key = P.arm.b + ' ' + P.root.scale.x.toFixed(3); let F = M.get(key); if (F) return F; M.set(key, F = []);
  const B = P.body, T = P.torso, was = [B.position.clone(), B.quaternion.clone(), T.quaternion.clone()], c = [0, 0, 0], a = { S, steer: 0, free: false }, short = s => { if (S.sticks && !(s > 0 ? S.sticks.l : S.sticks.r)) return 0; _f.part = 'palm'; fn(P, s, _f, a); armTo(P, s > 0, _f); return ARM.short; };
  B.quaternion.identity();
  for (let i = 0; i < 5; i++) {
    a.steer = i * TURN;
    for (let n = 0; n < 14; n++) {
      B.position.set(0, P.hipY, P.bz + c[0]); T.rotation.set((S.lean || 0) + c[1], c[2], 0); const l = short(1), r = short(-1); if (l < .003 && r < .003) break;
      if (!i && !S.bars && c[0] < .16) c[0] += Math.max(l, r) * 1.1; else { c[1] = Math.min(.5, c[1] + (l + r) * 1.2); c[2] = clamp(c[2] + (r - l) * 2.4, -.6, .6); }
    }
    F.push(c.slice());
  }
  B.position.copy(was[0]); B.quaternion.copy(was[1]); T.quaternion.copy(was[2]); return F;
}

/* ---------- the lot ---------- */
// How somebody holds themselves in the seat they're in. o: steer (how far the front wheels are turned), crank (how far round the pedals are),
// up (0 sat down, 1 stood up on the pegs), free (they've been moved about it: see offSeat)
export function sitIn(P, o, q = {}) {
  const S = P.seat, k = P.root.scale.x, up = S.rise ? o.up || 0 : 0, dy = up * (S.rise ? S.rise[0] : 0), dz = up * (S.rise ? S.rise[1] : 0);
  q.torsoX = (S.lean || 0) + up * (S.rise ? S.rise[2] : 0); q.headX = (S.head || 0) - up * .25; q.bodyY = dy / k; q.bodyZ = dz / k; q.torsoY = q.headY = 0;
  const fn = S.wheel ? onWheel : S.bars ? onBars : S.sticks ? onStick : null, a = { S, steer: o.steer || 0, free: o.free };
  if (fn && !o.free) { const F = fit(P, S, fn), n = Math.min(3.999, Math.abs(a.steer) / TURN), i = n | 0, by = j => (F[i][j] + (F[i + 1][j] - F[i][j]) * (n - i)) * (1 - up), lean = by(1), round = by(2) * Math.sign(a.steer); q.bodyZ += by(0); q.torsoX += lean; q.torsoY = round; q.headX -= lean * .8; q.headY = -round * .4; }      // (still looking where they're going)
  const foot = (y, z, ball) => { own(P, S, S.x, y, z, _a, o.free); return legTo(P, _a.y - P.hipY - q.bodyY, _a.z - P.bz - q.bodyZ, ball, _l); };
  for (let i = 0; i < 2; i++) { const K = i ? 'R' : 'L', g = S.pedals;
    if (g) { const a = (o.crank || 0) + (i ? Math.PI : 0); foot(g.at[0] + .012 - g.r * Math.cos(a), g.at[1] - g.r * Math.sin(a), true); }
    else if (S.pegs) foot(S.pegs[0], S.pegs[1], true); else if (S.feet) foot(S.feet[i][0], S.feet[i][1]); else if (S.floor) foot(S.floor[0], S.floor[1] - (i ? 0 : .05)); else { _l.hip = -1.5; _l.knee = 1.45; }
    q['hip' + K] = _l.hip; q['knee' + K] = _l.knee; }
  q.L = q.R = fn ? [fn, a] : 'thigh'; q.lock = q.legs = 1; return q;
}
// How they hang under the paraglider (A: how it's flying): running the wing up, sat back in the harness with the brakes in their hands, legs down for the flare
export function hangIn(P, A) {
  const S = P.seat, up = P.hipY - S.hip / P.root.scale.x, f = standing(A), q = { torsoY: 0, headY: 0, bodyZ: 0 };      // (up: from sitting in it to standing on their own feet)
  if (A.landed || A.wing === undefined) {
    const r = Math.min(1, (A.spd || 0) / 4.5), h = A.runPh || 0, n = Math.sin(h);
    Object.assign(q, { hipL: -n * .75 * r - .04, hipR: n * .75 * r - .04, kneeL: .08 + Math.max(0, Math.sin(h - 1.3)) * 1.3 * r, kneeR: .08 + Math.max(0, Math.sin(h + Math.PI - 1.3)) * 1.3 * r, torsoX: .05 + .32 * r, headX: -.12 * r, bodyY: up - .01 });
  } else { q.hipL = q.hipR = -1.3 + 1.05 * f; q.kneeL = q.kneeR = .45 - .2 * f; q.torsoX = .05 - .05 * f; q.headX = .1; q.bodyY = up * f; }
  q.L = q.R = [onBrakes, { S, A }]; q.lock = 1; return q;
}
