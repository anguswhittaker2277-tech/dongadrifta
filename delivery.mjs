// GET IT DELIVERED: Simon, the apprentice. What he looks like and what he says, what he'll bring and how fast he'll bring it, how the
// things that fly come in, and the list you pick from. Nothing in here touches the game: index.html does that (DV).
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), smooth = u => u * u * (3 - 2 * u);

/* ---------- who he is ---------- */
// from Germany, nineteen, first-year apprentice, five foot nothing, and it's his old man's hi-vis
export const SIMON = { name: 'Simon', look: { h: .12, w: .12, m: .05, skin: 1, hair: 'curls', hc: 3, hat: 'cap', hatc: 3, shirt: 'hivis', sc: 6, legs: 'shorts', lc: 5, shoes: 'boots', shc: 2, gl: 'none', fh: 0 } };
export const LINES = {
  // on the phone: he's coming
  go: ['Ja, g’day. I bring it round.', 'Alles klar. Do not go anywhere.', 'Too easy. I am on the way.', 'No worries, boss. I am never late.'],
  far: ['That is very far. But okay. I am coming.'],
  slow: ['This one is very slow. Put the kettle on.'],
  fly: ['I am flying it over. What is the worst that can happen?'],
  remote: ['I fly it over from here. Watch your head.'],
  fix: ['Strewth! Did I say that right? I fix it, then I bring it.'],
  ute: ['Does Madman know? Okay. You tell him. Not me.'],
  monster: ['Wunderbar! I have always wanted to drive this one.'],
  // and he isn't
  there: ['It is right there, mate. Use your legs.'],
  broke: ['It is right there. And it is kaputt. Fix it yourself.'],
  taken: ['Somebody has already got this one out.'],
  busy: ['One after the other, please. I have only two hands.'],
  strip: ['There is nowhere to land it. Find some open ground.'],
  room: ['There is no room for it where you are. Find some space.'],
  // in person
  here: ['Bitte schön. Do not scratch it.', 'All yours, boss. The keys are in it.', 'I hit nothing. Nearly nothing.', 'The handbrake is a bit kaputt. You will be right.'],
  close: ['Closer I cannot get it. Sorry.'],
  move: ['Achtung! You are standing where I am parking!'],
  moved: ['Where did you go? Stay there, please!'],
  down: ['It is down. Mind the blades.'],
  boom: ['It was like this when I got it.'],
  bye: ['Tschüss!', 'Hooroo! It means goodbye.', 'I walk back, then. No, no. It is fine.'],
  off: ['Make up your mind, please.'],
  kick: ['Hey! It was coming to you anyway, you Dummkopf!'],
  hurt: ['Aua! I am only an apprentice!', 'What was that for?'],
  ko: ['Tell my Mutti I tried.'],
  sook: ['Next time, get it yourself.'],
};
export const line = (cat, last) => { const L = LINES[cat], i = Math.floor(Math.random() * L.length); return L[L[i] === last ? (i + 1) % L.length : i]; };

/* ---------- what he'll bring ----------
   On wheels, how fast he'll go: about the yard, on the dirt, and on the sealed road (m/s; never more than it can do). Slow ones start closer.
   In the air: 'lift' goes up and comes down on the spot, 'strip' has to land like a plane. */
export const FLEET = {
  bmw: ['cars', 8, 13, 23], suv: ['cars', 8, 13, 22], ute: ['cars', 8, 13, 22], buggy: ['cars', 8, 12, 17], trophy: ['cars', 8, 14, 24], monster: ['cars', 7, 11, 14], dirtbike: ['cars', 8, 12, 20], bike: ['cars', 5, 7, 8], scooter: ['cars', 5, 6, 6.6],
  tractor: ['gear', 6, 8, 10.5], truck: ['gear', 6, 9, 18], tele: ['gear', 6, 8, 11], picker: ['gear', 5, 6.5, 7.5], rx: ['gear', 6, 8, 10], dozer: ['gear', 2.9, 2.9, 2.9], exc: ['gear', 2.3, 2.3, 2.3], cx: ['gear', 1.6, 1.6, 1.6],
  flyer: ['air', 'lift', 15], drone: ['air', 'lift', 13], spray: ['air', 'lift', 9], racer: ['air', 'lift', 20], gyro: ['air', 'strip', 21, 12.5, 24, .12, 14], duster: ['air', 'strip', 38, 25, 95, .085, 26], para: ['air', 'strip', 9.6, 6.6, 5, .2, 7],      // (strip: how fast it comes in, how fast it touches down, how far it rolls, how steep, and how long it holds off)
};
export const GROUPS = [['cars', 'Cars and bikes'], ['gear', 'Big gear'], ['air', 'Things that fly']];

/* The last of it, in among whatever's standing about: from where it's got to, to standing beside you, a couple of metres at a time and never tighter
   than it turns. Whichever way's the least driving, keeping off anything that's in the way. It's a lot of looking, so it's done a bit at a time.
     from [x, z, yaw], to [x, z], front/rear/half: how big it is, turn: the tightest circle it does
     clear(x, z, r): nothing solid that near.  ok(x, z): somewhere you can drive.  flat(a, b, c, d): not too steep from there to there
     gap(x, z, yaw): how far that'd leave it from you.  fits(x, z, yaw): room to stand it there
   The rest of the way, [x, z] every two metres, and how it ends up. Nothing, if it can't get any nearer */
const heap = () => { const K = [], V = []; return { size: () => K.length,
  put(k, v) { let i = K.length; K.push(k); V.push(v); while (i) { const p = (i - 1) >> 1; if (K[p] <= k) break; K[i] = K[p]; V[i] = V[p]; i = p; } K[i] = k; V[i] = v; },
  pop() { const v = V[0], k = K.pop(), w = V.pop(), n = K.length; if (n) { let i = 0; for (let c = 1; c < n; c = 2 * i + 1) { if (c + 1 < n && K[c + 1] < K[c]) c++; if (K[c] >= k) break; K[i] = K[c]; V[i] = V[c]; i = c; } K[i] = k; V[i] = w; } return v; } }; };
export function* nose({ from: [x0, z0, yaw0], to: [px, pz], front, rear, half, turn, clear, ok, flat, gap, fits, most = 4000 }) {
  const X0 = Math.floor(Math.min(x0, px)) - 18, Z0 = Math.floor(Math.min(z0, pz)) - 18, W = Math.ceil(Math.max(x0, px)) + 19 - X0, H = Math.ceil(Math.max(z0, pz)) + 19 - Z0, wide = Math.max(.8, half + .25), disc = Math.min(1.35, wide), side = wide - disc, mid = (front - rear) / 2;
  const cell = (x, z) => { const i = Math.floor(x) - X0, j = Math.floor(z) - Z0; return i < 0 || j < 0 || i >= W || j >= H ? -1 : j * W + i; }, D = new Float32Array(W * H).fill(Infinity), can = new Int8Array(W * H);
  // how far it is to you from everywhere round here, going round things (and through them only if there's no other way)
  { const Q = heap(), s = cell(px, pz), start = cell(x0, z0), done = new Uint8Array(W * H); let far = Infinity, n = 0; D[s] = 0; Q.put(0, s);
    while (Q.size()) {
      const c = Q.pop(); if (done[c]) continue; done[c] = 1; if (c === start) far = D[c] + 14; if (D[c] > far) break; const j = Math.floor(c / W), i = c - j * W;
      for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) {
        const I = i + a, J = j + b; if (!a && !b || I < 0 || J < 0 || I >= W || J >= H) continue; const k = J * W + I; if (done[k]) continue; can[k] ||= ok(X0 + I + .5, Z0 + J + .5) && clear(X0 + I + .5, Z0 + J + .5, Math.min(disc, 1.1)) ? 1 : 2;
        const d = D[c] + (a && b ? 1.414 : 1) * (can[k] > 1 ? 6 : 1); if (d < D[k]) { D[k] = d; Q.put(d, k); }
      }
      if (++n % 40 === 0) yield;
    } }
  const F = []; for (let f = -rear + Math.min(.75, disc * .7), e = front - Math.min(.75, disc * .7), m = Math.max(1, Math.ceil((e - f) / 1.4)), i = 0; i <= m; i++) F.push(f + (e - f) * i / m); const S = side < .05 ? [0] : side < disc ? [-side, side] : [-side, 0, side];
  const free = (x, z, yaw) => { const fx = Math.sin(yaw), fz = Math.cos(yaw); for (const f of F) for (const l of S) if (!clear(x + fx * f + fz * l, z + fz * f - fx * l, disc)) return false; return true; };
  const at = (x, z, yaw) => D[cell(x + Math.sin(yaw) * mid, z + Math.cos(yaw) * mid)] ?? Infinity, key = (x, z, yaw) => cell(x, z) * 24 + (Math.round(yaw * 24 / 6.283185) % 24 + 24) % 24, near = half + 1.6;
  const N = [[x0, z0, yaw0, 0, 0, -1]], Q = heap(), done = new Set(), cost = new Map(); let best = -1, bd = at(x0, z0, yaw0) - 1.5, n = 0, end = -1; Q.put(0, 0);
  while (Q.size() && n++ < most) {
    const q = Q.pop(), [x, z, yaw, g, k0, was] = N[q], s = key(x, z, yaw); if (done.has(s)) continue; done.add(s); if (n % 12 === 0) yield;
    if (was >= 0) { const d = at(x, z, yaw); if (d < near + 5 || d < bd - .8) { const o = gap(x, z, yaw); if (o >= 1.1 && (d < bd - .5 || o < 2.5) && fits(x, z, yaw)) { if (o < 2.5) { end = q; break; } bd = d; best = q; } } }
    for (const k of [0, -.5, .5, -1, 1]) {
      const dy = k * 2 / turn, a = yaw + dy / 2, b = yaw + dy, X = x + Math.sin(a) * 2, Z = z + Math.cos(a) * 2, t = cell(X, Z); if (t < 0 || !ok(X + Math.sin(b) * mid, Z + Math.cos(b) * mid)) continue; const e = key(X, Z, b); if (done.has(e)) continue;
      const c = g + 2 + Math.abs(k) * .35 + Math.abs(k - k0) * .5; if ((cost.get(e) ?? Infinity) <= c || gap(X, Z, b) < 1 || !flat(x, z, X, Z) || !free(x + Math.sin(yaw + dy / 4), z + Math.cos(yaw + dy / 4), a) || !free(X, Z, b)) continue;
      cost.set(e, c); N.push([X, Z, b, c, k, q]); Q.put(c + Math.max(0, at(X, Z, b) - near) * 1.15, N.length - 1);
    }
  }
  if (end < 0) end = best; if (end < 0) return null; const [x, z, yaw] = N[end], pts = []; for (let i = end; i > 0; i = N[i][5]) pts.unshift([N[i][0], N[i][1]]); return { pts, x, z, yaw, looked: n };
}

/* ---------- how fast, all the way along ----------
   pts: a point every `step` metres. cap(i): the most he'd like to do there. Slows for the bends and to stop at `stop` metres along. */
export function speeds(pts, step, cap, stop, { grip = 2.6, brake = 2.2, min = 1.2 } = {}) {
  const n = pts.length, out = new Float32Array(n), last = Math.min(n - 1, Math.max(0, stop / step));
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 2)], b = pts[i], c = pts[Math.min(n - 1, i + 2)], u = Math.hypot(b[0] - a[0], b[1] - a[1]), w = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const turn = u > .1 && w > .1 ? Math.abs(Math.atan2((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]), (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]))) / ((u + w) / 2) : 0;
    out[i] = Math.max(min, Math.min(cap(i), Math.sqrt(grip / Math.max(1e-4, turn))));
  }
  for (let i = n - 1; i >= 0; i--) out[i] = i >= last ? 0 : Math.min(out[i], Math.sqrt((i + 1 < last ? out[i + 1] ** 2 : 0) + 2 * brake * step * Math.min(1, last - i)));
  return out;
}

/* ---------- how it's flown in ----------
   Worked out once, from where it starts and where it's to come down. After that it's only a matter of what the time is, so everybody's
   phone draws the same flight from the same few numbers. at(t) gives back where it is, which way it's facing, how it's sitting (pitch,
   nose down being more), how fast it's going, how far off the ground it is, and whether it's down. */
const ramp = u => u * u * u - u * u * u * u / 2;      // (how far along, while its speed's coming up on a smoothstep: half the way in the end)
// up, across and down. air: it's already up there, and going, when it starts. H: how high it goes across
export function lift([V, x0, y0, z0, x1, y1, z1, H, air]) {
  const dx = x1 - x0, dz = z1 - z0, D = Math.hypot(dx, dz) || .01, yaw = Math.atan2(dx, dz), Ta = air ? 0 : Math.max(1.6, V / 4.5), Tb = Math.max(2, V / 3.6), v = Math.min(V, D / ((Ta + Tb) / 2)), Tc = Math.max(0, D - v * (Ta + Tb) / 2) / v;
  const Tu = air ? 0 : Math.max(1.2, 1.5 * (H - y0) / 6), go = Tu * .62, slow = go + Ta + Tc, Td = Math.max(Tb + 2.2, 1.5 * (H - y1) / 5), secs = slow + Td;
  const over = t => { const a = clamp(t - go, 0, Ta), c = clamp(t - go - Ta, 0, Tc), b = clamp(t - slow, 0, Tb); return v * ((Ta ? Ta * ramp(a / Ta) : 0) + c + Tb * (b / Tb - ramp(b / Tb))); };
  return { secs, yaw, end: [x1, z1], at(t) {
    t = clamp(t, 0, secs); const s = over(t), k = s / D, a = Ta && t > go && t < go + Ta ? (t - go) / Ta : 0, b = t > slow && t < slow + Tb ? (t - slow) / Tb : 0, sp = v * (t < go ? 0 : t < go + Ta ? smooth(a) : t < slow ? 1 : t < slow + Tb ? 1 - smooth(b) : 0);
    const y = t < Tu ? y0 + (H - y0) * smooth(t / Tu) : t < slow ? H : H + (y1 - H) * smooth((t - slow) / Td);
    return { x: x0 + dx * k, y, z: z0 + dz * k, yaw, v: sp, lean: .28 * sp / V + (a ? 2.4 * a * (1 - a) : 0) - (b ? 2.8 * b * (1 - b) : 0), down: t >= secs, roll: false };
  } };
}
// straight in: down the slope, held off, on the wheels and pulled up. x, z: where it stops. far: how far back from touching down it starts
export function strip([V, Vt, roll, slope, hold, x, z, yaw, far]) {
  const fx = Math.sin(yaw), fz = Math.cos(yaw), L = Math.min(far, hold * 3), Ta = (far - L) / V, Tb = 2 * L / (V + Vt), Tc = 2 * roll / Vt, secs = Ta + Tb + Tc;
  const left = t => t < Ta ? far - V * t : t < Ta + Tb ? L - V * (t - Ta) + (V - Vt) * (t - Ta) ** 2 / (2 * Tb) : -(Vt * (t - Ta - Tb) - Vt * (t - Ta - Tb) ** 2 / (2 * Tc));
  return { secs, yaw, touch: Ta + Tb, end: [x, z], at(t) {
    t = clamp(t, 0, secs); const s = left(t), sp = t < Ta ? V : t < Ta + Tb ? V - (V - Vt) * (t - Ta) / Tb : Vt * (1 - (t - Ta - Tb) / Tc), on = t >= Ta + Tb, r = Math.hypot(Math.max(0, s), hold), d = roll + s;
    return { x: x - fx * d, z: z - fz * d, h: on ? 0 : slope * (r - hold), yaw, v: Math.max(0, sp), fall: on ? 0 : Math.atan(slope * Math.max(0, s) / r), flare: on ? 1 : clamp(1 - Math.max(0, s) / (hold * 1.6), 0, 1), down: t >= secs, roll: on };
  } };
}
export const flight = p => p[0] === 'lift' ? lift(p.slice(1)) : strip(p.slice(1));

/* ---------- the list ---------- */
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
// how far off something is, the way you'd say it
export const far = d => d < 950 ? Math.max(5, Math.round(d / 10) * 10) + ' m' : (d / 1000).toFixed(1) + ' km';
// rows: { name: [what it's called, its letter, its colour, how it is, can't have it] }. on: [what he's bringing, how he's going]
export const sheet = (rows, on) => (on ? `<div class="dv-on"><span><b>${esc(on[0])}</b><small>${esc(on[1])}</small></span><button type="button" data-dv="off">Call it off</button></div>` : '') +
  GROUPS.map(([g, t]) => `<div class="ch-sec">${t}</div><div class="dv-grid">` + Object.keys(FLEET).filter(k => FLEET[k][0] === g && rows[k]).map(k => { const [n, l, c, s, no] = rows[k]; return `<button type="button" data-dv="${k}"${no || on ? ' disabled' : ''}><i style="background:${c}">${esc(l)}</i><span><b>${esc(n)}</b><small>${esc(s)}</small></span></button>`; }).join('') + '</div>').join('');
export const CSS = `
#dvSheet .yardCard{width:min(720px,100%)}#dvSheet p{margin:0 0 4px;color:var(--ink-2)}
#dvSheet .ch-sec{margin:12px 0 6px}
.dv-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(196px,1fr));gap:7px}
#dvSheet .dv-grid button{display:flex;align-items:center;gap:10px;text-align:left;padding:7px 10px;background:var(--card-2);border-color:var(--sep);min-height:50px;touch-action:pan-y}
#dvSheet .dv-grid button:disabled{opacity:.5;cursor:default}
.dv-grid i{flex:none;display:grid;place-items:center;width:30px;height:30px;border-radius:50%;border:2px solid #ffffffa3;box-sizing:border-box;color:#fff;font:800 13px/1 var(--font);font-style:normal}
.dv-grid span{display:grid;gap:1px;min-width:0}.dv-grid b{font:var(--rally);font-size:19px;line-height:1.05;text-transform:uppercase}.dv-grid small,.dv-on small{font:600 12px/1.3 var(--font);color:var(--silver)}
.dv-on{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 12px;margin:4px 0 2px;border-radius:12px;background:linear-gradient(100deg,#ffcb4829,#ffcb480f);border:1px solid #ffcb4855}
.dv-on span{display:grid;gap:1px}.dv-on b{font:var(--rally);font-size:20px;line-height:1.05;text-transform:uppercase}
@media(max-width:560px){.dv-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}`;
