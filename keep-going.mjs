// Keeping going.
//
// Three things can stop a page on a phone: a mistake somewhere in one frame, the graphics chip being taken away (another app, a call,
// not enough memory to go round), and the phone closing the page outright to get its memory back, which looks like the game reloading
// by itself. None of them should cost you your place.
//
// This is the part that doesn't need the game: a frame that goes wrong is skipped, and a note's kept of where you are for whichever
// page comes next. What goes in the note, and putting it all back, is in index.html (HERE).

/* ---------- mistakes ----------
   run(name, fn, a) does it, and if it trips says so and carries on. Only when it's done nothing but trip for a few seconds does it
   count as stuck. tough(fn) is the same for one part of the world's step, so the other parts still get their turn. off() says there's
   nothing to draw with: anything that draws trips over that, half way through a frame even, and it isn't a mistake. */
export function makeSteady({ stuck, after = 3000, now = () => performance.now(), tell = e => setTimeout(() => { throw e; }), off = () => false }) {
  const S = { slips: [], n: 0 }, told = new Map(), since = new Map();
  // True if it's news. The same thing over and over is only worth saying now and then.
  S.slip = (e, where = '') => {
    if (e && typeof e === 'object') { if (e.ddSeen) return false; try { e.ddSeen = true; } catch (_) {} }
    const msg = String(e?.message || e), key = where + '|' + msg, t = now(); S.n++;
    if (t - (told.get(key) ?? -1e9) < 10000) return false; told.delete(key); told.set(key, t); if (told.size > 40) told.delete(told.keys().next().value);
    S.slips.push({ where, msg: msg.slice(0, 160) }); if (S.slips.length > 8) S.slips.shift(); return true;
  };
  S.run = (name, fn, a) => {
    try { fn(a); since.delete(name); return true; }
    catch (e) { if (off()) { since.delete(name); return false; } const t = now(); if (S.slip(e, name)) tell(e); if (!since.has(name)) since.set(name, t); else if (t - since.get(name) > after) { since.delete(name); stuck(e, name); } return false; }
  };
  S.tough = fn => {
    let bad = 0, rest = 0;
    return (a, b, c) => {
      if (rest) { if (now() < rest) return; rest = 0; }
      try { const r = fn(a, b, c); bad = 0; return r; }
      catch (e) { if (off()) return; if (S.slip(e, fn.name)) tell(e); if (++bad > 200) { bad = 0; rest = now() + 10000; } }      // (it isn't coming right: leave it be for a bit)
    };
  };
  return S;
}

/* ---------- where you were ----------
   Notes in the browser's storage: wfy.here, small, every few seconds, and now and then two big ones, wfy.yard (everything that's been
   moved, broken or tipped out) and wfy.trail (the ground that's been worked). A page that's left on purpose says goodbye. One that's
   killed can't, and that's how the next page can tell.

   last, yard, trail: what to put back, if there is anything.   why: how the last page ended: 'closed' (the phone shut it while it was being
   played), 'away' (while it was in the background), 'loading' (before it was even up), or whatever the page itself said ('chip',
   'stuck', 'pick').   n: how many times running it's ended within a minute and a half. After two (one, if it got stuck), start afresh:
   whatever's in the note may be what's doing it.   tired: twice or more, so it's worth offering Low graphics.
   start(alone): alone is whether this is the only page of it open. A second one has nothing to put back, and leaves the note alone. */
const HOUR = 36e5, WELL = 90, KEEP = 12 * HOUR, BIG = ['yard', 'trail'];
export function makePlace(store, now = Date.now) {
  const read = k => { try { return JSON.parse(store.getItem(k)); } catch (_) { return null; } }, write = (k, v) => { try { store.setItem(k, JSON.stringify(v)); return true; } catch (_) { return false; } };
  const P = { last: null, yard: null, trail: null, why: '', n: 0, tired: false, on: false }, mine = now().toString(36); let id = mine, cur = null, left = false;      // (id: which big ones go with the small one)
  const put = o => P.on && write('wfy.here', o);
  P.start = (alone = true) => {
    if (!(P.on = alone)) return P; const was = read('wfy.here');
    if (was?.v === 1 && now() - was.t < KEEP && now() - was.t > -HOUR && (was.why || !was.bye)) {
      P.why = was.why || (was.load ? 'loading' : was.hid ? 'away' : 'closed'); P.n = P.why === 'pick' ? 0 : (was.up >= WELL ? 0 : was.n || 0) + 1; P.tired = P.n > 1;
      if (P.n < (P.why === 'stuck' ? 2 : 3) && was.me) { P.last = was; for (const k of BIG) { const y = read('wfy.' + k); if (y?.id === was.id) { P[k] = y[k]; id = was.id; } } }
      if (P.why !== 'pick') { const L = read('wfy.stops'); write('wfy.stops', [...(Array.isArray(L) ? L : []).filter(s => s?.t !== was.t), { t: was.t, why: P.why, up: was.up || 0, at: was.at || '', lost: was.lost || 0, slip: was.slip || '' }].slice(-6)); }
    }
    // If it doesn't even get through loading, the page after has to know. (And what there was to put back is still there.)
    put(cur = { ...(P.last || {}), v: 1, id, t: now(), up: 0, n: P.n, load: 1, bye: 0, why: '' }); return P;
  };
  // up: seconds since the game was ready. Anything in the note under a name of its own is the game's. big: { yard, trail }, either or both
  // (both the first time, so they're a pair).
  P.save = (note, up, big) => { if (left) return false; if (P.on) for (const k of BIG) if (big?.[k] && write('wfy.' + k, { id: mine, [k]: big[k] })) id = mine; return put(cur = { ...note, v: 1, id, t: now(), up: Math.round(up), n: up >= WELL ? 0 : P.n, load: 0, bye: 0, why: '' }); };
  // (That's the last word: a page on its way out still gets told it's hidden, and still draws a frame or two.)
  P.leave = why => { if (!cur) return; left = true; if (why) cur.why = why; put(!cur.why && cur.load && P.last ? P.last : { ...cur, t: now(), bye: cur.why ? 0 : 1 }); };      // (reloaded before it had finished putting things back: it's all still to do)
  P.stay = () => { left = false; if (cur) { cur.why = ''; put({ ...cur, t: now() }); } };      // (it was only put to one side, and it's back)
  P.stops = () => { const L = read('wfy.stops'); return Array.isArray(L) ? L.filter(s => s && now() - s.t < 7 * 24 * HOUR) : []; };
  return P;
}
const WHY = { closed: 'closed by the phone while you were playing', away: 'closed by the phone in the background', loading: 'closed by the phone while it was loading', chip: 'the graphics didn’t come back', stuck: 'it got stuck' };
// One line for each time it's stopped lately, newest first: something to screenshot if it keeps happening
export const stopLine = (s, time = t => new Date(t).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' })) => [time(s.t), WHY[s.why] || s.why, s.up >= 60 ? Math.round(s.up / 60) + ' min in' : Math.round(s.up) + ' s in', s.at, s.lost ? 'graphics lost ' + (s.lost > 1 ? s.lost + ' times' : 'once') : '', s.slip].filter(Boolean).join(' · ');
