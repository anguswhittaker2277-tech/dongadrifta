// The game's end of the yard server: one WebSocket for everything. It asks for the time every 5 seconds.
// If nothing's been heard for 12 it starts a new connection, and waits longer after each try that fails.
// What's worth keeping is held until it's back. The other end is server/room.mjs.
import { skipSnapshot } from './multiplayer.mjs?v=2';
import { VERSION, PASSING } from './yard-rules.mjs?v=1';

export const PING = 5000, LOST = 12000, WAITS = [500, 1000, 1500, 2000, 2500, 3000, 4000, 6000, 10000, 15000];
// These are sent again anyway, or are no use late.
const RESENT = new Set(['yard', 'op', 'ros', 'hi', 'lap', ...PASSING]);
const WHY = { full: 'The yard’s full. Try again in a bit', nocode: 'No game with that code (check it, or ask them to host again)', taken: 'That code is taken, try again',
  version: 'There’s a newer version of the game. Reload the page to play together' };

// want: 'new' to start a game, 'old' to join one, or nothing to do whichever's needed.
// onRoom(room, again) is called with who's here, the first time and every time it's back.
export function joinServer(url, { code, want, id, key, run, name, clock, onMessage, onRoom = () => {}, onState = () => {}, wait = 8000 }) {
  const now = () => performance.now(), ids = new Map(), kept = [];
  let ws = null, room = null, up = false, closed = false, tries = 0, heard = 0, asked = 0, quick = 0, retry = 0, timer = 0, settle = null;

  function connect() {
    clearTimeout(retry); up = false; heard = now();
    let s; try { s = ws = new WebSocket(`${url}/yard/${code}`); } catch { return lost(); }
    s.onopen = () => s.send(JSON.stringify({ k: 'join', v: VERSION, id, key, run, name, want: room ? undefined : want }));
    s.onmessage = e => { if (s === ws) take(e.data); };
    s.onclose = () => { if (s === ws) lost(); };
    s.onerror = () => { if (s === ws && s.readyState !== 1) lost(); };
  }
  function lost() {
    const s = ws; ws = null; up = false;
    if (s) { s.onclose = s.onerror = s.onmessage = null; try { s.close(); } catch { /* it never opened */ } }
    if (closed) return;
    if (!room) return give(new Error('Can’t reach the yard server'));
    onState('reconnecting');
    clearTimeout(retry);
    retry = setTimeout(connect, WAITS[Math.min(tries++, WAITS.length-1)]*(.8 + .4*Math.random()));
  }
  // The first try either gets in or gives up. After that it keeps trying until close().
  function give(error) {
    if (closed) return;
    link.close();
    if (settle) { const f = settle; settle = null; f.fail(error); } else onState('refused', error);
  }
  function ask() { if (ws?.readyState === 1) { asked = now(); ws.send(JSON.stringify({ k: 'clk', c: Math.round(asked*10)/10 })); } }
  function tick() {
    if (closed || !ws) return;
    if (now()-heard > LOST) return lost();
    if (up && now()-asked >= PING-500) ask();
  }

  function take(text) {
    heard = now();
    let m; try { m = JSON.parse(text); } catch { return; }
    if (Array.isArray(m)) {             // a car update, or a bundle of them and whatever else is moving
      for (const u of typeof m[0] === 'number' ? [m] : m) {
        if (!Array.isArray(u)) { onMessage(u); continue; }
        const [n, ...c] = u, f = ids.get(n); if (f) onMessage({ k: 'c', f, c });
      }
      return;
    }
    if (m.k === 'clk') { clock.heard(m.c, m.s, now()); if (quick > 0 && --quick) ask(); return; }
    if (m.k === 'room') return enter(m);
    if (m.k === 'no') return give(Object.assign(new Error(WHY[m.why] || 'The yard server said no'), { why: m.why }));
    if (m.k === 'in') { ids.set(m.p[1], m.p[0]); room.players = room.players.filter(p => p[0] !== m.p[0]).concat([m.p]); }
    if (m.k === 'out') { for (const [n, f] of ids) if (f === m.f) ids.delete(n); room.players = room.players.filter(p => p[0] !== m.f); }
    if (m.k === 'host') room.host = m.f;
    onMessage(m);
  }
  function enter(m) {
    const again = !!room;
    if (room?.born !== m.born) clock.reset();                     // a different clock altogether
    room = m; up = true; tries = 0; ids.clear(); for (const [f, n] of m.players) ids.set(n, f);
    quick = 5; ask();
    if (settle) { const f = settle; settle = null; f.ready(link); }
    onRoom(m, again);
    onState('connected');
    for (const text of kept.splice(0)) if (up) ws.send(text);
  }

  const link = {
    // quick is for whatever will be replaced in a moment, like a pose. Anything else is kept until it can go.
    send(m, quick) {
      if (closed) return;
      if (!up) { if (!quick && !RESENT.has(m.k) && kept.push(JSON.stringify(m)) > 100) kept.shift(); return; }
      if (!quick || !skipSnapshot(m, ws.bufferedAmount)) ws.send(JSON.stringify(m));
    },
    car(list) { if (up && !skipSnapshot({ k: 'c' }, ws.bufferedAmount)) ws.send(JSON.stringify(list)); },
    close() {
      if (closed) return;
      closed = true; clearInterval(timer); clearTimeout(retry); kept.length = 0; globalThis.removeEventListener?.('online', link.wake);
      const s = ws; ws = null; up = false;
      if (s) { s.onmessage = s.onclose = s.onerror = null; try { if (s.readyState === 1) s.send('{"k":"bye"}'); s.close(); } catch { /* already gone */ } }
    },
    // The phone's back from being locked or has found a signal: don't sit out the rest of the wait.
    wake() { if (closed || !room) return; if (!ws) { tries = 0; connect(); } else if (now()-heard > LOST) { tries = 0; lost(); } },
    kick() {},
    get up() { return up; },
    get room() { return room; },
  };
  globalThis.addEventListener?.('online', link.wake);
  timer = setInterval(tick, 1000);
  return new Promise((ready, fail) => {
    settle = { ready, fail };
    setTimeout(() => { if (settle) give(new Error('The yard server didn’t answer')); }, wait);
    connect();
  });
}

// Laps wait on the device until the server says it has them, however long that takes. read and write are for its storage.
export class LapBook {
  constructor(read, write) { this.write = write; this.laps = (read() || []).filter(l => l && l.id); this.sent = new Map(); }
  add(lap) {
    this.laps.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8), ...lap });
    if (this.laps.length > 100) this.laps.shift();
    this.write(this.laps);
  }
  // Send whatever's waiting, and again every 10 seconds until there's an answer.
  send(link, now = performance.now()) {
    if (!link?.up) { this.sent.clear(); return; }
    for (const lap of this.laps) if (!(now - this.sent.get(lap.id) < 10000)) { this.sent.set(lap.id, now); link.send({ k: 'lap', ...lap }); }
  }
  // The server has it, or won't have it. Either way it's done with. Returns the lap.
  answered(id) {
    const lap = this.laps.find(l => l.id === id); if (!lap) return null;
    this.laps = this.laps.filter(l => l !== lap); this.sent.delete(id); this.write(this.laps);
    return lap;
  }
}
