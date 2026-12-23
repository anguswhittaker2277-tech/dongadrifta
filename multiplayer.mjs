// How players see each other move. Everyone drives their own car and sends short updates. This turns
// the updates into smooth driving on everyone else's screen, however uneven the line they came down.
// Numbers in, numbers out, so tools/check-network.mjs tests exactly what the game runs.
import { AT, FLAG, FLEET } from './yard-rules.mjs?v=1';
import { batches } from './yard-sync.mjs';

export const DELAY = 150, UNEVEN = 200;      // ms in the past to draw other players, and on an uneven line
export const CARRY = 350;                    // ms to carry on at the last speed when updates are late
export const EASE = 100;                     // ms to let a correction out over
export const SILENT = 5000;                  // ms without a word before they're hidden
export const RATE = 20;                      // updates a second

const clamp = (x, lo, hi) => Math.max(lo, Math.min(x, hi));
const turned = a => Math.atan2(Math.sin(a), Math.cos(a));       // the same angle, within half a turn of 0

/* ---------- a car update: a short list of whole numbers, in the order of AT ---------- */
const whole = (x, scale) => Math.round((x || 0)*scale) || 0;    // (no -0: it's a character longer)
const place = (seq, t, c) => [seq, t, whole(c.x, 100), whole(c.y, 100), whole(c.z, 100),
  whole(turned(c.yaw), 1000), whole(turned(c.pitch), 1000), whole(turned(c.roll), 1000), whole(c.vx, 10), whole(c.vy, 10), whole(c.vz, 10)];
export const packCar = (name, seq, t, c) => [...place(seq, t, c), whole(c.steer, 1000), whole(clamp(c.throttle || 0, -1, 1), 100),
  whole(clamp(c.brake || 0, 0, 1), 100), whole(c.rpm, .1), whole(c.slip, 180/Math.PI), c.flags | 0, FLEET.indexOf(name), whole(c.dive, 1000), whole(c.lean, 1000), whole(c.heave, 1000)];
export const packAircraft = (name, seq, t, c) => [...place(seq, t, c), whole(c.tank, 1), whole(c.motor, 100), whole(c.ng, 100), whole(c.rotor, 100), whole(c.spd, 10),
  c.flags | 0, FLEET.indexOf(name)];

// Back to metres and radians, or nothing if it isn't one.
//   p place, v speed, q yaw pitch roll, n the numbers that also change smoothly from one update to the next
export function readCar(u) {
  if (!Array.isArray(u) || (u.length !== 18 && u.length !== 21) || !u.every(Number.isInteger) || !FLEET[u[AT.car]]) return null;
  const air = u.length === 18, flags = u[AT.flags], x = AT.steer;
  return { t: u[AT.t], seq: u[AT.seq], car: FLEET[u[AT.car]], air, flags, jump: !!(flags & FLAG.jump),
    p: [u[AT.x]/100, u[AT.y]/100, u[AT.z]/100], v: [u[AT.vx]/10, u[AT.vy]/10, u[AT.vz]/10], q: [u[AT.yaw]/1000, u[AT.pitch]/1000, u[AT.roll]/1000],
    n: air ? [u[x], u[x+1]/100, u[x+2]/100, u[x+3]/100, u[x+4]/10]
      : [u[x]/1000, u[x+1]/100, u[x+2]/100, u[x+3]*10, u[x+4]*Math.PI/180, u[AT.dive]/1000, u[AT.lean]/1000, u[AT.heave]/1000] };
}
// The same, from the longer lists the host keeps for parked machines and the ones the locals drive.
export function readPlace(car, t, g) {
  const air = g.length === 15, speed = air ? 0 : g[10];
  return { t, car, air, flags: air && g[7] ? FLAG.landed : 0, p: g.slice(0, 3), q: g.slice(3, 6),
    v: air ? g.slice(8, 11) : [Math.sin(g[3])*speed, 0, Math.cos(g[3])*speed],
    n: air ? [g[11], g[6], g[13], g[14], g[12]] : [g[9], 0, 0, 0, 0, g[6], g[7], g[8]] };
}

/* ---------- the clock everyone shares ---------- */
// Ask whoever keeps it for the time, and add half the round trip. The quickest round trip has the least
// guesswork in it, so that's the answer to keep. After three minutes it's too old: no two clocks run at
// quite the same speed. A better answer is worked in gradually, so nobody's car skips.
export class SharedClock {
  constructor() { this.reset(); }
  reset() { this.answers = []; this.best = this.offset = null; this.trip = 0; this.seen = 0; this.last = -Infinity; }
  // This player keeps the time for everyone else.
  keep(now) { this.reset(); this.best = this.offset = -now; this.seen = now; }
  heard(asked, theirs, now) {
    const trip = now - asked;
    if (!(trip >= 0) || !Number.isFinite(theirs)) return;
    this.trip = trip;
    this.answers = this.answers.filter(a => now - a.at < 180000);
    this.answers.push({ at: now, trip, offset: theirs + trip/2 - now });
    this.best = this.answers.reduce((a, b) => b.trip <= a.trip ? b : a).offset;
    if (this.offset === null || Math.abs(this.best - this.offset) > 250) { this.offset = this.best; this.seen = now; }
  }
  get ready() { return this.offset !== null; }
  at(now) {
    const gone = Math.max(0, now - this.seen); this.seen = Math.max(this.seen, now);
    this.offset += clamp(this.best - this.offset, -.05*gone, .05*gone);
    return now + this.offset;
  }
  // For something about to be sent. Always later than the one before.
  stamp(now) { return this.last = Math.max(this.last + 1, Math.round(this.at(now))); }
}

/* ---------- when to draw somebody ---------- */
// A moment ago, so there's an update either side of it. On an uneven line a little further back, until
// everything's come in on time for ten seconds. It speeds up or slows down to get there, and never goes back.
export class Timeline {
  constructor(usual = DELAY, uneven = UNEVEN, every = 1000/RATE) { Object.assign(this, { usual, uneven, every, rough: -Infinity, t: null, at: 0 }); }
  heard(t, now) { if (now - t > this.usual - this.every) this.rough = now; }
  time(now) {
    const target = now - (now - this.rough < 10000 ? this.uneven : this.usual), gone = now - this.at;
    if (this.t === null || !(gone >= 0 && gone < 1000) || Math.abs(target - this.t - gone) > 1000) this.t = target;
    else this.t += gone + clamp(target - this.t - gone, -.15*gone, .15*gone);
    this.at = now;
    return this.t;
  }
}

/* ---------- where they were then ---------- */
const mix = (a, b, k) => a + (b - a)*k, mixTurn = (a, b, k) => a + turned(b - a)*k;
// One player's car, or the player on foot. Updates go in as they come, and draw(t) says where to put it.
export class Track {
  constructor() { this.clear(); }
  clear() { this.ups = []; this.off = null; this.drawn = null; }
  get newest() { return this.ups.at(-1); }

  // Old and repeated updates are no use. Returns whether this one was.
  add(u) {
    const U = this.ups, last = U.at(-1), d = this.drawn;
    if (!Number.isFinite(u.t) || (last && u.t <= last.t)) return false;
    if (last && u.t - last.t > SILENT) this.clear();
    else if (last) {
      const secs = (u.t - last.t)/1000, moved = Math.hypot(u.p[0]-last.p[0], u.p[1]-last.p[1], u.p[2]-last.p[2]);
      // Put back at the start, or in another car: there's no line to draw from one to the other.
      u.cut = u.jump || u.car !== last.car || moved > 2 + 100*secs;
      if (!u.cut && u.q) u.turn = clamp(turned(u.q[0]-last.q[0])/secs, -4, 4);
      if (!u.v) u.v = u.cut || secs > .5 ? [0, 0, 0] : u.p.map((x, i) => (x-last.p[i])/secs);
    }
    u.v ||= [0, 0, 0];
    // If it was carrying on without this one, it won't be in quite the right place. Work out how far off.
    const late = d && this.ups.length && d.t > last.t, was = late && this.look(d.t);
    this.ups.push(u); if (this.ups.length > 60) this.ups.shift();
    if (late) {
      const is = this.look(d.t);
      if (is.a === u && u.cut) this.off = null;
      else {
        const left = this.left(d.now), off = this.off;
        this.off = { at: d.now, p: is.p.map((x, i) => was.p[i] - x + (off ? off.p[i]*left : 0)), q: is.q && is.q.map((x, i) => turned(was.q[i] - x) + (off ? off.q[i]*left : 0)) };
      }
    }
    return true;
  }
  // How much of the last correction is still to go. Steadily, since that takes the least extra speed.
  left(now) { return this.off ? clamp(1 - (now - this.off.at)/EASE, 0, 1) : 0; }

  // Where it was at t, going by what's come in: a straight line between the updates either side. a is the
  // one before, b the one after and k how far between them. If b hasn't come yet it carries on at the last
  // speed for a moment. Nothing at all if t is before the first update.
  look(t) {
    const U = this.ups; let i = U.length - 1;
    while (i >= 0 && U[i].t > t) i--;
    if (i < 0) return null;
    const a = U[i], b = U[i+1], s = { a, b: null, k: 0, p: [...a.p], q: a.q && [...a.q], n: a.n && [...a.n], v: a.v };
    if (b) {
      if (b.cut) return s;                         // it stays put until it's somewhere else
      const k = s.k = (t - a.t)/(b.t - a.t); s.b = b;
      s.p = a.p.map((x, j) => mix(x, b.p[j], k));
      if (a.q) s.q = a.q.map((x, j) => mixTurn(x, b.q[j], k));
      if (a.n) s.n = a.n.map((x, j) => mix(x, b.n[j], k));
      s.v = a.v.map((x, j) => mix(x, b.v[j], k));
      return s;
    }
    const secs = Math.min(t - a.t, CARRY)/1000;
    for (let j = 0; j < 3; j++) s.p[j] += a.v[j]*secs;
    if (s.q) s.q[0] += (a.turn || 0)*secs;
    return s;
  }
  // Where to draw it at t. now is the shared time.
  draw(t, now) {
    const s = this.look(t), d = this.drawn;
    if (!s) { this.drawn = null; return null; }
    if (d && s.a !== d.a && s.a.cut) this.off = null;
    const k = this.off ? this.left(now) : 0;
    if (k > 0) for (let j = 0; j < 3; j++) { s.p[j] += this.off.p[j]*k; if (s.q) s.q[j] += this.off.q[j]*k; }
    else this.off = null;
    this.drawn = { t, now, a: s.a };
    return s;
  }
}

/* ---------- the shared yard ---------- */
// Times are in real seconds. Carry fractional frames across send deadlines.
// Drop missed ticks after a long stall instead of queuing a burst of updates.
export function nextSend(remaining, period) {
  return remaining <= -period ? period : period + remaining;
}

export function sampleAt(buf, t) {
  if (!buf?.length) return null;
  let i=buf.length-1;
  while (i>0 && buf[i].t>t) i--;
  const a=buf[i], b=buf[i+1];
  if (!b || t<=a.t) return {a,b:null,k:0};
  return {a,b,k:(t-a.t)/(b.t-a.t)};
}

// Do not build a backlog of obsolete transforms on a congested connection.
// Each of these streams periodically refreshes in full. Never skip actions.
export function skipSnapshot(message, queuedBytes) {
  if (message.k==='pv' && message.full) return false;
  // Reserve space for driver input before shedding movement as well.
  // 32 KiB of old updates could leave a slow connection seconds behind.
  if (message.k==='s' || message.k==='c' || message.k==='mx') return queuedBytes>8192;
  return queuedBytes>4096 && (message.k==='npc' || message.k==='wild' || message.k==='w' || message.k==='pg' || message.k==='pv');
}

// NPCs that hold their position only need occasional idle pose updates.
// Compare against the last transmitted pose, so small movements accumulate.
// A change of vehicle, behaviour, health, position or visibility always wins.
export function sendNpcPose(cache, pose, now) {
  const last=cache.get(pose[0]);
  if (last && now-last.t<.29 && last.pose.length===pose.length) {
    const prev=last.pose;
    let same=true;
    for (let i=1;i<pose.length;i++) {
      if (i===10 || pose[i]===prev[i]) continue;
      same=false;
      break;
    }
    const a=pose[10], b=prev[10];
    if (same && (a===b || (a && b && a.length===b.length && a.every((v,i)=>Math.abs(v-b[i])<.06)))) return false;
  }
  cache.set(pose[0],{t:now,pose});
  return true;
}

// World updates can be larger than one safe WebRTC datagram. Give groups
// of NPCs independent sequence checks so a missing group affects only it.
export function poseGroups(rows,limit=910) {
  return batches(rows,limit);
}
