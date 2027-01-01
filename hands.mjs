// Hands and arms. The people's bodies came with one stiff hand each side, fingers spread wide, fixed to the end of the forearm. This
// gives them fingers that close, wrists that bend and forearms that turn, and works out how a shoulder and an elbow have to sit for a
// hand to be somewhere: on a hip, round a tin, on a steering wheel.
//
// The hand has five shapes: easy (what everybody has unless they're doing something), hold (round a tin, 66 mm across), fist (round a
// handle, or nothing), flat (on a hip or a knee) and point. The easy one is put straight into the body when it loads; the other four go
// in a small picture the people's shader reads: for each point on a finger, how far it moves and how the way it faces turns.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z), rad = Math.PI / 180, clamp = THREE.MathUtils.clamp;
const step = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/* ---------- the shapes ---------- */
// Where a left hand's finger joints are, measured from the elbow with the arm hanging straight: knuckle, middle, end, tip (the thumb
// last, from its base). x is out from the body (the palm faces in, -x), y up the arm, z to the thumb side.
const BONES = {
  m: { wrist: -.287, fingers: [
    [[-.022, -.400, .028], [-.043, -.450, .0355], [-.0565, -.4745, .037], [-.065, -.499, .036]],
    [[-.017, -.408, .005], [-.033, -.461, -.001], [-.044, -.488, -.005], [-.052, -.516, -.009]],
    [[-.011, -.405, -.019], [-.018, -.452, -.028], [-.028, -.477, -.038], [-.036, -.503, -.044]],
    [[-.007, -.395, -.040], [-.0125, -.426, -.0525], [-.0195, -.444, -.061], [-.027, -.463, -.067]],
    [[-.022, -.325, .028], [-.057, -.366, .048], [-.081, -.385, .061], [-.099, -.406, .066]]] },
  f: { wrist: -.246, fingers: [
    [[-.021, -.346, .026], [-.039, -.388, .039], [-.052, -.4115, .0415], [-.062, -.433, .043]],
    [[-.016, -.353, .007], [-.030, -.401, .006], [-.041, -.4255, .003], [-.047, -.451, .000]],
    [[-.010, -.350, -.012], [-.0155, -.393, -.020], [-.0255, -.417, -.0275], [-.032, -.441, -.033]],
    [[-.006, -.342, -.029], [-.011, -.373, -.043], [-.017, -.3885, -.049], [-.024, -.406, -.053]],
    [[-.020, -.279, .026], [-.049, -.315, .046], [-.070, -.332, .058], [-.085, -.349, .064]]] } };
// Each finger: how far it leans to the side, then which way its three bones point, in degrees from straight along the hand round to
// the palm. The thumb: which way its three bones point (across the palm, along the hand, up to the first finger).
export const SHAPES = {
  easy: { f: [[1, 20, 44, 58], [0, 25, 52, 68], [-2, 29, 58, 76], [-4, 31, 60, 78]], t: [[-.56, -.76, .34], [-.42, -.86, .22], [-.30, -.93, .10]] },
  hold: { f: [[2, 50, 112, 150], [0, 53, 116, 154], [-2, 56, 120, 158], [-4, 58, 122, 160]], t: [[-.72, -.52, .10], [-.90, -.28, -.18], [-.80, -.55, -.20]] },
  fist: { f: [[1, 78, 172, 232], [0, 82, 178, 240], [-1, 84, 180, 242], [-2, 84, 180, 240]], t: [[-.66, -.66, .16], [-.72, -.60, -.35], [-.35, -.70, -.62]] },
  flat: { f: [[3, 9, 14, 17], [0, 9, 15, 18], [-2, 9, 16, 20], [-5, 9, 17, 21]], t: [[-.36, -.78, .50], [-.22, -.90, .36], [-.14, -.96, .24]] },
  point: { f: [[1, 10, 14, 17], [0, 80, 172, 232], [-1, 84, 180, 242], [-2, 84, 180, 240]], t: [[-.66, -.66, .16], [-.72, -.60, -.35], [-.35, -.70, -.62]] } };
export const GRIPS = ['hold', 'fist', 'flat', 'point'];

const _a = V(0, 0, 0), _b = V(0, 0, 0), _q = new THREE.Quaternion();
// a finger put in a shape: where each joint goes and how far each bone's turned
function finger(rest, dirs) {
  const K = [V(...rest[0])], R = [];
  for (let k = 0; k < 3; k++) { _a.set(...rest[k + 1]).sub(_b.set(...rest[k])); const l = _a.length(); R.push(new THREE.Quaternion().setFromUnitVectors(_a.divideScalar(l), dirs[k])); K.push(K[k].clone().addScaledVector(dirs[k], l)); }
  return { K, R };
}
const shape = (B, S) => B.fingers.map((rest, i) => finger(rest, i < 4 ? [1, 2, 3].map(k => { const s = S.f[i][0] * rad, b = S.f[i][k] * rad; return V(-Math.sin(b), -Math.cos(s) * Math.cos(b), Math.sin(s) * Math.cos(b)).normalize(); }) : S.t.map(d => V(...d).normalize())));
export function handMaker(g) {
  const B = BONES[g], F = B.fingers.map(f => f.map(p => V(...p))), len = F.map(f => [0, 1, 2].map(k => f[k + 1].distanceTo(f[k]))), dir = F.map((f, i) => [0, 1, 2].map(k => f[k + 1].clone().sub(f[k]).divideScalar(len[i][k])));
  const made = Object.fromEntries(Object.entries(SHAPES).map(([k, S]) => [k, shape(B, S)])), at = { i: 0, s: 0 };
  return { wrist: B.wrist,
    // which finger a point's on, and how far along it (the nearest of them)
    find(p) {
      let near = 1e9;
      for (let i = 0; i < 5; i++) { let run = 0;
        for (let k = 0; k < 3; k++) { const a = F[i][k], d = dir[i][k], l = len[i][k], x = p.x - a.x, y = p.y - a.y, z = p.z - a.z; let t = x * d.x + y * d.y + z * d.z; if (k) t = Math.max(0, t); if (k < 2) t = Math.min(l, t); const c = Math.max(-.03, t), e = Math.hypot(x - d.x * c, y - d.y * c, z - d.z * c); if (e < near) { near = e; at.i = i; at.s = run + t; } run += l; } }
      return at;
    },
    // a point there, and the way it faces, moved into a shape. Says whether it moved at all
    move(name, { i, s }, p, n) {
      const { K, R } = made[name][i], [a, b] = len[i], j = s < a / 2 ? 0 : s < a + b / 2 ? 1 : 2, h = j ? .0075 : i === 4 ? .02 : .011, t = step(-h, h, s - [0, a, a + b][j]); if (!j && t <= 0) return false;
      // round the nearest joint, part of the way between the bone behind it and the bone in front
      if (j) _q.copy(R[j - 1]); else _q.identity(); _q.slerp(R[j], t); p.sub(F[i][j]).applyQuaternion(_q).add(K[j]); n.applyQuaternion(_q); return true;
    } };
}

/* ---------- into the bodies ---------- */
const PER = 8, ROW = 128;      // numbers kept a point (four shapes, each a move and a turn), and points to a row of the picture
// bodies: { m: { pos, nrm, inv }, f: … } (pos in metres, nrm -127 to 127, inv: the left elbow's). Every point's skin index and weight are the same on both.
// The right arm's the left one in the mirror, so it's worked out as one
export function bakeHands(bodies, skinIndex, skinWeight) {
  const n = skinIndex.length / 4, ids = new Uint16Array(n * 2), rows = { m: [], f: [] }, p = V(0, 0, 0), q = V(0, 0, 0), a = V(0, 0, 0), b = V(0, 0, 0), e = V(0, 0, 0), t = V(0, 0, 0); let count = 0;
  const T = {}; for (const g in bodies) { const E = new THREE.Matrix4().fromArray(bodies[g].inv.elL); T[g] = { E, I: E.clone().invert(), M: handMaker(g) }; }
  for (let i = 0; i < n; i++) {
    let L = 0, R = 0; for (let k = 0; k < 4; k++) { const j = skinIndex[i * 4 + k], w = skinWeight[i * 4 + k]; if (j === 4) L += w; else if (j === 6) R += w; } if (L < 128 && R < 128) continue;
    const s = L > R ? 1 : -1, got = {}; let on = false, moved = false;
    for (const g in bodies) { const { pos } = bodies[g], { E, M } = T[g]; p.set(pos[i * 3] * s, pos[i * 3 + 1], pos[i * 3 + 2]).applyMatrix4(E); if (p.y < -.03) on = true; got[g] = p.y < M.wrist - .02 ? p.clone() : null; }
    if (on) ids[i * 2 + 1] = s > 0 ? 1 : 2;
    const row = {};
    for (const g in bodies) { if (!got[g]) continue; const { pos, nrm } = bodies[g], { E, I, M } = T[g], at = { ...M.find(got[g]) }, r = row[g] = [];
      q.set(nrm[i * 3] * s, nrm[i * 3 + 1], nrm[i * 3 + 2]).normalize().transformDirection(E); a.copy(got[g]); b.copy(q); if (M.move('easy', at, a, b)) moved = true; a.applyMatrix4(I); b.transformDirection(I);
      for (const name of GRIPS) { e.copy(got[g]); t.copy(q); if (M.move(name, at, e, t)) moved = true; e.applyMatrix4(I).sub(a); t.transformDirection(I).sub(b); r.push(e.x * s, e.y, e.z, 0, t.x * s, t.y, t.z, 0); }
      if (moved) { pos[i * 3] = a.x * s; pos[i * 3 + 1] = a.y; pos[i * 3 + 2] = a.z; nrm[i * 3] = Math.round(b.x * s * 127); nrm[i * 3 + 1] = Math.round(b.y * 127); nrm[i * 3 + 2] = Math.round(b.z * 127); } }
    if (!moved) continue; ids[i * 2] = ++count; for (const g in bodies) rows[g].push(row[g] || new Array(PER * 4).fill(0));
  }
  const H = Math.ceil(count / ROW), pic = {}, half = THREE.DataUtils.toHalfFloat;
  for (const g in bodies) { const d = new Uint16Array(ROW * PER * H * 4); rows[g].forEach((r, i) => { for (let k = 0; k < r.length; k++) d[i * PER * 4 + k] = half(r[k]); }); const x = pic[g] = new THREE.DataTexture(d, ROW * PER, H, THREE.RGBAFormat, THREE.HalfFloatType); x.needsUpdate = true; }
  return { ids, pic, count };
}

/* ---------- the shader ---------- */
export const HAND_VS = `
attribute vec2 aHa;
uniform mat4 uHaE;
uniform float uHaW;
uniform vec3 uHaL;
uniform vec3 uHaR;
uniform vec4 uGrL;
uniform vec4 uGrR;
uniform highp sampler2D uHaT;
bool haOn; mat3 haM; vec3 haT; vec3 haD;
mat3 haX(float a) { float c = cos(a), s = sin(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); }
mat3 haY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c); }
mat3 haZ(float a) { float c = cos(a), s = sin(a); return mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0); }
// aHa: which point on a finger this is (0: none), and which arm it's on (1 left, 2 right). h: how far the forearm's turned, the wrist bent to
// the palm, and to the thumb. Puts the fingers in their shape, bends the wrist, and turns the forearm more and more from the elbow down
void haStart(vec3 p, inout vec3 nr) {
  haOn = aHa.y > 0.5; if (!haOn) return;
  bool r = aHa.y > 1.5; vec3 h = r ? vec3(-uHaR.xy, uHaR.z) : uHaL; vec4 g = r ? uGrR : uGrL; haD = vec3(0.0);
  if (aHa.x > 0.5 && dot(g, g) > 0.00001) {
    int k = int(aHa.x + 0.5) - 1, x = (k & ${ROW - 1}) * ${PER}, y = k / ${ROW};
    for (int i = 0; i < 4; i++) if (g[i] > 0.003) { haD += g[i] * texelFetch(uHaT, ivec2(x + i * 2, y), 0).xyz; nr += g[i] * texelFetch(uHaT, ivec2(x + i * 2 + 1, y), 0).xyz; }
  }
  mat3 E = mat3(uHaE); if (r) E[0] = -E[0]; vec3 o = uHaE[3].xyz, c = vec3(0.0, uHaW, 0.0);
  float y = (E * (p + haD) + o).y, w = 1.0 - smoothstep(uHaW - 0.02, uHaW + 0.025, y), t = 1.0 - smoothstep(uHaW + 0.012, -0.04, y);
  mat3 R = haY(h.x * t) * haZ(h.y * w) * haX(h.z * w);
  haM = transpose(E) * R * E; haT = transpose(E) * (R * (o - c) + c - o); nr = haM * nr;
}
`;
export const handUniforms = () => ({ uHaE: { value: new THREE.Matrix4() }, uHaW: { value: -.287 }, uHaL: { value: V(0, 0, 0) }, uHaR: { value: V(0, 0, 0) }, uGrL: { value: new THREE.Vector4() }, uGrR: { value: new THREE.Vector4() }, uHaT: { value: null } });

/* ---------- the joints ---------- */
// Every person has a wrist each side (haL, haR: turn = y, bend to the palm = z, to the thumb = x) and how much of each shape each hand has (grL, grR).
// Anything they hold hangs on the wrist, so it goes wherever the hand goes.
const REACH = { m: { a: .28001, b: .287, grip: V(-.053, -.090, 0), bar: V(-.047, -.097, 0), palm: V(-.018, -.082, -.002), tip: V(-.050, -.222, .036), end: V(-.030, -.205, .002) },
                f: { a: .28096, b: .246, grip: V(-.050, -.080, 0), bar: V(-.041, -.085, 0), palm: V(-.017, -.072, .000), tip: V(-.047, -.196, .040), end: V(-.027, -.180, .002) } };
export function handRig(P, g) {
  P.arm = REACH[g];
  for (const k of ['L', 'R']) { const o = P['ha' + k] = new THREE.Group(); o.rotation.order = 'YZX'; o.position.set(0, -P.arm.b, 0); P['el' + k].add(o); P['gr' + k] = new THREE.Vector4(); }
}
export function handRefit(P, g) { P.arm = REACH[g]; P.haL.position.y = P.haR.position.y = -P.arm.b; }
export function handShow(u, P) { const l = P.haL.rotation, r = P.haR.rotation; u.uHaL.value.set(l.y, l.z, l.x); u.uHaR.value.set(r.y, r.z, r.x); u.uGrL.value.copy(P.grL); u.uGrR.value.copy(P.grR); }

/* ---------- where a hand goes, to where the joints go ---------- */
// Everything here is in the chest's space, with x out to that arm's own side, so one lot of sums does for both arms.
//   at: where that part of the hand goes   part: 'palm' | 'grip' (the middle of a tin) | 'bar' (the middle of a handle) | 'tip' (first finger) | 'end' (ends of the fingers)
//   f: which way the fingers point   p: which way the palm faces   e: which way the elbow goes
const S = V(0, 0, 0), D = V(0, 0, 0), U = V(0, 0, 0), W = V(0, 0, 0), E = V(0, 0, 0), Xh = V(0, 0, 0), Yh = V(0, 0, 0), Zh = V(0, 0, 0), Xs = V(0, 0, 0), Ys = V(0, 0, 0), Zs = V(0, 0, 0), Yf = V(0, 0, 0), Zf = V(0, 0, 0), O = V(0, 0, 0), _g = V(0, 0, 0), _m = new THREE.Matrix4(), _h = new THREE.Euler();
export const ARM = { q: new THREE.Quaternion(), el: 0, x: 0, y: 0, z: 0, short: 0 };
export function armTo(P, left, t) {
  const s = left ? 1 : -1, { a, b } = P.arm, part = P.arm[t.part || 'palm']; S.copy((left ? P.shL : P.shR).position); S.x *= s;
  Yh.copy(t.f).normalize().negate(); Xh.copy(t.p).negate(); Xh.addScaledVector(Yh, -Xh.dot(Yh)).normalize(); Zh.crossVectors(Xh, Yh);
  O.set(0, 0, 0).addScaledVector(Xh, part.x).addScaledVector(Yh, part.y).addScaledVector(Zh, part.z);
  for (let n = 0; ; n++) {
    W.copy(t.at).sub(O); D.copy(W).sub(S); const far = D.length(), l = clamp(far, Math.abs(a - b) + .03, a + b - .002); D.divideScalar(far || 1); ARM.short = Math.abs(far - l);
    E.copy(t.e); E.addScaledVector(D, -E.dot(D)); if (E.lengthSq() < 1e-6) E.set(0, 0, -1).addScaledVector(D, D.z); E.normalize();
    const c = clamp((a * a + l * l - b * b) / (2 * a * l), -1, 1); U.copy(D).multiplyScalar(c).addScaledVector(E, Math.sqrt(1 - c * c));      // the upper arm
    Yf.copy(D).multiplyScalar(-l).addScaledVector(U, a).divideScalar(b);                                                                      // back up the forearm
    Ys.copy(U).negate(); Zs.copy(E).negate(); Zs.addScaledVector(U, -Zs.dot(U)).normalize(); Xs.crossVectors(Ys, Zs); Zf.crossVectors(Xs, Yf);
    // what's left between the forearm and the hand: the forearm turns and the wrist bends, as far as a wrist goes
    if (n < 5) { const z = Math.asin(clamp(Yf.dot(Xh), -1, 1)), x = Math.atan2(-Yf.dot(Zh), Yf.dot(Yh)), y = Math.atan2(-Zf.dot(Xh), Xs.dot(Xh));
      ARM.z = clamp(z, -1.25, 1.2); ARM.x = clamp(x, -.75, .75); ARM.y = clamp(y, -1.7, 1.7); if (!n && ARM.z === z && ARM.x === x && ARM.y === y) break; } else if (n > 13) break;
    // (it can't be turned quite like that: turned as far as it goes, then, and still in the right place)
    _g.copy(part).applyEuler(_h.set(ARM.x, ARM.y, ARM.z, 'YZX')).applyMatrix4(_m.makeBasis(Xs, Yf, Zf)); if (_g.distanceToSquared(O) < 1e-6) break; O.lerp(_g, n < 5 ? .55 : .8);
  }
  ARM.el = -Math.acos(clamp(-U.dot(Yf), -1, 1)); ARM.y *= s; ARM.z *= s;
  ARM.q.setFromRotationMatrix(_m.makeBasis(Xs, Ys, Zs)); if (!left) { ARM.q.y = -ARM.q.y; ARM.q.z = -ARM.q.z; }
  return ARM;
}

/* ---------- the places hands go ---------- */
// Spots on the skin: which joint they move with, where they are on him and on her, and how far they shift on somebody at their heaviest, lightest and strongest
const SPOTS = {
  hip: ['body', [.171, 0, .008], [.202, .009, .018], [.017, .001, -.001], [.004, -.001, -.003], [-.001, .002, .001]],
  waist: ['body', [.155, .100, .002], [.166, .136, -.019], [.011, -.003, -.004], [-.017, -.003, .002], [.009, -.012, -.003]],
  belly: ['body', [0, .078, .143], [0, .086, .141], [0, -.001, -.001], [0, 0, -.015], [0, .003, 0]],
  chest: ['torso', [0, .181, .184], [0, .218, .211], [0, 0, 0], [0, 0, -.013], [0, .003, -.009]],
  back: ['body', [-.010, .059, -.091], [-.012, .059, -.113], [0, 0, -.002], [0, -.001, .001], [-.001, -.012, .022]],
  ear: ['head', [.095, .145, .024], [.098, .157, .037]], mouth: ['head', [0, .077, .164], [0, .101, .175]], chin: ['head', [0, .027, .145], [0, .052, .155]], brow: ['head', [.038, .187, .148], [.039, .209, .155]],
  crown: ['head', [0, .273, .015], [0, .292, .018]], backhead: ['head', [0, .179, -.069], [0, .184, -.052]], temple: ['head', [.078, .193, .048], [.082, .211, .059]],
  thigh: ['hip', [-.017, -.242, .118], [-.017, -.266, .118], [-.001, 0, .002], [-.011, 0, -.009], [-.005, -.001, .008]],
  knee: ['hip', [-.041, -.468, .025], [-.058, -.471, .004], [-.003, .001, 0], [-.002, -.001, .001], [-.008, -.006, .002]],
};
const _c = new THREE.Quaternion(), _p = V(0, 0, 0);
// from a joint's space to the chest's, s: 1 on the left, -1 on the right (x is out to that side in both). way: it's a direction, not a place
export function toChest(P, s, on, v, way) {
  if (on === 'torso') return v;
  v.x *= s; const J = s > 0 ? 'L' : 'R', up = o => { v.applyQuaternion(o.quaternion); if (!way) v.add(o.position); };
  if (on === 'head') up(P.head);
  else { if (on === 'knee') { up(P['knee' + J]); on = 'hip'; } if (on === 'hip') up(P['hip' + J]); if (on === 'root') { if (!way) v.sub(P.body.position); v.applyQuaternion(_c.copy(P.body.quaternion).conjugate()); } if (!way) v.sub(P.torso.position); v.applyQuaternion(_c.copy(P.torso.quaternion).conjugate()); }
  v.x *= s; return v;
}
// (a place in the world, for somebody standing on it: x already out to that arm's side)
const _r = new THREE.Quaternion();
export function fromWorld(P, s, v, way) { const R = P.root; v.x *= s; if (!way) v.sub(R.position); v.applyQuaternion(_r.copy(R.quaternion).conjugate()); if (!way) v.divideScalar(R.scale.x); v.x *= s; return toChest(P, s, 'root', v, way); }
const spot = (P, s, name, out, dx = 0, dy = 0, dz = 0) => { const [on, m, f, wu, wd, mu] = SPOTS[name], b = P.look.g === 'f' && !P.look.cr ? f : m, w = P.look.w ?? .5, up = Math.max(0, (w - .5) * 2), dn = Math.max(0, (.5 - w) * 2), M = P.look.m || 0, at = i => b[i] + (wu ? wu[i] * up + wd[i] * dn + mu[i] * M : 0); return toChest(P, s, on, out.set(at(0) + dx, at(1) + dy, at(2) + dz)); };
const mix = (a, b, k) => a.lerp(b, k);
// a place in the world, and that far out to this arm's side of it; and a way to face that doesn't tip with the chest
const ahead = (P, s, v, at, out) => { const R = P.root; v.copy(at).sub(R.position).applyQuaternion(_r.copy(R.quaternion).conjugate()).divideScalar(R.scale.x); v.x = v.x * s + out; return toChest(P, s, 'root', v); }, level = (P, s, v) => toChest(P, s, 'root', v, true);
// What a hand can be doing. Each says where it goes (t, see armTo) and gives back the shape of the hand, and how much of it. o: how far through, where it matters
const go = (t, at, f, p, e, part) => { if (at) t.at.set(...at); t.f.set(...f); t.p.set(...p); t.e.set(...e); if (part) t.part = part; };
const head = (P, s, t) => { toChest(P, s, 'head', t.f, true); toChest(P, s, 'head', t.p, true); };
export const HOLDS = {
  // on the hip, fingers round the front, elbow out
  hip(P, s, t) { spot(P, s, 'hip', t.at, .004, .05, -.012); go(t, 0, [-.12, -.42, .9], [-1, -.12, -.05], [.85, 0, -.55]); return ['flat', 1]; },
  // arms folded: one hand on the other arm, the other tucked under
  over(P, s, t) { spot(P, s, 'chest', t.at); t.at.x = -.205; t.at.y += .02; t.at.z += .01; go(t, 0, [-.75, .22, -.6], [.35, -.1, -.93], [.5, -.8, .1]); return ['flat', 1]; },
  under(P, s, t) { spot(P, s, 'chest', t.at); t.at.x = -.135; t.at.y -= .045; t.at.z += .005; go(t, 0, [-.85, 0, -.5], [.4, 0, -.9], [.5, -.8, .1]); return ['flat', 1]; },
  // a tin at the belt, and up to the mouth
  tin(P, s, t, o = 0) {
    spot(P, s, 'belly', t.at); t.at.x = .13; t.at.y += .1; t.at.z += .13; go(t, 0, [-.42, .1, .9], [-.9, 0, -.42], [.35, -.85, -.4], 'grip');
    if (o > 0) { const u = Math.min(1, o); spot(P, s, 'mouth', _a, 0, -.026, .064); mix(t.at, _a, u); mix(t.f, _a.set(-.93, .3, .2), u).normalize(); mix(t.p, _a.set(-.1, -.8, -.6), u); mix(t.e, _a.set(.75, -.65, .1), u); }
    return ['hold', 1]; },
  // sitting: on the thigh. Bent over: on the knee
  thigh(P, s, t) { toChest(P, s, 'hip', t.at.set(-.03, -.27, .124)); toChest(P, s, 'hip', t.f.set(-.16, -.98, 0), true); toChest(P, s, 'hip', t.p.set(0, 0, -1), true); t.e.set(.75, -.1, -.6); return ['flat', .8]; },
  knee(P, s, t) { spot(P, s, 'knee', t.at, .02, .02, .03); toChest(P, s, 'hip', t.f.set(-.35, -.85, .1), true); toChest(P, s, 'hip', t.p.set(0, .1, -1), true); t.e.set(.8, .1, -.4); return ['hold', .45]; },
  // elbows on the knees, hands hanging between them
  slump(P, s, t) { toChest(P, s, 'hip', t.at.set(-.12, -.50, .11)); go(t, 0, [-.45, -.75, .5], [-.55, .1, -.8], [.9, 0, -.2]); return ['fist', .25]; },
  // a phone at the ear
  phone(P, s, t) { spot(P, s, 'ear', t.at, .026, -.068, .044); go(t, 0, [-.12, .86, -.5], [-1, -.12, .05], [.7, -.65, .25], 'grip'); head(P, s, t); return ['hold', .9]; },
  // against the glare; on the chin; both on the head; behind the head; pushing the glasses up; a scratch
  brow(P, s, t) { spot(P, s, 'brow', t.at, .028, .022, .05); go(t, 0, [-.92, .22, .1], [-.05, -.9, -.45], [.8, -.55, .25]); head(P, s, t); return ['flat', 1]; },
  chin(P, s, t) { spot(P, s, 'chin', t.at, .012, .004, -.004); go(t, 0, [-.35, .86, -.1], [-.35, .1, -.9], [.15, -.9, .35], 'end'); head(P, s, t); return ['fist', .35]; },
  crown(P, s, t) { spot(P, s, 'crown', t.at, .075, -.03, .02); go(t, 0, [-.82, .1, -.5], [-.42, -.9, 0], [.95, 0, .3]); head(P, s, t); return ['flat', .9]; },
  nape(P, s, t) { spot(P, s, 'backhead', t.at, .05, -.03, -.012); go(t, 0, [-.85, .25, -.25], [-.2, 0, .98], [.95, .15, .1]); head(P, s, t); return ['flat', .7]; },
  specs(P, s, t) { spot(P, s, 'brow', t.at, -.02, -.035, .03); go(t, 0, [-.25, .55, -.8], [-.9, 0, -.3], [.55, -.8, .25], 'tip'); head(P, s, t); return ['point', 1]; },
  scratch(P, s, t, o = 0) { spot(P, s, 'backhead', t.at, .075, .03 + .02 * Math.sin(o), .03); go(t, 0, [-.6, .4, -.45], [-.75, 0, .6], [.8, .1, .45], 'end'); head(P, s, t); return ['hold', .25]; },
  // the belt: thumbs in it, or a good hitch up
  belt(P, s, t, o = 0) { spot(P, s, 'hip', t.at, -.035, .062 + .05 * o, .098); go(t, 0, [-.35, -.85, .3], [-.35, .1, -.95], [.8, 0, -.55], 'bar'); return ['fist', .75]; },
  // tied up behind their back
  behind(P, s, t) { spot(P, s, 'back', t.at, .055, -.02, -.05); go(t, 0, [-.72, -.6, .05], [0, .1, -1], [.7, .25, -.65]); return ['fist', .3]; },
  // hands up; a wave (o: which way it's got to); arms out with the palms up
  up(P, s, t, o = 0) { go(t, [.34 + o * .1, .86, .10], [.1, 1, -.05], [-.1, .05, 1], [.95, -.1, -.25]); return ['flat', 1]; },
  wave(P, s, t, o = 0) { go(t, [.36 + o * .1, .80, .16], [.16 + o * .5, 1, .05], [-.1, 0, 1], [.75, -.65, -.1]); return ['flat', 1]; },
  offer(P, s, t) { go(t, [.09, .20, .52], [-.1, .1, 1], [-.35, .95, 0], [.45, -.85, -.2]); return ['easy', 0]; },
  // a clipboard: held in one arm, and written on with the other hand
  clip(P, s, t) { spot(P, s, 'belly', t.at); t.at.x = -.02; t.at.y += .13; t.at.z += .165; go(t, 0, [-.72, .05, .66], [-.1, .99, 0], [.65, -.75, -.1]); return ['hold', .5]; },
  pen(P, s, t, o = 0) { spot(P, s, 'belly', t.at); t.at.x = .025 + .02 * o; t.at.y += .215; t.at.z += .20; go(t, 0, [-.55, -.35, .72], [-.6, -.75, -.2], [.75, -.6, -.2], 'tip'); return ['hold', .75]; },
  // shoulder to it: both palms on the back of something. (o: the very spot on it, out in the world, between the two hands. They're square on to it)
  push(P, s, t, o) { go(t, [.2, .30, .53], [-.05, .95, .3], [0, 0, 1], [.75, -.65, 0]); if (o) { ahead(P, s, t.at, o, .2); level(P, s, t.f.set(-.05, .93, .36)); level(P, s, t.p.set(0, -.36, .93)); } return ['flat', .9]; },
  // walking along behind something with a bar across the back of it to push it by. o: the middle of the bar, out in the world
  rail(P, s, t, o) { go(t, 0, [0, -.2, .98], [0, -.98, -.2], [.6, -.75, -.3], 'bar'); ahead(P, s, t.at, o, .22); level(P, s, t.f); level(P, s, t.p); return ['fist', 1]; },
  // something big, up over your head
  haul(P, s, t) { go(t, [.24, .97, .08], [-.45, .05, -.85], [0, 1, 0], [.95, 0, .3]); return ['flat', 1]; },
  // nose to the glass, a hand each side of the eyes
  peek(P, s, t) { spot(P, s, 'temple', t.at, .02, -.01, .125); go(t, 0, [-.15, .85, .45], [-.95, 0, -.3], [.55, -.8, .2]); head(P, s, t); return ['flat', 1]; },
  // a hand over the eyes: can't watch
  face(P, s, t) { spot(P, s, 'brow', t.at, -.045, -.035, .035); go(t, 0, [-.55, .82, .05], [-.1, -.05, -1], [.5, -.85, .2]); head(P, s, t); return ['flat', .8]; },
  // a finger out, straight ahead (o: how far up)
  point(P, s, t, o = 0) { go(t, [.09, .37 + o * .5, .60 - Math.abs(o) * .2], [-.08, o, 1], [-.5, -.8, 0], [.7, -.7, -.1], 'end'); return ['point', 1]; },
  // the drone's controls, between both hands
  remote(P, s, t) { const r = P.remote.position; go(t, [.098, r.y - .012, r.z - .012], [-.5, .12, .86], [-.82, .5, -.3], [.6, -.8, -.25], 'grip'); return ['hold', .8]; },
  // a torch, down in front and pointing the way they're facing
  torch(P, s, t) { go(t, [.19, -.09, .23], [-.05, -1, -.06], [-1, .05, 0], [.4, -.3, -.85], 'bar'); return ['fist', 1]; },
  // up a ladder (o: how far up this hand is, -1 to 1)
  rung(P, s, t, o = 0) { go(t, [.19, .74 + .17 * o, .36], [.1, 1, -.1], [0, .1, 1], [.75, -.65, -.1], 'bar'); return ['fist', 1]; },
  // a box or a drum carried in front, a palm on each side of it. o: half as wide as it is, how high, how far out
  box(P, s, t, [x, y, z]) { go(t, [x, y, z], [-.12, .12, 1], [-1, 0, -.1], [.75, -.75, -.1]); return ['hold', .3]; },
  // a sheet of ply, flat on the head, a hand under each edge
  load(P, s, t) { go(t, [.40, .815, .06], [-.45, .05, -.85], [0, 1, 0], [.95, -.1, .3]); return ['flat', .9]; },
  // both hands round a long handle. o: where the end of it is (o.at) and how it's turned (o.q), in the chest's space; which way along itself the rest of it goes (o.way: 1 up, -1 down); how far along each hand is (o.L, o.R)
  stick(P, s, t, o) { t.at.set(0, o.way * (s > 0 ? o.L : o.R), 0).applyQuaternion(o.q).add(o.at); t.at.x *= s; t.p.set(-s, 0, 0).applyQuaternion(o.q); t.p.x *= s; t.f.set(0, o.way, 0).applyQuaternion(o.q); t.f.x *= s; t.f.cross(t.p); const e = o.e || ELB; t.e.set(e[0], e[1], e[2]); t.part = 'bar'; return ['fist', 1]; },
  // an armful of something, over both forearms; the end of a log, dragged along behind; a log up on the shoulder, a hand over the top of it; both arms up, showing off
  arms(P, s, t) { go(t, [.12, .205, .40], [-.55, .12, .83], [0, 1, 0], [.6, -.85, -.2]); return ['hold', .35]; },
  tow(P, s, t) { toChest(P, s, 'root', t.at.set(.118, P.hipY - .03, -.19)); toChest(P, s, 'root', t.f.set(0, -.55, -.83), true); toChest(P, s, 'root', t.p.set(-1, 0, 0), true); t.e.set(.85, .25, -.45); return ['hold', .3]; },
  yoke(P, s, t) { go(t, [.27, .685, .21], [-.75, .05, -.66], [-.12, -.95, -.28], [.75, -.55, .35]); return ['hold', .45]; },
  flex(P, s, t) { go(t, [.42, .69, .04], [-.25, .97, 0], [-.97, -.25, 0], [1, .05, -.1], 'bar'); return ['fist', 1]; },
  // a hand slapped on the leg (o: how far off it), and one held out low for a paw to shake
  pat(P, s, t, o = 0) { toChest(P, s, 'hip', t.at.set(.065 + .16 * o, -.13, .055)); go(t, 0, [-.05, -.95, .28], [-1, 0, -.05], [.5, -.2, -.85]); return ['flat', .8]; },
  paw(P, s, t, o = 0) { go(t, [.05, .03 + .03 * o, .52], [-.15, -.3, .94], [-.2, .95, .28], [.5, -.85, -.2]); return ['easy', 0]; },
  // jabbing at a screen held in the other hand; writing up on a wall (o: where it's got to, across and up)
  jab(P, s, t, o = 0) { spot(P, s, 'belly', t.at); t.at.x = -.01; t.at.y += .225 + .05 * o; t.at.z += .20; go(t, 0, [-.35, -.62, .70], [-.55, -.45, -.7], [.8, -.6, -.1], 'end'); return ['point', 1]; },
  chalk(P, s, t, [x, y]) { go(t, [x, y, .54], [-.25, .30, .92], [-.35, -.92, .2], [.75, -.65, 0], 'tip'); return ['hold', .75]; },
  // working on something on a bench: hands down on it, a bit apart (o: how far this one's moved)
  bench(P, s, t, o = 0) { toChest(P, s, 'root', t.at.set(.13 + .03 * o, 1.045, .47 + .05 * o)); go(t, 0, [-.35, -.45, .82], [-.35, -.9, -.2], [.75, -.55, -.35], 'grip'); return ['hold', .85]; },
  // a guitar nobody can see: up the neck of it, and across the strings
  neck(P, s, t, o = 0) { go(t, [.30 + .05 * o, .30 + .03 * o, .36], [-.30, .80, .50], [-.55, .25, -.80], [.75, -.8, .1], 'bar'); return ['hold', .8]; },
  strum(P, s, t, o = 0) { go(t, [-.02, .06 - .13 * o, .30], [-.70, -.55, .30], [-.35, .1, -.93], [.85, -.3, -.4], 'end'); return ['hold', .6]; },
  // on something: a place on it (o.on), or out in the world (no o.on). o.at: where; o.p: which way the palm faces there; and which way the fingers point (o.f) or, round a handle, which way its thumb end goes (o.d).
  // o.e: which way the elbow goes, from the chest; o.part, o.hand: how they've got hold of it
  on(P, s, t, o) {
    const G = o.on, own = G && G.parent === P.torso; let m = null; if (G) { if (own) { G.updateMatrix(); m = G.matrix; } else { G.updateWorldMatrix(true, false); m = G.matrixWorld; } }
    const put = (v, a, way) => { v.set(a[0], a[1], a[2]); if (m) way ? v.transformDirection(m) : v.applyMatrix4(m); v.x *= s; if (!own) fromWorld(P, s, v, way); };
    put(t.at, o.at); put(t.p, o.p, true); put(t.f, o.f || o.d, true); if (!o.f) t.f.cross(t.p); const e = o.e || ELB; t.e.set(e[0], e[1], e[2]); t.part = o.part || 'bar'; return o.hand || ['fist', 1];
  },
};
const ELB = [.65, -.7, -.3];

/* ---------- arms into a pose ---------- */
const T_ = { at: V(0, 0, 0), f: V(0, 0, 0), p: V(0, 0, 0), e: V(0, 0, 0), part: 'palm' }, _e = new THREE.Euler(), _s = new THREE.Quaternion();
// Q: the pose. An arm's either joints (shLx, shLy, shLz, elL, with gL for the hand: a shape, or a shape and how much of it) or, better, what the hand's
// doing: Q.L / Q.R, a name from HOLDS, [name, how far], or something of your own that fills in the same thing. k: how much of the way to go this time.
// Do the rest of the body first: a hand on a knee has to know where the knee is
// (Q.lock: they've got hold of something that moves. Once they're there the hands stay on it, instead of always being a touch behind)
// (Q.pace: the most an arm may turn this time, so going from one thing to the next is a movement and not a flash. Infinity: straight there, because nobody's looking)
export function armsTo(P, Q, k) {
  P.lock = Q.lock ? Math.min(1, (P.lock || 0) + k * .15) : 0; k += (1 - k) * P.lock * P.lock; const most = P.lock > .5 ? 0 : Q.pace || 0, all = most === Infinity ? 1 : k; P.rush ||= [0, 0];
  for (let i = 0; i < 2; i++) {
    const left = !i, K = left ? 'L' : 'R', s = left ? 1 : -1, w = Q[K]; let q = _s, el, x = 0, y = -.35 * s, z = 0, g = Q['g' + K] || null;
    if (w) { T_.part = 'palm'; const list = Array.isArray(w), fn = list ? w[0] : w; g = (typeof fn === 'function' ? fn : HOLDS[fn])(P, s, T_, list ? w[1] : undefined) || g; armTo(P, left, T_); ({ q, el, x, y, z } = ARM); }
    else { q.setFromEuler(_e.set(Q['sh' + K + 'x'], Q['sh' + K + 'y'] || 0, Q['sh' + K + 'z'])); el = Q['el' + K]; const h = Q['ha' + K]; if (h) { x = h[0]; y = h[1] * s; z = h[2] * s; } }
    const r = P['ha' + K].rotation, e = P['el' + K].rotation; k = all;
    if (most > 0 && most < Infinity) { const far = Math.max(P['sh' + K].quaternion.angleTo(q), Math.abs(el - e.x), .7 * Math.abs(x - r.x), .7 * Math.abs(y - r.y), .7 * Math.abs(z - r.z)) * k, v = P.rush[i] = Math.min(far, most, P.rush[i] + most * .2); if (far > 1e-6) k *= v / far; } else P.rush[i] = 0;      // (the whole arm together, and getting up to speed first)
    const G = P['gr' + K], name = g && (typeof g === 'string' ? g : g[0]), n = g ? typeof g === 'string' ? 1 : g[1] : 0;
    P['sh' + K].quaternion.slerp(q, k); e.x += (el - e.x) * k; r.x += (x - r.x) * k; r.y += (y - r.y) * k; r.z += (z - r.z) * k;
    G.x += ((name === 'hold' ? n : 0) - G.x) * all; G.y += ((name === 'fist' ? n : 0) - G.y) * all; G.z += ((name === 'flat' ? n : 0) - G.z) * all; G.w += ((name === 'point' ? n : 0) - G.w) * all;
  }
  if (P.gun) gunTrue(P, Q.gun, all, Q.R && Q.R[0] === 'stick' ? Q.R[1] : null);
}
// Something in a hand (K: L or R), put the way it should sit once that hand's doing this. how: as in Q.L; r: how it's turned and at: how far it is from the middle of the grip, both as the chest sees them
export function giveTo(P, K, how, o, r = [0, 0, 0], at = [0, 0, 0]) {
  const left = K === 'L', s = left ? 1 : -1, list = Array.isArray(how), fn = list ? how[0] : how; T_.part = 'palm'; (typeof fn === 'function' ? fn : HOLDS[fn])(P, s, T_, list ? how[1] : undefined); armTo(P, left, T_);
  _s.copy(ARM.q).multiply(_w.setFromEuler(_e.set(ARM.el, 0, 0))).multiply(_w.setFromEuler(new THREE.Euler(ARM.x, ARM.y, ARM.z, 'YZX'))).conjugate(); const g = P.arm.grip;
  P['ha' + K].add(o); o.quaternion.setFromEuler(_e.set(...r)).premultiply(_s); o.position.set(...at).applyQuaternion(_s); o.position.x += g.x * s; o.position.y += g.y; o.position.z += g.z; return o;
}

/* ---------- guns ---------- */
// Where hands go on each one, on the gun itself (its barrel's along z, y's up). grip: the right hand, [up, along, shape]   fore: the left, [up, along, how]
// butt: how far back it goes to the shoulder   way: how it's carried (arms: out in front of the face; over: across the shoulder)
export const GUNS = {
  pistol: { way: 'arms', grip: [-.045, -.01, 'fist'], fore: [-.05, .005, 'round'] },
  revolver: { way: 'arms', grip: [-.05, -.038, 'fist'], fore: [-.055, -.022, 'round'] },
  nailer: { way: 'arms', grip: [-.062, -.02, 'fist'], fore: [-.065, -.004, 'round'] },
  sawn: { way: 'hip', grip: [-.045, -.085, 'hold'], fore: [-.004, .15, 'under'] },
  smg: { way: 'shoulder', grip: [-.055, -.045, 'fist'], fore: [-.012, .18, 'under'], butt: -.26 },
  shotgun: { way: 'shoulder', grip: [-.02, -.03, 'hold'], fore: [0, .2, 'under'], butt: -.26 },
  rifle: { way: 'shoulder', grip: [-.06, -.05, 'fist'], fore: [.02, .2, 'under'], butt: -.28 },
  sniper: { way: 'shoulder', grip: [-.055, -.13, 'fist'], fore: [.01, .16, 'under'], butt: -.39 },
  minigun: { way: 'hip', grip: [-.09, -.02, 'fist'], fore: [.135, .06, 'top'] },
  flamer: { way: 'hip', grip: [-.045, .08, 'fist'], fore: [.02, .28, 'under'] },
  rpg: { way: 'over', grip: [-.05, 0, 'fist'], fore: [.012, .2, 'flat'] },
  grenade: { way: 'throw', grip: [0, 0, 'hold'] }, sticky: { way: 'throw', grip: [0, 0, 'hold'] }, molotov: { way: 'throw', grip: [0, 0, 'hold'] },
  axe: { way: 'carry', grip: [0, 0, 'fist'] },
};
const _w = new THREE.Quaternion(), REST = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI / 2);
// The gun, put in somebody's right hand (g: a group with the gun in it, which goes on the wrist), with the handle in the fist
export function gunIn(P, id, g) { P.gun = g; g.userData.gun = id; P.haR.add(g); g.quaternion.copy(REST); gunSit(P, g); }
function gunSit(P, g, up) { let [y, z, how] = GUNS[g.userData.gun].grip; if (up !== undefined) y = up; const b = P.arm[how === 'hold' ? 'grip' : 'bar']; g.position.set(0, -y, -z).applyQuaternion(g.quaternion); g.position.x -= b.x; g.position.y += b.y; g.position.z += b.z; }
// (a wrist won't always go round as far as the gun needs it to. The hand goes as far as it can, then, and the gun still points where it should)
// stick: it's an axe, being swung with both hands (see HOLDS.stick)
function gunTrue(P, o, k, stick) {
  const g = P.gun, G = GUNS[g.userData.gun]; if (stick) { _w.copy(P.shR.quaternion).multiply(P.elR.quaternion).multiply(P.haR.quaternion).conjugate().multiply(stick.q); g.quaternion.slerp(_w, k); gunSit(P, g, stick.R); return; }
  if (o && o.id === g.userData.gun && G.fore) { gunAt(P, G, o); _w.copy(P.shR.quaternion).multiply(P.elR.quaternion).multiply(P.haR.quaternion).conjugate().multiply(_s.setFromRotationMatrix(_m.makeBasis(X_, Y_, F_))); g.quaternion.slerp(_w, k); } else g.quaternion.slerp(REST, k);
  gunSit(P, g);
}
const FORE = { under: ['grip', [-.72, .05, .69], [0, 1, 0], [.25, -.95, -.1], 'hold', .9], flat: ['palm', [-.72, .05, .69], [0, 1, 0], [.35, -.9, -.1], 'hold', .45], top: ['bar', [-.9, -.42, .1], [-.42, -.9, 0], [.85, -.35, -.4], 'fist', .9], round: ['grip', [-.38, -.1, .92], [-.92, 0, -.38], [.6, -.8, -.1], 'hold', .75] };
const BLADE = { shoulder: -.34, arms: 0, hip: -.22, over: -.3, throw: -.2, carry: 0 }, BOW = { shoulder: .2, over: .05 }, X_ = V(0, 0, 0), Y_ = V(0, 0, 0), F_ = V(0, 0, 0), A_ = V(0, 0, 0), L_ = V(0, 0, 0);
// where the gun is just now, in the chest's space: which way it points (F_), its up (Y_) and left (X_), and where it's hung from (A_: [y, z] on the gun is A_ + Y_ y + F_ z)
function gunAt(P, G, { pit = 0, rel = 0, low = 0 }) {
  const r = clamp(rel, -1.9, 2.2), c = Math.cos(pit); F_.set(Math.sin(r) * c, -Math.sin(pit), Math.cos(r) * c); if (low) F_.lerp(L_.set(.62, -.68, .4), low).normalize();
  toChest(P, 1, 'root', F_, true); toChest(P, 1, 'root', Y_.set(0, 1, 0), true); Y_.addScaledVector(F_, -Y_.dot(F_)).normalize(); X_.crossVectors(Y_, F_); const R = P.shR.position;
  if (G.way === 'arms') A_.set(-.012, R.y, R.z).addScaledVector(F_, .45).addScaledVector(Y_, .19);
  else if (G.way === 'hip') A_.set(-.185, .035, .17);
  else if (G.way === 'over') A_.set(R.x + .058, R.y + .115, R.z).addScaledVector(F_, .2).addScaledVector(Y_, -.06);
  else A_.set(R.x + .088, R.y + .08 - .04 * low, R.z + .058).addScaledVector(F_, -G.butt);
}
const onGun = (s, v, [x, y, z]) => { v.set(0, 0, 0).addScaledVector(X_, x * s).addScaledVector(Y_, y).addScaledVector(F_, z); v.x *= s; };
function gunHand(P, s, t, o) {
  const G = GUNS[o.id]; gunAt(P, G, o); const [y, z, how] = s < 0 ? G.grip : G.fore; t.at.copy(A_).addScaledVector(Y_, y).addScaledVector(F_, z); t.at.x *= s;
  if (s < 0) { onGun(s, t.f, [0, 0, 1]); onGun(s, t.p, [-1, 0, 0]); t.e.set(.9, G.way === 'hip' ? -.1 : -.55, G.way === 'hip' ? -.6 : -.15); t.part = how === 'hold' ? 'grip' : 'bar'; return [how, .95]; }
  const f = FORE[how]; t.part = f[0]; onGun(s, t.f, f[1]); onGun(s, t.p, f[2]); t.e.set(...f[3]); return [f[4], f[5]];
}
// something to throw: up by the shoulder, then back over it and away (u: how far through)
const THROW = [[0, [.21, .36, .26], [-.1, .93, .3], [-.8, 0, .6], [.45, -.9, -.1]], [.3, [.33, .62, -.10], [.05, .8, -.6], [-.4, .3, .85], [.9, -.4, .1]], [.55, [.12, .66, .47], [0, .55, .85], [0, -.75, .65], [.9, -.3, .1]], [1, [.21, .36, .26], [-.1, .93, .3], [-.8, 0, .6], [.45, -.9, -.1]]];
function throwHand(P, s, t, { u = 0 }) { let i = 0; while (i < 2 && u > THROW[i + 1][0]) i++; const a = THROW[i], b = THROW[i + 1], k = step(a[0], b[0], u); for (const [n, j] of [['at', 1], ['f', 2], ['p', 3], ['e', 4]]) t[n].set(...a[j]).lerp(_a.set(...b[j]), k); t.part = 'grip'; return ['hold', .95]; }
// an axe, down by the leg
function carryHand(P, s, t) { t.at.set(P.shR.position.x * -1 + .055, P.shR.position.y - .50, .16); t.f.set(-.05, -.94, .34); t.p.set(-1, 0, 0); t.e.set(.5, 0, -.85); t.part = 'bar'; return ['fist', 1]; }
// Somebody with one in their hands: the hands, and the chest and head that go with it. o: id, pit (how far down they're aiming), rel (how far round to the left from
// the way they're facing), low (1: carried across them, pointed at the dirt), u (how far through a throw)
export function gunPose(P, o, q = {}) {
  const G = GUNS[o.id], r = clamp(o.rel || 0, -1.9, 2.2), pit = o.pit || 0, up = 1 - (o.low || 0), tw = clamp(r * .78, -1.1, 1.35) + BLADE[G.way] * (.5 + .5 * up); if (G.way === 'carry') { q.R = carryHand; return q; }
  q.torsoY = G.way === 'throw' && o.u ? tw + .75 * step(.25, .6, o.u) * (1 - step(.7, 1, o.u)) : tw; q.torsoX = clamp(pit * .22, -.12, .3) * up; q.headY = clamp(r - tw, -1, 1) * up; q.headX = (clamp(pit * .5, -.45, .5) + (BOW[G.way] || 0)) * up;
  if (G.way === 'throw') q.R = [throwHand, o]; else { q.L = q.R = [gunHand, o]; q.gun = o; q.lock = 1; } return q;
}
