// The monster truck's own physics: a full rigid body on four independently sprung 66-inch tyres, with a supercharged V8,
// torque converter, two-speed box and locked four-wheel drive behind them. Nothing in here touches the page or three.js, so
// tools/check-monster.mjs can drive it in Node.
//
// Metres, kilograms, seconds, radians. The truck's frame is the game's: origin on the ground under the rear axle, +x left,
// +y up, +z forward. `ground(x, z, fromY)` gives the height of whatever is under a point, looking down from fromY.

export const GEO = {
  R: 0.8445, W: 1.1, wb: 3.6, track: 1.3,         // tyre radius and width, wheelbase, half the track
  hub: 0.766,                                      // hub height at rest (the tyre squats 78 mm under its share of the truck)
  up: 0.4, down: 0.34,                             // wheel travel either way from ride height
  front: 4.3, rear: 1.45, halfW: 1.86, top: 3.1,  // the footprint the rest of the game sees, from the rear axle
  com: [0, 1.24, 1.76],
};
const M = 5200, MW = 330, MS = M - 4 * MW, G = 9.81;
const I = [10800, 12600, 5600];                    // pitch, yaw, roll
const STATIC = MS * G / 4, AIRL = 0.17;            // spring load at ride height; the gas springs stiffen e-fold every 170 mm
const IW = 135;                                    // each tyre and wheel, about its axle
// how far round from straight down each tread station sits, and its share of the carcass stiffness
const SPOKES = [-1.3, -0.98, -0.66, -0.33, 0, 0.33, 0.66, 0.98, 1.3].map(a => [Math.sin(a), Math.cos(a)]);
const KT = 40500, CT = 620;                        // per station (there are two rows of them across the tread)
export const ENGINE = { idle: 1150, stall: 4300, shift: 7000, max: 7900, J: 0.62, low: 1.76, final: 21.2, torque: 1720 };
const RPM = 60 / (2 * Math.PI);
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;

// normalised blown-V8 torque: strong everywhere, fullest from 4,500 to 6,500
function torqueAt(rpm) {
  const x = rpm / 1000;
  return x < 4.5 ? 0.62 + 0.38 * Math.max(0, x) / 4.5 : x < 6.5 ? 1 : Math.max(0.55, 1 - (x - 6.5) * 0.2);
}

// Hull points that can hit the dirt once it's off its wheels: [x, y, z, how much a hit there counts as damage]
const HULL = [];
for (const s of [-1, 1]) HULL.push([s * 0.72, 3.02, 1.35, 1], [s * 0.72, 3.0, 2.35, 1], [s * 0.86, 2.28, 4.1, 1], [s * 0.92, 1.62, 4.5, 0.8],
  [s * 0.94, 2.3, -0.95, 0.9], [s * 0.9, 1.45, -1.12, 0.7], [s * 0.98, 2.3, 1.6, 0.8], [s * 0.45, 0.98, 1.83, 0.3], [s * 0.45, 1.0, 3.2, 0.3], [s * 0.45, 1.0, 0.45, 0.3]);

export function createMonster(ground) {
  const wheel = (x, z, front) => ({ x, z, front, s: 0, v: 0, w: 0, spin: 0, zx: 0, zy: 0, N: 0, on: false, slip: 0, slipX: 0, gx: 0, gy: 0, gz: 0, steer: 0, squash: 0, pos: [0, 0, 0], hit: 0, land: 0, air: 0 });
  const T = GEO.track;
  const sim = {
    p: [0, 0, 0], q: [0, 0, 0, 1], v: [0, 0, 0], w: [0, 0, 0],     // centre of mass: position, attitude, velocity; angular velocity (world)
    wheels: [wheel(T, 0, false), wheel(-T, 0, false), wheel(T, GEO.wb, true), wheel(-T, GEO.wb, true)],    // rear left, rear right, front left, front right
    steerF: 0, steerR: 0, rpm: 0, gear: 1, shift: 0, load: 0, boost: 0, thr: 0, brake: 0, launch: 0, limiter: 0, pops: 0,
    air: true, airT: 0, onRoof: 0, up: 1, vF: 0, vL: 0, hits: [], peakN: 0, crab: false, grip: 1, R: new Float64Array(9), ok: true,
    accel: 0, tip: 0,
  };
  const R = sim.R, F = [0, 0, 0], TQ = [0, 0, 0];

  function basis() {
    const [x, y, z, w] = sim.q;
    R[0] = 1 - 2 * (y * y + z * z); R[1] = 2 * (x * y - w * z); R[2] = 2 * (x * z + w * y);
    R[3] = 2 * (x * y + w * z); R[4] = 1 - 2 * (x * x + z * z); R[5] = 2 * (y * z - w * x);
    R[6] = 2 * (x * z - w * y); R[7] = 2 * (y * z + w * x); R[8] = 1 - 2 * (x * x + y * y);
  }
  // a point in the truck's frame, in the world
  sim.toWorld = (x, y, z, out = [0, 0, 0]) => {
    const [cx, cy, cz] = GEO.com, a = x - cx, b = y - cy, c = z - cz;
    out[0] = sim.p[0] + R[0] * a + R[1] * b + R[2] * c; out[1] = sim.p[1] + R[3] * a + R[4] * b + R[5] * c; out[2] = sim.p[2] + R[6] * a + R[7] * b + R[8] * c; return out;
  };
  sim.velAt = (P, out = [0, 0, 0]) => {
    const a = P[0] - sim.p[0], b = P[1] - sim.p[1], c = P[2] - sim.p[2], w = sim.w, v = sim.v;
    out[0] = v[0] + w[1] * c - w[2] * b; out[1] = v[1] + w[2] * a - w[0] * c; out[2] = v[2] + w[0] * b - w[1] * a; return out;
  };
  function push(P, fx, fy, fz) {
    F[0] += fx; F[1] += fy; F[2] += fz;
    const a = P[0] - sim.p[0], b = P[1] - sim.p[1], c = P[2] - sim.p[2];
    TQ[0] += b * fz - c * fy; TQ[1] += c * fx - a * fz; TQ[2] += a * fy - b * fx;
  }
  // set it down somewhere: x, y (ground under the rear axle), z and heading, level or at a given pitch and roll (YXZ order, as the game has them)
  sim.place = (x, y, z, yaw, pitch = 0, roll = 0) => {
    const c1 = Math.cos(pitch / 2), s1 = Math.sin(pitch / 2), c2 = Math.cos(yaw / 2), s2 = Math.sin(yaw / 2), c3 = Math.cos(roll / 2), s3 = Math.sin(roll / 2);
    sim.q = [s1 * c2 * c3 + c1 * s2 * s3, c1 * s2 * c3 - s1 * c2 * s3, c1 * c2 * s3 - s1 * s2 * c3, c1 * c2 * c3 + s1 * s2 * s3];
    sim.p = [0, 0, 0]; basis(); const o = sim.toWorld(0, 0, 0); sim.p = [x - o[0], y - o[1], z - o[2]];
    sim.v = [0, 0, 0]; sim.w = [0, 0, 0]; sim.steerF = sim.steerR = 0; sim.gear = 1; sim.shift = 0; sim.air = false; sim.airT = 0; sim.onRoof = 0; sim.launch = 0; sim.tip = 0; sim.hits.length = 0;
    for (const k of sim.wheels) Object.assign(k, { s: 0, v: 0, w: 0, zx: 0, zy: 0, N: 0, on: true, slip: 0, slipX: 0, air: 0 });
  };
  // where the game keeps the truck: origin, yaw, pitch and roll (YXZ)
  sim.pose = () => {
    const o = sim.toWorld(0, 0, 0), pitch = Math.asin(clamp(-R[5], -1, 1));
    return { x: o[0], y: o[1], z: o[2], yaw: Math.atan2(R[2], R[8]), pitch, roll: Math.atan2(R[3], R[4]) };
  };
  // an outside shove (another machine, a wall): a change of velocity on the flat plus a change of yaw rate, with the lean that goes with it
  sim.shove = (dx, dz, dr, h = 0) => {
    sim.v[0] += dx; sim.v[2] += dz; sim.w[1] += dr;
    sim.w[0] += -dz * h; sim.w[2] += dx * h;
  };

  const P = [0, 0, 0], HV = [0, 0, 0], Q = [0, 0, 0];
  const hAt = (x, z, y) => ground(x, z, y);

  function wheelForces(k, h, i) {
    const ux = R[1], uy = R[4], uz = R[7];                                  // the truck's up
    const cs = Math.cos(k.steer), sn = Math.sin(k.steer);
    // solid axles: the tyre leans with the line between its two hubs
    const mate = sim.wheels[i ^ 1], lean = (k.s - mate.s) / (2 * GEO.track) * Math.sign(k.x);      // + = left hub higher
    let ax = R[0] * cs - R[2] * sn, ay = R[3] * cs - R[5] * sn, az = R[6] * cs - R[8] * sn;        // the axle line, towards the left
    ax += ux * lean; ay += uy * lean; az += uz * lean; const al = 1 / Math.hypot(ax, ay, az); ax *= al; ay *= al; az *= al;
    let fx = ay * uz - az * uy, fy = az * ux - ax * uz, fz = ax * uy - ay * ux;                     // forward: axle x up
    fx = -fx; fy = -fy; fz = -fz; { const fl = 1 / Math.hypot(fx, fy, fz); fx *= fl; fy *= fl; fz *= fl; if (fx * R[2] + fy * R[5] + fz * R[8] < 0) { fx = -fx; fy = -fy; fz = -fz; } }
    // "down" for the tread: square to the axle and to forward
    let dx = -(fy * az - fz * ay), dy = -(fz * ax - fx * az), dz = -(fx * ay - fy * ax); if (dx * ux + dy * uy + dz * uz > 0) { dx = -dx; dy = -dy; dz = -dz; }
    sim.toWorld(k.x, GEO.hub + k.s, k.z, P); k.pos[0] = P[0]; k.pos[1] = P[1]; k.pos[2] = P[2];
    sim.velAt(P, HV); { const along = HV[0] * ux + HV[1] * uy + HV[2] * uz, e = k.v - along; HV[0] += ux * e; HV[1] += uy * e; HV[2] += uz * e; }
    // the carcass: tread stations pressed in along their own radii by whatever ground, step or bonnet they meet
    let Nx = 0, Ny = 0, Nz = 0, Cx = 0, Cy = 0, Cz = 0, sum = 0, deep = 0;
    const from = P[1] + 0.55, hw = GEO.W * 0.31;
    for (let side = -1; side <= 1; side += 2) {
      const ox = P[0] + ax * hw * side, oy = P[1] + ay * hw * side, oz = P[2] + az * hw * side;
      for (let j = 0; j < SPOKES.length; j++) {
        const sp = SPOKES[j], rx = dx * sp[1] + fx * sp[0], ry = dy * sp[1] + fy * sp[0], rz = dz * sp[1] + fz * sp[0];
        if (ry > -0.12 && uy > 0.3) continue;
        const tx = ox + rx * GEO.R, ty = oy + ry * GEO.R, tz = oz + rz * GEO.R, gh = hAt(tx, tz, from) - ty;
        if (gh <= 0) continue;
        // walk in along the radius to where it comes out of the ground
        let pen = Math.min(gh / Math.max(0.35, -ry), 0.42);
        if (sp[1] < 0.9 && pen > 0.05) { const st = GEO.R - pen * 0.5, m = hAt(ox + rx * st, oz + rz * st, from) - (oy + ry * st); if (m <= 0) pen *= 0.5 * (gh / (gh - m)); }
        const rate = HV[0] * rx + HV[1] * ry + HV[2] * rz;                   // + = still being pressed in
        const f = (k.flat ? 0.3 : 1) * Math.max(0, KT * pen * (1 + 2.4 * pen) * (rate < 0 ? 1 - Math.min(0.55, -rate * 0.4) : 1) + CT * Math.min(1, pen * 14) * rate); if (!f) continue;
        Nx -= rx * f; Ny -= ry * f; Nz -= rz * f; sum += f; Cx += tx * f; Cy += (ty + pen * -ry) * f; Cz += tz * f; if (pen > deep) deep = pen;
      }
    }
    const was = k.on; k.squash += (deep - k.squash) * Math.min(1, h * 60);
    if (!sum) { k.on = false; k.N = 0; k.air += h; k.zx *= 0.9; k.zy *= 0.9; k.slip = k.slipX = 0; k.Fx = 0; k.n = null; k.f = [0, 0, 0]; k.c = null; return; }
    k.on = true; const N = Math.hypot(Nx, Ny, Nz), nx = Nx / N, ny = Ny / N, nz = Nz / N; Cx /= sum; Cy /= sum; Cz /= sum; k.gx = Cx; k.gy = Cy; k.gz = Cz;
    if (!was && k.air > 0.1) { const vin = -(HV[0] * nx + HV[1] * ny + HV[2] * nz); if (vin > 0.9) k.land = Math.max(k.land, vin); } k.air = 0;
    // along and across the contact
    let tx = ay * nz - az * ny, ty = az * nx - ax * nz, tz = ax * ny - ay * nx; if (tx * fx + ty * fy + tz * fz < 0) { tx = -tx; ty = -ty; tz = -tz; } { const l = 1 / Math.max(1e-6, Math.hypot(tx, ty, tz)); tx *= l; ty *= l; tz *= l; }
    let sx = ny * tz - nz * ty, sy = nz * tx - nx * tz, sz = nx * ty - ny * tx;       // sideways (towards the left)
    const roll = HV[0] * tx + HV[1] * ty + HV[2] * tz, Re = GEO.R - deep * 0.5, long = roll - k.w * Re, lat = HV[0] * sx + HV[1] * sy + HV[2] * sz;
    // the tread as bristles: they bend with the slip, get carried out of the contact as the wheel rolls, and let go past what the load holds
    const slipV = Math.hypot(long, lat), carry = Math.max(Math.abs(roll), Math.abs(k.w * Re)) / 0.55;
    const ks = 225000;
    k.zx = (k.zx + long * h) / (1 + carry * h); k.zy = (k.zy + lat * h) / (1 + carry * h);
    const muD = (k.flat ? 0.72 : 1) * sim.grip * (0.98 - 0.16 * clamp((slipV - 2) / 7, 0, 1)) * (1 - 0.1 * clamp(N / 30000 - 1, 0, 1)), cap = muD * N;
    const lm = 1 - 0.42 * sim.tip * (Math.sign(k.x) === sim.tipSide ? 1 : 0);                      // (about to go over: the loaded pair slides rather than digging in)
    let fL = -(ks * k.zx + 1500 * long), fS = -(ks * k.zy + 1500 * lat) * 1; const mag = Math.hypot(fL, fS / lm);
    if (mag > cap) { const c = cap / mag; fL *= c; fS *= c; const zc = Math.max(c, 0.2); k.zx *= zc; k.zy *= zc; }
    k.Fx = fL * Re; k.slip = slipV; k.slipX = -long; k.N = N; k.c = [Cx, Cy, Cz]; k.latS = lat; k.roll = roll;
    k.f = [Nx + tx * fL + sx * fS, Ny + ty * fL + sy * fS, Nz + tz * fL + sz * fS];
  }

  function engine(h, inp) {
    const E = ENGINE, W = sim.wheels, wAvg = (W[0].w + W[1].w + W[2].w + W[3].w) / 4;
    const cutT = sim.limiter > 0; sim.limiter = Math.max(0, sim.limiter - h);
    const thr = cutT ? 0 : sim.shift > 0 ? sim.thr * 0.35 : sim.thr;
    const we = sim.rpm / RPM, ratio = (sim.gear < 0 ? -E.low : sim.gear === 1 ? E.low : 1) * E.final, wt = wAvg * ratio;
    const SR = clamp(wt / Math.max(we, 40), -1, 1.4), kp = E.torque * 0.96 / Math.pow(E.stall / RPM, 2);
    const cap = SR < 0.82 ? 1 : (1 - SR) / 0.18;                              // (negative past 1: the wheels drive the engine, and it holds them back)
    let Tp = kp * we * we * clamp(cap, -0.35, 1), TR = SR < 0.85 ? 1.95 - 0.95 * Math.max(0, SR) / 0.85 : 1;
    if (sim.rpm < 1500 && sim.thr < 0.05) Tp *= 0.25;                          // idling in gear with a foot near the brake
    let Tt = Tp * TR; if (inp.hold) Tt = 0; if (sim.shift > 0) Tt *= 0.45;
    // engine side: fuel, friction, blower drag, idle control
    const fuel = E.torque * torqueAt(sim.rpm) * Math.pow(thr, 1.15), drag = 40 + 0.033 * sim.rpm, idle = sim.rpm < E.idle && sim.on ? (E.idle - sim.rpm) * 2.2 + drag : 0;
    sim.rpm += (sim.on ? fuel + idle - drag : -drag * 2) / E.J * h * RPM - (inp.hold ? kp * we * we * 0.93 : Tp) / E.J * h * RPM;
    if (sim.rpm > E.max) { sim.rpm = E.max; sim.limiter = 0.07; } if (sim.rpm < 0) sim.rpm = 0;
    sim.load += ((thr > 0.03 ? 0.25 + 0.75 * thr : 0) - sim.load) * Math.min(1, 14 * h);
    sim.boost += (thr * clamp((sim.rpm - 1400) / 4200, 0, 1) - sim.boost) * Math.min(1, 9 * h);
    // the two-speed box
    if (sim.shift > 0) sim.shift -= h;
    else if (sim.gear > 0) {
      if (inp.throttle < -0.02 && sim.vF < 0.6) sim.gear = -1;
      else if (sim.gear === 1 && sim.rpm > E.shift && sim.vF / GEO.R * E.low * E.final * RPM > 5100 && sim.grounded) { sim.gear = 2; sim.shift = 0.22; }
      else if (sim.gear === 2 && Math.abs(wAvg) * E.final * RPM < (sim.thr > 0.8 ? 2500 : 1900)) { sim.gear = 1; sim.shift = 0.16; }
    } else if (inp.throttle > 0.02 && sim.vF > -0.6) sim.gear = 1;
    return Tt * ratio;
  }

  function sub(h, inp) {
    basis(); F[0] = F[1] = F[2] = 0; TQ[0] = TQ[1] = TQ[2] = 0;
    const W = sim.wheels, ux = R[1], uy = R[4], uz = R[7];
    sim.vF = sim.v[0] * R[2] + sim.v[1] * R[5] + sim.v[2] * R[8]; sim.vL = sim.v[0] * R[0] + sim.v[1] * R[3] + sim.v[2] * R[6];
    // pedals: forward throttle, or brake; pulling back brakes and then backs up
    let thr = 0, brk = inp.brake || 0; const t = inp.throttle || 0;
    if (t > 0.02) { if (sim.vF < -0.8 && sim.gear < 0) brk = Math.max(brk, t); else thr = t; }
    else if (t < -0.02) { if (sim.vF > 0.7) brk = Math.max(brk, -t); else thr = -t * clamp(1 - (-sim.vF - 5.5) / 1.8, 0, 1) * 0.62; }
    if (inp.hold) thr = Math.max(0, t);
    const nose = R[5] * -1, up = Math.asin(clamp(-nose, -1, 1));                                  // + = nose up
    sim.upT = up > 0.2 ? Math.min(2, (sim.upT || 0) + h) : Math.max(0, (sim.upT || 0) - 3 * h); const lid = 0.46 - 0.2 * clamp((sim.vF - 6) / 6, 0, 1) - 0.26 * clamp((sim.upT - 0.9) / 0.8, 0, 1);
    if (sim.vF > -1 && sim.grounded && up > lid) thr *= clamp(1 - (up - lid) / 0.25, 0, 1);      // (stood right up: he feathers it rather than going over backwards)
    // rolling to a stop with nothing held: it sits on the brakes
    if (Math.abs(t) < 0.02 && Math.abs(sim.vF) < 0.9 && !inp.hold) brk = Math.max(brk, 0.35);
    // it slides, and it'll swap ends if he asks it to: a tug of handbrake, then full lock and full noise keeps it going round; otherwise he catches it: off the gas a bit and opposite lock
    const spd = Math.hypot(sim.vF, sim.vL), yr = sim.w[1], beta = spd > 3 ? Math.atan2(sim.vL, Math.max(0.5, Math.abs(sim.vF))) : 0, loose = sim.loose = inp.park && spd > 1.5 ? 1 : Math.abs(inp.steer || 0) > 0.75 && t > 0.7 ? sim.loose || 0 : Math.max(0, (sim.loose || 0) - 2.5 * h), yMax = 0.62 + 1.25 * loose + 0.35 * clamp(1 - spd / 7, 0, 1), over = Math.max(0, Math.abs(yr) - yMax);
    if (sim.grounded && !inp.hold) thr *= 1 - clamp((Math.abs(beta) - (0.42 + 1.4 * loose)) / 0.5, 0, 0.8);
    if (sim.grounded && uy > 0.8 && over > 0) TQ[1] -= Math.sign(yr) * Math.min(over, 1.2) * 62000 * sim.grip;
    sim.thr += clamp(thr - sim.thr, -12 * h, 9 * h); sim.brake += clamp(brk - sim.brake, -9 * h, 7 * h);
    const drive = engine(h, inp);
    // steering rams: they take a moment, and give less lock the faster you're going; the back axle steers the other way at low speed
    const v2 = Math.max(sim.vF * sim.vF, 1), lim = Math.min(0.5, Math.atan(GEO.wb * 9.2 / v2) + 0.055), st = clamp(inp.steer || 0, -1, 1);
    const wantF = -st * lim, rk = sim.crab ? 1 : -clamp(1 - (Math.abs(sim.vF) - 3) / 6, 0, 1), wantR = -st * Math.min(lim, 0.4) * rk * (sim.crab ? clamp(1 - (Math.abs(sim.vF) - 6) / 8, 0.12, 1) : 1);
    const rate = (Math.abs(wantF) < Math.abs(sim.steerF) ? 1.5 : 1.05) * h; sim.steerF += clamp(wantF - sim.steerF, -rate, rate); sim.steerR += clamp(wantR - sim.steerR, -rate * 0.85, rate * 0.85);
    // is it going over? (one side light, still rolling that way)
    const Lside = W[0].N + W[2].N, Rside = W[1].N + W[3].N, tot = Lside + Rside, rollRate = sim.w[0] * R[2] + sim.w[1] * R[5] + sim.w[2] * R[8];
    const tp = tot > 4000 ? clamp((Math.abs(Lside - Rside) / tot - 0.72) / 0.28, 0, 1) : 0; sim.tip += (tp - sim.tip) * Math.min(1, 12 * h); sim.tipSide = Lside > Rside ? 1 : -1;

    for (let i = 0; i < 4; i++) { const k = W[i]; k.steer = k.front ? sim.steerF : sim.steerR; wheelForces(k, h, i); }
    let on = 0, wAvg = 0; for (const k of W) { if (k.on) on++; wAvg += k.w / 4; } sim.grounded = on > 0;
    // a metre of tread doesn't like being turned on the spot: each tyre drags against the truck swinging round
    { const wy = sim.w[1]; for (const k of W) if (k.on) { const tw = Math.abs(wy) * 0.34, m = sim.grip * 0.8 * k.N * 0.34 * tw / Math.hypot(tw, Math.abs(k.roll || 0) * 0.5 + 0.25); TQ[1] -= Math.sign(wy) * m; } }
    let react = 0;
    for (let i = 0; i < 4; i++) {
      const k = W[i], f = k.f, fu = f[0] * ux + f[1] * uy + f[2] * uz;
      // gas spring, damper (firmer on the way back out) and the stops at each end
      const at = sim.toWorld(k.x, GEO.hub + k.s, k.z, Q), vb = sim.velAt(at, HV), bu = vb[0] * ux + vb[1] * uy + vb[2] * uz, sd = k.v - bu;
      let Fs = STATIC * Math.exp(clamp(k.s, -0.6, 0.5) / AIRL);
      const damp = sd > 0 ? 5200 * sd / (1 + 0.1 * sd) : 17000 * sd / (1 - 0.07 * sd); Fs += damp;
      if (k.s > GEO.up) Fs += (k.s - GEO.up) * (sd > 0 ? 520000 : 170000) + Math.max(0, sd) * 9000; if (k.s < -GEO.down) Fs += (k.s + GEO.down) * 300000 + Math.min(0, sd) * 6000;
      k.Fs = Fs;
      k.v += ((fu - Fs) / MW - G * uy) * h; k.s = clamp(k.s + (k.v - bu) * h, -GEO.down - 0.12, GEO.up + 0.12);
      // the body: spring load up the strut, everything else through the links at the hub
      push(at, ux * Fs + (f[0] - ux * fu), uy * Fs + (f[1] - uy * fu), uz * Fs + (f[2] - uz * fu));
      // those link forces really act down where the tyre meets the ground, so they lean and pitch it too
      if (k.c) { const g = 1, lx = f[0] - ux * fu, ly = f[1] - uy * fu, lz = f[2] - uz * fu, a = (k.c[0] - at[0]) * g, b = (k.c[1] - at[1]) * g, c = (k.c[2] - at[2]) * g; TQ[0] += b * lz - c * ly; TQ[1] += c * lx - a * lz; TQ[2] += a * ly - b * lx; }
      // spin: engine, brakes, the ground, and the locked diffs dragging all four to one speed
      const share = drive / 4, w0 = k.w; let Tq = share - (k.on ? k.Fx : 0) + (wAvg - k.w) * 2600;
      k.w += Tq / IW * h; const Tb = (sim.brake * 9000 + (k.front ? 0 : (inp.park || 0) * 9000) + (k.on ? 60 + k.N * 0.012 : 25)) / IW * h; k.w -= clamp(k.w, -Tb, Tb);
      k.w = clamp(k.w, -60, 60); k.spin += k.w * h;
      react += (k.w - w0) / h * IW;                                       // (what the wheel gained, the truck gives up: throttle lifts the nose in the air, brakes drop it)
    }
    // that reaction turns the body about its own axle line
    const lift = -react * (on ? 1 : 0.8); TQ[0] += R[0] * lift; TQ[1] += R[3] * lift; TQ[2] += R[6] * lift;

    // hull against the ground
    let hull = 0;
    if (uy < 0.86 || Math.abs(R[5]) > 0.3 || sim.peakN > 90000 || (sim.sampleHull = (sim.sampleHull | 0) + 1) % 4 === 0) for (const H of HULL) {
      sim.toWorld(H[0], H[1], H[2], Q); const gh = hAt(Q[0], Q[2], Q[1] + 0.7), pen = Math.min(gh - Q[1], 0.45); if (pen <= 0) continue; hull++;
      sim.velAt(Q, HV); const n = Math.max(0, 210000 * pen - 15000 * HV[1]), vt = Math.hypot(HV[0], HV[2]), mu = 0.55 * n * Math.min(1, vt / 0.4) / Math.max(vt, 1e-3);
      push(Q, -HV[0] * mu, n, -HV[2] * mu);
      if (HV[1] < -1.6 || vt > 3.5) sim.hits.push({ x: Q[0], y: gh, z: Q[2], v: Math.max(0, -HV[1]), t: vt, k: H[3], lx: H[0], ly: H[1], lz: H[2] });
    }
    sim.hull = hull;

    // a little of the driver's skill: in the air it damps the wobble and the stick trims roll; on the ground nothing helps
    if (!on && !hull) { const Lr = rollRate, c = 1500; TQ[0] -= R[2] * Lr * c; TQ[1] -= R[5] * Lr * c; TQ[2] -= R[8] * Lr * c; TQ[1] -= sim.w[1] * 1500;
      // and it wants to fly nose along the arc: enough that a clean jump lands flat, little enough that throttle and brake still tip it
      const arc = Math.atan2(sim.v[1], Math.max(4, Math.hypot(sim.v[0], sim.v[2]))) * 0.55, pr = sim.w[0] * R[0] + sim.w[1] * R[3] + sim.w[2] * R[6], k = -(arc - up) * 26000 * R[4] - pr * 17000;
      TQ[0] += R[0] * k; TQ[1] += R[3] * k; TQ[2] += R[6] * k; }

    // nose high on the back tyres (a wheelie, or climbing something): he catches it on the brake before it goes over
    if (on && up > 0.4 && uy > 0.1) { const pr = -(sim.w[0] * R[0] + sim.w[1] * R[3] + sim.w[2] * R[6]), k = (up - 0.4) * 70000 + Math.max(0, pr) * 26000 * Math.min(1, (up - 0.4) * 5); TQ[0] += R[0] * k; TQ[1] += R[3] * k; TQ[2] += R[6] * k; }

    // launch: a held launch gives the back tyres a hit that stands it up
    if (sim.launch > 0) { sim.launch -= h; if (W[0].on || W[1].on) { const k = 26000 * Math.min(1, sim.launch * 5) * sim.thr * clamp(1 - Math.max(0, up) / 0.4, 0, 1); TQ[0] -= R[0] * k; TQ[1] -= R[3] * k; TQ[2] -= R[6] * k; } }

    // air drag, then integrate. Up the strut only the sprung mass moves; along the ground the whole truck does.
    const sp = Math.hypot(sim.v[0], sim.v[1], sim.v[2]); for (let i = 0; i < 3; i++) F[i] -= sim.v[i] * sp * 1.7;
    const Fu = F[0] * ux + F[1] * uy + F[2] * uz, a = [ux, uy, uz];
    for (let i = 0; i < 3; i++) { sim.v[i] += (a[i] * Fu / MS + (F[i] - a[i] * Fu) / M - (i === 1 ? G : 0)) * h; sim.p[i] += sim.v[i] * h; }
    // spin, in the truck's own axes
    const wx = sim.w[0] * R[0] + sim.w[1] * R[3] + sim.w[2] * R[6], wy = sim.w[0] * R[1] + sim.w[1] * R[4] + sim.w[2] * R[7], wz = sim.w[0] * R[2] + sim.w[1] * R[5] + sim.w[2] * R[8];
    const tx = TQ[0] * R[0] + TQ[1] * R[3] + TQ[2] * R[6], ty = TQ[0] * R[1] + TQ[1] * R[4] + TQ[2] * R[7], tz = TQ[0] * R[2] + TQ[1] * R[5] + TQ[2] * R[8];
    const nx = clamp(wx + (tx - (I[2] - I[1]) * wy * wz) / I[0] * h, -6, 6), ny = clamp(wy + (ty - (I[0] - I[2]) * wz * wx) / I[1] * h, -4.5, 4.5), nz = clamp(wz + (tz - (I[1] - I[0]) * wx * wy) / I[2] * h, -6, 6);
    sim.w[0] = R[0] * nx + R[1] * ny + R[2] * nz; sim.w[1] = R[3] * nx + R[4] * ny + R[5] * nz; sim.w[2] = R[6] * nx + R[7] * ny + R[8] * nz;
    const [qx, qy, qz, qw] = sim.q, [ox, oy, oz] = sim.w, hh = h / 2;
    let a0 = qx + (ox * qw + oy * qz - oz * qy) * hh, a1 = qy + (oy * qw + oz * qx - ox * qz) * hh, a2 = qz + (oz * qw + ox * qy - oy * qx) * hh, a3 = qw - (ox * qx + oy * qy + oz * qz) * hh;
    const l = 1 / Math.hypot(a0, a1, a2, a3); sim.q[0] = a0 * l; sim.q[1] = a1 * l; sim.q[2] = a2 * l; sim.q[3] = a3 * l;
  }

  // inp: throttle -1..1, steer -1..1 (right +), brake 0..1, park 0..1, hold (brakes and throttle together: build revs for a launch)
  sim.step = (dt, inp) => {
    sim.hits.length = 0; for (const k of sim.wheels) k.land = 0;
    const v0 = sim.vF, n = Math.max(1, Math.ceil(dt * 240 - 0.01)), h = dt / n;
    if (sim.wasHold && !inp.hold && inp.throttle > 0.7 && sim.rpm > 3200 && Math.abs(sim.vF) < 1.5) sim.launch = 0.55; sim.wasHold = !!inp.hold;
    for (let i = 0; i < n; i++) sub(h, inp);
    basis(); sim.up = R[4]; sim.accel += ((sim.vF - v0) / dt - sim.accel) * Math.min(1, 10 * dt);
    const on = sim.wheels.filter(k => k.on).length;
    if (on || sim.hull) { sim.air = false; } else { if (!sim.air) sim.airT = 0; sim.air = true; sim.airT += dt; }
    // on its lid or its side and stopped: after a moment the driver rocks it back over
    const slow = Math.hypot(...sim.v) < 1.6 && Math.hypot(...sim.w) < 1.2;
    sim.onRoof = sim.up < 0.45 && slow ? sim.onRoof + dt : sim.up < 0.45 && sim.onRoof > 1.6 ? sim.onRoof : 0;
    if (sim.onRoof > 1.6) sim.right(dt);
    if (![...sim.p, ...sim.q, ...sim.v, ...sim.w].every(Number.isFinite)) sim.ok = false;
    sim.peakN = Math.max(...sim.wheels.map(k => k.N));
  };
  // roll it back on its wheels about its own length, lifting it just enough to clear
  sim.right = (dt) => {
    const lx = R[3], sgn = lx > 0 ? -1 : 1, up = R[4], need = Math.min(2.6, 1.1 + (1 - up) * 1.4);
    const cur = sim.w[0] * R[2] + sim.w[1] * R[5] + sim.w[2] * R[8], add = clamp(sgn * need - cur, -9 * dt, 9 * dt);
    sim.w[0] += R[2] * add; sim.w[1] += R[5] * add; sim.w[2] += R[8] * add; if (sim.v[1] < 0.9 && up < 0.3) sim.v[1] += (G + 3) * dt;
  };
  sim.kick = () => { sim.on = true; if (sim.rpm < 300) sim.rpm = ENGINE.idle * 1.5; };
  return sim;
}

// The ground as the tyres feel it: heights cached on a 25 cm grid (a raycast each is far too dear to do for every tread station),
// looked up again every second or so because sheds fall, dirt gets dumped and cars get flattened.
export function createGroundCache(read, step = 0.25, life = 1.1) {
  const N = 256, H = new Float32Array(N * N), X = new Int32Array(N * N).fill(1 << 30), Z = new Int32Array(N * N), T = new Float32Array(N * N), Y = new Float32Array(N * N);
  const c = { now: 0, reads: 0, extra: null };
  function cell(i, j, from) {
    const a = ((i & (N - 1)) * N) + (j & (N - 1));
    if (X[a] !== i || Z[a] !== j || T[a] < c.now || Math.abs(Y[a] - from) > 1.2) { X[a] = i; Z[a] = j; T[a] = c.now + life * (0.75 + 0.5 * ((i * 7 + j * 13 & 15) / 15)); Y[a] = from; H[a] = read(i * step, j * step, from); c.reads++; }
    return H[a];
  }
  c.at = (x, z, from) => {
    const u = x / step, v = z / step, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
    const y = (cell(i, j, from) * (1 - b) + cell(i, j + 1, from) * b) * (1 - a) + (cell(i + 1, j, from) * (1 - b) + cell(i + 1, j + 1, from) * b) * a;
    return c.extra ? c.extra(x, z, y, from) : y;
  };
  c.clear = () => X.fill(1 << 30);
  return c;
}
