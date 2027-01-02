import * as THREE from 'three';
import { SEAL, route } from './warren-road.mjs?v=4';
import { cabinGeometry } from './warren/detail.mjs?v=3';
import { makeServo } from './warren/servo.mjs?v=4';
import { makeTown } from './warren/town.mjs?v=6';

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
function batch(parent, shapes, material, shade) {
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
  return {put,box,post,shadow,beam,tree,finish};
}

function label(parent,text,bg,fg,x,y,z,yaw,w,h) {
  const ctx = canvas(512,128);
  ctx.fillStyle = bg;
  ctx.fillRect(0,0,512,128);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 4;
  ctx.strokeRect(7,7,498,114);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = fg;
  ctx.font = 'bold 79px sans-serif';
  ctx.fillText(text,256,68,467);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshLambertMaterial({map:texture(ctx)}));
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

// clear(x, z): somebody's built there, so no trees
function countryside(b,first,end,height,random,pole,clear,post) {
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
        if (random()<.52) {
          const size=.65+random()*.83, gum=random()<.63, turn=random()*6;
          if (!clear?.(x,z)) { b.tree(x,height(x,z),z,size,gum,turn); post?.(x,height(x,z),z,.34*size,5*size); }
        }
        const [a,c] = offset(p,side*(6.7+random()*3)), y=height(a,c);
        for (let i=0; i<6; i++) {
          b.put('leaf',i%2?0x8c824c:0xb19c68,a+random()-.5,y+.14,c+random()-.5,.22,.12+random()*.24,.28);
        }
      }
    }
    if (every(64)) {
      const [x,z] = offset(p,-16), y=height(x,z);
      b.post(0x746052,x,y,z,.145,9); post?.(x,y,z,.145,9);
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

export function buildWarren(scene,{height,trees,random,wall,gate,ground,clear,post,still=t=>t}) {
  const shapes = {
    box:new THREE.BoxGeometry(), glow:new THREE.BoxGeometry(), cylinder:new THREE.CylinderGeometry(1,1,1,12),
    leaf:new THREE.IcosahedronGeometry(1), cabin:cabinGeometry(), gum:trees[4], boxTree:trees[0], shade:new THREE.PlaneGeometry().rotateX(-PI/2)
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
    pole=countryside(b,i,end,height,random,pole,clear,post);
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
  const town=makeTown({sector,solid:wall,random,still});
  const servo=makeServo({sector,label,wall,grainMap,batch:g=>batch(g,shapes,material,shade)});
  function update(position,far,day,wet) {
    for (const {g,cx,cz,r} of sectors) g.visible=(position.x-cx)**2+(position.z-cz)**2 < (far+r)**2;
    for (const m of [gravel,seal]) m.color.setScalar(1-wet*.34);
    town.light(day,wet); town.seen(position);
    servo.light(day,wet);
    glow.color.setHex(0xffebba).multiplyScalar(1.9-day*1.4);
    shade.opacity=.14+.42*day;
  }
  return {update,servo,doors:town.doors};
}
