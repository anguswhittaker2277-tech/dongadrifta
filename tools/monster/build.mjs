// Turn vinish.dev's "Monster Pickup" (CC BY 4.0) into monster.glb for the game:
//  - origin moved to the ground under the rear axle, the game's convention
//  - body thinned for phones; one wheel kept and drawn four times
//  - the chassis model's axles, links, shocks and rods told apart, so each can move with the suspension (one skinned draw)
//  - every material folded into per-vertex colour, roughness and metalness, with baked ambient occlusion: a handful of draws
//  - side and bonnet panels copied out as decal meshes with their own UVs (the livery is drawn in the game)
// npm i three@0.170 three-mesh-bvh@0.7.8 @gltf-transform/core@4 @gltf-transform/extensions@4 meshoptimizer
// node build.mjs monster-pickup.glb monster.glb
import { NodeIO, Document, Accessor } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
const [, , inp, out] = process.argv; await MeshoptEncoder.ready; await MeshoptDecoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const src = await io.read(inp), nodes = Object.fromEntries(src.getRoot().listNodes().map(n => [n.getName() + (n.getMesh() ? '' : '_grp'), n]));
const ZR = 1.8;          // the model's middle to its rear axle

// what each source material becomes: [r, g, b] linear, roughness, metalness, class (0 plain, 1 headlight, 2 tail light, 3 amber), and how far it may be simplified (m)
const TEX = { Plastic: [0.018, 0.018, 0.02], Tyre: [0.013, 0.0125, 0.012], Trim: [0.03, 0.03, 0.032], Skin: [0.045, 0.043, 0.042], Mesh_Square: [0.02, 0.02, 0.022] };
const KEEP = { Mx_Orange: 0.0022, Gap: 0.02, Arch: 0.01, Under: 0.008, Plastic: 0.0035, Frit: 0.004, Chrome: 0.0025, Skin: 0.007, Carpet: 0.02, Trim: 0.004, Bed_Liner: 0.004, Headliner: 0.02, Seal: 0.006, Glass: 0.003,
  Lens: 0.003, Rim_Chrome: 0.0016, Rim_Black: 0.003, Bolt: 0.0012, Sidewall: 0.002, Mx_Tread: 0.003, Tyre: 0.004, Tube_Mx_Black: 0.0025, Header: 0.0025, Steel_Frame: 0.0025, Axle_Black: 0.0025 };
const CLS = { LED: 1, Projector: 1, LED_Red: 2, Lens_Red: 2, Lamp_Amber: 3 };
const matOf = m => { const n = m.getName(), c = TEX[n] || m.getBaseColorFactor().slice(0, 3); return { n, c, r: m.getRoughnessFactor(), m: m.getMetallicFactor(), cls: CLS[n] || 0, a: m.getBaseColorFactor()[3], blend: m.getAlphaMode() === 'BLEND' }; };

const soup = () => ({ P: [], N: [], C: [], B: [], I: [] });
function addPrim(S, prim, M, bone = () => 0, only = null) {
  const mat = matOf(prim.getMaterial()), p = prim.getAttribute('POSITION').getArray(), n = prim.getAttribute('NORMAL').getArray(); let I = Uint32Array.from(prim.getIndices().getArray());
  if (only) I = Uint32Array.from([...I].filter((_, i, a) => only(a[i - i % 3], a[i - i % 3 + 1], a[i - i % 3 + 2], p)));
  const eps = KEEP[mat.n];
  if (eps && I.length > 300) I = MeshoptSimplifier.simplifyWithAttributes(I, new Float32Array(p), 3, new Float32Array(n), 3, [0.012, 0.012, 0.012], null, 0, eps, ['ErrorAbsolute', 'Prune'])[0];
  const map = new Map(), v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(M), flip = M.determinant() < 0;
  for (let t = 0; t < I.length; t += 3) { const tri = flip ? [I[t], I[t + 2], I[t + 1]] : [I[t], I[t + 1], I[t + 2]];
    for (const i of tri) { let j = map.get(i);
      if (j === undefined) { j = S.P.length / 3; map.set(i, j); const b = bone(p[i * 3], p[i * 3 + 1], p[i * 3 + 2], i);
        v.set(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]).applyMatrix4(M); S.P.push(v.x, v.y, v.z + ZR * (S.local ? 0 : 1)); v.set(n[i * 3], n[i * 3 + 1], n[i * 3 + 2]).applyMatrix3(nm).normalize(); S.N.push(v.x, v.y, v.z);
        S.C.push(...mat.c, 1, mat.r, mat.m, mat.cls, 0); S.B.push(b); }
      S.I.push(j); } }
}
const trs = n => new THREE.Matrix4().fromArray(n.getWorldMatrix());

// ---- the running gear: which connected piece belongs to what
const rig = soup(), root = nodes.Monster_Truck, meta = { links: [], shocks: [] };
function components(prim) {
  const p = prim.getAttribute('POSITION').getArray(), I = prim.getIndices().getArray(), n = p.length / 3, key = new Map(), w = new Int32Array(n);
  for (let i = 0; i < n; i++) { const k = [0, 1, 2].map(a => Math.round(p[i * 3 + a] * 1e4)).join(); if (!key.has(k)) key.set(k, i); w[i] = key.get(k); }
  const par = Int32Array.from({ length: n }, (_, i) => i), f = x => { while (par[x] !== x) x = par[x] = par[par[x]]; return x; };
  for (let t = 0; t < I.length; t += 3) { par[f(w[I[t + 1]])] = f(w[I[t]]); par[f(w[I[t + 2]])] = f(w[I[t]]); }
  const by = new Map(); for (let i = 0; i < n; i++) { const r = f(w[i]); if (!by.has(r)) by.set(r, []); by.get(r).push(i); }
  return [...by.values()].map(ix => { const lo = [9, 9, 9], hi = [-9, -9, -9]; for (const i of ix) for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], p[i * 3 + a]); hi[a] = Math.max(hi[a], p[i * 3 + a]); } return { ix, lo, hi, p }; });
}
// the two ends of a rod: the middles of the vertices nearest each end of its length
function ends(c) { const d = [0, 1, 2].map(a => c.hi[a] - c.lo[a]), pts = c.ix.map(i => new THREE.Vector3(c.p[i * 3], c.p[i * 3 + 1], c.p[i * 3 + 2]));
  let a = pts[0], b = a, best = -1; for (const p of pts) { const q = p.distanceTo(pts[0]); if (q > best) { best = q; a = p; } } best = -1; for (const p of pts) { const q = p.distanceTo(a); if (q > best) { best = q; b = p; } }
  const ax = b.clone().sub(a).normalize(); const mid = e => { const m = new THREE.Vector3(); let n = 0; for (const p of pts) if (Math.abs(p.clone().sub(e).dot(ax)) < 0.03) { m.add(p); n++; } return m.divideScalar(n); };
  const A = mid(a), B = mid(b); return A.y < B.y ? [A, B] : [B, A]; }
const W3 = v => [v.x, v.y, v.z + ZR].map(x => +x.toFixed(4));
const AX = z => z < 0 ? 1 : 2;
const prims = root.getMesh().listPrimitives(), of = n => prims.find(p => p.getMaterial().getName() === n);
for (const c of components(of('Steel_Frame'))) if (c.hi[2] - c.lo[2] > 0.6) { const [a, b] = ends(c); c.bone = 3 + meta.links.length; meta.links.push({ axle: AX(c.lo[2] + c.hi[2]), a: W3(a), c: W3(b) }); (meta._lk ||= []).push(c); }
for (const c of components(of('Shock_Rod'))) if (c.hi[1] - c.lo[1] > 0.4) { const [a, b] = ends(c); (meta._rod ||= []).push({ c, a, b }); }
for (const c of components(of('Shock_Body'))) if (c.hi[1] < 2 && c.hi[1] - c.lo[1] > 0.5) { const [a, b] = ends(c); (meta._bod ||= []).push({ c, a, b }); }
const near = (list, x, z) => list.reduce((s, q) => { const d = Math.hypot((q.a.x + q.b.x) / 2 - x, (q.a.z + q.b.z) / 2 - z); return d < s.d ? { d, q } : s; }, { d: 1e9 }).q;
for (const r of meta._rod) { const b = near(meta._bod, r.a.x * 1.1, (r.a.z + r.b.z) / 2 + (r.a.z - r.b.z) * 0.7), k = meta.shocks.length; r.bone = 19 + k; b.bone = 11 + k; meta.shocks.push({ axle: AX(r.a.z), lo: W3(b.a), top: W3(b.b), rod: W3(r.a), up: W3(r.b) }); }
if (new Set(meta._bod.map(b => b.bone)).size !== 8 || meta.links.length !== 8 || meta.shocks.length !== 8) throw new Error('running gear: ' + JSON.stringify([meta._bod.map(b => b.bone), meta.links.length, meta.shocks.length]));
for (const pr of prims) {
  const n = pr.getMaterial().getName(), bone = new Map();
  if (['Axle_Black', 'Steel_Frame', 'Shock_Body', 'Shock_Gold', 'Shock_Rod'].includes(n)) for (const c of components(pr)) {
    const cx = (c.lo[0] + c.hi[0]) / 2, cz = (c.lo[2] + c.hi[2]) / 2; let b;
    if (n === 'Axle_Black') b = AX(cz);
    else if (n === 'Steel_Frame') { const k = meta._lk.find(l => l.lo.every((v, i) => Math.abs(v - c.lo[i]) < 1e-3)); b = k ? k.bone : AX(cz); }
    else if (c.lo[1] > 2.2) b = 0;                                                        // the shocks' top plates are on the frame
    else if (n === 'Shock_Rod' && c.hi[1] - c.lo[1] > 0.4) b = meta._rod.find(r => r.c.lo.every((v, i) => Math.abs(v - c.lo[i]) < 1e-3)).bone;
    else if (c.hi[1] < 1.085) b = AX(cz);                                                 // steering ram
    else b = near(meta._bod, cx, cz).bone;
    for (const i of c.ix) bone.set(i, b);
  }
  addPrim(rig, pr, trs(root), (x, y, z, i) => bone.get(i) || 0);
}
// ---- the body, the glass, and one wheel
const body = soup(), glass = soup(), wheel = soup(); wheel.local = true;
for (const pr of nodes.Body.getMesh().listPrimitives()) { const m = matOf(pr.getMaterial()); addPrim(m.blend ? glass : body, pr, trs(nodes.Body)); }
const inner = new THREE.Matrix4(); for (const pr of nodes.Wheel_FL.getMesh().listPrimitives()) addPrim(wheel, pr, inner);
const sw = soup(); sw.local = true; for (const pr of nodes.Steering_Wheel.getMesh().listPrimitives()) addPrim(sw, pr, new THREE.Matrix4());
{ const n = nodes.Steering_Wheel; meta.wheel = { p: [n.getTranslation()[0], n.getTranslation()[1], n.getTranslation()[2] + ZR], q: n.getRotation() }; }
delete meta._lk; delete meta._rod; delete meta._bod;

// ---- decal panels: the painted skin facing sideways (bed and doors) and the bonnet top, lifted 3 mm, mapped flat
function decal(test, uv, dn) {
  const S = { P: [], N: [], U: [], I: [] }, pr = nodes.Body.getMesh().listPrimitives().find(p => p.getMaterial().getName() === 'Mx_Orange'), p = pr.getAttribute('POSITION').getArray(), n = pr.getAttribute('NORMAL').getArray(), M = trs(nodes.Body), v = new THREE.Vector3();
  const I0 = Uint32Array.from(pr.getIndices().getArray()), keep = []; const T = i => v.set(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]).applyMatrix4(M).clone().add(new THREE.Vector3(0, 0, ZR));
  for (let t = 0; t < I0.length; t += 3) { let ok = true; for (let k = 0; k < 3 && ok; k++) { const i = I0[t + k]; ok = test(T(i), new THREE.Vector3(n[i * 3], n[i * 3 + 1], n[i * 3 + 2])); } if (ok) keep.push(I0[t], I0[t + 1], I0[t + 2]); }
  const I = MeshoptSimplifier.simplifyWithAttributes(Uint32Array.from(keep), new Float32Array(p), 3, new Float32Array(n), 3, [0.012, 0.012, 0.012], null, 0, 0.0022, ['ErrorAbsolute', 'LockBorder'])[0], map = new Map();
  for (const i of I) { let j = map.get(i); if (j === undefined) { j = S.P.length / 3; map.set(i, j); const w = T(i), nn = new THREE.Vector3(n[i * 3], n[i * 3 + 1], n[i * 3 + 2]); w.addScaledVector(nn, 0.004); S.P.push(w.x, w.y, w.z); S.N.push(nn.x, nn.y, nn.z); S.U.push(...uv(w)); } S.I.push(j); }
  return S;
}
const sideL = decal((p, n) => n.x > 0.72, w => [(5.0 - w.z) / 6.2, (w.y - 1.35) / 1.55]), sideR = decal((p, n) => n.x < -0.72, w => [(w.z + 1.2) / 6.2, (w.y - 1.35) / 1.55]);
const hood = decal((p, n) => n.y > 0.8 && p.z > 2.55 && p.y < 2.6, w => [(0.95 - w.x) / 1.9, (4.4 - w.z) / 1.9]);

// ---- ambient occlusion: rays off every vertex against the whole parked truck, wheels and ground included
{ const P = [], I = []; const add = (S, M) => { const o = P.length / 3, v = new THREE.Vector3(); for (let i = 0; i < S.P.length; i += 3) { v.set(S.P[i], S.P[i + 1], S.P[i + 2]); if (M) v.applyMatrix4(M); P.push(v.x, v.y, v.z); } for (const i of S.I) I.push(i + o); };
  add(rig); add(body); const g = P.length / 3; P.push(-9, 0, -9, 9, 0, -9, 9, 0, 12, -9, 0, 12); I.push(g, g + 2, g + 1, g, g + 3, g + 2);
  const wheels = [[1.3, 0], [-1.3, 0], [1.3, 3.6], [-1.3, 3.6]].map(([x, z]) => new THREE.Matrix4().makeRotationY(x < 0 ? Math.PI : 0).setPosition(x, 0.8445, z));
  const mk = (p, i) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setIndex(i.slice()); return new MeshBVH(q); };
  const P2 = P.slice(), I2 = I.slice(); { const a = P, b = I; for (const M of wheels) add(wheel, M); } const full = mk(P, I), solo = mk(wheel.P, wheel.I);
  const dirs = []; for (let i = 0; i < 72; i++) { const y = 1 - (i + 0.5) / 36, r = Math.sqrt(1 - y * y), a = i * 2.39996; dirs.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r)); }
  const ray = new THREE.Ray(), nn = new THREE.Vector3();
  const bake = (S, bvh, far, floor) => { for (let i = 0, c = 0; i < S.P.length; i += 3, c += 8) { nn.set(S.N[i], S.N[i + 1], S.N[i + 2]); let sum = 0, tot = 0;
    for (const d of dirs) { const k = d.dot(nn); if (k <= 0.05) continue; tot += k; ray.direction.copy(d); ray.origin.set(S.P[i], S.P[i + 1], S.P[i + 2]).addScaledVector(nn, 0.004).addScaledVector(d, 0.002); const h = bvh.raycastFirst(ray, THREE.DoubleSide); sum += k * (h ? Math.min(1, h.distance / far) ** 0.7 : 1); }
    S.C[c + 3] = floor + (1 - floor) * (tot ? sum / tot : 1); } };
  bake(rig, full, 1.1, 0.12); bake(body, full, 0.9, 0.12); bake(wheel, solo, 0.5, 0.25); bake(glass, full, 0.9, 0.6); bake(sw, solo, 0.01, 1);
}

// ---- write: int16 positions (0.25 mm steps), int8 normals, sqrt-coded colour + occlusion, roughness/metalness/lamp class/bone
const doc = new Document(), buf = doc.createBuffer(), scene = doc.createScene('monster'); doc.createExtension(KHRMeshQuantization).setRequired(true);
doc.getRoot().getAsset().copyright = '"Monster Pickup" by vinish.dev (https://vinish.dev/free-3d-models/), CC BY 4.0. Modified for Donga Drifta: simplified, re-rigged, baked occlusion, livery panels added.';
const Q = 0.00025, u8 = x => Math.max(0, Math.min(255, Math.round(x * 255)));
let tris = 0;
function emit(name, S) {
  const n = S.P.length / 3, P = new Int16Array(n * 3), N = new Int8Array(n * 3), pr = doc.createPrimitive();
  for (let i = 0; i < n * 3; i++) { P[i] = Math.round(S.P[i] / Q); N[i] = Math.round(S.N[i] * 127); }
  const A = (nm, ty, arr, norm) => pr.setAttribute(nm, doc.createAccessor().setType(ty).setArray(arr).setNormalized(!!norm).setBuffer(buf));
  A('POSITION', 'VEC3', P); A('NORMAL', 'VEC3', N, true);
  if (S.C) { const a = new Uint8Array(n * 4), b = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { const c = S.C.slice(i * 8, i * 8 + 8); a.set([u8(Math.sqrt(c[0])), u8(Math.sqrt(c[1])), u8(Math.sqrt(c[2])), u8(c[3])], i * 4); b.set([u8(c[4]), u8(c[5]), c[6] * 60, S.B[i]], i * 4); } A('_COL', 'VEC4', a, true); A('_PBR', 'VEC4', b); }
  if (S.U) { const u = new Uint16Array(n * 2); for (let i = 0; i < n * 2; i++) u[i] = Math.max(0, Math.min(65535, Math.round(S.U[i] * 65535))); A('TEXCOORD_0', 'VEC2', u, true); }
  pr.setIndices(doc.createAccessor().setType('SCALAR').setArray(n < 65536 ? Uint16Array.from(S.I) : Uint32Array.from(S.I)).setBuffer(buf)); pr.setMaterial(doc.createMaterial(name));
  scene.addChild(doc.createNode(name).setScale([Q, Q, Q]).setMesh(doc.createMesh(name).addPrimitive(pr))); tris += S.I.length / 3 * (name === 'wheel' ? 4 : 1); console.log(name, n, 'verts', S.I.length / 3, 'tris');
}
emit('rig', rig); emit('body', body); emit('glass', glass); emit('wheel', wheel); emit('steering', sw); emit('sideL', sideL); emit('sideR', sideR); emit('hood', hood);
scene.setExtras(meta);
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
await io.write(out, doc); console.log('drawn', tris, 'tris'); console.log(JSON.stringify(meta));
