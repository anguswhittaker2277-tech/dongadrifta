import * as THREE from 'three';
import { TOWN, SEAL, route, townPoint, bridges } from './warren-road.mjs';
import { cabinGeometry } from './warren/detail.mjs';
import { makeServo } from './warren/servo.mjs';
import { makeTown } from './warren/town.mjs';

// Keep the street layer above the paddock even with a shallow viewing angle
// or a lower precision depth buffer on mobile.
const overlay = { polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-3 };
const PI = Math.PI, WHITE = 0xece7d9, STEEL = 0xa3a7a5, IRON = 0x363835;
const up = new THREE.Vector3(0,1,0);
const yawOf = angle => new THREE.Quaternion().setFromAxisAngle(up,angle);

function canvas(w,h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c.getContext('2d');
}
function texture(ctx) {
  const tex = new THREE.CanvasTexture(ctx.canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
function grain(ctx, random, amount) {
  const img = ctx.getImageData(0,0,ctx.canvas.width,ctx.canvas.height);
  const data = img.data;
  for (let i=0; i<data.length; i+=4) {
    const k = amount*(random()-.5);
    data[i]+=k; data[i+1]+=k; data[i+2]+=k;
  }
  ctx.putImageData(img,0,0);
}
function roadMaterial(gravel,random) {
  // Twelve metres across, 24 along the road. Dust collects between wheel tracks.
  const c = canvas(384,768);
  c.fillStyle = gravel?'#b59881':'#aa896d';
  c.fillRect(0,0,384,768);
  if (!gravel) {
    c.fillStyle = '#515050';
    c.fillRect(56,0,272,768);
  }
  for (let i=0; i<2100; i++) {
    const x = random()*384, y = random()*768;
    c.fillStyle = random() < .5 ? '#fff5dc0b' : '#1f170e11';
    c.fillRect(x,y,random()*8,random()*70);
  }
  for (const x of [99,152,232,285]) {
    const g = c.createLinearGradient(x-17,0,x+17,0);
    g.addColorStop(0,'#42291500'); g.addColorStop(.5,'#381e1125'); g.addColorStop(1,'#42291500');
    c.fillStyle = g;
    c.fillRect(x-17,0,34,768);
  }
  if (!gravel) {
    c.fillStyle = '#e0ddd1';
    for (const x of [72,308]) c.fillRect(x,0,4,768);
    for (const y of [4,388]) c.fillRect(190,y,4,96);
  }
  grain(c,random,gravel?36:26);
  const map = texture(c);
  map.wrapT = THREE.RepeatWrapping;
  return new THREE.MeshLambertMaterial({ map, ...overlay });
}

// One instanced draw per primitive in a sector. Only the visible sectors render.
function batch(parent, shapes, material, shade, solid) {
  const items = new Map();
  function put(shape,colour,x,y,z,w,h,d,rotation=0) {
    if (!items.has(shape)) items.set(shape,[]);
    const q = typeof rotation === 'number' ? yawOf(rotation) : rotation;
    items.get(shape).push([new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),q,new THREE.Vector3(w,h,d)),colour]);
  }
  const box = (...args) => put('box',...args);
  const post = (colour,x,y,z,r,h) => put('cylinder',colour,x,y+h/2,z,r,h,r);
  const shadow = (x,y,z,w,d,a=0) => put('shade',0xffffff,x,y,z,w,1,d,a);
  function beam(colour,a,b,width,height=width) {
    const v = new THREE.Vector3().subVectors(b,a), mid = a.clone().lerp(b,.5);
    const len = v.length();
    box(colour,mid.x,mid.y,mid.z,width,height,len,new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,0,1),v.normalize()));
  }
  function tree(x,y,z,k,variant,angle) {
    put(variant?'gum':'boxTree',0xffffff,x,y,z,k,k,k,angle);
    shadow(x,y+.038,z,11*k,9*k);
  }
  function finish() {
    for (const [shape,transforms] of items) {
      const mat = shape==='shade'?shade:shape==='glow'?material.glow:
        shape==='gum'||shape==='boxTree'||shape==='cabin'?material.tinted:material.plain;
      const mesh = new THREE.InstancedMesh(shapes[shape],mat,transforms.length);
      transforms.forEach(([matrix,colour],i)=>{
        mesh.setMatrixAt(i,matrix);
        mesh.setColorAt(i,new THREE.Color(colour));
      });
      mesh.receiveShadow = true;
      parent.add(mesh);
    }
  }
  return {put,box,post,shadow,beam,tree,solid,finish};
}

function label(parent,text,bg,fg,x,y,z,yaw,w,h,type='board') {
  const ctx = canvas(type==='board'?512:128,128);
  const size = ctx.canvas.width;
  ctx.fillStyle = bg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (type==='board') {
    ctx.fillRect(0,0,size,128);
    ctx.strokeStyle = fg;
    ctx.lineWidth = 4;
    ctx.strokeRect(7,7,size-14,114);
    ctx.fillStyle = fg;
    ctx.font = 'bold 79px sans-serif';
    ctx.fillText(text,256,68,467);
  } else {
    ctx.beginPath();
    if (type==='yield') {
      ctx.moveTo(8,15); ctx.lineTo(120,15); ctx.lineTo(64,114); ctx.closePath();
    } else ctx.arc(64,64,55,0,2*PI);
    ctx.fill();
    ctx.strokeStyle = type==='cross'?'black':'#cc2420';
    ctx.lineWidth = type==='cross'?4:12;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.fillStyle = fg;
    if (type==='cross') {
      for (const s of [-1,1]) {
        ctx.save();ctx.translate(64+s*15,64);ctx.rotate(-s*.52);
        ctx.fillRect(-8,-23,16,46); ctx.fillRect(-8,17,22,8); ctx.restore();
      }
    } else {
      ctx.font = 'bold 58px sans-serif';
      ctx.fillText(text,64,type==='yield'?50:67,93);
    }
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshLambertMaterial({map:texture(ctx),alphaTest:.45}));
  m.position.set(x,y,z); m.rotation.y=yaw;
  parent.add(m);
  return m.material;
}

// Coordinates of a point off the centreline, positive on the driver's left.
function offset(p,d) {
  return [p.x+Math.cos(p.yaw)*d,p.z-Math.sin(p.yaw)*d];
}
function carriageway(parent,points,material,height) {
  const xyz = [], uv = [], indices = [];
  for (const p of points) {
    const w=4.25;
    const row = xyz.length/3;
    for (const d of [-6,-w,0,w,6]) {
      const [x,z] = offset(p,d);
      const y = height(x,z);
      xyz.push(x,y+.033,z);
      uv.push(.5 + Math.sign(d)*(Math.abs(d)<=w ? Math.abs(d)/w*4.25/12 : .5),p.distance/24);
    }
    if (row) for (let j=0;j<4;j++) {
      const k = row+j;
      indices.push(k-5,k,k-4,k-4,k,k+1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(indices);
  g.computeVertexNormals();
  const road = new THREE.Mesh(g,material);
  road.receiveShadow = true;
  parent.add(road);
}

function countryside(b,first,end,height,random,pole) {
  for (let k=first;k<end;k++) {
    const p = route[k];
    if (p.distance<24 || k>route.length-6) continue;
    const next = route[k+1].distance;
    const every = spacing => Math.floor(p.distance/spacing) !== Math.floor(next/spacing);
    for (const side of [-1,1]) {
      if (every(52)) {
        const [x,z] = offset(p,side*5.4), y=height(x,z);
        b.box(WHITE,x,y+.49,z,.12,.98,.055,p.yaw);
        b.box(side===1?0xcb3620:0xd6d7c9,x,y+.8,z,.095,.15,.065,p.yaw);
      }
      if (every(22)) {
        const [x,z] = offset(p,side*(24+random()*28));
        if (random()<.52) b.tree(x,height(x,z),z,.65+random()*.83,random()<.63,random()*6);
        const [a,c] = offset(p,side*(6.7+random()*3)), y=height(a,c);
        for (let i=0; i<6; i++) {
          b.put('leaf',i%2?0x8c824c:0xb19c68,a+random()-.5,y+.14,c+random()-.5,.22,.12+random()*.24,.28);
        }
      }
    }
    if (every(64)) {
      const [x,z] = offset(p,-16), y=height(x,z);
      b.post(0x746052,x,y,z,.145,9);
      b.box(0x655546,x,y+8.55,z,3,.15,.16,p.yaw);
      const top = new THREE.Vector3(x,y+8.82,z);
      if (pole && pole.distanceTo(top)<88) {
        const mid = pole.clone().lerp(top,.5); mid.y-=.88;
        b.beam(IRON,pole,mid,.035); b.beam(IRON,mid,top,.035);
      }
      pole = top;
    }
  }
  return pole;
}

function farmSigns(parent,b,height) {
  for (const [where,side,name] of [[34,1,'↑  WARREN'],[112,-1,'↑  WINGFIELD'],[1360,1,'↑  WARREN'],[1450,-1,'↑  WINGFIELD']]) {
    const p = route.find(p=>p.distance>=where), [x,z]=offset(p,side*7.2);
    const y = height(x,z);
    for (const d of [6.2,8.2]) {
      const [a,c] = offset(p,side*d);
      b.post(STEEL,a+side*.12*Math.sin(p.yaw),y-.25,c+side*.12*Math.cos(p.yaw),.055,2.63);
    }
    b.box(STEEL,x,y+2.01,z,3.35,.91,.08,p.yaw);
    label(parent,name,'#15593d','white',x-side*.055*Math.sin(p.yaw),y+2.01,z-side*.055*Math.cos(p.yaw),p.yaw+(side===1?PI:0),3.32,.89);
  }
}

function directions(parent,b) {
  for (const [u,v,name] of [[-10,-32,'↑  WINGFIELD'],[11.2,-116,'↑  WARREN']]) {
    b.post(STEEL,u,.2,v,.06,3.1);
    label(parent,name,'#104f37','white',u,3,v-.09*Math.sign(u),u>0?PI:0,3.9,.95);
  }
  for (const x of [-9.7,9.7]) {
    b.post(STEEL,x,.2,15.8,.055,2.93);
    label(parent,'DUBBO ST','#124130','white',x,3,15.73,PI,2.68,.61);
    label(parent,'BURTON ST','#124130','white',x-.07*Math.sign(x),2.34,15.8,-Math.sign(x)*PI/2,2.68,.61);
  }
}

// Paint the streets as a single surface so junctions don't flicker where they meet.
function streets(parent,random) {
  const c = canvas(1024,1024), half=31;
  c.scale(512/half,512/half); c.translate(half,half);
  function rect(x,z,w,d,colour,r=0) {
    c.fillStyle = colour;
    c.beginPath(); c.roundRect(x,z,w,d,r); c.fill();
  }
  function disc(x,z,r,colour) {
    c.fillStyle = colour; c.beginPath(); c.arc(x,z,r,0,2*PI); c.fill();
  }
  const asphalt = '#575455', paint = '#e4dfcf', kerb = '#b7aaa0', brick = '#a76f53';
  rect(-half,-half,2*half,2*half,asphalt);
  for (const x of [-1,1]) for (const z of [-1,1]) {
    c.save(); c.scale(x,z);
    rect(6.3,6.3,49,49,kerb,8);
    rect(6.72,6.72,49,49,brick,7.58);
    for (let k=0;k<1300;k++) {
      rect(10+random()*34,10+random()*34,.4,.23,random()<.5?'#d7987355':'#73452855');
    }
    c.restore();
  }
  for (let k=0;k<4;k++) {
    c.save(); c.rotate(k*PI/2);
    rect(-.1,28,.2,3,paint);
    rect(-.27,30,.54,8,kerb,.25);
    c.fillStyle = kerb;
    c.beginPath(); c.moveTo(-2.9,15.2); c.lineTo(2.9,15.2); c.lineTo(.21,31); c.lineTo(-.21,31); c.fill();
    c.fillStyle = brick;
    c.beginPath(); c.moveTo(-2.4,15.6); c.lineTo(2.4,15.6); c.lineTo(0,29.5); c.fill();
    for (const s of [-1,1]) {
      for (let j=0;j<5;j++) rect(s*(1.38+j*1.02)-.3,25,.6,3.25,paint);
      for (let j=0;j<4;j++) rect(s*(3.24+j*.88)-.31,14.7,.62,.27,paint);
    }
    c.restore();
  }
  disc(0,0,7,'#968a80'); disc(0,0,5.9,'#c7b8a0'); disc(0,0,5.6,'#818144');
  grain(c,random,31);
  // Bake pools of light for the street lamps, avoiding extra dynamic lights.
  const spill=canvas(512,384);
  spill.scale(256/half,192/half); spill.translate(half,half);
  function light(x,z,radius) {
    const gradient=spill.createRadialGradient(x,z,0,x,z,radius);
    gradient.addColorStop(0,'#fff4dd');
    gradient.addColorStop(1,'#000');
    spill.fillStyle=gradient; spill.fillRect(x-radius,z-radius,2*radius,2*radius);
  }
  spill.globalCompositeOperation='lighter';
  light(0,0,24);
  for (let i=0; i<4; i++) {
    for (const d of [34,71]) light(5,d,17);
    spill.rotate(PI/2);
  }
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2*half,2*half),new THREE.MeshLambertMaterial({
    map:texture(c),emissiveMap:texture(spill),emissive:0x574129,...overlay,polygonOffsetUnits:-4
  }));
  mesh.rotation.x = -PI/2; mesh.position.y=.265; mesh.receiveShadow=true;
  parent.add(mesh);
  return mesh.material;
}

function centre(parent,b,random) {
  const paving=0xa88b73, grass=0x788048;
  b.post(paving,0,.21,0,5.85,.19);
  b.post(grass,0,.38,0,5.54,.09);
  // Overlapping boxes approximate the raised island in the existing collision system.
  for (let i=0;i<4;i++) b.solid(0,.59,0,10.4,1,4.2,i*PI/4);
  b.post(IRON,0,.38,0,.18,1.55);
  b.post(0x656767,0,1,0,.095,11.6);
  for (let i=0;i<3;i++) {
    const a = 2*PI*i/3+.5, x = 3.65*Math.sin(a), z = 3.65*Math.cos(a);
    b.beam(IRON,new THREE.Vector3(0,11.7,0),new THREE.Vector3(x,12.65,z),.095);
    b.box(IRON,x,12.68,z,.43,.23,.98,a);
    b.put('glow',WHITE,x,12.56,z,.35,.08,.85,a);
  }
  for (let i=0;i<27;i++) {
    const a = random()*PI*2, d=.75+random()*3.6;
    b.put('leaf',i%2?0x5d6634:0x7b4938,Math.sin(a)*d,.66,Math.cos(a)*d,.48,.46*random()+.24,.57);
  }
  for (let k=0;k<4;k++) {
    const a=k*PI/2, sin=Math.sin(a),cos=Math.cos(a);
    b.post(STEEL,sin*17,.2,cos*17,.046,2.37);
    label(parent,'⟳','white','black',sin*17.08,2.5,cos*17.08,a,1.16,1.16,'yield');
    const x=sin*25.3-cos*8.42, z=cos*25.3+sin*8.42;
    b.post(STEEL,x,.2,z,.044,2.32);
    label(parent,'','#dafa30','black',x+sin*.07,2.46,z+cos*.07,a,.97,.97,'cross');
    let last;
    for (let j=0;j<9;j++) {
      const u=8.08+j*1.86, v=7.03+Math.max(0,4-j)**2*.29;
      const px=u*cos+v*sin, pz=v*cos-u*sin;
      b.post(IRON,px,.23,pz,.075,.92);
      b.post(IRON,px,1.08,pz,.11,.085);
      const head=new THREE.Vector3(px,1,pz);
      if (last) {
        const low=last.clone().lerp(head,.5); low.y-=.29;
        b.beam(IRON,last,low,.029); b.beam(IRON,low,head,.029);
      }
      last=head;
    }
    for (const d of [34,71]) {
      const x=sin*d+cos*8.94, z=cos*d-sin*8.94;
      b.post(0x686665,x,.2,z,.09,7.52);
      b.box(IRON,x-cos*1.45,7.67,z+sin*1.45,3,.08,.09,a);
      b.box(IRON,x-cos*3,7.64,z+sin*3,.83,.18,.34,a);
      b.put('glow',WHITE,x-cos*3,7.55,z+sin*3,.62,.07,.3,a);
    }
  }
}

function shop(parent,b,x,z,yaw,width,name,trim,upstairs=false) {
  const height = upstairs?7.25:4.65;
  const at = (u,v) => [x + Math.cos(yaw)*u+Math.sin(yaw)*v,z-Math.sin(yaw)*u+Math.cos(yaw)*v];
  function panel(col,u,y,v,w,h,d) {
    const [px,pz] = at(u,v);
    b.box(col,px,y,pz,w,h,d,yaw);
  }
  // The footprint mesh supplies the walls and roof.
  panel(0xbfb39c,0,height/2+.2,-.08,width,height,.22);
  panel(WHITE,0,height+.2,.07,width,.17,.32);
  panel(0x56483b,0,.43,.06,width,.44,.13);
  const n=Math.round(width/3.6), bay=(width-.44)/n;
  for (let i=0;i<n;i++) {
    const u=bay*(i-(n-1)/2);
    const door=i===Math.floor(n/2);
    panel(0x423931,u,1.72,.08,bay-.27,door?2.92:2.25,.19);
    panel(door?0x283034:0x374049,u,1.75,.2,bay-.5,door?2.72:2.02,.08);
    panel(0x655c51,u,1.79,.25,.075,2.12,.05);
    panel(0x7c807e,u,2.5,.25,bay-.49,.09,.06);
    // Glazing picks up a strip of sky above the shaded entrance.
    panel(0x677273,u,2.68,.249,bay-.57,.19,.045);
    if (!door && i%2===0) {
      panel(0xdacfa9,u+.38,1.55,.255,.63,.82,.05);
      panel(trim,u+.38,1.73,.287,.53,.18,.036);
    }
    if (upstairs) panel(0x344048,u,5.65,.14,bay-.72,1.9,.25);
    if (i%2===0 || i===n-1) panel(trim,u,1.8,3.17,.11,3.2,.11);
  }
  panel(0x58514a,0,3.31,1.58,width+.08,.17,3.47);
  panel(trim,0,3.79,3.21,width+.1,.88,.2);
  const [sx,sz]=at(0,3.327);
  label(parent,name,'#'+trim.toString(16).padStart(6,'0'),'#fff3d7',sx,3.79,sz,yaw,Math.min(width-.5,6.5),.87);
  if (upstairs) {
    for (let i=0;i<4;i++) panel(trim,0,4.13+i*.31,3.17,width,.21,.14);
    for (let i=-1;i<=1;i++) panel(WHITE,i*(width/2-.15),5.45,3.16,.16,3.52,.16);
    panel(trim,0,7.29,1.65,width+.5,.18,3.93);
  }
  const [sx2,sz2]=at(0,1.18);
  b.shadow(sx2,.282,sz2,Math.abs(Math.cos(yaw))>.5?width*1.43:10,Math.abs(Math.cos(yaw))>.5?10:width*1.43);
}

function district(parent,b) {
  const red=0xa33625, blue=0x284a58, green=0x235644;
  // The raised red balcony faces Burton. The commercial strip runs along
  // Dubbo. Facades are estimates against mapped corners, not new buildings.
  shop(parent,b,13.2,-33,-PI/2+.04,35,'NEWSAGENCY',red,true);
  shop(parent,b,26,-14.7,.03,22,'NEWSAGENCY',red,true);
  shop(parent,b,55,-15.6,.03,35,'CLUBHOUSE HOTEL',green,true);
  shop(parent,b,-33,-32,PI/2,28,'GROCER',red);
  shop(parent,b,-44,-16.4,0,20,'PHARMACY',green);
  shop(parent,b,-87,-16,0,27,'SUPERMARKET',blue);
  shop(parent,b,25,15.6,PI,17,'ELLERSLIE',IRON);
  shop(parent,b,-24,13.2,PI-.09,17,'FINDEX',IRON);
  shop(parent,b,-64,10.9,PI+.03,29,'LOVETT & GREEN',blue);
  // The signed school zone starts by the newsagency.
  b.post(STEEL,-7.85,.23,-33,.054,3.48);
  label(parent,'SCHOOL ZONE','#ede879','black',-7.85,3.58,-32.93,0,1.88,.5);
  label(parent,'40','white','black',-7.85,2.76,-32.93,0,1.18,1.18,'speed');
  // Spire on the mapped church next to Lawson Street.
  b.box(0x974936,-24,8,-167,5.8,15.6,5.8,PI/4);
  b.box(0xe1d1b3,-24,15.7,-167,6.3,.48,6.3,PI/4);
  b.put('spire',0x536660,-24,21.8,-167,4.4,12,4.4);
  b.post(IRON,-24,27.3,-167,.08,2.4);
  b.box(IRON,-24,29,-167,1.6,.12,.12);
  for (const [x,z] of [[-12,-15],[-16,-21],[-23,-21],[-11,-43],[-19,-53],[11,-68],[-60,10],[44,11]]) {
    b.tree(x,.26,z,.83,false,x);
    for(let i=0;i<6;i++) b.put('leaf',0x536335,x+i*.52-1.4,.63,z+1.9,.47,.46,.52);
  }
}

export function buildWarren(scene,{height,trees,random,wall,gate,ground}) {
  const shapes = {
    trunk:new THREE.CylinderGeometry(.67,1,1,6), box:new THREE.BoxGeometry(), glow:new THREE.BoxGeometry(), cylinder:new THREE.CylinderGeometry(1,1,1,12),
    leaf:new THREE.IcosahedronGeometry(1), spire:new THREE.ConeGeometry(1,1,4),
    cabin:cabinGeometry(), gum:trees[4], boxTree:trees[0], shade:new THREE.PlaneGeometry().rotateX(-PI/2)
  };
  const c=canvas(64,64), grad=c.createRadialGradient(32,32,1,32,32,32);
  grad.addColorStop(0,'#170f0ae0'); grad.addColorStop(1,'#170f0a00');
  c.fillStyle=grad; c.fillRect(0,0,64,64);
  const shade=new THREE.MeshBasicMaterial({map:texture(c),transparent:true,depthWrite:false,opacity:.54,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-4});
  const glow=new THREE.MeshBasicMaterial({color:0xffebba});
  const material={plain:new THREE.MeshLambertMaterial(),glow,tinted:new THREE.MeshLambertMaterial({vertexColors:true})};
  const sectors=[];
  function sector(cx,cz,r) {
    const g=new THREE.Group();
    scene.add(g);
    sectors.push({g,cx,cz,r});
    return g;
  }
  const gravel=roadMaterial(true,random), seal=roadMaterial(false,random);
  // Split at the transition and at regular distances to cull road furniture in fog.
  let pole;
  for (let i=0;i<route.length-1;) {
    let end=i+1;
    while (end<route.length-1 && route[end].distance-route[i].distance<330 && route[end].z!==SEAL) end++;
    const points=route.slice(i,end+1);
    const p=points[points.length>>1];
    const group=sector(p.x,p.z,Math.max(p.distance-points[0].distance,points.at(-1).distance-p.distance)+66);
    carriageway(group,points,p.z<SEAL?gravel:seal,height);
    const b=batch(group,shapes,material,shade);
    pole=countryside(b,i,end,height,random,pole);
    b.finish();
    i=end;
  }
  const marker=sector(gate.x,gate.z,13);
  marker.position.set(gate.x,ground(gate.x,gate.z,12,.2),gate.z);
  marker.rotation.y=gate.yaw;
  const postsAtGate=batch(marker,shapes,material,shade);
  for (const x of [6.6,8.6]) postsAtGate.post(STEEL,x,-.45,-.55,.055,3.04);
  postsAtGate.box(STEEL,7.6,2.24,-.66,3.28,.83,.06);
  label(marker,'↑  WARREN','#15593d','white',7.6,2.24,-.71,PI,3.24,.8);
  postsAtGate.finish();
  const signs=sector(310,1150,825);
  const f=batch(signs,shapes,material,shade);
  farmSigns(signs,f,height); f.finish();

  const grit=canvas(256,256);
  grit.fillStyle='#efefef'; grit.fillRect(0,0,256,256); grain(grit,random,34);
  const grainMap=texture(grit); grainMap.wrapS=grainMap.wrapT=THREE.RepeatWrapping;
  const surfaces=makeTown({sector,batch:g=>batch(g,shapes,material,shade),solid:wall,random,grainMap});
  const parent=sector(TOWN.x,TOWN.z,205);
  parent.position.set(TOWN.x,0,TOWN.z);
  parent.rotation.y=TOWN.yaw;
  const b=batch(parent,shapes,material,shade,(u,y,v,w,h,d,a)=>{
    const [x,z]=townPoint(u,v);
    wall(x-TOWN.x,y,z-TOWN.z,w,h,d,TOWN.yaw+a);
  });
  const pavement=streets(parent,random);
  centre(parent,b,random); district(parent,b); directions(parent,b); b.finish();
  // Guide the driver through the sharp turn off Coonamble Road.
  const turn=sector(TOWN.x+373,TOWN.z-287,220);
  turn.position.set(TOWN.x,0,TOWN.z);
  const posts=batch(turn,shapes,material,shade);
  for (const [x,z,a,name] of [[389,-330,PI-.12,'WARREN  →'],[343,-257,1.9+PI,'←  WINGFIELD'],[471,-517,2.47,'50']]) {
    posts.post(STEEL,x,.2,z,.06,2.6);
    label(turn,name,name==='50'?'white':'#174f39',name==='50'?'black':'white',x+.09*Math.sin(a),2.52,z+.09*Math.cos(a),a,
      name==='50'?1.03:3.94,1.03,name==='50'?'speed':'board');
  }
  posts.finish();
  const bridge=bridges.find(b=>b.name==='Burton Street');
  const river=sector(bridge.x,bridge.z,140);
  river.position.set(bridge.x,0,bridge.z);
  river.rotation.y=bridge.yaw;
  const signsOnBridge=batch(river,shapes,material,shade);
  for (const side of [-1,1]) {
    signsOnBridge.post(STEEL,side*9,.2,-side*74,.064,2.7);
    label(river,'Macquarie River','#245278','white',side*9,2.58,-side*74.1,side>0?PI:0,4,1);
  }
  signsOnBridge.finish();
  const servo=makeServo({sector,label,wall,grainMap,batch:g=>batch(g,shapes,material,shade)});
  function update(position,far,day,wet) {
    for (const {g,cx,cz,r} of sectors) g.visible=(position.x-cx)**2+(position.z-cz)**2 < (far+r)**2;
    for (const m of [gravel,seal,pavement,surfaces]) m.color.setScalar(1-wet*.34);
    servo.light(day,wet);
    pavement.emissiveIntensity=.87*(1-day);
    glow.color.setHex(0xffebba).multiplyScalar(1.9-day*1.4);
    shade.opacity=.14+.42*day;
  }
  return {update,servo};
}
