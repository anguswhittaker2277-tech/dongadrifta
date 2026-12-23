// Cars that drive themselves round the yard loop on the game's own physics, for the multiplayer tests.
import { CARS, MODES, RATE, STEP, SURFACES, newCar, stepCar } from '../car-physics.mjs';
import { COURSES } from '../yard-rules.mjs';
import { packCar } from '../multiplayer.mjs';

const turned = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (x, lo, hi) => Math.max(lo, Math.min(x, hi));
const { pts, r } = COURSES.ground;

// A smooth line through the points, every half metre or so, with how sharply it bends.
export function smooth(route) {
  const line = [];
  for (let i = 0; i < route.length; i++) {
    const [a, b, c, d] = [-1, 0, 1, 2].map(k => route[(i+k+route.length)%route.length]), n = Math.round(Math.hypot(c[0]-b[0], c[1]-b[1])*2);
    for (let k = 0; k < n; k++) {
      const t = k/n, at = j => .5*(2*b[j] + (c[j]-a[j])*t + (2*a[j]-5*b[j]+4*c[j]-d[j])*t*t + (3*b[j]-a[j]-3*c[j]+d[j])*t**3);
      line.push({ x: at(0), z: at(1), point: k === 0 ? i : -1 });
    }
  }
  const N = line.length, on = i => line[(i%N+N)%N];
  for (let i = 0; i < N; i++) { const p = on(i), q = on(i+1); p.far = Math.hypot(q.x-p.x, q.z-p.z); p.way = Math.atan2(q.x-p.x, q.z-p.z); }
  for (let i = 0; i < N; i++) on(i).bend = Math.abs(turned(on(i+4).way - on(i-4).way))/8/on(i).far;
  return on.all = line, on;
}
// Straight through the checkpoints, where there's nothing in the way.
const open = smooth(pts);

// Somewhere on that line: so many metres before a checkpoint, facing along it.
export function before(point, back = 0, on = open) {
  let i = on.all.length + on.all.findIndex(p => p.point === point);
  for (let left = back; left > 0; left -= on(i).far) i--;
  const p = on(i); return { x: p.x, z: p.z, yaw: p.way };
}
// How fast it can be going at each place, and still slow down for what's next.
function speeds(on, pace) {
  const line = on.all, N = line.length, most = line.map(p => Math.min(50, Math.sqrt(pace*12/Math.max(.002, p.bend))));
  for (let k = 2*N; k > 0; k--) { const i = k%N, j = (k+1)%N; most[i] = Math.min(most[i], Math.sqrt(most[j]**2 + 2*pace*8*line[i].far)); }
  return most;
}
// Round the line as if on rails, for where the yard has things in the way: where it is and how fast after each so many seconds.
export function rails(point, back, { pace = .7, on = open } = {}) {
  const N = on.all.length, most = speeds(on, pace); let v = 0, u = 0, i = N + on.all.findIndex(p => p.point === point);
  for (let left = back; left > 0; left -= on(i).far) i--;
  return dt => {
    v = Math.min(v + pace*7*dt, most[(i%N+N)%N]);
    for (u += v*dt; u >= on(i).far; i++) u -= on(i).far;
    const p = on(i), q = on(i+1), k = u/p.far, yaw = p.way + turned(q.way-p.way)*k;
    return { x: p.x + (q.x-p.x)*k, z: p.z + (q.z-p.z)*k, yaw, vx: v*Math.sin(yaw), vz: v*Math.cos(yaw) };
  };
}
// Somebody at the wheel. Given where the car is, it works the pedals and the wheel to get it round. pace is how close to
// the limit it goes, 1 being all it's got.
export function pilot(name = 'bmw', { pace = .7, on = open } = {}) {
  const line = on.all, N = line.length, most = speeds(on, pace), { wb } = CARS[name]; let at = -1;
  return (c, wobble = 0) => {
    if (at < 0) at = line.reduce((best, p, i) => Math.hypot(p.x-c.x, p.z-c.z) < Math.hypot(on(best).x-c.x, on(best).z-c.z) ? i : best, 0);
    while (Math.hypot(on(at+1).x-c.x, on(at+1).z-c.z) < Math.hypot(on(at).x-c.x, on(at).z-c.z)) at = (at+1)%N;
    const speed = Math.hypot(c.vx, c.vz), aim = on(at + Math.round(8 + speed*.7)), want = most[at];
    const off = turned(Math.atan2(aim.x-c.x, aim.z-c.z) - c.yaw), far = Math.hypot(aim.x-c.x, aim.z-c.z), angle = Math.atan(2*wb*Math.sin(off)/far) + wobble;
    return { throttle: speed < want ? clamp((want-speed)*.4, 0, 1) : 0, brake: speed > want+.5 ? clamp((speed-want)*.3, 0, 1) : 0, steer: clamp(-angle*3, -1, 1), hand: false };
  };
}
// One car with nothing around it. step(ms) drives it on by that much.
export function bot(name = 'bmw', { pace = .7, from = 0, wobble = 0 } = {}) {
  const spec = CARS[name], road = { front: SURFACES.gravel, rear: SURFACES.gravel, ...MODES.normal, power: 1, top: 1, help: .8, pitch: 0, roll: 0 };
  let left = 0, next = (from+1)%pts.length, pedals = { throttle: 0, steer: 0, brake: 0, hand: false };
  const c = newCar(spec, before(from%pts.length)), drive = pilot(name, { pace });
  const me = { name, c, time: 0, laps: [], start: from%pts.length ? null : 0, cp: [], get pedals() { return pedals; },
    step(ms) {
      for (left += ms/1000*RATE; left >= 1 - 1e-6; left--) {
        pedals = drive(c, wobble*Math.sin(me.time*3));
        stepCar(c, spec, pedals, road); me.time += STEP;
        if (Math.hypot(pts[next][0]-c.x, pts[next][1]-c.z) < r) {
          if (me.start !== null) me.cp.push(me.time - me.start);
          if (next === 0) { if (me.cp.length === pts.length) me.laps.push(me.cp); me.start = me.time; me.cp = []; }
          next = (next+1)%pts.length;
        }
      }
      return me;
    },
    // What the game would send.
    update(seq, t, flags = 0) {
      const slide = Math.hypot(c.vx, c.vz) > 2 ? turned(Math.atan2(c.vx, c.vz) - c.yaw) : 0;
      return packCar(name, seq, t, { x: c.x, y: .1, z: c.z, yaw: c.yaw, vx: c.vx, vz: c.vz, steer: c.steer, throttle: pedals.throttle, brake: pedals.brake,
        rpm: c.rpm, slip: slide, flags, dive: -.002*c.ax, lean: .02*c.r });
    } };
  return me;
}
