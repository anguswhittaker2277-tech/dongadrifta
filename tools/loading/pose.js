// Putting people where the picture wants them. q: joints (see SY_POSE in index.html), y: how far the arms turn in at the shoulder [left, right]
window.ACTORS = (() => {
  const S = {}; const P = k => k === 'me' ? DAZZA : syWho(k).P, node = k => k === 'me' ? DAZZA.root : syWho(k).root;
  function put(k, x, z, yaw, q = {}, y = [0, 0], o = {}) { SY_POSE['st_' + k] = Q => { Object.assign(Q, q); if (q.bodyY) Q.bodyY = q.bodyY; return y; }; if (k === 'me') syMe(x, z, yaw, 'st_me'); else { const n = syPut(k, x, z, yaw, 'st_' + k); n.sy.look = null; } S[k] = { yaw, x, z, lift: o.lift || 0 }; }
  function settle(n = 50) { for (let i = 0; i < n; i++) { updateWorld(1/60, 1/60); for (const k in S) if (k !== 'me' && !syWho(k).veh) syWho(k).yaw = S[k].yaw; } }
  function at(k, bone = 'head') { const q = new THREE.Vector3(); node(k).updateMatrixWorld(true); P(k)[bone].getWorldPosition(q); return q.toArray(); }
  return { put, settle, at, P, node, S };
})();
// Tilly (after everybody's settled: she's moved about by the game until then). D: what she's doing (see tlPose)
window.TILLY = { put(x, z, yaw, D = {}) { const M = TL.M; if (M.root.parent !== scene) scene.attach(M.root); M.root.scale.setScalar(1); M.root.rotation.set(0, 0, 0); M.root.position.set(x, D.y ?? funH(x, z), z); const Z = {}; for (let i = 0; i < 3; i++) tlPose(M, { st: 'stand', sp: 0, ph: 0, yaw, snap: true, ...D }, .2, Z); M.root.visible = true; M.root.updateMatrixWorld(true); return M.root; }, off() { if (TL.M) TL.M.root.visible = false; } };
// a quick look, as the game draws it
window.PEEK = (o) => { const W = o.W || 640, H = o.H || 360, c = new THREE.PerspectiveCamera(o.fov || 40, W / H, .1, 2500); c.position.set(...o.eye); c.lookAt(...o.at); if (o.roll) c.rotateZ(o.roll); c.updateMatrixWorld(true); renderer.setPixelRatio(1); renderer.setSize(W, H, false); STU.pass(0); renderer.render(scene, c); return renderer.domElement.toDataURL('image/jpeg', .85).split(',')[1]; }; void 0
