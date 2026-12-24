// One yard: who's in it, and passing on what they send. It knows nothing about the machine it runs on.
// worker.mjs puts it on Cloudflare and node.mjs puts it on any computer.
//
// Every player's own phone or computer drives their car. The server passes the updates on, keeps
// the clock everyone shares, says who hosts the yard, and throws out what couldn't be true.
//
// From a player:  [seq, t, x, ...]            a car update (see AT in yard-rules.mjs)
//                 {k:'join'}  {k:'clk'}  {k:'lap'}  {k:'bye'}
//                 anything else with a k      passed on to everyone, or to one player with to:
// To a player:    [n, seq, t, x, ...]         player n's car update
//                 [..., ...]                  with a crowd in: a list of car updates and other messages
//                 {k:'room'}  {k:'in'}  {k:'out'}  {k:'host'}  {k:'clk'}  {k:'lapok'}  {k:'lapno'}  {k:'rec'}  {k:'no'}
import { AT, FLAG, FLEET, COURSES, LIMITS, PASSING, VERSION, speedLimit, lapFault, cleanName } from '../yard-rules.mjs';

const PLACE = 30000;          // ms a dropped player's place is kept for them
const AWAY = 15000;           // a host who's sent nothing for this long hands the yard to someone else
const SILENT = 30000;         // a connection this quiet is closed
const HELLO = 10000;          // and so is one that hasn't said who it is by now
const BUNDLE = 25;            // with a crowd in, whatever moves goes out together this often
const CROWD = 4;
// Only the host sends these, so nobody else can move the animals or give out seats.
const HOSTS = new Set(['w', 'npc', 'pg', 'wild', 'pv', 'yard', 'ros', 'kick', 'repair']);
// Replaced by the next one in a moment. Anything else is kept for a player who's dropped out, for when they're back.
const FLEETING = new Set(['s', 'mx', 'w', 'npc', 'pg', 'wild', 'pv', 'yard', ...PASSING]);
// What the server says itself. Never passed on from a player.
const OURS = new Set(['room', 'in', 'out', 'host', 'clk', 'lapok', 'lapno', 'rec', 'no', 'join', 'bye', 'c']);

// An allowance that fills back up: most at once, and how much a second.
const allowance = (most, rate) => ({ left: most, most, rate, at: null });
function take(a, now, n = 1) {
  a.left = Math.min(a.most, a.left + (a.at === null ? 0 : (now-a.at)/1000*a.rate)); a.at = now;
  if (a.left < n) return false;
  a.left -= n; return true;
}

export function createRoom({ now = Date.now, later = setTimeout, best = {}, save = () => {} } = {}) {
  const born = now(), players = new Map();        // by id, in the order they came
  const lines = new Set();                        // every open connection, whether or not it's said who it is
  let host = null, flushing = false, checked = 0;
  const clock = () => Math.round(now()-born);     // ms since the yard opened: the time everyone shares
  const live = p => !!p.socket;
  const card = p => [p.id, p.n, p.name, p.run];

  function put(p, text, keep) {
    if (p.socket) try { p.socket.send(text); } catch { /* it's closing */ }
    else if (keep && p.waiting.length < 200) p.waiting.push(text);
  }
  const say = (p, o) => put(p, JSON.stringify(o));
  function tell(text, except, keep) { for (const p of players.values()) if (p !== except) put(p, text, keep); }
  const announce = (o, except) => tell(JSON.stringify(o), except);

  /* ---------- who's here ---------- */
  function join(socket, m) {
    const refuse = why => { socket.send(JSON.stringify({ k: 'no', why })); socket.close(4000, why); return null; };
    if (m.v !== VERSION) return refuse('version');
    if (typeof m.id !== 'string' || !/^[\w-]{4,16}$/.test(m.id) || typeof m.key !== 'string' || m.key.length < 8 || m.key.length > 64) return refuse('id');
    check(true);
    let p = players.get(m.id);
    if (p && p.key !== m.key) return refuse('id');                      // somebody else's id
    if (!p) {
      if (m.want === 'old' && !players.size) return refuse('nocode');
      if (m.want === 'new' && players.size) return refuse('taken');
      if (players.size >= LIMITS.players) return refuse('full');
      const used = new Set([...players.values()].map(q => q.n)); let n = 1; while (used.has(n)) n++;
      p = { id: m.id, key: m.key, n, socket: null, updates: [], waiting: [], misses: allowance(400, 2),
        // Twenty car updates a second, and enough in hand for what piles up behind a stall.
        cars: allowance(60, 26), other: allowance(200, 60), bytes: allowance(300000, 40000), jumps: allowance(12, .5), chats: allowance(4, 1.5) };
      players.set(p.id, p);
    } else if (p.socket) { const old = p.socket; p.socket = null; old.close(4001, 'back on a new connection'); }
    const fresh = !p.run || p.run !== m.run;
    Object.assign(p, { socket, run: Number.isSafeInteger(m.run) ? m.run : 0, heard: now(), busy: now(), lost: 0, was: null });
    p.name = cleanName(m.name, [...players.values()].filter(q => q !== p && q.name).map(q => q.name));
    if (!host) host = p.id;
    say(p, { k: 'room', you: p.id, n: p.n, name: p.name, back: !fresh, host, t: clock(), born, players: [...players.values()].map(card), best });
    announce({ k: 'in', p: card(p), back: !fresh }, p);
    const missed = p.waiting.splice(0); if (!fresh) for (const text of missed) put(p, text);
    return p;
  }
  function leave(p) {
    if (players.get(p.id) !== p) return;
    players.delete(p.id);
    const socket = p.socket; p.socket = null; socket?.close(1000, 'left');
    announce({ k: 'out', f: p.id, run: p.run });
    if (host === p.id) pickHost();
  }
  // Whoever's been here longest keeps the yard going. Somebody with the game in the background still answers
  // the clock, but their yard has stopped, so it's what else they send that counts.
  function pickHost() {
    const here = [...players.values()].filter(live), next = here.find(p => now()-p.busy < AWAY) || here[0];
    if (host === (next?.id ?? null)) return;
    host = next?.id ?? null;
    if (host) announce({ k: 'host', f: host });
  }
  // Drop who's gone quiet. Any message sets this off, at most once a second, so it needs no timer of its own.
  function check(always) {
    const t = now(); if (!always && t-checked < 1000) return; checked = t;
    for (const p of [...players.values()]) {
      if (live(p) && t-p.heard > SILENT) { const socket = p.socket; gone(p, socket); socket.close(4002, 'silent'); }
      if (!live(p) && t-p.lost > PLACE) leave(p);
    }
    const h = players.get(host);
    if (!h || (t-h.busy > AWAY && [...players.values()].some(p => p !== h && live(p) && t-p.busy < AWAY))) pickHost();
  }
  function gone(p, socket) { if (p.socket === socket) { p.socket = null; p.lost = now(); } }

  /* ---------- car updates ---------- */
  // What's wrong with an update, or nothing.
  function carFault(p, u, t) {
    if (!Array.isArray(u) || (u.length !== 18 && u.length !== 21) || !u.every(Number.isInteger)) return 'shape';
    const car = FLEET[u[AT.car]]; if (!car) return 'car';
    const was = p.was, most = speedLimit(car);
    if (u[AT.t] > t+300 || u[AT.t] < t-3000 || (was && u[AT.t] <= was[AT.t])) return 'time';
    if (Math.abs(u[AT.x]) > LIMITS.far*100 || Math.abs(u[AT.z]) > LIMITS.far*100 || u[AT.y] < -5e3 || u[AT.y] > 1e5) return 'place';
    if (Math.hypot(u[AT.vx], u[AT.vz]) > most*10 || Math.abs(u[AT.vy]) > 700) return 'speed';
    if (!was || was[AT.car] !== u[AT.car]) return '';
    // It has to have been able to get here. Being put back at the start is fine, now and then, if it says so.
    const moved = Math.hypot(u[AT.x]-was[AT.x], u[AT.z]-was[AT.z])/100, secs = (u[AT.t]-was[AT.t])/1000;
    if (moved > most*(secs+.05) + 1 && !(u[AT.flags]&FLAG.jump && take(p.jumps, t))) return 'jump';
    return '';
  }
  function carUpdate(p, text) {
    const t = clock(); p.busy = now();
    if (text.length > LIMITS.car || !take(p.cars, t)) return miss(p);
    let u; try { u = JSON.parse(text); } catch { return miss(p); }
    const fault = carFault(p, u, t);
    watch(p, u, !fault);
    if (fault) return miss(p);
    p.was = u;
    moving(p, `[${p.n},${text.slice(1)}`);
  }
  // Twenty cars is 380 updates a second for each player, and their drivers another 100. Sent one by one, the wrapping
  // costs more than the news.
  function moving(p, text) {
    if (players.size <= CROWD) return tell(text, p);
    p.updates.push(text);
    if (!flushing) { flushing = true; later(flush, BUNDLE); }
  }
  function flush() {
    flushing = false;
    const all = [...players.values()], news = all.map(p => p.updates.splice(0).join());
    for (const [i, p] of all.entries()) { const out = news.filter((s, j) => s && j !== i).join(); if (out) put(p, `[${out}]`); }
  }

  /* ---------- laps ---------- */
  // Note when each player's car is inside each checkpoint, and when they were sending at all, so a lap can be
  // held up against where the car really was. Refused updates count as sending: they prove it wasn't there.
  function watch(p, u, ok) {
    if (!Array.isArray(u) || !Number.isFinite(u[AT.t])) return;
    const t = u[AT.t], w = p.watch ||= { spells: [], passes: {}, jumps: [], last: null }, spell = w.spells.at(-1);
    if (spell && t >= spell[1] && t-spell[1] < 500) spell[1] = t; else if (!spell || t > spell[1]) w.spells.push([t, t]);
    if (w.spells.length > 200) w.spells.shift();
    if (!ok) return;
    const x = u[AT.x]/100, z = u[AT.z]/100, jump = u[AT.flags]&FLAG.jump, from = w.last && t-w.last.t < 500 && !jump ? w.last : { x, z, t };
    if (jump && w.last && Math.hypot(x-w.last.x, z-w.last.z) > 3) { w.jumps.push(t); if (w.jumps.length > 50) w.jumps.shift(); }
    for (const C of Object.values(COURSES)) {
      if (!C.who.includes(FLEET[u[AT.car]])) continue;
      const passes = w.passes[C.key] ||= C.pts.map(() => []);
      C.pts.forEach(([px, pz], i) => {
        const dx = x-from.x, dz = z-from.z, along = Math.max(0, Math.min(1, ((px-from.x)*dx + (pz-from.z)*dz)/(dx*dx+dz*dz || 1)));
        if (Math.hypot(from.x+dx*along-px, from.z+dz*along-pz) > C.r+2) return;
        const pass = passes[i].at(-1);
        if (pass && from.t-pass[1] < 500) pass[1] = t; else passes[i].push([from.t, t]);
        if (passes[i].length > 40) passes[i].shift();
      });
    }
    w.last = { x, z, t };
  }
  // The lap says when the car was at the start and every checkpoint. If the server was getting its updates then, it has to agree.
  function notThere(p, { c, a, ms, at, born: when }) {
    if (when !== born || !Array.isArray(at) || at.length !== COURSES[c].pts.length+1 || !at.every(Number.isFinite)) return '';    // driven offline, or in another yard
    if (at.at(-1)-at[0] > ms*1.5+3000) return 'clock doesn’t match';
    const w = p.watch; if (!w) return '';
    if (w.jumps.some(t => t > at[0] && t < at.at(-1))) return 'put somewhere else on the way round';
    for (const [i, t] of at.entries()) {
      const watched = w.spells.some(([from, to]) => t >= from+200 && t <= to-200);
      if (watched && !(w.passes[c]?.[i % (at.length-1)] || []).some(([from, to]) => t >= from-400 && t <= to+400)) return 'wasn’t at the checkpoint';
    }
    return '';
  }
  function lap(p, m) {
    const id = typeof m.id === 'string' ? m.id.slice(0, 40) : '', why = lapFault(m) || notThere(p, m);
    if (why) return say(p, { k: 'lapno', id, why });
    const ms = Math.round(m.ms), course = best[m.c] ||= {}, record = course[m.a];
    if (!record || ms < record[1]) { course[m.a] = [p.name, ms]; save(best); announce({ k: 'rec', c: m.c, a: m.a, n: p.name, ms }); }
    say(p, { k: 'lapok', id });
  }

  /* ---------- everything else ---------- */
  // Too fast, too big or impossible: it goes nowhere. Somebody who keeps it up is shown out.
  function miss(p) { if (!take(p.misses, now())) { p.socket?.close(4008, 'too many bad messages'); p.misses.left = p.misses.most; } }
  function other(p, text) {
    const t = now(), hosting = host === p.id, cost = hosting ? .3 : 1;           // the host sends the people and animals too
    if (text.length > (hosting ? LIMITS.hostMessage : LIMITS.message) || !take(p.bytes, t, text.length*cost) || !take(p.other, t, cost)) return miss(p);
    let m; try { m = JSON.parse(text); } catch { return miss(p); }
    if (!m || typeof m !== 'object' || typeof m.k !== 'string') return miss(p);
    if (m.k === 'clk') return Number.isFinite(m.c) && say(p, { k: 'clk', c: m.c, s: clock() });
    p.busy = t;
    if (m.k === 'lap') return lap(p, m);
    if (m.k === 'bye') return leave(p);
    if (OURS.has(m.k) || (HOSTS.has(m.k) && !hosting) || m.f !== p.id) return miss(p);
    if (m.k === 'chat' && (!take(p.chats, t) || typeof m.t !== 'string' || m.t.length > 100)) return miss(p);
    if (m.k === 'chat' || m.k === 'hi') { m[m.k === 'hi' ? 'name' : 'n'] = p.name; text = JSON.stringify(m); }      // the name it checked, whatever they say
    const keep = !FLEETING.has(m.k);
    if (m.to === undefined && !keep) return moving(p, text);
    if (m.to === undefined) { if (flushing) flush(); return tell(text, p, true); }      // in the order it happened
    const to = players.get(m.to); if (to && to !== p) put(to, text, keep);
  }

  return {
    // A new connection. socket has send(text) and close(code, why).
    open(socket) {
      let p = null; lines.add(socket);
      later(() => { if (!p) socket.close(4000, 'join first'); }, HELLO)?.unref?.();      // (unref: Node needn't stay up for it)
      return {
        message(text) {
          if (typeof text !== 'string') return socket.close(1003, 'text only');
          if (!p) {
            let m; try { m = text.length < 1000 && JSON.parse(text); } catch { /* not a join */ }
            if (m?.k === 'join') p = join(socket, m); else socket.close(4000, 'join first');
            return;
          }
          if (p.socket !== socket) return;             // an old connection: they're back on a new one
          p.heard = now(); check();
          if (text[0] === '[') carUpdate(p, text); else other(p, text);
        },
        closed() { lines.delete(socket); if (p) gone(p, socket); },
      };
    },
    check: () => check(true),
    // Somebody still on their way in counts, or the yard could be cleared away just as they join it.
    get empty() { return !players.size && !lines.size; },
    get host() { return host; },
    get players() { return [...players.values()].map(p => ({ id: p.id, name: p.name, n: p.n, live: live(p), misses: p.misses })); },
    best,
  };
}
