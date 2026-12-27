import * as T from 'three';
import { GLTFLoader, MeshoptDecoder } from './vendor/loaders.mjs';

// The monitor is mounted on the right armrest. Upload a new texture only
// when a visible readout changes, and only while a player is in the cab.
function monitor(body) {
  const panel = document.createElement('canvas');
  panel.width = 384;
  panel.height = 240;
  const ctx = panel.getContext('2d');
  const map = new T.CanvasTexture(panel);
  map.colorSpace = T.SRGBColorSpace;
  map.generateMipmaps = false;
  map.minFilter = T.LinearFilter;
  const screen = new T.Mesh(new T.PlaneGeometry(.275, .177), new T.MeshBasicMaterial({ map }));
  screen.name = '8R monitor';
  screen.position.set(-.465, 2.822, 1.166);
  screen.rotation.set(-.279, Math.PI - .541, 0, 'YXZ');
  screen.translateZ(.026);
  screen.userData.nodent = true;
  body.add(screen);

  let previous;
  return (speed, tool, tank) => {
    const kmh = Math.round(Math.abs(speed) * 3.6);
    const dir = kmh === 0 ? 'N' : speed < 0 ? 'R' : 'F';
    const key = [kmh, dir, tool?.D.id, tool?.lowered, tank].join('/');
    if (previous === key) return;
    previous = key;
    const text = (s, x, y, size, colour = '#f5f9f6', max = 350) => {
      ctx.fillStyle = colour;
      ctx.font = 'bold ' + size + 'px sans-serif';
      ctx.fillText(s, x, y, max);
    };
    ctx.fillStyle = '#122427';
    ctx.fillRect(0, 0, 384, 240);
    ctx.fillStyle = '#297248';
    ctx.fillRect(0, 0, 384, 47);
    text('8R 410', 15, 35, 34, '#ffde48');
    if (tank) text('BIG N', 276, 35, 30);
    text(kmh, 12, 139, 101);
    text('km/h', 146, 136, 32, '#ccdadc');
    text(dir, 303, 133, 75, '#ffde48');
    ctx.fillStyle = '#304447';
    ctx.fillRect(0, 154, 384, 86);
    text(tool ? tool.D.label.toUpperCase() : 'DRAWBAR', 15, 191, 35);
    text(!tool ? 'Free' : tool.lowered ? 'Lowered' : 'Raised', 15, 228, 30, '#abf2a7');
    map.needsUpdate = true;
  };
}

export function build8R(spec, fetchLater, env, radialTex, ready) {
  const root = new T.Group(), body = new T.Group(), weights = new T.Group();
  root.userData.ready = false;
  root.add(body);
  // Keep the mount alive so a tank received during loading hides the weights.
  body.add(weights);
  const wheels = [], steerPivots = [];
  function wheel(parent, x, rear) {
    const spin = new T.Group();
    spin.position.set(x, rear ? spec.rR : 0, 0);
    parent.add(spin);
    wheels.push({ spin, r: rear ? spec.rR : spec.rF, rear });
  }
  for (const side of [-1, 1]) {
    for (const x of [1.07, 1.78]) wheel(root, side * x, true);
  }
  for (const side of [-1, 1]) {
    const pivot = new T.Group();
    pivot.position.set(side * spec.trackF, spec.rF, spec.wb);
    root.add(pivot);
    steerPivots.push(pivot);
    for (const x of [0, side * .6]) wheel(pivot, x, false);
  }

  const base = new T.Mesh(new T.CylinderGeometry(.077, .091, .07, 14), new T.MeshStandardMaterial({color: 0x1e2223}));
  base.position.set(.68, 3.585, -.036);
  const dome = new T.Mesh(new T.SphereGeometry(.078, 14, 8, 0, 2 * Math.PI, 0, Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0xffa514 }));
  dome.position.y = .035;
  dome.scale.y = 1.32;
  const halo = new T.Sprite(new T.SpriteMaterial({ map: radialTex([255, 170, 40]), transparent: true,
    blending: T.AdditiveBlending, depthWrite: false, opacity: 0 }));
  halo.position.y = .091;
  halo.scale.setScalar(1.6);
  halo.raycast = () => {};
  base.add(dome, halo);
  body.add(base);
  const out = { root, body, weights, wheels, steerPivots, halo, dome, door: null,
    lamps: { offset: .438, height: 2.16, z: 4.48, pitch: -.138 },
    workLamps: { offset: .866, height: 3.45, z: 1.78, pitch: -.175 },
    exhaustTip: new T.Vector3(-.892, 3.484, 1.684) };
  // Match carMotion's direction changes. Holding reverse once the tractor
  // starts backing up releases the stop lamps.
  out.setBraking = (pedal, throttle, speed) => {
    out.braking = !!pedal || (throttle < -.02 && speed > .5) || (throttle > .02 && speed < -.5);
  };
  const url = '8r-410-v2.glb';
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  fetchLater(url).then(r => {
    if (!r.ok) throw new Error(r.status);
    return r.arrayBuffer();
  }).then(buf => loader.parseAsync(buf, '')).then(({scene}) => {
    scene.traverse(o => {
      if (!o.isMesh) return;
      const m = o.material;
      m.envMap = env;
      m.envMapIntensity = m.name === 'chrome' ? 1.1 : m.name === 'trim' ? .3 : .55;
      if (m.name === 'paint') m.userData.wet = 1;
      if (m.name === 'glass') m.depthWrite = false;
      if (m.name === 'headlamp' || m.name === 'taillamp') {
        m.emissive.setHex(m.name === 'headlamp' ? 0xfff6e4 : 0xff1908);
        m.emissiveIntensity = 0;
        o.userData.noWreck = true;
        out[m.name] = o; // Damage can replace the live material.
      }
    });
    const parts = Object.fromEntries(scene.children.map(part => [part.name, part]));
    out.door = parts.door;
    body.add(parts.body, parts.door, parts.steer);
    weights.add(parts.weights);
    // Mirror only the rim geometry. Tyre damage scales the parent spin group.
    function mount(part, parent, side) {
      const copy = part.clone();
      copy.scale.x = Math.sign(side);
      parent.add(copy);
    }
    for (const {spin, rear} of wheels) {
      mount(rear ? parts.rear : parts.front, spin, (rear ? spin : spin.parent).position.x);
    }
    for (const pivot of steerPivots) mount(parts.guard, pivot, pivot.position.x);
    const axis = new T.Vector3(0, .497, -.868).normalize();
    out.turnWheel = angle => parts.steer.quaternion.setFromAxisAngle(axis, angle * 14);
    out.updateDisplay = monitor(body);
    out.updateDisplay(0, null, false);
    ready(out);
    root.userData.ready = true;
  }).catch(e => console.warn(url, e));
  return out;
}
