// The people of Warren: who they are, where they live, the footpaths they walk, what they say, and the
// rules of the jobs they hand out. Nothing in here draws anything, so Node can test it. index.html ("THE
// PEOPLE OF WARREN") puts them in the game.
// Places are in street metres unless they say otherwise: u runs south-east along Dubbo Street from the
// roundabout, v south-west along Burton Street. The people, their names and what they get up to are made up.
import { TOWN, townPoint, lines, worldPoint } from './warren-road.mjs?v=4';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
// Which way you're facing in the world, looking along (du,dv) in the street frame.
export const streetYaw = (du, dv) => Math.atan2(.6*du - .8*dv, .8*du + .6*dv);
export const toStreet = (x, z) => [.6*(x-TOWN.x) + .8*(z-TOWN.z), -.8*(x-TOWN.x) + .6*(z-TOWN.z)];
export const pick = (a, rnd = Math.random) => a[Math.floor(rnd()*a.length)];

/* ---------- who's who ---------- */
// at: where they spend the day, and which way they look. stand: how they hold themselves there (see twPoseHook).
// brawl: hit them and they'll have a go back (the others run for it).
export const PEOPLE = [
  { key: 'shaz', name: 'Shaz', job: 'pies', at: [79.6, 13.95, 0, -1], stand: 'hips', brawl: true,
    look: { g: 'f', h: .5, w: .7, m: .2, skin: 2, hair: 'bob', hc: 3, hat: 'none', shirt: 'tee', sc: 5, legs: 'long', lc: 2, shoes: 'boots', shc: 1, gl: 'none', fh: 0 } },
  { key: 'merv', name: 'Merv', job: 'yarn', at: [104, 11.6, 0, -1], stand: 'bench',
    look: { h: .45, w: .45, m: .1, skin: 1, hair: 'crop', hc: 4, hat: 'akubra', hatc: 0, shirt: 'flanno', sc: 2, legs: 'long', lc: 4, shoes: 'boots', shc: 0, gl: 'reading', fh: 2 } },
  { key: 'robbo', name: 'Robbo', job: 'burnout', at: [21.6, 11.4, -1, -.55], stand: 'arms', brawl: true,
    look: { h: .7, w: .5, m: .4, skin: 2, hair: 'mullet', hc: 1, hat: 'none', shirt: 'hivis', sc: 0, legs: 'stubbies', lc: 5, shoes: 'boots', shc: 2, gl: 'sunnies', fh: 2 } },
  // the ones who walk about, in and out of the shops
  { key: 'deb', name: 'Deb', walk: 1.35, look: { g: 'f', h: .4, w: .55, m: .1, skin: 1, hair: 'long', hc: 0, hat: 'none', shirt: 'drill', sc: 3, legs: 'long', lc: 1, shoes: 'clogs', shc: 3, gl: 'sunnies', fh: 0 } },
  { key: 'col', name: 'Col', walk: 1.15, look: { h: .55, w: .7, m: .2, skin: 2, hair: 'crop', hc: 4, hat: 'akubra', hatc: 4, shirt: 'drill', sc: 0, legs: 'long', lc: 0, shoes: 'boots', shc: 0, gl: 'none', fh: 2 } },
  { key: 'thommo', name: 'Thommo', walk: 1.45, brawl: true, look: { h: .75, w: .4, m: .6, skin: 3, hair: 'curls', hc: 2, hat: 'none', shirt: 'tee', sc: 2, legs: 'shorts', lc: 2, shoes: 'thongs', shc: 1, gl: 'none', fh: 1 } },
  { key: 'jodie', name: 'Jodie', walk: 1.5, look: { g: 'f', h: .6, w: .25, m: .4, skin: 2, hair: 'pony', hc: 1, hat: 'cap', hatc: 2, shirt: 'singlet', sc: 7, legs: 'shorts', lc: 5, shoes: 'boots', shc: 3, gl: 'none', fh: 0 } },
  { key: 'wayne', name: 'Wayne', walk: 1.1, brawl: true, look: { h: .5, w: .95, m: .3, skin: 1, hair: 'bald', hc: 1, hat: 'bucket', hatc: 0, shirt: 'singlet', sc: 1, legs: 'stubbies', lc: 0, shoes: 'thongs', shc: 0, gl: 'none', fh: 3 } },
  { key: 'ness', name: 'Ness', walk: 1.4, look: { g: 'f', h: .3, w: .4, m: .2, skin: 4, hair: 'curls', hc: 2, hat: 'none', shirt: 'flanno', sc: 1, legs: 'long', lc: 2, shoes: 'boots', shc: 1, gl: 'reading', fh: 0 } },
];

// The ones you already know. They used to turn up out of thin air; now this is where they come from.
export const CAMP = { u: 71, v: 113.2 };                         // the thieves' caravan, on the empty block off Thornton Avenue
export const HOMES = {
  Jaxon: { at: [63.4, 109.7, -.25, -1], stand: 'tinnie' },
  Brayden: { at: [69.2, 110.1, 0, -1], stand: 'couch' },
  'Sgt Reid': { at: [276.8, -13.4, -.15, 1], stand: 'arms' },
  'Const. Nguyen': { at: [270.4, -12.8, .3, 1], stand: 'hips' },
};
export const SEDAN_HOME = [54, 102.5, -1, 0];                    // their car at the kerb, nose to the west: it's the start of the race too
export const PATROL_HOME = [272.6, -7.6, .5, .866];              // the police car, backed into the kerb out the front of the station
export const CELLS = [[273.05, -27.78, 0, 1], [273.95, -27.78, 0, 1]];   // the seat outside the station, where the thieves cool their heels after you've caught them
export const TRUCK_HOME = [-49.6, -534.2, .69, -.72];            // the urea truck on the servo's concrete
export const TRUCKIE_AT = [-43.9, -545.6, .55, .83];

/* ---------- the footpaths ---------- */
const NORTH = -13.7, SOUTH = 12.9, WEST = -13.35, EAST = 13.4, SE = 14.2, RAMP = 13.55;      // (SE: in behind the chain on that corner)
export const WALKS = [
  [[EAST, NORTH], [300, NORTH]], [[SE, SOUTH], [53.8, SOUTH]], [[68.9, SOUTH], [218, SOUTH]], [[-54, NORTH], [WEST, NORTH]], [[-150, SOUTH], [WEST, SOUTH]],     // both sides of Dubbo Street
  [[53.8, SOUTH], [53.8, RAMP]], [[53.8, RAMP], [68.9, RAMP]], [[68.9, SOUTH], [68.9, RAMP]],     // (up behind the rail outside the council's offices)
  [[EAST, NORTH], [EAST, -31.3]], [[WEST, NORTH], [WEST, -31.3]], [[SE, SOUTH], [SE, 30.8]], [[WEST, SOUTH], [WEST, 30.8]],     // and round the corners into Burton Street
  [[31.9, NORTH], [31.9, SOUTH]], [[-31.2, NORTH], [-31.2, SOUTH]], [[WEST, -31.3], [EAST, -31.3]], [[WEST, 30.8], [SE, 30.8]],   // the four zebra crossings
];
// Every door somebody can go in or out of: where it is, and what it's called. Those marked late are open at night.
export const DOORS = [
  [22.8, -15.2, 'newsagency'], [30.6, -15.2, 'accountant'], [37.8, -15.2, 'cafe'], [44.9, -15.2, 'gifts'], [54.4, -15.2, 'hair'], [81.4, -15.2, 'Club House', 'late'],
  [94.2, -15.2, 'books'], [101.4, -15.2, 'museum'], [111.4, -15.2, 'op shop'], [120.7, -15.2, 'fashion'], [132.2, -15.2, 'workwear'],
  [83.8, 14.3, 'bakery'], [75.9, 14.3, 'bakery side'], [91.1, 14.3, 'garden'], [101.9, 14.3, 'Royal'], [112.4, 14.3, 'Royal', 'late'], [130, 14.3, 'Royal shop'], [145.6, 14.3, 'takeaway', '', .55],
  [201, 14.3, 'mowers'], [212.1, 14.3, 'pumps'], [-43.5, -15.3, 'pharmacy'], [-58.6, 14.3, 'solicitor'], [-70.6, 14.3, 'agent'],
].map(([u, v, name, late, over = 0], id) => ({ id, u, v, name, late: !!late, over, side: Math.sign(v), w: 1.6 }));      // (over: how far along the street the room is from its door, if the shop stops just beside it. w, how wide the doorway is: warren/doors.mjs measures it)
// Through a door: the middle of the room just inside, and round to one side of it, where nobody in the street can see.
export const doorWay = d => ({ in: [d.u, d.v+d.side*1.55], aside: [d.u+d.side*(d.id%2 ? 1 : -1)*(d.w/2+.5), d.v+d.side*1.8] });
// The door whose doorway, or the room behind it, this spot is in.
export const roomAt = (u, v) => DOORS.find(d => { const k = (v-d.v)*d.side, off = Math.abs(u-d.u); return k > -.5 && k < 2.7 && off < d.w/2+(k > 0 ? .95 : 0); }) || null;

const NODES = [];
{
  const at = (u, v) => { let i = NODES.findIndex(n => Math.hypot(n.u-u, n.v-v) < .05); if (i < 0) i = NODES.push({ u, v, to: [] })-1; return i; };
  const join = (a, b) => { if (a === b) return; const d = Math.hypot(NODES[a].u-NODES[b].u, NODES[a].v-NODES[b].v); NODES[a].to.push([b, d]); NODES[b].to.push([a, d]); };
  const on = ([[a, b], [c, d]], u, v) => u > Math.min(a, c)-.01 && u < Math.max(a, c)+.01 && v > Math.min(b, d)-.01 && v < Math.max(b, d)+.01;
  // They all run square to the streets. Each is cut wherever another one or a doorway meets it.
  const cuts = WALKS.map(([a, b]) => [a, b]), level = ([a, b]) => a[1] === b[1];
  WALKS.forEach((p, i) => WALKS.forEach((q, j) => { if (level(p) && !level(q)) { const x = [q[0][0], p[0][1]]; if (on(p, ...x) && on(q, ...x)) { cuts[i].push(x); cuts[j].push(x); } } }));
  for (const d of DOORS) { d.walk = [d.u, d.side < 0 ? NORTH : SOUTH]; cuts[WALKS.findIndex(w => level(w) && on(w, ...d.walk))].push(d.walk); }
  for (const c of cuts) { c.sort((a, b) => a[0]-b[0] || a[1]-b[1]); for (let i = 1; i < c.length; i++) join(at(...c[i-1]), at(...c[i])); }
  for (const d of DOORS) d.node = at(...d.walk);
}
const nearNode = (u, v) => { let best = 0, bd = Infinity; NODES.forEach((n, i) => { const d = Math.hypot(n.u-u, n.v-v); if (d < bd) { bd = d; best = i; } }); return best; };
// The closest spot on any footpath, and how far off it is.
export function footpath(u, v) {
  let best = null, bd = Infinity, path = -1;
  WALKS.forEach(([[a, b], [c, d]], i) => { const k = clamp(((u-a)*(c-a)+(v-b)*(d-b))/((c-a)**2+(d-b)**2), 0, 1), x = a+(c-a)*k, y = b+(d-b)*k, g = Math.hypot(u-x, v-y); if (g < bd-1e-6) { bd = g; best = [x, y]; path = i; } });
  return { at: best, gap: bd, path };
}
// The way from one spot to another by the footpaths and the crossings, corner by corner.
export function walkRoute([u0, v0], [u1, v1]) {
  const a = footpath(u0, v0), b = footpath(u1, v1), way = [[u0, v0], a.at];
  if (a.path !== b.path) {
    const from = nearNode(...a.at), to = nearNode(...b.at), far = NODES.map(() => Infinity), back = NODES.map(() => -1), left = new Set([from]); far[from] = 0;
    while (left.size) { let i = -1; for (const k of left) if (i < 0 || far[k] < far[i]) i = k; left.delete(i); if (i === to) break;
      for (const [j, d] of NODES[i].to) if (far[i]+d < far[j]) { far[j] = far[i]+d; back[j] = i; left.add(j); } }
    if (far[to] === Infinity) return null;
    const mid = []; for (let i = to; i >= 0; i = back[i]) mid.unshift([NODES[i].u, NODES[i].v]);
    way.push(...mid);
  }
  way.push(b.at, [u1, v1]);
  // Leave only the corners: drop anything on a straight, and any step that goes back the way it came.
  for (let i = 1; i < way.length-1;) {
    const [p, q, r] = [way[i-1], way[i], way[i+1]], a = q[0]-p[0], b = q[1]-p[1], c = r[0]-q[0], d = r[1]-q[1];
    if (Math.hypot(a, b) < .05 || Math.hypot(c, d) < .05 && i+1 < way.length-1 || Math.abs(a*d-b*c) < .01) { way.splice(i, 1); i = Math.max(1, i-1); } else i++;
  }
  return way.slice(1);
}
// Crossing the road at a zebra?
export const onCrossing = (u, v) => Math.abs(v) < 9.6 && (Math.abs(u-31.9) < 2 || Math.abs(u+31.2) < 2) || Math.abs(u) < 9.6 && (Math.abs(v-30.8) < 2 || Math.abs(v+31.3) < 2);
export const nightTime = hour => hour >= 20.5 || hour < 5.75;

/* ---------- the streets, for anyone driving ---------- */
// Points every ten metres or so along every street with a car on it, joined up where the streets meet.
let grid = null;
function streets() {
  if (grid) return grid;
  const pts = [], cells = new Map(), key = (x, z) => (x>>4)*100003 + (z>>4);
  lines.forEach(({ kind, points, half }, line) => {
    if (kind) return;
    let prev = -1;
    points.forEach(([x, z], i) => {
      const [a, b] = points[Math.max(0, i-1)], n = i ? Math.ceil(Math.hypot(x-a, z-b)/10) : 1;
      for (let k = i ? 1 : 0; k <= (i ? n : 0); k++) {
        const px = a+(x-a)*k/n, pz = b+(z-b)*k/n;
        if (Math.hypot(px, pz) > 2700) { prev = -1; continue; }
        const id = pts.push({ x: px, z: pz, line, half: half[Math.max(0, i-1)]*(1-k/n) + half[i]*k/n, to: [] })-1, c = key(px, pz);
        if (prev >= 0) { const d = Math.hypot(pts[prev].x-px, pts[prev].z-pz); pts[prev].to.push([id, d]); pts[id].to.push([prev, d]); }
        if (!cells.has(c)) cells.set(c, []); cells.get(c).push(id); prev = id;
      }
    });
  });
  const near = (x, z, r, fn) => { for (let i = (x-r)>>4; i <= (x+r)>>4; i++) for (let j = (z-r)>>4; j <= (z+r)>>4; j++) for (const id of cells.get(i*100003+j) || []) { const d = Math.hypot(pts[id].x-x, pts[id].z-z); if (d < r) fn(id, d); } };
  pts.forEach((p, i) => near(p.x, p.z, 11, (j, d) => { if (j > i && pts[j].line !== p.line) { p.to.push([j, d+3]); pts[j].to.push([i, d+3]); } }));
  return grid = { pts, near };
}
// Round the roundabout clockwise, the way you drive it. Everything in here is in world metres. lead: how far round (radians) you're on it,
// and off it, from where the streets come in.
function around(path, lead = .45) {
  const R = 11.6, r = p => Math.hypot(p[0]-TOWN.x, p[1]-TOWN.z), out = [];
  for (let i = 0; i < path.length; i++) {
    if (r(path[i]) > 15) { out.push(path[i]); continue; }
    let j = i; while (j+1 < path.length && r(path[j+1]) <= 15) j++;
    const from = i ? path[i-1] : path[i], to = j+1 < path.length ? path[j+1] : path[j];
    const a = Math.atan2(from[1]-TOWN.z, from[0]-TOWN.x) + lead, b = Math.atan2(to[1]-TOWN.z, to[0]-TOWN.x) - lead, turn = ((b-a) % (2*Math.PI) + 2*Math.PI) % (2*Math.PI), n = Math.max(1, Math.round(turn/.35));
    for (let k = 0; k <= n; k++) out.push([TOWN.x+R*Math.cos(a+turn*k/n), TOWN.z+R*Math.sin(a+turn*k/n)]);
    i = j;
  }
  return out;
}
// The way by road between two spots in the world, down the middle of the streets: [x, z, half the street's width]. Null if there's no
// street within 120 m of either end.
// yaw: which way you're going already. It won't send you back the way you came unless that saves a good hundred metres.
function streetWay(x0, z0, x1, z1, yaw) {
  const { pts, near } = streets(), close = (x, z) => { let best = -1, bd = Infinity; for (const r of [20, 60, 120]) { near(x-TOWN.x, z-TOWN.z, r, (i, d) => { if (d < bd) { bd = d; best = i; } }); if (best >= 0) return best; } return -1; };
  const from = close(x0, z0), to = close(x1, z1); if (from < 0 || to < 0) return null;
  const far = new Float64Array(pts.length).fill(Infinity), back = new Int32Array(pts.length).fill(-1), done = new Uint8Array(pts.length), heap = [[0, from]]; far[from] = 0;
  const goal = pts[to], guess = i => Math.hypot(pts[i].x-goal.x, pts[i].z-goal.z);
  const push = (f, i) => { let c = heap.push([f, i])-1; while (c) { const p = (c-1)>>1; if (heap[p][0] <= heap[c][0]) break; [heap[p], heap[c]] = [heap[c], heap[p]]; c = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; for (let c = 0;;) { let m = c; for (const k of [2*c+1, 2*c+2]) if (k < heap.length && heap[k][0] < heap[m][0]) m = k; if (m === c) break; [heap[m], heap[c]] = [heap[c], heap[m]]; c = m; } } return top[1]; };
  while (heap.length) { const i = pop(); if (done[i]) continue; done[i] = 1; if (i === to) break;
    for (let [j, d] of pts[i].to) { if (i === from && yaw !== null && (pts[j].x-pts[i].x)*Math.sin(yaw)+(pts[j].z-pts[i].z)*Math.cos(yaw) < 0) d += 110; if (far[i]+d < far[j]) { far[j] = far[i]+d; back[j] = i; push(far[j]+guess(j), j); } } }
  if (!done[to]) return null;
  const mid = []; for (let i = to; i >= 0; i = back[i]) mid.unshift([pts[i].x+TOWN.x, pts[i].z+TOWN.z, pts[i].half]);
  return mid;
}
// The same line, some way to the left of itself, with nothing bunched up. left: how many metres, for each point of it.
function keepLeft(mid, left) {
  const lane = mid.map((p, i) => { const a = mid[Math.max(0, i-1)], b = mid[Math.min(mid.length-1, i+1)], l = Math.hypot(b[0]-a[0], b[1]-a[1]) || 1, off = left(p); return [p[0]+off*(b[1]-a[1])/l, p[1]-off*(b[0]-a[0])/l]; });
  return lane.filter((p, i) => !i || Math.hypot(p[0]-lane[i-1][0], p[1]-lane[i-1][1]) > 2.5);
}
// That, driven the way it should be: three metres to the left of the middle, and clockwise round the roundabout.
export function driveRoute(x0, z0, x1, z1, yaw = null) { const mid = streetWay(x0, z0, x1, z1, yaw); return mid && around(keepLeft(mid, () => 3)); }

/* ---------- showing you the way ---------- */
// A line to follow: a point every STEP metres with the corners rounded off, and the turns there are along it. Each of those is how
// far along, where, which side it goes off to (1 right, -1 left) and the way you're heading before it (fx,fz) and after it (gx,gz).
export const STEP = 2; const ROUND = 3, RING = 17;
const evenly = path => {
  const out = [path[0].slice(0, 2)]; let [x, z] = path[0], need = STEP;
  for (let i = 1; i < path.length; i++) for (;;) { const [a, b] = path[i], d = Math.hypot(a-x, b-z); if (d < need) { need -= d; [x, z] = [a, b]; break; } x += (a-x)*need/d; z += (b-z)*need/d; out.push([x, z]); need = STEP; }
  if (need < STEP/2 || out.length < 2) out.push([x, z]); return out;
};
export class Way {
  constructor(path, tail = 0) {      // tail: how much of the end of it is off the road
    const E = evenly(path), n = E.length;
    this.pts = evenly(E.map((_, i) => { const r = Math.min(ROUND, i, n-1-i); let x = 0, z = 0; for (let j = i-r; j <= i+r; j++) { x += E[j][0]; z += E[j][1]; } return [x/(2*r+1), z/(2*r+1)]; }));
    this.len = (this.pts.length-1)*STEP; this.road = this.len-tail; this.turns = [];
    const N = Math.min(this.pts.length, Math.floor((this.road-9)/STEP)), ring = i => Math.hypot(this.pts[i][0]-TOWN.x, this.pts[i][1]-TOWN.z) < RING, bend = i => { const [,, a, b] = this.spot(i*STEP-10), [,, c, d] = this.spot(i*STEP+10); return Math.atan2(b*c-a*d, a*c+b*d); };
    const B = this.pts.slice(0, Math.max(0, N)).map((_, i) => bend(i)), add = (i, side) => { const [x, z] = this.pts[i], [,, fx, fz] = this.spot(i*STEP-11), [,, gx, gz] = this.spot(i*STEP+11); this.turns.push({ at: i*STEP, x, z, side, fx, fz, gx, gz }); };
    for (let i = 1; i < N-1; i++) {
      if (ring(i)) { if (!ring(i+1) && N-1-i > 5) add(i, -1); continue; }                    // at the roundabout, only the way off it counts
      if (Math.abs(B[i]) < .7) continue; let top = true; for (let j = Math.max(0, i-10); j <= Math.min(N-1, i+10); j++) if (B[j]*B[i] > 0 && (Math.abs(B[j]) > Math.abs(B[i]) || (B[j] === B[i] && j < i))) top = false;
      if (top) add(i, B[i] > 0 ? -1 : 1);
    }
  }
  // The spot so many metres along, and which way it's going there: [x, z, fx, fz].
  spot(d) {
    const P = this.pts, q = clamp(d/STEP, 0, P.length-1), i = Math.min(P.length-2, Math.floor(q)), k = q-i, a = P[Math.max(0, i-1)], b = P[i], c = P[i+1], e = P[Math.min(P.length-1, i+2)];
    const fx = e[0]-a[0], fz = e[1]-a[1], l = Math.hypot(fx, fz) || 1; return [b[0]+(c[0]-b[0])*k, b[1]+(c[1]-b[1])*k, fx/l, fz/l];
  }
  // How far along somebody is, and how far off to the side. at: where they were last time, so it can't jump to another lap of it.
  find(x, z, at = null) {
    const P = this.pts, lo = at === null ? 0 : Math.max(0, Math.floor(at/STEP)-8), hi = at === null ? P.length-2 : Math.min(P.length-2, Math.floor(at/STEP)+25); let gap = Infinity, to = 0;
    for (let i = lo; i <= hi; i++) { const [a, b] = P[i], u = P[i+1][0]-a, v = P[i+1][1]-b, k = clamp(((x-a)*u+(z-b)*v)/(u*u+v*v || 1), 0, 1), d = Math.hypot(a+u*k-x, b+v*k-z); if (d < gap) { gap = d; to = (i+k)*STEP; } }
    return { at: to, gap };
  }
}
// The middle of your lane: how far left of the middle of the street. The four main ones open out round a brick island at the roundabout.
const lane = ([x, z, half]) => { const r = Math.hypot(x-TOWN.x, z-TOWN.z); return half > 8 && r < 37 ? r < 14 ? 0 : 6.8-.2125*(r-14) : Math.min(1.9, .45*half); };
// The way there by road in your own lane, from where you are to where you're going. yaw: which way you're facing, or null if that doesn't
// matter. way.road is how far along it leaves the road for the last few steps. Null if there's no street near one end or the other.
export function wayThere(x0, z0, x1, z1, yaw = null) {
  const mid = streetWay(x0, z0, x1, z1, yaw); if (!mid) return null;
  if (Math.hypot(x1-TOWN.x, z1-TOWN.z) < RING) while (mid.length && Math.hypot(mid.at(-1)[0]-TOWN.x, mid.at(-1)[1]-TOWN.z) < RING) mid.pop();      // (the roundabout itself is where you're off to)
  const fine = mid.slice(0, 1); for (let i = 1; i < mid.length; i++) { const a = mid[i-1], b = mid[i], n = Math.max(1, Math.round(Math.hypot(b[0]-a[0], b[1]-a[1])/3.5)); for (let k = 1; k <= n; k++) fine.push(a.map((v, j) => v+(b[j]-v)*k/n)); }
  const P = around(keepLeft(fine, lane), .12), foot = (x, z, i0, i1) => { let best = null, bd = Infinity; for (let i = i0; i < i1; i++) { const [a, b] = P[i], u = P[i+1][0]-a, v = P[i+1][1]-b, k = clamp(((x-a)*u+(z-b)*v)/(u*u+v*v || 1), 0, 1), d = Math.hypot(a+u*k-x, b+v*k-z); if (d < bd) { bd = d; best = { i, k, p: [a+u*k, b+v*k], d }; } } return best; };
  // onto it at the closest bit to you, and off it at the closest bit to where you're going
  const s = foot(x0, z0, 0, Math.min(12, P.length-1)), e = foot(x1, z1, Math.max(0, P.length-12), P.length-1);
  if (!s || !e || s.i+s.k >= e.i+e.k) return new Way([[x0, z0], [x1, z1]]);
  let path = [s.p, ...P.slice(s.i+1, e.i+1), e.p]; const ahead = p => yaw === null ? 1 : (p[0]-x0)*Math.sin(yaw)+(p[1]-z0)*Math.cos(yaw), [ux, uz] = [path[1][0]-path[0][0], path[1][1]-path[0][1]];
  if (yaw !== null && (ux*Math.sin(yaw)+uz*Math.cos(yaw))/(Math.hypot(ux, uz) || 1) < -.4) {      // it's behind you: round you go
    const f = [Math.sin(yaw), Math.cos(yaw)], r = [-f[1], f[0]]; let w = (s.p[0]-x0)*r[0]+(s.p[1]-z0)*r[1]; if (Math.abs(w) < 5) w = w < -1 ? -5 : 5;
    while (path.length > 2 && ahead(path[0]) > -4) path.shift(); path = [[7, 0], [13, .1*w], [15, .5*w], [13, .9*w], [7, w]].map(([a, b]) => [x0+f[0]*a+r[0]*b, z0+f[1]*a+r[1]*b]).concat(path);
  } else while (path.length > 2 && Math.hypot(path[0][0]-x0, path[0][1]-z0) < clamp(2*s.d, 8, s.d+8)) path.shift();
  if (e.d > 1) path.push([x1, z1]); return new Way([[x0, z0], ...path], e.d > 1 ? e.d : 0);
}

// A car that runs along a line of points: it looks ahead, slows for the bends and turns like a car does.
// It's the police car. (The thieves' sedan has a real engine and tyres: see car-physics.mjs.)
export class Follower {
  path = []; i = 0; x = 0; z = 0; yaw = 0; v = 0; r = 0;
  place(x, z, yaw) { Object.assign(this, { x, z, yaw, v: 0, r: 0, i: 0, path: [] }); }
  go(path) { this.path = path; this.i = 0; }
  // metres still to go
  left() { const P = this.path; if (this.i >= P.length) return 0; let d = Math.hypot(P[this.i][0]-this.x, P[this.i][1]-this.z); for (let k = this.i+1; k < P.length; k++) d += Math.hypot(P[k][0]-P[k-1][0], P[k][1]-P[k-1][1]); return d; }
  step(dt, top, { hold = 8.5, stop = true } = {}) {
    const P = this.path, n = P.length;
    while (this.i < n-1) {
      const [ax, az] = P[this.i], [bx, bz] = P[this.i+1], past = (this.x-ax)*(bx-ax)+(this.z-az)*(bz-az) > 0;
      if (past || Math.hypot(ax-this.x, az-this.z) < 3) this.i++; else break;
    }
    let want = this.i < n ? top : 0, look = 5 + this.v*.42, aim = null, px = this.x, pz = this.z, gone = 0;
    for (let k = this.i; k < n; k++) {
      const [ax, az] = P[k], L = Math.hypot(ax-px, az-pz);
      if (!aim && L >= look) aim = [px+(ax-px)*look/L, pz+(az-pz)*look/L]; look -= L; gone += L;
      if (k+1 < n && L > .5) { const [bx, bz] = P[k+1], out = Math.hypot(bx-ax, bz-az), turn = Math.abs(wrap(Math.atan2(bx-ax, bz-az)-Math.atan2(ax-px, az-pz)));
        if (turn > .04 && out > .5) want = Math.min(want, Math.sqrt(hold*Math.min(60, Math.min(L, out, 14)/2/Math.tan(Math.min(3, turn)/2)) + 2*8*Math.max(0, gone-4))); }
      px = ax; pz = az;
      if (gone > 30 + this.v*this.v/14) break;
    }
    if (stop) want = Math.min(want, Math.sqrt(2*5*Math.max(0, this.left()-.4)));
    this.v += clamp(want-this.v, -11*dt, 7.5*dt); if (this.v < .05 && want < .05) this.v = 0;
    aim ||= n ? P[n-1] : null;
    if (aim && this.v > .02) {
      const dx = aim[0]-this.x, dz = aim[1]-this.z, d = Math.max(2.5, Math.hypot(dx, dz)), e = wrap(Math.atan2(dx, dz)-this.yaw);
      const bend = clamp(2*Math.sin(clamp(e, -1.57, 1.57))/d, -1/5.6, 1/5.6);
      this.r += clamp(this.v*bend-this.r, -6*dt, 6*dt); this.yaw = wrap(this.yaw+this.r*dt);
    } else this.r = 0;
    this.x += Math.sin(this.yaw)*this.v*dt; this.z += Math.cos(this.yaw)*this.v*dt;
    return this.i >= n-1 && this.left() < 1.2;
  }
}

/* ---------- the police chase ---------- */
export const CHASE = { near: 11, stop: 1.6, bust: 2, foot: 5, far: 230, lose: 6, time: 100, range: 1700, seal: 47, dirt: 25, sight: 70, plan: 3, cool: 40 };
// Follows somebody who won't pull over. With them in sight it goes exactly where they went, so it never drives through a building.
// Out of sight it takes the streets to wherever they've got to by now. target: { x, z, v, foot }. sealed(x,z): is that the road?
// sees(x0,z0,x1,z1): is there a clear line between the two? Returns null, or how it ended: 'bust', 'lost' or 'quit'.
export class Chase {
  constructor(car, target, sealed, sees = () => true) {
    Object.assign(this, { car, sealed, sees, t: 0, held: 0, gone: 0, hid: 0, plan: 0, look: 0, gap: Infinity, seen: false, tail: false, vx: 0, vz: 0, was: null, why: '' });
    this.trail = [[target.x, target.z]]; car.go([]);
  }
  // Onto their tail, from the bit of it that's closest to us (the newest, if they've been round here more than once).
  follow() {
    const C = this.car, T = this.trail; let best = T.length-1, bd = Infinity;
    for (let i = T.length-1, back = 0; i >= 0 && back < 160; i--) { const d = Math.hypot(T[i][0]-C.x, T[i][1]-C.z); if (d < bd-4) { bd = d; best = i; } if (i) back += Math.hypot(T[i][0]-T[i-1][0], T[i][1]-T[i-1][1]); }
    C.go(T.slice(best)); this.tail = true;
  }
  step(dt, target) {
    const C = this.car, T = this.trail, last = T.at(-1), moved = Math.hypot(target.x-last[0], target.z-last[1]);
    this.t += dt;
    if (moved > 70) return this.end('lost');                      // put somewhere else entirely: a reset, or a mission started
    if (moved > 3) { T.push([target.x, target.z]); if (T.length > 400) T.shift(); if (this.tail) { C.path.push(T.at(-1)); if (C.i > 400) { C.path.splice(0, C.i-2); C.i = 2; } } }
    this.gap = Math.hypot(target.x-C.x, target.z-C.z);
    { const k = 1-Math.exp(-dt/.5), [x, z] = this.was || [target.x, target.z]; this.vx += ((target.x-x)/dt-this.vx)*k; this.vz += ((target.z-z)/dt-this.vz)*k; this.was = [target.x, target.z]; }     // which way they're going, on the whole
    if ((this.look -= dt) <= 0) {
      this.look = .4;
      const sight = this.gap < (this.tail ? 150 : CHASE.sight) && this.sees(C.x, C.z, target.x, target.z);
      if (sight) { this.seen = true; this.hid = 0; if (!this.tail) this.follow(); }
      else if (this.tail && (this.hid += .4) > 3 && this.gap > 120) { this.tail = false; this.plan = 0; }
      // they've come right round and passed us again: pick them up here
      if (this.tail) { const P = C.path; for (let k = P.length-1; k > C.i+12; k--) if (Math.hypot(P[k][0]-C.x, P[k][1]-C.z) < 6) { C.i = k; break; } }
    }
    if (!this.tail && (this.plan -= dt) <= 0) {
      this.plan = CHASE.plan;
      // Head for where they'll be by the time we get there, not where they are.
      const lead = Math.min(9, this.gap/28), tx = target.x+this.vx*lead, tz = target.z+this.vz*lead, on = Math.max(6, C.v*.9), sx = C.x+Math.sin(C.yaw)*on, sz = C.z+Math.cos(C.yaw)*on;
      const way = driveRoute(sx, sz, tx, tz, C.v > 4 ? C.yaw : null) || driveRoute(sx, sz, target.x, target.z), end = C.path.at(-1);
      if (way && (!end || C.left() < 60 || Math.hypot(end[0]-tx, end[1]-tz) > 45)) C.go(way);
      else if (!end) C.go([[target.x, target.z]]);
    }
    const room = this.gap - (target.foot ? 5 : 7.5), top = this.sealed(C.x, C.z) ? CHASE.seal : CHASE.dirt;
    // Close enough to stay on you, but always able to pull up if you stamp on the brakes.
    const want = room < 0 ? 0 : this.tail ? Math.min(top, Math.max(target.v, 5) + room*.55, Math.sqrt(target.v**2 + 11*room) + 1) : top;
    // Good drivers, and better the further back they are, so it stays a chase.
    C.step(dt, want, { stop: false, hold: clamp(9 + room*.09, 9, 16) });
    // You're nicked if you've pulled up with them behind you, or you're on foot and they've been right there for a bit.
    this.held = this.gap < CHASE.near && target.v < CHASE.stop ? this.held+dt : target.foot && this.gap < CHASE.near ? this.held+dt*CHASE.bust/CHASE.foot : 0;
    this.gone = this.seen && this.gap > CHASE.far ? this.gone+dt : 0;
    if (this.held > CHASE.bust) return this.end('bust');
    if (this.gone > CHASE.lose || Math.hypot(target.x-TOWN.x, target.z-TOWN.z) > CHASE.range) return this.end('lost');
    if (this.t > CHASE.time) return this.end('quit');
    return null;
  }
  end(why) { return this.why = why; }
}
// What they'll book you for.
export const FINES = { speed: ['Doing a hundred past the station', 410], hit: ['Running into the locals', 650], hurt: ['Knocking the locals about', 550], shots: ['Shooting in town', 900], skids: ['Skids on the roundabout', 480],
  dare: ['Being a smartarse', 180], ram: ['Hitting a police car', 720], cop: ['Having a go at the police', 990], run: ['Not pulling over', 350] };
export const ticket = crimes => { const rows = [...new Set([...crimes, 'run'])].map(c => FINES[c]).filter(Boolean); return { rows, total: rows.reduce((s, r) => s+r[1], 0) }; };

/* ---------- the race round the block ---------- */
// One lap against the thieves: Thornton Avenue, Readford Street, Dubbo Street, Hale Street and back, finishing just short of
// where it began so there's room to pull up. The line is the one their car takes. A gate is a spot to go past, and how close.
export const RACE = {
  line: [[54, 102.4], [40, 101.7], [10, 101.2], [-60, 100.6], [-140, 99.9], [-205, 99.4], [-219, 97.6], [-228, 93], [-232.6, 85], [-233.8, 74], [-233.4, 40], [-233.4, 22], [-231, 10.5], [-226.4, 3.8], [-218.5, .1], [-204, -1.3], [-165, -2.5],
    [-120, -3], [-50, -3.4], [-30, -3.4], [-17.5, -4.2], [-9.6, -7.6], [-5, -10.6], [0, -11.7], [5, -10.6], [9.6, -7.6], [17.5, -4.2], [30, -3.4], [50, -3.4], [120, -3], [190, -2.8], [212, -1.4], [224.5, 3], [231.4, 11], [234, 22], [234.6, 50], [234, 78], [231.4, 90],
    [224.8, 98], [213, 101.6], [190, 102.4], [150, 102.2], [122, 101.9], [100, 101.8], [74, 102.2], [54, 102.5]].map(p => townPoint(...p)),
  gates: [[-100, 100, 14], [-224, 94, 17], [-232, 50, 14], [-222, 2, 17], [-110, 0, 14], [0, 0, 24], [120, 0, 14], [226, 4, 17], [232, 50, 14], [225, 96, 17], [150, 100, 14]],
  finish: 42,                                                     // the point on the line where it's won: past the last gate, with room to pull up
  grid: [54, 99.4, -1, 0],                                        // where you line up, beside them
};
export const gateAt = i => { const [u, v, r] = RACE.gates[i]; return [...townPoint(u, v), r]; };

/* ---------- the pie run ---------- */
// The five who want one, and where you'll find them.
export const HUNGRY = ['Merv', 'Robbo', 'Nugget', 'Sgt Reid', 'Brayden'];
export function pieOrder(rnd = Math.random) { const a = HUNGRY.slice(); for (let i = a.length-1; i > 0; i--) { const j = Math.floor(rnd()*(i+1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
// How long the lot stays warm: a fair drive to each stop in turn, and a few seconds at each. spots are in world metres, from the bakery on.
export const pieTime = spots => { let d = 0; for (let i = 1; i < spots.length; i++) d += Math.hypot(spots[i][0]-spots[i-1][0], spots[i][1]-spots[i-1][1]); return Math.round(d*1.35/10 + 7*(spots.length-1)); };
export const pieHeat = (t, warm) => clamp(1.15 - .85*t/warm, 0, 1);
// heats: how hot each one was when it got there (0 for one that never did)
export function pieScore(heats) { const score = Math.round(heats.reduce((s, h) => s + (h > 0 ? 40 + 160*h : 0), 0)); return { score, stars: heats.every(h => h > 0) ? score >= 800 ? 3 : score >= 600 ? 2 : 1 : score >= 400 ? 1 : 0 }; }

/* ---------- the burnout comp ---------- */
export const BURNOUT = { at: [0, 0], r: 48, time: 45, stars: [1200, 2800, 4200], cops: 2800 };      // (a donut held the whole way through is worth 5,000 to 7,000)
// Points for a moment of it. slip: how far the back's hung out (radians), v: metres a second, spin: how fast the back tyres are
// spinning over the road (metres a second). Donuts and stationary burnouts both count; just driving round doesn't.
export function burnoutPoints(slip, v, spin, dt) {
  const side = clamp((Math.abs(slip)-.14)/.75, 0, 1), smoke = clamp((spin-2.5)/12, 0, 1);
  return dt*(side*Math.min(v, 16)*24 + smoke*(v < 3 ? 90 : 150*(.35+side)));
}
export const burnoutStars = p => BURNOUT.stars.filter(s => p >= s).length;

/* ---------- what they say ---------- */
export const LINES = {
  shaz: {
    hi: ['G’day darl! Pies are hot, and so’s me temper.', 'If ya not buyin’, ya blockin’ the door.', 'Vanilla slice is fresh. Fresh-ish.', 'I’ve been up since three. Don’t test me.', 'Best pies west of Dubbo, and I’ll fight anyone who reckons different.'],
    job: ['Five pies, five hungry mouths. Don’t stop, don’t crash, and don’t bloody eat one!', 'Take these round before they go cold. And drive like ya mean it!'],
    pie: ['Get that into ya, darl. It’ll put hair on ya chest.', 'There ya go. Mind the middle, it’s like lava.'],
    good: ['All of ’em hot? You little ripper!'], ok: ['Bit cold, some of ’em. But they’ll eat anythin’ in this town.'], bad: ['What have ya done to me pies?!'],
    dodge: ['Watch it, ya bloody lunatic!'], hurt: ['Oi! I’ve got a rollin’ pin, ya know!', 'Right, that’s it! You’re barred!'], night: ['Closed, darl. But I never shut up.'],
  },
  merv: {
    hi: ['See that roundabout? I went round it nine times in seventy-four. Couldn’t find the way out.', 'The river come up to me neck once. I was standin’ on the bar at the time.', 'I had a fast car once. Then the wife found out what it cost.', 'I’ve sat on this seat for thirty years. It’s only just gettin’ comfortable.'],
    tip: ['Them two in the caravan off Thornton Avenue? If ya diesel goes walkabout, start there. Ya didn’t hear it from me.', 'Truckie’s always at the servo on the way in. Ask nice and he’ll bring ya urea out.', 'Robbo runs the skids on the roundabout. Whole street turns out for it.', 'If the coppers get after ya, keep movin’ and get a long way ahead. So I’m told.', 'Shaz is always short a delivery driver. They keep eatin’ the pies.'],
    pie: ['Ahh, ya bloody beauty. Me teeth are in me other pants, but I’ll manage.'], dodge: ['Strewth! I’m sittin’ down, ya galah!'], hurt: ['I’m eighty-one, ya great drongo!'],
  },
  robbo: {
    hi: ['Reckon ya can skid? Show us.', 'This roundabout’s seen more rubber than a tyre shop.', 'Mum reckons I’m not allowed near the V8 no more.', 'Hear that? That’s the sound of no one doin’ a burnout. Sad, hey.'],
    job: ['Forty-five seconds! Make it smoke!'], cheer: ['Yeeeew! Get it sideways!', 'Go on! Go on! Give it some!', 'That’s the stuff! Smell that!'],
    good: ['That’s not a burnout, that’s art!'], ok: ['Yeah, not bad. Not bad at all.'], bad: ['Me nan does better skids than that, and she’s dead.'], cops: ['Cops! Cops! I was never here!', 'Some old duck’s rung the cops! Go, go, go!'],
    pie: ['Pie! You legend. That’s breakfast, lunch and tea.'], dodge: ['Whoa! On the road, mate, on the road!'], hurt: ['You wanna go? Let’s go!'],
  },
  nugget: {
    hi: ['Servo pie, servo coffee, servo everythin’. This is the life.', 'I don’t live at the servo. I just never leave.', 'That shed of yours still a death trap?', 'Got me truck licence at thirty. Been drivin’ since I was fourteen.'],
    order: ['Righto, I’ll run a load out to ya. And I’m still not backin’ in!'], out: ['She’s all loaded up. Get goin’ and I’ll meet ya there.'],
    pie: ['A real pie! Not one from the servo! I could cry.'], dodge: ['Mind the bloody truck!'], hurt: ['Pick on someone ya own size, ya runt!'],
  },
  Jaxon: {
    hi: ['What? We never took nothin’.', 'You a cop? Ya gotta tell us if ya a cop.', 'Diesel? What diesel? Never heard of it.', 'Nice wheels. How’s ya locks?'],
    race: ['One lap of town. Loser’s a wanker.', 'You wanna race the bomb? Ha! You’re on!'], win: ['Suck shit! Too slow!', 'The bomb! The bomb! The bomb!'], lose: ['Ya cheated! That was cheatin’!', 'Engine was cold. Doesn’t count.'], run: ['Go, go, go!', 'He’s catchin’ up! Do somethin’!', 'Watch the bin! Watch the bin!'],
    cans: ['Oi! We stole that fair and square!'], cells: ['This is police brutality. The coffee’s shit.'], dodge: ['Oi! Get off me lawn!'], hurt: ['Right, you’re dead!'], chat: ['Reckon we could fit a whole tank in the van?', 'Me cousin got caught again. Third time this week.', 'Where’s the hose?'],
  },
  Brayden: {
    hi: ['We’re just sittin’ here. That’s legal.', 'Them cans was here when we got here.', 'Ya got any smokes? Food? Diesel?', 'I like ya farm. I mean, I heard it’s nice.'],
    win: ['Yeah! Eat our dust, ya cocky!'], lose: ['It’s ’cause I had that extra pie, isn’t it.'], run: ['I’m gonna be sick!', 'Turn! Turn! Other turn!'],
    cans: ['Aw, not the good diesel!'], cells: ['Can someone ring me mum?', 'He dobbed us in, hey. He dobbed us in.'], pie: ['For us? Aw. No one’s ever brought us a pie.'], dodge: ['Fuck! I nearly got up!'], hurt: ['Jaxon! Jaxon! Get the hose!'],
    chat: ['The van’s a house, dickhead. We live in it.', 'Did ya bring him anythin’?', 'It’s in the boot. With the other hose.'],
  },
  'Sgt Reid': {
    hi: ['Keep it under fifty, champ.', 'I’ve got a radar gun and nothin’ else to do.', 'Quiet day. Don’t ruin it.', 'You’d be from that yard out on the road. I’ve heard about you.'],
    dare: ['Is that right? I’ll give ya five seconds.'], start: ['Oi! Pull over!', 'Right. In the car, Nguyen!'], chase: ['Pull over! Now!', 'This is the police! Stop the bloody car!', 'I’m two years off me pension, ya mongrel!'],
    bust: ['Turn it off. Turn it off. Righto, lead foot.', 'And where did ya think you were goin’?'], lost: ['Lost ’em. Write it up as a kangaroo.', 'I’ll get ya next time!'], pie: ['Is this a bribe? Good. Got any sauce?'], dodge: ['That’s a fine! That’s a big fine!'], hurt: ['Assault police! Lovely! Paperwork!'],
  },
  'Const. Nguyen': {
    hi: ['Licence and rego, please. Nah, I’m kiddin’. Unless?', 'Sarge hasn’t smiled since the grand final.', 'Seen two blokes with a hose? Asking for a friend.', 'He naps. I do the work.'],
    chase: ['They’re not stoppin’, Sarge!', 'Left! They went left!', 'That’s the fastest I’ve ever seen a farmer go!'], bust: ['That was awesome. I mean, that was very illegal.'], lost: ['Where’d they go? They were right there!'], dodge: ['Whoa! Oi! Badge! See the badge?'], hurt: ['Big mistake, mate.'],
  },
  deb: { hi: ['Lovely day for it.', 'Mind the pigeons, love.', 'Have ya tried the vanilla slice? Don’t.'], dodge: ['Are you out of ya mind?!'], hurt: ['Help! Sergeant!'], run: ['I’m not dyin’ out the front of the op shop!'], cheer: ['Oh, me washing! It’ll stink of rubber!'] },
  col: { hi: ['Could use some rain.', 'Not a bad drop of diesel goin’ cheap, I hear. Off Thornton Avenue.', 'Wheat’s down. Cotton’s down. I’m down.'], dodge: ['Slow down, ya bloody hoon!'], hurt: ['Me hip! That’s a new hip!'], run: ['Stuff this, I’m goin’ to the pub!'], cheer: ['In my day we did that on a horse!'] },
  thommo: { hi: ['Footy’s on Saturday. We’re gonna get flogged.', 'Is that your car? Can I have a go?', 'I could eat the arse out of a low-flyin’ duck.'], dodge: ['Fuck me, that was close!'], hurt: ['Come on then! Come on!'], run: ['Nope! Nope! Nope!'], cheer: ['Woo! Do another one!'] },
  jodie: { hi: ['Can’t stop, I’ve got netball.', 'You’re not from in town, are ya? Ya boots are clean.', 'Ya parked like a grub, just so ya know.'], dodge: ['Learn to drive, dickhead!'], hurt: ['I know ya mum!'], run: ['I’m ringin’ the cops!'], cheer: ['Go on! Send it!'] },
  wayne: { hi: ['Just gettin’ me steps in. That’s four.', 'Pub opens at ten. What time is it? Pub opens now.', 'Hot enough for ya?'], dodge: ['Oi! I’m walkin’ here!'], hurt: ['Now ya’ve done it! Hold me beer!'], run: ['Not the pub! Hide in the pub!'], cheer: ['Beautiful. I’m tearin’ up. It’s the smoke.'] },
  ness: { hi: ['Museum’s open. It’s mostly buttons.', 'The river’s full of carp and trolleys.', 'I came for a weekend. That was six years ago.'], dodge: ['Read the road rules, ya muppet!'], hurt: ['Ow! What is wrong with you?!'], run: ['Every time! Every time I go to the shops!'], cheer: ['Very immature. Do it again.'] },
};
// Two of them stop for a chat: one says the first, the other the second.
export const CHATS = [['Lovely day for it.', 'Hot enough for ya?'], ['Could use some rain.', 'Can’t stop, I’ve got netball.'], ['Footy’s on Saturday. We’re gonna get flogged.', 'Wheat’s down. Cotton’s down. I’m down.'], ['Museum’s open. It’s mostly buttons.', 'I could eat the arse out of a low-flyin’ duck.'],
  ['Pub opens at ten. What time is it? Pub opens now.', 'I came for a weekend. That was six years ago.'], ['Have ya tried the vanilla slice? Don’t.', 'Just gettin’ me steps in. That’s four.']];
const spoken = {}; for (const who of ['deb', 'col', 'thommo', 'jodie', 'wayne', 'ness']) for (const l of LINES[who].hi) spoken[l] = who;
export const chatsFor = (a, b) => CHATS.filter(([x, y]) => (spoken[x] === a && spoken[y] === b) || (spoken[x] === b && spoken[y] === a)).map(([x, y]) => spoken[x] === a ? [a, x, y] : [b, x, y]);
