// Mouths: what somebody's voice makes their mouth do. It's worked out from the recording itself, 40 times a second: how far open
// (0 shut, 1 wide, a bit over for a shout) and how the lips sit (-1 pulled wide, as in "cheese", to 1 pushed out round, as in "you").
// Where there's no recording (or the sound's off) it's made up from the words.
const RATE = 40, KNOWN = new WeakMap(), clamp = (v, a, b) => v < a ? a : v > b ? b : v;

// From a recording. How open a mouth is shows in the middle of a voice (300 to 1200 Hz: nearly nothing for an m or an s, plenty for an
// "ah"), and how wide it is in what's above that (1700 to 3400 Hz: strong for "ee", hardly there for "oo")
export function heard(buf) {
  let S = KNOWN.get(buf); if (S) return S;
  const D = buf.getChannelData(0), step = Math.max(1, Math.round(buf.sampleRate / 12000)), sr = buf.sampleRate / step, per = sr / RATE, n = Math.ceil(D.length / step / per) + 1, mid = new Float32Array(n), top = new Float32Array(n), k = f => 1 - Math.exp(-6.2832 * f / sr), [a, b, c, d] = [300, 1200, 1700, 3400].map(k);
  let l1 = 0, l2 = 0, l3 = 0, l4 = 0, m1 = 0, m2 = 0; for (let i = 0, j = 0; i < D.length; i += step, j++) { const v = D[i]; l1 += (v - l1) * a; l2 += (v - l2) * b; l3 += (v - l3) * c; l4 += (v - l4) * d; m1 += (l2 - l1 - m1) * b; m2 += (l4 - l3 - m2) * d; const q = j / per | 0; if (q < n) { mid[q] += m1 * m1; top[q] += m2 * m2; } }
  const rank = [...mid].sort((x, y) => x - y), loud = Math.sqrt(rank[Math.floor(n * .96)] || 0) || 1e-6, open = new Float32Array(n), lips = new Float32Array(n);
  for (let i = 0; i < n; i++) { const e = Math.sqrt(mid[i]) / loud, r = Math.sqrt(top[i] / (mid[i] + 1e-12)); open[i] = clamp((e - .13) * 1.12, 0, 1.15); lips[i] = clamp(1.05 - r * 2.6, -1, 1) * clamp(e * 4, 0, 1); }
  S = { open: ease(open), lips: ease(ease(lips)), secs: D.length / buf.sampleRate }; KNOWN.set(buf, S); return S;
}
// (a mouth can't jump: it gets there just ahead of the sound, and shuts a bit slower than it opens)
function ease(a) { const o = new Float32Array(a.length); let v = 0; for (let i = 0; i < a.length; i++) { const t = a[i] * .7 + (a[i + 1] ?? 0) * .3; v += (t - v) * (t > v ? .7 : .6); o[i] = v; } return o; }

// From the words: every vowel opens it, m, b and p shut it, and it stops for commas and full stops
const SHAPE = { a: [.95, -.1], e: [.55, -.7], i: [.5, -.6], o: [.7, .8], u: [.42, 1], y: [.3, -.6], w: [.2, 1], m: [0, 0], b: [0, 0], p: [0, 0], f: [.1, 0], v: [.1, 0], r: [.22, .4], l: [.3, 0], s: [.1, -.5], h: [.35, 0], ' ': [.06, 0], ',': [0, 0, 4], '.': [0, 0, 5], '…': [0, 0, 7], '!': [0, 0, 4], '?': [0, 0, 4], '-': [0, 0, 2] };
export function read(text, secs) {
  const L = [...text.toLowerCase()].filter(c => SHAPE[c] || /\p{L}/u.test(c)).map(c => SHAPE[c] || SHAPE[c.normalize('NFD')[0]] || [.2, 0]), all = L.reduce((s, q) => s + (q[2] || 1), 0) || 1; secs ||= Math.min(12, all * .066);
  const n = Math.ceil(secs * RATE) + 1, open = new Float32Array(n), lips = new Float32Array(n); let i = 0, at = 0; for (let k = 0; k < n; k++) { const u = k / n * all; while (i < L.length - 1 && at + (L[i][2] || 1) <= u) at += L[i++][2] || 1; open[k] = L[i]?.[0] ?? 0; lips[k] = L[i]?.[1] ?? 0; }
  return { open: ease(open), lips: ease(lips), secs };
}

// Everybody who's talking. `on` is the person's paint (where the mouth's two numbers go), and `clock()`, if there's a recording, is how far into it we are
export class Mouths {
  constructor() { this.who = new Map(); }
  // say(on, [[when it starts, its shapes], …], { clock, speed }): clock() is false once it's been cut off
  say(on, parts, o = {}) { if (!on || !parts.length) return; this.who.set(on, { parts, t: 0, a: on.uMou.value.x, b: on.uMou.value.y, speed: o.speed || 1, clock: o.clock, end: Math.max(...parts.map(([at, S]) => at + S.secs)) }); }
  hush(on) { const q = this.who.get(on); if (q) q.end = 0; }
  step(dt) {
    for (const [on, q] of this.who) {
      q.t += dt * q.speed; const real = q.clock?.(); if (real === false) q.end = 0; else if (real != null && Math.abs(real - q.t) > .07) q.t += (real - q.t) * .35;
      let a = 0, b = 0; if (q.t < q.end) for (const [at, S] of q.parts) { const u = (q.t - at) * RATE, i = Math.floor(u); if (i < 0 || i >= S.open.length - 1) continue; const f = u - i; a = S.open[i] + (S.open[i + 1] - S.open[i]) * f; b = S.lips[i] + (S.lips[i + 1] - S.lips[i]) * f; }
      const k = Math.min(1, dt * 30); q.a += (a - q.a) * k; q.b += (b - q.b) * k; if (q.t >= q.end && q.a < .01) { q.a = q.b = 0; this.who.delete(on); } on.uMou.value.set(q.a, q.b);
    }
  }
}
