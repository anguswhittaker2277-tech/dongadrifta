// Steves who shoot back. They get behind something, step out, have a go at you and get back in. Some of them come round the side through the
// wheat, some throw petrol bombs, some walk at you behind a sign, and one of them's got a flamethrower. Hit one badly enough and he'll drag
// himself off, or run round on fire, and then that's it: these ones die. They've all got different guns, and whatever one of them drops is yours.
// Any mission with a gun in it can have them. G is what a mission gets given (syHost in index.html), and blaze is whatever's burning (story-fire.mjs).
// What they get behind, and how they get round it, is in story-cover.mjs.
import * as THREE from 'three';
import * as FP from './fun-props.mjs?v=5';
import { Lots } from './trip.mjs?v=4';
import { Cover, gap, across } from './story-cover.mjs?v=1';

const PI = Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), rnd = (a, b) => a + Math.random() * (b - a), any = L => L[Math.floor(Math.random() * L.length)];
const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), D = new THREE.Vector3(), E = new THREE.Vector3();

/* life: how much they can take (a shotgun's 90 if all of it gets there). run: how fast. aim: how long they point it at you before the first one, so
   you've time to do something about it. burst, gap: how many, and how far apart. dmg: what one costs you. near: how far off you they like to be */
export const KIT = {
  torch:  { life: 38, run: 4.1 },
  pistol: { life: 50, run: 3.8, gun: 'pistol', snd: 'g_pistol', burst: [2, 4], gap: .34, aim: .8, dmg: 7, near: 17 },
  nailer: { life: 50, run: 3.9, gun: 'nailer', snd: 'sy_nailer', burst: [3, 6], gap: .17, aim: .75, dmg: 4, near: 13 },
  revolver: { life: 54, run: 3.6, gun: 'revolver', snd: 'sy_revolver', burst: [1, 3], gap: .8, aim: 1.05, dmg: 13, near: 20 },
  sawn:   { life: 54, run: 4.5, gun: 'sawn', snd: 'sy_sawn', burst: [2, 2], gap: .36, aim: .75, dmg: 16, near: 8, sneak: true },
  smg:    { life: 54, run: 4, gun: 'smg', snd: 'sy_smg', burst: [5, 9], gap: .09, aim: .85, dmg: 4, near: 15 },
  pump:   { life: 58, run: 4.2, gun: 'shotgun', snd: 'g_shotgun', burst: [1, 2], gap: 1.05, aim: .85, dmg: 19, near: 10, sneak: true },
  rifle:  { life: 62, run: 3.6, gun: 'rifle', snd: 'g_rifle', burst: [4, 7], gap: .13, aim: .95, dmg: 5, near: 23 },
  bomb:   { life: 46, run: 3.9, gun: 'molotov', near: 16 },
  sign:   { life: 60, run: 1.55, gun: 'pistol', snd: 'g_pistol', burst: [2, 3], gap: .5, aim: .7, dmg: 7, near: 5, sign: true },
  grounds: { life: 260, run: 1.75, gun: 'flamer', near: 5, boss: true },
};
// what one bit of whatever you're firing does to them, and how much more it does to their head
const HURT = { shotgun: 10, sawn: 9, rifle: 15, smg: 11, pistol: 17, revolver: 46, nailer: 13, sniper: 110, minigun: 9 }, HEAD = 2.7;
// how much of that's left by the time it gets there (the ones that spread out)
const FADE = { shotgun: d => clamp(1.25 - d / 42, .5, 1.05), sawn: d => clamp(1.3 - d / 17, .2, 1.05) }, HIT = (G, far) => { const g = G.armed?.gun; return (HURT[g] || 12) * (FADE[g]?.(far) ?? 1); };
// what's left in one when its owner's finished with it, and how many of those it takes to fill a box
const LEFT = { pistol: 30, nailer: 90, revolver: 18, sawn: 12, shotgun: 12, smg: 80, rifle: 60 };
export const BOX = { pistol: 24, nailer: 60, revolver: 12, sawn: 8, shotgun: 10, smg: 48, rifle: 45 };

// a sign off the golf course, held up in front of him like a riot shield
const SIGN = () => { const k = new FP.Kit(), w = 0xf4f1e7, g = 0x1f5a34; k.box(.78, 1.08, .035, g, 0, 0, 0).box(.7, 1, .012, w, 0, 0, .02); let y = .34; for (const [n, l] of [[4, .5], [3, .42], [3, .34], [5, .56]]) { for (let i = 0; i < n; i++) k.box(l / n * .72, .1, .012, g, (i - (n - 1) / 2) * l / n, y, .028); y -= .2; } return k.box(.05, .5, .05, 0x6b4a2c, 0, -.7, 0); };
// two bottles of gas on a frame, and a bit of hose
const TANK = () => { const k = new FP.Kit(); for (const s of [1, -1]) k.tube(.095, .46, 0xb8322a, s * .105, 0, 0, 0, 0, 0, 14).ball(.095, 0xb8322a, s * .105, .23, 0, 1, .7, 1, 14).ball(.095, 0xb8322a, s * .105, -.23, 0, 1, .7, 1, 14).tube(.03, .07, 0xc9a13a, s * .105, .32, 0, 0, 0, 0, 8); return k.box(.32, .05, .06, 0x2b2b30, 0, .1, .07).box(.32, .05, .06, 0x2b2b30, 0, -.12, .07).tube(.018, .24, 0x17181b, .02, .345, 0, 0, 0, PI / 2, 8); };
// a red jerry can
export const CAN = () => new FP.Kit().box(.17, .34, .27, 0xc02a1e, 0, 0, 0).box(.05, .05, .17, 0x8f1c14, 0, .19, 0).tube(.024, .1, 0x17181b, 0, .19, .12, .7, 0, 0, 8).box(.176, .05, .2, 0x9c2117, 0, .04, 0).box(.176, .05, .2, 0x9c2117, 0, -.06, 0);
// a box of whatever your gun takes, something to put you right again, and one of their guns (the same one he had, only bigger, so you can see it)
const AMMO = () => { const k = new FP.Kit().box(.3, .15, .2, 0xc8321f, 0, .08, 0).box(.304, .05, .204, 0xf2d9a0, 0, .085, 0); for (let i = 0; i < 6; i++) k.tube(.026, .1, 0xd8402c, -.11 + i * .044, .19, (i % 2) * .05 - .025, 0, 0, 0, 8).tube(.027, .03, 0xd9b24a, -.11 + i * .044, .155, (i % 2) * .05 - .025, 0, 0, 0, 8); return k; };
const GUN = (G, id) => { const k = new FP.Kit(), m = G.gun(id); for (const o of m.children) { const p = o.position, r = o.rotation; k.add(o.geometry, o.material.color.getHex(), p.x, p.y, p.z, r.x, r.y, r.z); o.geometry.dispose(); } const g = k.geometry(); g.center(); return g; };
const PIE = () => new FP.Kit().tube(.16, .08, 0xd9d2c4, 0, .05, 0, 0, 0, 0, 16, .19).tube(.195, .035, 0xc98a45, 0, .1, 0, 0, 0, 0, 16, .185).ball(.175, 0xb9752f, 0, .115, 0, 1, .3, 1, 16);

/* keys: whoever's available to be one of them (see PEOPLE in story-acts.mjs). on: { dead(b, head, how), say(what, b) } gets told about it.
   about: what there is to get behind (a list of whatever G.solid made). wall(x, z): places they won't go */
export class Crew {
  constructor(G, { keys, blaze, on = {}, wall = null, about = [] }) {
    Object.assign(this, { G, keys, blaze, on, wall, about: new Cover(about), list: [], targets: [], t: 0, last: -9, hold: false, shots: 0, dead: 0, heads: 0, flying: [], loot: [], easy: G.pc ? 1 : .72, most: G.lite ? 2 : 3 });
    this.paint = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x3a3128 }); this.shine = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x9fc4d8 }); this.lots = {};      // (one lot of each thing there is to pick up, made the first time there's one of them lying about)
  }
  get up() { return this.list.filter(b => b.up); }
  // how many of them are pointing something at you
  get busy() { let n = 0; for (const b of this.list) if (b.up && (b.st === 'aim' || b.st === 'fire')) n++; return n; }

  /* ---------- who's here ---------- */
  // One more of them, running in from there. If they're all on the ground already, it's whoever's lying furthest out of your way
  add(kind, x, z, o = {}) {
    const { G } = this, K = KIT[kind]; let key = o.key || this.keys.find(k => !this.list.some(b => b.key === k)); if (!key) { const D = this.list.filter(b => !b.up && this.t - b.gone > 5 && !b.stay).sort((a, b) => (G.hidden(a.n.pos.x, a.n.pos.z) ? 0 : 1) - (G.hidden(b.n.pos.x, b.n.pos.z) ? 0 : 1) || a.gone - b.gone); if (!D.length) return null; this.drop(D[0]); key = this.keys.find(k => !this.list.some(b => b.key === k)); }
    const me = G.me, n = G.put(key, x, z, o.yaw ?? Math.atan2(me.x - x, me.z - z)), k = n.s / .9, b = { key, kind, K, n, k, up: true, life: K.life * (o.tough || 1), st: 'go', t: 0, cd: rnd(.2, 1), hurt: 0, head: false, dir: new THREE.Vector3(), at: new THREE.Vector3(), spot: null, side: Math.random() < .5 ? 1 : -1, left: 0, mag: 12, gone: 0, rel: 0, pit: 0, low: 1, u: 0, seen: 0, ph: Math.random() * 9, to: null, wob: 0, ...o.with };
    b.gun = { id: K.gun, pit: 0, rel: 0, low: 1, u: 0 }; b.T = { on: () => b.up, at: v => v.set(n.pos.x, n.pos.y + (b.st === 'scoot' ? .34 : b.duck ? .6 : .86) * k, n.pos.z), r: .36 * k, get tall() { return b.st === 'scoot' ? .08 : b.duck ? .24 * k : .5 * k; }, hot: () => b.up && !this.hold && b.alert !== false && b.st !== 'scoot' && b.st !== 'flee', shot: (p, d) => this.shot(b, p, d), b };
    Object.assign(n.sy, { think: dt => this.think(b, dt), arms: Q => this.pose(b, Q), ow: (_, dmg, hard) => this.belted(b, dmg, hard), solid: true }); if (K.gun) G.gunOn(key, K.gun); this.wear(b); this.list.push(b); this.targets.push(b.T); return b;
  }
  wear(b) {
    const { G, n } = { G: this.G, n: b.n }, put = (kit, at, x, y, z) => { const m = kit.mesh(false); at.add(m); m.position.set(x, y, z); (b.kit ||= []).push(m); return m; };
    if (b.K.sign) b.shield = put(SIGN(), n.root, 0, .92, .5); if (b.K.boss) { b.tank = put(TANK(), n.P.torso, 0, .3, -.24); b.gas = 95; b.TT = { on: () => b.up && b.gas > 0, at: v => b.tank.getWorldPosition(v), r: .27, tall: .2, hot: () => false, shot: (p, d) => this.tanked(b, p, d), last: true, b }; this.targets.push(b.TT); }
  }
  // gone altogether: whoever it was can be somebody else now
  drop(b) { const s = b.n.sy; if (s) { s.think = s.arms = s.ow = null; s.solid = false; s.low = 0; s.pose = ''; } if (this.G.S0.ppl.has(b.key)) this.G.gunOn(b.key, null); for (const m of b.kit || []) { m.removeFromParent(); m.geometry.dispose(); } b.kit = null; this.list = this.list.filter(q => q !== b); this.targets = this.targets.filter(T => T.b !== b); }
  clear() { for (const b of [...this.list]) this.drop(b); for (const f of this.flying) f.m?.removeFromParent(); this.flying = []; this.loot = []; for (const L of Object.values(this.lots)) { for (let i = 0; i < L.n; i++) L.off(i); L.mesh.visible = false; } }

  /* ---------- what happens to them ---------- */
  shot(b, p, d) {
    if (!b.up) return; const { G } = this, h = (p.y - b.n.pos.y) / b.k, fy = Math.sin(b.n.yaw) * d.x + Math.cos(b.n.yaw) * d.z;
    if (b.shield && fy < -.3 && h < 1.42 && h > .2) { b.clang = (b.clang || 0) + 1; G.part('spark', p.x, p.y, p.z, .3, -d.x * 3, 2, -d.z * 3); return; }
    const head = h > 1.37 && b.st !== 'scoot', far = A.copy(p).sub(G.camera.position).length(); let k = HIT(G, far) * (head ? HEAD : 1); if (b.K.boss) { k *= .1; b.ping = (b.ping || 0) + 1; }
    b.hurt += k; if (head) b.head = true; b.dir.copy(d); b.at.copy(p); b.how = 'shot';
  }
  // the bottles on his back
  tanked(b, p, d) { if (!b.up || b.gas <= 0) return; b.gas -= HIT(this.G, p.distanceTo(this.G.camera.position)); b.dir.copy(d); this.G.part('spark', p.x, p.y, p.z, .4, -d.x * 4, 2.5, -d.z * 4); if (b.gas <= 0) this.burst(b); else if (!b.leak) { b.leak = true; this.on.say?.('leak', b); } }
  // it's all gone up
  burst(b) { const { G } = this, p = b.n.pos; b.gas = 0; G.boom(p.x, p.y + .9, p.z, 7); this.blaze?.spill(p.x, p.z, 3.4, 9); this.bang(p.x, p.z, 7, b); b.life = 0; this.die(b, b.dir.x, b.dir.z, { how: 'boom' }); }
  // Somebody near something that's blown up
  bang(x, z, r, but) { for (const b of this.list) { if (!b.up || b === but) continue; const dx = b.n.pos.x - x, dz = b.n.pos.z - z, d = Math.hypot(dx, dz) || .1; if (d > r) continue; const k = 1 - d / r; b.dir.set(dx / d, .3, dz / d); if (b.K.boss) { b.hurt += 40 * k; continue; } if (k > .45) { b.life = 0; this.die(b, dx / d, dz / d, { how: 'boom', k: 1 + k * 1.6 }); } else { b.hurt += 70 * k; b.how = 'boom'; this.light(b); } } }
  // hit with a fist, or caught in something burning (30 a second)
  belted(b, dmg, hard) { if (!b.up || this.hold) return; const me = this.G.me, dx = b.n.pos.x - me.x, dz = b.n.pos.z - me.z, l = Math.hypot(dx, dz) || 1; b.dir.set(dx / l, .1, dz / l); b.at.copy(b.n.pos).setY(b.n.pos.y + 1.2 * b.k); b.hurt += dmg * (hard ? 2.4 : 1.6); b.how = 'hit'; }
  // he's on fire
  light(b) { if (!b.up || b.st === 'burn' || b.K.boss) return; b.st = 'burn'; b.t = 0; b.left = rnd(2.6, 4); b.duck = false; b.n.sy.low = 0; this.let(b); if (b.shield) this.lose(b); this.G.sySfx('scream_' + (1 + Math.floor(Math.random() * 4)), b.n.pos, .9, rnd(.92, 1.12)); this.on.say?.('burning', b); }
  lose(b) { const m = b.shield; b.shield = null; if (!m) return; const p = b.n.pos, G = this.G; m.removeFromParent(); G.scene.add(m); m.position.set(p.x + Math.sin(b.n.yaw) * .7, G.h(p.x, p.z) + .05, p.z + Math.cos(b.n.yaw) * .7); m.rotation.set(-PI / 2, 0, rnd(-1, 1)); G.sySfx('clang', p, .7, .9); }
  arm(b, id) { b.gun.id = id; this.G.gunOn(b.key, id); }
  // he's let go of it, and it's anybody's
  let(b) { const p = b.n.pos, a = b.n.yaw - .9; if (b.gun.id && LEFT[b.K.gun] && !b.gave) { b.gave = true; this.lay(b.K.gun, p.x + Math.sin(a) * .7, p.z + Math.cos(a) * .7, 1, LEFT[b.K.gun]); } this.arm(b, null); }
  die(b, dx, dz, { head = false, how = 'shot', k = 1 } = {}) {
    if (!b.up) return; const { G } = this, n = b.n, p = n.pos; b.up = false; b.st = 'dead'; b.roar?.stop(); b.gone = this.t; this.dead++; if (head) this.heads++; n.sy.low = 0; b.duck = false; this.let(b); if (b.shield) this.lose(b); const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    if (how === 'boom') G.fling(b.key, [p.x + dx * 6 * k, p.z + dz * 6 * k], 2 + k * 1.6, { smoke: 2.2 }); else G.drop(b.key, dx * k, dz * k, k); n.ko = true;
    if (how !== 'burn') { A.set(p.x, p.y + (head ? 1.55 : 1.05) * b.k, p.z); G.blood(A, B.set(dx, head ? .9 : .35, dz), head ? 34 : 20); G.splat(p.x + dx * 1.6, p.z + dz * 1.6, head ? 1.1 : .8); G.splat(p.x + dx * rnd(2, 3), p.z + dz * rnd(2, 3), .4); }
    if (b.K.gun && !b.K.boss || b.loot) this.leave(p.x + dx * 1.3, p.z + dz * 1.3, b); if (how === 'shot' || how === 'hit') { G.got(head ? 'head' : 'kill'); if (!head) G.sySfx('ugh', p, how === 'hit' ? .6 : .95, rnd(.88, 1.12), 24); } this.on.dead?.(b, head, how);
  }

  /* ---------- what's left lying about: their guns, something to put in yours, and something to eat ---------- */
  // on top of his gun, if he had one: a pie if you're in a bad way, and a box of whatever you're firing if you're getting through it
  leave(x, z, b) { const G = this.G, W = G.guns[G.armed?.gun], got = k => this.loot.some(q => q.i === k), low = W && G.ammo < W.mag * 2 && !got('ammo'), pie = b.loot === 'pie' || G.F.hp < 62 && !got('pie'); if (pie && (!low || Math.random() < .5)) this.lay('pie', x, z); else if (low || !LEFT[b.K.gun] || b.loot) this.lay('ammo', x, z); }
  lay(kind, x, z, up = 0, n = 0) {
    const { G } = this, L = this.lots[kind] ||= new Lots(kind === 'ammo' ? AMMO().geometry() : kind === 'pie' ? PIE().geometry() : GUN(G, kind), 5, LEFT[kind] ? this.shine : this.paint), used = this.loot.filter(q => q.i === kind); if (!L.mesh.parent) G.prop(L.mesh); L.mesh.visible = true; if (used.length >= L.n) { const o = used[0]; L.off(o.j); this.loot.splice(this.loot.indexOf(o), 1); }
    const p = this.about.out({ x, z }, .6); let j = 0; while (this.loot.some(q => q.i === kind && q.j === j)) j++; this.blaze?.fire.trod(p.x, p.z, 1.6); this.loot.push({ i: kind, j, n, x: p.x, z: p.z, y: G.h(p.x, p.z), t: 0, up, v: 0, gun: !!LEFT[kind] });      // (it goes down flat in the wheat, so you can see it)
  }
  // you're as good as out, and there's none lying about: somebody chucks you a couple of boxes
  dry(dt) {
    const { G } = this, me = G.me; if (!G.armed || this.hold || G.rounds > 3 || this.loot.some(q => q.i !== 'pie' && Math.hypot(q.x - me.x, q.z - me.z) < 30)) { this.out0 = Math.min(0, (this.out0 || 0) + dt); return; } if ((this.out0 = (this.out0 || 0) + dt) < 1.6) return; this.out0 = -8; let n = 0;
    for (const a of [.45, -.45, .9, -.9, 1.5, -1.5, 2.3, 3.1]) { const x = me.x + Math.sin(G.F.yaw + a) * 4.4, z = me.z + Math.cos(G.F.yaw + a) * 4.4; if (this.bad(x, z)) continue; this.lay('ammo', x, z, 6 + n * 2); if (++n > 1) break; } if (n) { G.sfx('g_throw', me, .7, .9, 12); this.on.chuck?.(); }
  }
  pick(dt) {
    const G = this.G, me = G.me; this.shine.emissiveIntensity = .42 + .3 * Math.sin(this.t * 5); for (const q of [...this.loot]) {      // (they come and go a bit, so you can find them in the dark)
      const L = this.lots[q.i]; q.t += dt; if (q.up > 0) { q.v += 15 * dt; if ((q.up -= q.v * dt) <= 0) { q.up = 0; G.sfx(q.gun ? 'g_reload' : 'thud', A.set(q.x, q.y, q.z), q.gun ? .35 : .5, q.gun ? .75 : 1.7, 8); G.dust(q.x, q.y + .1, q.z, 5, .5); } }
      if (q.gun) L.put(q.j, q.x, q.y + Math.max(q.up, .5) + Math.sin(this.t * 3 + q.j) * .05, q.z, this.t * 1.4 + q.j, 1.75, 0, .5); else L.put(q.j, q.x, q.y + q.up + .12 + Math.sin(this.t * 3 + q.j) * .05, q.z, this.t * 1.4 + q.j); if (this.blaze && (q.x - me.x) ** 2 + (q.z - me.z) ** 2 < 1600) this.blaze.spot(q.x, q.y + (q.gun ? .5 : .3), q.z, q.gun ? 1.9 : 1.5, .36, q.gun ? [.4, .8, 1] : q.i === 'pie' ? [1, .75, .35] : [1, .45, .25]);
      if (Math.hypot(q.x - me.x, q.z - me.z) > 1.8 || G.fell || q.up > .9) continue; L.off(q.j); this.loot.splice(this.loot.indexOf(q), 1); if (!this.loot.some(o => o.i === q.i)) L.mesh.visible = false; let fresh = false;
      if (q.i === 'pie') { G.heal(45); G.toast(any(['Somebody’s dinner. Yours now.', 'Still warm. The pie.']), 1.6); G.sySfx('slurp', me, .7, 1.2); } else if (q.i === 'ammo') { const g = G.armed?.gun; G.take(BOX[g] || 10); G.toast(`${G.guns[g].label} +${BOX[g] || 10}`, 1.3); G.sfx('g_reload', me, .6, 1.5, 6); }
      // one you haven't got yet goes straight in your hands, unless they're busy
      else { const name = G.guns[q.i].label; fresh = G.grab(q.i, q.n); G.sfx('g_reload', me, .7, 1.2, 6); G.toast(fresh ? name : `${name} +${q.n}`, 1.4); if (fresh && !G.WPN.fire && !G.reloading) G.draw(q.i); } this.on.got?.(q.i, fresh);
    }
  }

  /* ---------- getting about ---------- */
  // is that somewhere they'd rather not be? (in the fire, in a bin, or in the way of the bloke with the flamethrower)
  bad(x, z, b) { if (this.about.in(x, z, .45)) return true; if (this.wall?.(x, z)) return true; return !b?.K.boss && !!this.blaze?.near(x, z, 1); }
  // that way, round whatever's parked in it, and round anything that's on fire. Says how far there is to go
  toward(b, x, z, sp, dt, turn = 9) {
    const n = b.n, dx = x - n.pos.x, dz = z - n.pos.z, d = Math.hypot(dx, dz); if (d < .35) { this.G.still(n, dt); return d; }
    const [wx, wz] = this.about.next(b, n.pos.x, n.pos.z, x, z, this.t), h = Math.atan2(wx - n.pos.x, wz - n.pos.z); if ((b.look = (b.look || 0) - dt) <= 0) { b.look = .12; b.veer = 0; const L = Math.min(2.4, Math.hypot(wx - n.pos.x, wz - n.pos.z)), s = b.veerS || b.side; for (const a of [0, .55, -.55, 1.1, -1.1, 1.7, -1.7, 2.4]) { const q = h + a * s; if (!this.bad(n.pos.x + Math.sin(q) * L, n.pos.z + Math.cos(q) * L, b) && !this.bad(n.pos.x + Math.sin(q) * L * .5, n.pos.z + Math.cos(q) * L * .5, b)) { b.veer = a * s; if (a) b.veerS = Math.sign(a * s) || 1; break; } } }
    this.G.tread(n, h + (b.veer || 0), Math.min(sp, .8 + d * 2.6), dt, turn); this.out(b); return d;
  }
  out(b) { this.about.out(b.n.pos); }
  // there, or as near as you can stand to it
  free(x, z) { const q = this.about.out({ x, z }, .7); return [q.x, q.z]; }
  turn(b, a, rate, dt) { const n = b.n, d = wrap(a - n.yaw); n.yaw += clamp(d, -rate * dt, rate * dt); return Math.abs(d); }

  // Behind which one? Not too close to you, not too far, not somebody else's, and not on the other side of you
  cover(b) {
    const { G, about: O } = this, me = G.me, p = b.n.pos, near = Math.max(8, (b.K.near || 16) - (b.push || 0)), mates = this.list.filter(q => q !== b && q.up && q.spot && q.st !== 'scoot'); let best = null, low = 1e9; for (const H of O.holes) {
      if (mates.some(q => q.spot === H) || !O.good(H, me)) continue; O.place(H, me, false, 1, E); const hx = E.x, hz = E.z, x = hx - me.x, z = hz - me.z, d = Math.hypot(x, z); if (d < 7 || d > 46 || this.blaze?.near(hx, hz, 1.6) || this.wall?.(hx, hz) || mates.some(q => q.spot.M === H.M && !H.M.r && Math.hypot(q.spot.hide[0] - hx, q.spot.hide[1] - hz) < 1.5)) continue;
      const go = Math.hypot(hx - p.x, hz - p.z), my = Math.hypot(p.x - me.x, p.z - me.z) || 1, past = Math.max(0, ((p.x - me.x) / my * x + (p.z - me.z) / my * z) / d * -1 + .1), s = go + Math.abs(d - near) * .9 + past * 60 + (H === b.was ? 9 : 0) + Math.random() * 5; if (s < low) { low = s; best = H; }
    } if (b.spot) b.was = b.spot; b.spot = best; b.bare = 0; return best;
  }
  // where he stands so it's between you and him, and where he steps out to
  behind(H, out, side, v) { return this.about.place(H, this.G.me, out, side, v); }
  muzzle(b, v) { const n = b.n; if (n.P.gun) { n.P.gun.getWorldPosition(v); v.x += Math.sin(n.yaw) * .42; v.z += Math.cos(n.yaw) * .42; return v; } return v.set(n.pos.x, n.pos.y + 1.3 * b.k, n.pos.z); }
  chest(v) { const G = this.G, p = G.me; return v.set(p.x, p.y + (G.fell || G.dodging ? .5 : 1.12), p.z); }
  sees(b) { if (b.sawT > this.t) return b.saw; b.sawT = this.t + .16 + Math.random() * .08; A.set(b.n.pos.x, b.n.pos.y + 1.4 * b.k, b.n.pos.z); return b.saw = this.G.los(A, this.chest(B)); }

  /* ---------- having a go at you ---------- */
  fire(b) {
    const { G, G: { F } } = this, K = b.K, from = this.muzzle(b, C), to = this.chest(D), d = from.distanceTo(to), v = F.speedH || 0, wild = b.n1 === 0; b.n1++;
    // the first one never gets you, unless he's right on top of you. After that it's how far off you are, whether you're moving, and how long it is since you did
    let p = clamp(.68 - d * .016, .06, .56) * (1 - .5 * Math.min(1, v / 5.5)) * (wild ? d < 9 ? .6 : 0 : 1) * this.easy * (K.sneak && d < 9 ? 1.35 : 1) * (1 + .8 * clamp(((this.sat || 0) - 2.5) / 4, 0, 1)); if (G.dodging || G.fell || G.skipped()) p = 0; if (p && this.about.list.some(M => M.tall < 1.45 && gap(M, to.x, to.z) < 2.6 && across(M, from.x, from.z, to.x, to.z))) p *= .45;      // (something low in front of you's half of you he can't get at)
    const dir = A.copy(to).sub(from).normalize(), wall = G.cast(from, dir, d); if (wall) { to.copy(wall.point); p = 0; G.dust(to.x, to.y, to.z, 3, .35); } const hit = Math.random() < p, n = K.gun === 'shotgun' ? 4 : K.gun === 'sawn' ? 5 : 1;
    if (!hit && !wall) { const w = .35 + d * .03; to.addScaledVector(dir, 6 + Math.random() * 14); to.x += rnd(-w, w) + Math.cos(b.n.yaw) * any([-.7, .7]); to.y += rnd(-.2, .8); to.z += rnd(-w, w) - Math.sin(b.n.yaw) * any([-.7, .7]); if (d < 24 && Math.random() < .3) G.sfx('g_ric', G.me, .22, rnd(.9, 1.3), 8); }
    for (let i = 0; i < n; i++) { const e = i ? B.copy(to).add(E.set(rnd(-.5, .5), rnd(-.3, .3), rnd(-.5, .5))) : to; if (i) G.tracer(from, e); else if (K.gun === 'nailer') { G.tracer(from, e); G.sfx(K.snd, from, clamp(1.15 - d * .012, .5, 1), rnd(.94, 1.06), 26); } else G.shoot(from, e, K.snd, clamp(1.05 - d * .012, .45, 1)); } b.kick = 1; this.shots++; this.last = this.t; if (hit) { G.cop(K.dmg * (K.sneak ? clamp(1.25 - d / 24, .4, 1) : 1), dir.x, dir.z); this.on.hit?.(b); }
  }
  // a petrol bomb, from his hand to where you were when he let go of it
  lob(b) { const { G } = this, m = G.gun('molotov'); G.scene.add(m); const from = C.set(b.n.pos.x, b.n.pos.y + 1.75 * b.k, b.n.pos.z).clone(), me = G.me, d = Math.hypot(me.x - from.x, me.z - from.z), T = clamp(d / 13, .7, 1.6), v = new THREE.Vector3((me.x + rnd(-.8, .8) - from.x) / T, 0, (me.z + rnd(-.8, .8) - from.z) / T); v.y = (me.y + .1 - from.y) / T + 4.9 * T; m.position.copy(from); this.flying.push({ m, v, t: 0 }); G.sfx('g_throw', from, .8, 1, 10); b.mag--; }
  air(dt) {
    const { G } = this; for (const f of [...this.flying]) {
      const p = f.m.position; f.t += dt; f.v.y -= 9.8 * dt; const st = f.v.length() * dt, hit = f.t > .15 && G.cast(p, A.copy(f.v).normalize(), st + .1); p.addScaledVector(f.v, dt); f.m.rotation.x += 9 * dt; f.m.rotation.z += 5 * dt; this.blaze?.flame(p.x, p.y - .05, p.z, .34, .5, 1, 4, .3); if (!hit && p.y > G.h(p.x, p.z) + .08 && f.t < 5) continue;
      this.flying.splice(this.flying.indexOf(f), 1); f.m.removeFromParent(); G.sfx('g_glass', p, 1, 1, 14); const x = p.x, z = p.z; this.blaze?.spill(x, z, 2.3, 7); this.blaze?.fire.light(x, z, 2); for (const b of this.list) if (b.up && Math.hypot(b.n.pos.x - x, b.n.pos.z - z) < 1.9) this.light(b);
    }
  }

  /* ---------- what each of them's up to ---------- */
  step(dt) {
    this.t += dt; this.air(dt); this.dry(dt); this.pick(dt); const { G } = this; this.sat = (G.F.speedH || 0) > 1.3 || G.dodging || G.fell ? Math.max(0, (this.sat || 0) - dt * 3) : Math.min(7, (this.sat || 0) + dt);      // (how long you've been standing there)
    for (const b of this.list) {
      if (!b.up) { if (b.warm > 0 && (b.warm -= dt) > 0 && Math.random() < dt * 5) this.blaze?.smoke(b.n.pos.x, b.n.pos.y + .3, b.n.pos.z, .7, 2.4, { glow: 0 }); continue; } const n = b.n, p = n.pos;
      // what's just hit him, all at once: a shotgun's nine goes in one
      if (b.clang) { G.sySfx('clang', p, .8, rnd(1.1, 1.3)); b.clang = 0; b.rock = .3; } if (b.ping) { if (!(b.pinged > this.t)) { b.pinged = this.t + 5; this.on.say?.('armour', b); } G.sySfx('clang', p, .5, rnd(1.5, 1.8)); b.ping = 0; }
      if (b.hurt > 0) {
        const h = b.hurt, d = b.dir; b.life -= h; b.hurt = 0; const head = b.head; b.head = false; if (b.how !== 'boom' && !b.K.boss) { G.blood(b.at, d, Math.min(26, 6 + h * .3)); if (Math.random() < .6) G.splat(p.x + d.x * rnd(.6, 1.8), p.z + d.z * rnd(.6, 1.8), rnd(.25, .5)); } b.alert = true; this.on.hurt?.(b); if (b.how === 'shot') G.got('hit'); if (b.life > 0 && !b.K.boss && Math.random() < .5) G.sySfx('ugh', p, .6, rnd(.95, 1.18), 20);
        if (b.life <= 0) { const badly = !head && b.st !== 'scoot' && b.st !== 'burn' && !b.K.boss && b.how === 'shot' && b.life > -34 && Math.random() < (b.K.sign ? 0 : .42) && this.list.filter(q => q.up && q.st === 'scoot').length < 2; if (badly) this.scoot(b); else this.die(b, d.x, d.z, { head, how: b.how === 'hit' ? 'hit' : 'shot', k: clamp(.7 + h / 60, .8, 2.2) }); continue; }
        if (!b.K.boss && b.st !== 'scoot' && b.st !== 'burn' && (h > 14 || b.how === 'hit')) { n.st = 'stag'; n.t = 0; n.vel.set(d.x * 2.6, 0, d.z * 2.6); if (b.st === 'aim' || b.st === 'fire') b.st = 'back'; b.t = 0; }
      }
      if (b.st !== 'burn' && !b.K.boss && !b.torch?.up && this.blaze && (b.hotT = (b.hotT || 0) - dt) <= 0) { b.hotT = .2; if (this.blaze.near(p.x, p.z, .55)) { b.scorch = (b.scorch || 0) + .2; if (b.scorch > .5) this.light(b); } else b.scorch = 0; }
    }
  }
  scoot(b) { b.st = 'scoot'; b.t = 0; b.life = 14; b.left = rnd(6, 9); b.duck = false; this.let(b); b.spot = null; this.on.say?.('crawl', b); }
  think(b, dt) {
    const { G } = this, n = b.n, p = n.pos, K = b.K; b.t += dt; b.cd -= dt; b.kick = Math.max(0, (b.kick || 0) - dt * 7); b.rock = Math.max(0, (b.rock || 0) - dt); if (!b.up) return; if (this.hold || G.S0.scene || G.S0.end) { G.still(n, dt); b.low += (1 - b.low) * Math.min(1, dt * 6); return; }
    const me = G.me, dx = me.x - p.x, dz = me.z - p.z, d = Math.hypot(dx, dz) || .01, to = Math.atan2(dx, dz), S = b.st; let up = 0;
    if (this.truce && !['burn', 'scoot', 'flee'].includes(S)) { b.duck = false; if (S === 'aim' || S === 'fire' || S === 'throw' || S === 'peek') { b.st = b.spot ? 'back' : 'go'; b.gun.u = 0; } G.still(n, dt); this.turn(b, to, 3, dt); b.low += (1 - b.low) * Math.min(1, dt * 6); b.cd = Math.max(b.cd, .8); return; }
    if (S === 'burn') { b.wob += dt * rnd(-9, 9); G.tread(n, n.yaw + Math.sin(b.t * 5 + b.ph) * 1.4 + b.wob * .1, 5, dt, 8); this.out(b); this.blaze?.flame(p.x, p.y + .15, p.z, 1.15, 2.1 * b.k, 1, b.ph, .55); this.blaze?.flame(p.x, p.y + .7, p.z, .8, 1.5 * b.k, 1, b.ph + 2); if ((b.drip = (b.drip || 0) - dt) <= 0) { b.drip = .35; this.blaze?.fire.light(p.x, p.z, .7); this.blaze?.smoke(p.x, p.y + 1.6, p.z, .9, 2); } if (b.t > b.left) { b.warm = 9; this.die(b, Math.sin(n.yaw), Math.cos(n.yaw), { how: 'burn', k: .7 }); } return; }
    if (S === 'scoot') { n.sy.low = .8; this.turn(b, to, 2.2, dt); const w = Math.max(0, Math.sin(b.t * 5.4)), q = n.yaw + PI; p.x += Math.sin(q) * w * 1.05 * dt; p.z += Math.cos(q) * w * 1.05 * dt; n.sp = 0; G.still(n, dt); this.out(b); if ((b.drip = (b.drip || 0) - dt) <= 0) { b.drip = .55; G.splat(p.x + rnd(-.15, .15), p.z + rnd(-.15, .15), rnd(.28, .5)); } if (b.t > b.left) { this.die(b, 0, 0, { how: 'bled', k: .1 }); } return; }
    if (S === 'flee') { this.toward(b, b.to[0], b.to[1], 5.4, dt); if (d > 62 || G.hidden(p.x, p.z, 60) && d > 40) { b.up = false; b.gone = this.t - 20; b.ran = true; this.dead++; this.arm(b, null); n.sy.out = false; this.on.dead?.(b, false, 'ran'); } return; }
    if (K.boss) return this.grounds(b, dt, d, to); if (b.mind) { if (b.mind(b, dt, d, to) !== false) return; }
    if (K.sign) up = this.signs(b, dt, d, to); else if (K.gun === 'molotov') up = this.bombs(b, dt, d, to); else up = this.guns(b, dt, d, to);
    // the gun comes up when he means it, and down when he runs
    b.low += ((up ? 0 : 1) - b.low) * Math.min(1, dt * (up ? 7 : 5)); b.rel += (clamp(wrap(to - n.yaw), -1.4, 1.4) - b.rel) * Math.min(1, dt * 12); const m = B.set(me.x, me.y + 1.1, me.z); b.pit += (clamp(-Math.atan2(m.y - p.y - 1.32 * b.k, d), -.5, .5) - b.pit) * Math.min(1, dt * 12);
  }
  // Behind something, out for a look, and back again. Or round the side of you through the wheat, if he's one of those
  guns(b, dt, d, to) {
    const { G } = this, K = b.K, n = b.n, p = n.pos, me = G.me, can = this.busy < this.most && this.t - this.last > .25; let up = 0;
    switch (b.st) {
      case 'go': {
        if (K.sneak) { if (!b.to || (b.hm = (b.hm || 0) - dt) <= 0) { b.hm = .7; const a = Math.atan2(p.x - me.x, p.z - me.z), f = G.F.yaw, ahead = Math.abs(wrap(a - f)) < 1.1, w = a + b.side * (ahead ? .75 : .15), r = Math.max(7.5, d > 24 ? 17 : 8.5); b.to = this.free(me.x + Math.sin(w) * r, me.z + Math.cos(w) * r); } const l = this.toward(b, b.to[0], b.to[1], d < 26 ? K.run * .8 : K.run * 1.12, dt); b.duck = d < 26; if (d < 11.5 && this.sees(b) && can || l < .6) { b.st = 'aim'; b.t = 0; b.duck = false; this.on.say?.('found', b); } if (b.t > 22) b.t = 0; break; }
        if (!b.spot && !this.cover(b)) { const l = this.toward(b, ...this.free(me.x - Math.sin(to + b.side * .5) * (K.near + 2), me.z - Math.cos(to + b.side * .5) * (K.near + 2)), K.run, dt); if (d < K.near + 7 && can && this.sees(b) && b.cd <= 0) { b.st = 'aim'; b.t = 0; } else if (l < .6) G.still(n, dt); break; }
        const h = this.behind(b.spot, false, 0, D), l = this.toward(b, h.x, h.z, K.run * (d > 40 ? 1.2 : 1), dt); if (l < .7) { b.st = 'hide'; b.t = 0; b.cd = rnd(.3, 1.5); b.rounds = 1 + Math.floor(Math.random() * 3); }
        // caught out in the open: a few on the run
        else if (d < 26 && b.cd < -1.2 && can && this.sees(b)) { b.st = 'aim'; b.t = .25; } break; }
      case 'hide': {
        const h = this.behind(b.spot, false, 0, D), l = Math.hypot(h.x - p.x, h.z - p.z); if (l > .4) this.toward(b, h.x, h.z, 2.6, dt); else { G.still(n, dt); this.turn(b, to, 5, dt); b.duck = true; } b.bare = this.about.good(b.spot, me) ? 0 : (b.bare || 0) + dt; if (this.blaze?.near(p.x, p.z, 2.2) || d < 4.2 || b.bare > .35) {      // (you've come round the side of it)
          b.duck = false; b.spot = null; b.st = 'go'; b.t = 0; b.cd = 0; break; }
        if (b.cd <= 0 && can) { b.duck = false; b.t = 0; if (b.spot.over) { b.st = 'aim'; break; } b.st = 'peek'; if (!b.spot.M.r) break; const s = wrap(G.F.yaw - Math.atan2(b.spot.M.pos.x - me.x, b.spot.M.pos.z - me.z)); b.side = Math.abs(s) > .12 && Math.random() < .7 ? Math.sign(s) : Math.random() < .5 ? 1 : -1; const h = this.behind(b.spot, true, b.side, D); if (this.bad(h.x, h.z, b)) b.side *= -1; } break; }
      case 'peek': { up = 1; const h = this.behind(b.spot, true, b.side, D), l = this.toward(b, h.x, h.z, 2.9, dt, 12); if (l < .5 || b.t > 1.4) { b.st = 'aim'; b.t = 0; } break; }
      case 'aim': { up = 1; b.duck = false; G.still(n, dt); this.turn(b, to, 7, dt); if (!this.sees(b)) { if (b.t > 1.3) { b.st = 'go'; b.t = 0; b.cd = rnd(.2, .8); if (b.spot) { b.was = b.spot; b.spot = null; b.push = Math.min(10, (b.push || 0) + 4); } } break; } if (b.t > K.aim) { b.st = 'fire'; b.t = 0; b.n1 = 0; b.left = Math.floor(rnd(K.burst[0], K.burst[1] + .99)); b.next = 0; } break; }
      case 'fire': { up = 1; G.still(n, dt); this.turn(b, to, 4.5, dt); if (b.next > 0) { b.next -= dt; break; } if (b.left-- > 0) { this.fire(b); b.next = K.gap * rnd(.85, 1.25); } else { b.st = b.spot ? 'back' : 'go'; b.t = 0; b.cd = rnd(1.1, 2.6); b.to = null; if (K.sneak) { b.side = -b.side; b.st = 'step'; } } break; }
      // two steps off to the side before the next one
      case 'step': { const a = to + b.side * 1.5; this.toward(b, p.x + Math.sin(a) * 3, p.z + Math.cos(a) * 3, K.run, dt); if (b.t > 1.1) { b.st = 'go'; b.t = 0; } break; }
      case 'back': { if (!b.spot) { b.st = 'go'; break; } const h = this.behind(b.spot, false, 0, D), l = this.toward(b, h.x, h.z, 3.6, dt); if (l < .5 || b.t > 2) { b.t = 0; if (--b.rounds <= 0) { b.st = 'go'; b.spot = null; b.cd = 0; } else { b.st = 'hide'; b.cd = rnd(.9, 2.4); if (Math.random() < .25) this.on.say?.('reload', b); } } break; }
      default: b.st = 'go';
    } return up;
  }
  bombs(b, dt, d, to) {
    const { G } = this, n = b.n, me = G.me, K = b.K; if (b.st === 'throw') { G.still(n, dt); this.turn(b, to, 6, dt); b.gun.u = clamp(b.t / 1.25, 0, 1); n.P.haR.getWorldPosition(A); this.blaze?.flame(A.x, A.y + .1, A.z, .3, .45, 1, b.ph, .32); if (b.t > .82 && !b.let) { b.let = true; if (n.P.gun) n.P.gun.visible = false; this.lob(b); } if (b.t > 1.3) { b.st = 'go'; b.t = 0; b.cd = rnd(3.2, 5.5); b.gun.u = 0; b.let = false; if (n.P.gun) n.P.gun.visible = true; b.side = -b.side; } return 1; }
    const far = d > K.near + 5, close = d < K.near - 7, see = this.sees(b); if (far || close || b.cd > 0) { const a = to + PI + b.side * .5, r = K.near; this.toward(b, ...this.free(me.x + Math.sin(a) * r, me.z + Math.cos(a) * r), far ? K.run : K.run * .7, dt); } else if (!see) this.toward(b, me.x, me.z, K.run * .8, dt); else { G.still(n, dt); this.turn(b, to, 6, dt); }
    if (b.st !== 'throw' && !far && b.cd <= 0 && see && !(this.lobbed > this.t)) { this.lobbed = this.t + 2.4; b.st = 'throw'; b.t = 0; b.let = false; this.on.say?.('bomb', b); } else b.st = 'go'; return 0;
  }
  signs(b, dt, d, to) {
    const { G } = this, K = b.K, n = b.n, me = G.me; if (b.st === 'fire') { this.turn(b, to, 1.6, dt); G.still(n, dt); if (b.next > 0) b.next -= dt; else if (b.left-- > 0) { this.fire(b); b.next = K.gap; } else { b.st = 'go'; b.cd = rnd(1.6, 2.8); b.t = 0; } return 1; }
    if (b.st === 'aim') { this.turn(b, to, 1.9, dt); G.still(n, dt); if (b.t > K.aim) { b.st = 'fire'; b.n1 = 0; b.left = 2 + (Math.random() < .5 ? 1 : 0); b.next = 0; } return 1; }
    // he comes straight at you, or as straight as he can, but he's slow on the turn: go round him
    if (d > K.near || !this.sees(b)) { const [x, z] = this.about.next(b, n.pos.x, n.pos.z, me.x, me.z, this.t), w = wrap(Math.atan2(x - n.pos.x, z - n.pos.z) - n.yaw); G.tread(n, n.yaw + clamp(w, -1, 1), K.run * clamp(1.3 - Math.abs(w), .1, 1), dt, 1.5); this.out(b); } else { G.still(n, dt); this.turn(b, to, 1.5, dt); if (d < 2 && b.cd < 0) { b.cd = 1.2; b.rock = .3; G.cop(9, Math.sin(to), Math.cos(to)); G.sySfx('clang', n.pos, .9, 1); } } if (b.cd <= 0 && d < 24 && this.busy < this.most + 1 && this.sees(b)) { b.st = 'aim'; b.t = 0; } return 0;
  }
  // The one with the flamethrower. He can't turn as fast as you can run, and the gas is on his back
  grounds(b, dt, d, to) {
    b.roar ||= this.G.hum('jet', 26); b.roar.at(b.n.pos, b.st === 'burst' ? 1.3 : 0); const { G, blaze } = this, n = b.n, p = n.pos, K = b.K, prey = b.after?.(), see = prey || this.sees(b), open = prey || see && this.about.clear(p.x, p.z, G.me.x, G.me.z, .5), W = open ? null : this.about.next(b, p.x, p.z, G.me.x, G.me.z, this.t), T = prey || (open || see && (b.st === 'burst' || b.cd < .4 && d < 9.5) ? to : Math.atan2(W[0] - p.x, W[1] - p.z)), off = this.turn(b, T, b.st === 'burst' ? .78 : b.mad ? 1.5 : 1.15, dt); let up = 1;
    if (b.st === 'burst') {
      G.still(n, dt); const sx = Math.sin(n.yaw + b.sweep), sz = Math.cos(n.yaw + b.sweep); n.P.gun?.getWorldPosition(C); if ((b.feel = (b.feel || 0) - dt) <= 0) { b.feel = .1; const far = h => G.cast(A.copy(C).setY(p.y + h), B.set(sx, 0, sz), 9)?.distance ?? 9; b.reach = far(1.4); b.over = far(1) < b.reach - .5; }      // (it stops at a bin, but it goes over the top of anything low)
      const R = Math.min(8.6 * Math.min(1, b.t * 2.2), Math.max(.6, b.reach - .5)); b.sweep = Math.sin(b.t * 2.3) * .26; for (let i = 0; i < 9; i++) { const u = ((b.t * 1.9 + i / 9) % 1), r = .7 + u * R; blaze.flame(C.x + sx * r, C.y + (b.over ? .2 - u * u * .6 : -.35 - u * u * .85), C.z + sz * r, .35 + u * 1.7, .5 + u * 1.9, 1 - u * .45, i * 1.7, i === 4 ? 1.3 : 0); }
      if ((b.lick = (b.lick || 0) - dt) <= 0) { b.lick = .1; const r = rnd(2, R); blaze.fire.light(p.x + sx * r, p.z + sz * r, 1.1); const me = G.me, a = Math.abs(wrap(Math.atan2(me.x - p.x, me.z - p.z) - n.yaw - b.sweep)); if (d < R + .4 && a < .24 + .5 / Math.max(1, d) && !G.dodging && this.sees(b)) { G.singe(2.8 * (this.easy > .9 ? 1 : .8) * (b.over ? .6 : 1)); this.on.hit?.(b); } for (const q of this.list) if (q !== b && q.up && Math.hypot(q.n.pos.x - p.x - sx * 4, q.n.pos.z - p.z - sz * 4) < 2) this.light(q); }
      if (b.t > b.left) { b.st = 'go'; b.t = 0; b.cd = rnd(1.5, 2.4); }
    } else { if (d > K.near || !open) { G.tread(n, n.yaw, K.run * (b.mad ? 1.35 : 1) * (open ? 1 : clamp(1.4 - off, .15, 1)), dt, 2); this.out(b); } else G.still(n, dt); if (b.cd <= 0 && off < .5 && see && (d < 9.5 || prey)) { b.st = 'burst'; b.t = 0; b.left = b.mad ? 3.4 : 2.7; b.sweep = 0; this.on.say?.('burst', b); } }
    if (b.leak && blaze) { b.tank.getWorldPosition(A); blaze.flame(A.x, A.y, A.z, .4, .9, 1, 8, .35); } b.low += (0 - b.low) * Math.min(1, dt * 6); b.rel += (0 - b.rel) * Math.min(1, dt * 8); b.pit = .08; return up;
  }

  /* ---------- how they hold themselves ---------- */
  pose(b, Q) {
    const n = b.n, S = b.st, t = b.t, w = Math.sin(this.t * 13 + b.ph); if (!b.up) return false;
    if (S === 'burn') { Object.assign(Q, { shLx: -2.5 + w * .5, shRx: -2.5 - w * .5, shLz: .4, shRz: -.4, elL: -.5, elR: -.6, torsoX: -.1, headX: -.3, headY: w * .3 }); return true; }
    if (S === 'scoot') { const c = Math.sin(t * 5.4); Object.assign(Q, { sat: 1, hipL: -.85 - c * .4, hipR: -.85 + c * .4, kneeL: 1.1 + c * .5, kneeR: 1.1 - c * .5, torsoX: .42, headX: .35, shLx: .75, shLz: .3, elL: -.9, shRx: -1.5 + c * .1, shRz: -.1, elR: -.35, gR: 'flat' }); return true; }
    if (b.act) { const v = b.act(Q, b); if (v !== undefined) return v; } if (S === 'flee') return false; if (!b.gun.id) return false;
    const g = b.gun; g.pit = b.pit - (b.kick || 0) * .16; g.rel = b.rel; g.low = b.low; this.G.gunPose(n.P, g, Q); if (b.shield) { b.shield.rotation.set((b.rock || 0) * -.5, 0, 0); b.shield.position.z = .5 - (b.rock || 0) * .25; }
    if (b.duck || b.shield) { const m = n.sp > .3; if (m) { Q.torsoX = (Q.torsoX || 0) + .42; Q.headX = (Q.headX || 0) - .3; } else Object.assign(Q, { hipL: -1.5, kneeL: 1.75, hipR: -.15, kneeR: 1.95, torsoX: (Q.torsoX || 0) + .12 }); } return true;
  }
}
