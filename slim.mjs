// Shapes, in smaller numbers.
//
// Most of what a machine's made of is long lists: where each corner is, which way it faces, its colour, and where it sits on a picture.
// The ones put together in the game use four bytes for every number. Which way a corner faces is fine in one byte, a colour in two, and
// so is its place on a picture that doesn't repeat. So on phones and tablets, once a shape's been left alone for a while, those lists
// are swapped for the smaller kind: the same shape, a good third smaller, in the page and on the graphics chip as well.
//
// A shape that gets changed later on by writing straight into its lists says so with geometry.userData.live = true.
import * as THREE from 'three';

const small = (a, T, top, lo) => {      // the same numbers as T, four bytes apart or eight, or null if they don't fit
  const s = a.array, n = a.count, k = a.itemSize, w = k === 2 ? 2 : 4, out = new T(n * w);
  for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const v = s[i * k + j]; if (!(v >= lo - 1e-4 && v <= 1 + 1e-4)) return null; out[i * w + j] = Math.round(Math.min(1, Math.max(lo, v)) * top); }
  return w === k ? new THREE.BufferAttribute(out, k, true) : new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(out, w), k, 0, true);
};
const KINDS = { normal: [Int8Array, 127, -1], color: [Uint16Array, 65535, 0], uv: [Uint16Array, 65535, 0], uv1: [Uint16Array, 65535, 0] };
const plain = a => a && a.isBufferAttribute && !a.isInstancedBufferAttribute && a.array instanceof Float32Array && a.usage === THREE.StaticDrawUsage;

// About to be painted on, or anything else that writes straight into its lists: whatever's been made smaller goes back to how it was, and it's left alone from then on
export function unslim(g) {
  g.userData.live = true; const L = Object.keys(KINDS).filter(k => g.attributes[k]?.ddSlim); if (!L.length) return g; g.dispose();
  for (const k of L) { const a = g.attributes[k], s = a.itemSize, o = new Float32Array(a.count * s); for (let i = 0; i < a.count; i++) for (let j = 0; j < s; j++) o[i * s + j] = a.getComponent(i, j); g.setAttribute(k, new THREE.BufferAttribute(o, s)); } return g;
}

export function makeSlimmer({ on, wait = 8000 }) {
  const S = { on, count: 0, saved: 0 }; if (!on) return Object.assign(S, { step() {} });
  const seen = new WeakMap(), done = new WeakMap(); let i = 0, next = 0;
  // working the shading out again needs proper numbers to add up in
  const shade = THREE.BufferGeometry.prototype.computeVertexNormals; THREE.BufferGeometry.prototype.computeVertexNormals = function () { if (this.attributes.normal?.ddSlim) this.deleteAttribute('normal'); return shade.call(this); };
  const stamp = g => { let n = g.attributes.position.version; for (const k in KINDS) n += (g.attributes[k]?.version || 0) * 7; return n; };
  function slim(g) {
    const to = {}; let gain = 0;
    for (const k in KINDS) { const a = g.attributes[k]; if (!plain(a)) continue; let b = done.get(a); if (b === undefined) { b = small(a, ...KINDS[k]); if (b) { b.ddSlim = true; b.name = a.name; gain += a.array.byteLength - b.array.byteLength; } done.set(a, b); } if (b) to[k] = b; }
    if (!Object.keys(to).length) return 0; g.dispose(); for (const k in to) g.setAttribute(k, to[k]);      // (dispose: so the chip lets go of the big ones)
    S.count++; S.saved += gain; return g.attributes.position.count;
  }
  // a few hundred of the game's meshes looked at each time, and at most a few megabytes changed
  S.step = (list, now) => {
    if (now < next || !list.length) return; next = now + 160; let work = 0;
    for (let k = Math.min(list.length, 500); k-- && work < 40000;) {
      const g = list[i = (i + 1) % list.length].m.geometry, e = seen.get(g); if (e === 0) continue;
      if (!e) { seen.set(g, g.userData.live || g.attributes.position.count < 200 || g.morphAttributes.normal ? 0 : { at: now, v: stamp(g), n: 0 }); continue; }
      const v = stamp(g); if (v !== e.v) { e.at = now; e.v = v; if (++e.n > 3) seen.set(g, 0); continue; } if (now - e.at < wait) continue;
      seen.set(g, 0); if (!g.userData.live) work += slim(g);
    }
  };
  return S;
}
