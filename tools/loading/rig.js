// Machines: put one somewhere with you in it, then lean, lift and steer it (nothing runs between that and the picture)
window.RIG = (() => {
  const T = THREE, V = (...a) => new T.Vector3(...a);
  function drive(name, x, z, yaw, n = 40) { syCar(name, x, z, yaw); enterVehicle(name, true); for (let i = 0; i < n; i++) updateWorld(1/60, 1/60); }
  function put(name, x, z, yaw) { syCar(name, x, z, yaw); }
  // turn things about a point (yaw, pitch, roll) and shift them: everything in the list goes together
  function tip(objs, at, { yaw = 0, pitch = 0, roll = 0, h = 0 } = {}, off = [0, 0, 0]) { const inside = (a, b) => { for (let q = a.parent; q; q = q.parent) if (q === b) return true; return false; }; objs = objs.filter(o => !objs.some(b => b !== o && inside(o, b))); const q0 = new T.Quaternion().setFromAxisAngle(V(0, 1, 0), h), q = q0.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(pitch, yaw, roll, 'YXZ'))).multiply(q0.clone().invert()), p = V(...at); for (const o of objs) { const wp = o.getWorldPosition(V()), wq = o.getWorldQuaternion(new T.Quaternion()), par = o.parent; wp.sub(p).applyQuaternion(q).add(p).add(V(...off)); wq.premultiply(q); if (par) { par.worldToLocal(wp); wq.premultiply(par.getWorldQuaternion(new T.Quaternion()).invert()); } o.position.copy(wp); o.quaternion.copy(wq); o.updateMatrixWorld(true); } }
  function steer(name, a) { for (const p of VEH[name].model.steerPivots || []) { p.rotation.y = a; p.updateMatrixWorld(true); } }
  // everything else out of the picture
  function alone(...keep) { for (const n in VEH) if (!keep.includes(n) && VEH[n].model?.root) VEH[n].model.root.visible = false; }
  // no maker's name on it
  function plain(name) { VEH[name].model.root.traverse(m => { if (m.isMesh) for (const q of [].concat(m.material)) if (/decal|logo|sticker|label|text/i.test(q.name + m.name)) m.visible = false; }); }
  const root = n => VEH[n].model.root;
  return { drive, put, tip, steer, root, alone, plain };
})(); void 0
