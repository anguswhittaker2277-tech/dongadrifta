// Trailed cotton gear, in metres. The hitch eye is at x=z=0, +z faces the tractor.
// Each rigid assembly is a single draw call, including the fasteners and reflectors.
import * as T from 'three';
import { mergeGeometries } from './vendor/loaders.mjs';

const steel = 0x343c41, chrome = 0xc2c9cb, rubber = 0x202225, amber = 0xffb422;
const finish = new T.MeshPhongMaterial({ vertexColors: true, shininess: 22, specular: 0x383838 });
const half = Math.PI / 2;
function assembly(parent, x=0, y=0, z=0) {
  const parts = [];
  function add(g, colour, x,y,z, rx=0,ry=0,rz=0) {
    g.rotateX(rx).rotateZ(rz).rotateY(ry).translate(x,y,z);
    const c = new T.Color(colour), n = g.attributes.position.count, rgb = new Float32Array(n*3);
    for (let i=0; i<n; i++) c.toArray(rgb,3*i);
    g.setAttribute('color',new T.BufferAttribute(rgb,3));
    g.deleteAttribute('uv');
    parts.push(g.index ? g.toNonIndexed() : g);
  }
  return {
    add,
    box: (c,w,h,d,...at) => add(new T.BoxGeometry(w,h,d),c,...at),
    pin: (c,r,len,...at) => add(new T.CylinderGeometry(r,r,len,10),c,...at),
    beam(c,w,h,a,b) {
      const start = new T.Vector3(...a), end = new T.Vector3(...b);
      const dir = end.clone().sub(start), mid = start.lerp(end,.5);
      const g = new T.BoxGeometry(w,h,dir.length());
      g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),dir.normalize()));
      add(g,c,mid.x,mid.y,mid.z);
    },
    build() {
      const mesh = new T.Mesh(mergeGeometries(parts),finish);
      mesh.position.set(x,y,z);
      parent.add(mesh);
      return mesh;
    }
  };
}

function transportAxle(root) {
  const wheels = assembly(root,0,.43,-2.45);
  wheels.pin(steel,.085,1.65,0,0,0,0,0,half);
  for (const s of [-1,1]) {
    const x = s*.78;
    wheels.add(new T.LatheGeometry([[.21,-.14],[.35,-.16],[.41,-.1],[.41,.1],[.35,.16],[.21,.14]]
      .map(p=>new T.Vector2(...p)),20),rubber,x,0,0,0,0,half);
    wheels.pin(chrome,.225,.27,x,0,0,0,0,half);
    wheels.pin(steel,.095,.36,x,0,0,0,0,half);
    for (let i=0; i<16; i++) {
      const a = i*Math.PI/8;
      wheels.box(rubber,.26,.04,.065,x,.408*Math.cos(a),.408*Math.sin(a),a);
      if (i%2===0) wheels.pin(steel,.019,.3,x,.15*Math.cos(a),.15*Math.sin(a),0,0,half);
    }
  }
  return wheels.build();
}

// Four alternating legs on each 2 m frame. The chisel points run 350 mm below the surface.
function tines(b, paint) {
  for (let i=0; i<4; i++) {
    const x = -.75 + .5*i, z = i%2 ? -4.32 : -3.36;
    b.box(paint,.19,.35,.32,x,.84,z);
    b.pin(chrome,.055,.22,x,.8,z,0,0,half);
    b.beam(steel,.09,.18,[x,.76,z],[x,.22,z-.18]);
    b.beam(steel,.09,.18,[x,.24,z-.18],[x,-.28,z+.03]);
    b.box(chrome,.14,.09,.43,x,-.26,z+.14,.29);
    b.box(steel,.19,.06,.25,x,-.18,z+.04,.29);
    b.beam(paint,.115,.115,[x,1.02,z-.12],[x,1.31,z+.4]);
    b.pin(steel,.075,.53,x,1.18,z+.08,1.03);
  }
}

function crumbleRoller(frame) {
  const b = assembly(frame,0,.26,-5.15);
  for (const x of [-.87,0,.87]) b.pin(steel,.24,.045,x,0,0,0,0,half);
  b.pin(chrome,.052,1.97,0,0,0,0,0,half);
  for (let i=0; i<9; i++) {
    const a = 2*Math.PI*i/9;
    b.box(steel,1.82,.056,.065,0,.232*Math.cos(a),.232*Math.sin(a),a);
  }
  return b.build();
}

// Each pair of opposed discs throws inwards. The trailing hoods press six flat crowns at 1 m spacing.
function shapers(b, paint) {
  for (const x of [-.5,.5]) {
    for (const s of [-1,1]) {
      const z = -3.46+s*.18;
      b.beam(steel,.075,.12,[x+s*.32,.94,-3.36],[x+s*.4,.24,z]);
      b.add(new T.CylinderGeometry(.34,.29,.075,20),chrome,x+s*.405,.24,z,0,s*.46,half);
      b.pin(steel,.1,.17,x+s*.405,.24,z,0,s*.46,half);
      b.box(steel,.42,.045,1.02,x+s*.343,.085,-4.63,0,0,-s*.64);
      b.box(paint,.35,.04,.88,x+s*.335,.135,-4.63,0,0,-s*.64);
      b.box(chrome,.04,.13,1.02,x+s*.49,-.04,-4.63);
    }
    b.box(paint,.4,.085,1.04,x,.23,-4.63);
    b.box(chrome,.42,.04,.24,x,.254,-5.08);
    b.box(steel,.14,.66,.15,x,.6,-4.32);
    b.beam(paint,.09,.09,[x,.85,-4.3],[x,.28,-4.98]);
    b.pin(chrome,.05,.21,x,.79,-4.36,0,0,half);
  }
}

export function buildCottonTool(D) {
  const root = new T.Group(), body = new T.Group();
  const rip = D.id==='ripper', paint = D.color, wings = [], rollers = [];
  root.add(body);
  const axle = transportAxle(root);
  // Two telescoping rams share the wing hinges. Swivels remain pinned at
  // the central tower and the wing clevis throughout the lift.
  const rams = [];
  const tongue = assembly(root);
  tongue.add(new T.TorusGeometry(.087,.029,6,14),steel,0,0,0,half);
  tongue.box(steel,.18,.12,.47,0,0,-.34);
  for (const s of [-1,1]) {
    tongue.beam(paint,.15,.18,[0,0,-.38],[s*.63,0,-3.36]);
    const hose = new T.CatmullRomCurve3([[-.13,.1,-.1],[.03,.36,-.48],[.15,.18,-1.25],[.24,.13,-2.1],[.35,.18,-3.3]]
      .map(([x,y,z])=>new T.Vector3(s*x,y,z)));
    tongue.add(new T.TubeGeometry(hose,10,.02,5,false),rubber,0,0,0);
  }
  tongue.box(paint,.95,.16,.15,0,0,-2.44);
  const drawbar = tongue.build();
  const leg = assembly(root,0,0,-1.05);
  leg.box(steel,.095,.72,.095,0,.36,0);
  leg.box(steel,.32,.045,.24,0,.02,0);
  const stand = leg.build();
  const lift = assembly(root);
  for (const s of [-1,1]) {
    lift.pin(chrome,.046,.88,s*.5,.87,-2.45);
    lift.box(steel,.29,.14,.14,s*.62,.43,-2.45);
  }
  lift.build();
  for (const s of [0,-1,1]) {
    const frame = new T.Group();
    if (s) {
      const hinge = new T.Group();
      hinge.position.set(s,1.075,0);
      frame.position.set(s,-1.075,0);
      body.add(hinge); hinge.add(frame); wings.push({hinge,s});
    } else body.add(frame);
    const b = assembly(frame);
    for (const z of [-3.36,-4.32]) b.box(paint,1.99,.21,.21,0,.97,z);
    for (const side of [-1,1]) {
      const x = side*.926;
      b.box(paint,.13,.16,1.83,x,.97,-4.13);
      b.box(steel,.12,.145,.05,x,.96,-5.06);
      b.box(amber,.095,.1,.022,x,.96,-5.1);
      if (rip) b.beam(paint,.084,.12,[x,.97,-4.75],[x,.26,-5.15]);
      if (s===0) {
        for (const z of [-3.36,-4.32]) b.pin(steel,.075,.37,side,1.075,z,half);
        b.box(paint,.17,.24,1.18,side*.5,.96,-2.85);
        b.pin(steel,.08,.57,side*.5,1.1,-2.45);
        b.box(paint,.28,.12,.28,side*.5,1.38,-2.45);
      }
    }
    if (s) {
      b.box(paint,.12,.24,.16,-s*.32,1.13,-3.36);
      b.pin(chrome,.052,.24,-s*.32,1.22,-3.36,half);
      const barrel = assembly(body), rod = assembly(body);
      barrel.pin(steel,.068,.68,0,.34,0);
      barrel.pin(paint,.079,.1,0,.63,0);
      rod.pin(chrome,.038,1,0,.5,0);
      rams.push({s,barrel:barrel.build(),rod:rod.build()});
    } else {
      b.box(paint,.52,.62,.18,0,1.38,-3.36);
      b.pin(chrome,.058,.32,0,1.59,-3.36,half);
      for (const side of [-1,1]) b.beam(paint,.093,.12,[side*.25,1.52,-3.36],[side*.62,1.05,-3.36]);
    }
    if (rip) { tines(b,paint); rollers.push(crumbleRoller(frame)); }
    else shapers(b,paint);
    // Reflective chevrons on the trailing edge, visible folded or at work.
    b.box(steel,1.89,.095,.09,0,.96,-4.91);
    for (const x of [-.59,.59]) b.beam(steel,.065,.07,[x,.92,-4.9],[x,.92,-4.32]);
    b.box(0xf7eee1,1.34,.19,.045,0,.96,-4.985);
    for (let i=-2; i<=2; i++) b.box(0xc72218,.13,.197,.014,i*.245,.96,-5.017,0,0,.46);
    b.build();
  }
  return { root, body, wings, pose(low, tow, distance) {
    body.position.y = (1-low)*(rip ? .59 : .42);
    drawbar.position.y = tow==='rx' ? .751 : .59;
    drawbar.rotation.x = Math.atan2(.97+body.position.y-drawbar.position.y,3.36);
    stand.visible = !tow;
    stand.scale.y = (drawbar.position.y+Math.tan(drawbar.rotation.x)*1.05)/.72;
    for (const {s,barrel,rod} of rams) {
      const angle = Math.abs(wings[0].hinge.rotation.z);
      const dx = s*(.83+.68*Math.cos(angle)-.145*Math.sin(angle));
      const dy = -.515+.68*Math.sin(angle)+.145*Math.cos(angle);
      barrel.position.set(.17*s,1.59,-3.36);
      rod.position.copy(barrel.position);
      barrel.rotation.z = rod.rotation.z = Math.atan2(-dx,dy);
      rod.scale.y = Math.hypot(dx,dy);
    }
    axle.rotation.x += distance/.43;
    if (low>.85) for (const roller of rollers) roller.rotation.x += distance/.26;
  }};
}
