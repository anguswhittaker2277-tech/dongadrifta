import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Body coordinates in metres. +X is left, +Z is forward. Windows and
// lower panels can have different outlines and thicknesses.
const vec = (x,y,z) => new THREE.Vector3(x,y,z);
function hinge(parent,x,z,y=0) {
  const pivot = new THREE.Group();
  parent.add(pivot);
  pivot.position.set(x,y,z);
  return pivot;
}
function panel(pivot, side, outline, inner, outer=2) {
  // Convex, counterclockwise in (z,y). Positive distances are inside.
  const planes = [[side,0,0,-inner],[-side,0,0,outer]];
  for (let i=0; i<outline.length; i++) {
    const [z,y] = outline[i], [u,v] = outline[(i+1)%outline.length];
    planes.push([0,u-z,y-v,z*v-u*y]);
  }
  return {pivot,planes};
}
function distance(plane,p) {
  return plane[0]*p.x + plane[1]*p.y + plane[2]*p.z + plane[3];
}

// Split a mesh once, at load time. Clip crossing triangles exactly at each
// shut line. Both halves share the intersection and the interpolated UVs.
// Compact indices keep bounds, ray tests and subsequent dents panel-local.
function cutMesh(mesh, transform, cuts, whole) {
  const g=mesh.geometry, attrs=g.attributes, pos=attrs.position;
  const vertices=[], edges=[], batches=new Map();
  const fixed = [];
  batches.set(null,fixed);
  for (const cut of cuts) batches.set(cut.pivot,[]);
  function point(i) {
    return vertices[i] ||= new THREE.Vector3().fromBufferAttribute(pos,i).applyMatrix4(transform);
  }
  function cross(a,b,da,db) {
    const t=da/(da-db);
    if (t<1e-6) return a;
    if (t>1-1e-6) return b;
    const i=pos.count+edges.length;
    vertices[i]=point(a).clone().lerp(point(b),t);
    edges.push({a,b,t});
    return i;
  }
  function emit(poly,dest) {
    for (let j=2;j<poly.length;j++) {
      const a=poly[0], b=poly[j-1], c=poly[j];
      if (a!==b && b!==c && c!==a) dest.push(a,b,c);
    }
  }
  function clip(poly,start) {
    for (let k=start;k<cuts.length;k++) {
      const {planes,pivot}=cuts[k];
      if (planes.some(h=>poly.every(i=>distance(h,point(i))<0))) continue;
      for (const h of planes) {
        if (poly.every(i=>distance(h,point(i))>=0)) continue;
        let a=poly[poly.length-1], da=distance(h,point(a));
        const inside=[], outside=[];
        for (const b of poly) {
          const db=distance(h,point(b));
          if ((da<0)!==(db<0)) {
            const v=cross(a,b,da,db);
            inside.push(v); outside.push(v);
          }
          (db<0?outside:inside).push(b);
          a=b; da=db;
        }
        if (outside.length>=3) clip(outside,k+1);
        poly=inside;
        if (poly.length<3) return;
      }
      emit(poly,batches.get(pivot));
      return;
    }
    emit(poly,fixed);
  }
  const index=g.index?.array;
  for (let i=0, n=index?.length ?? pos.count;i<n;i+=3) {
    const a=index?index[i]:i, b=index?index[i+1]:i+1, c=index?index[i+2]:i+2;
    const target=whole?.(a,b,c,point);
    if (target===undefined) clip([a,b,c],0);
    else batches.get(target).push(a,b,c);
  }
  if (![...batches].some(([p,ids])=>p && ids.length)) return;
  function rebuild(ids) {
    const map=new Map(), remap=[];
    for (const i of ids) {
      if (!map.has(i)) map.set(i,map.size);
      remap.push(map.get(i));
    }
    const geom=new THREE.BufferGeometry();
    for (const [name,src] of Object.entries(attrs)) {
      const size=src.itemSize, out=new Float32Array(map.size*size);
      function value(i,j) {
        if (i<pos.count) return src.getComponent(i,j);
        const {a,b,t}=edges[i-pos.count];
        return (1-t)*value(a,j)+t*value(b,j);
      }
      for (const [i,dst] of map) for (let j=0;j<size;j++) out[dst*size+j]=value(i,j);
      geom.setAttribute(name,new THREE.BufferAttribute(out,size));
    }
    geom.setIndex(remap);
    if (attrs.normal) geom.normalizeNormals();
    return geom;
  }
  for (const [pivot,ids] of batches) {
    if (!pivot || !ids.length) continue;
    const part=new THREE.Mesh(rebuild(ids),mesh.material);
    part.name=mesh.name;
    part.matrixAutoUpdate=false;
    part.matrix.makeTranslation(-pivot.position.x,-pivot.position.y,-pivot.position.z).multiply(transform);
    part.visible=mesh.visible;
    pivot.add(part);
  }
  if (fixed.length) mesh.geometry=rebuild(fixed);
  else { mesh.visible=false; mesh.userData.nodent=true; }
}

// Originals with separate islands (BMW paint, windows and mirrors) should
// follow their authored seams, including the arc around the rear wheel.
function islands(geometry,transform) {
  const pos=geometry.attributes.position, index=geometry.index?.array;
  const parent=Array.from({length:pos.count},(_,i)=>i), weld=new Map(), points=[];
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];} return i;};
  for (let i=0;i<pos.count;i++) {
    const p=new THREE.Vector3().fromBufferAttribute(pos,i).applyMatrix4(transform);
    points.push(p);
    const key=p.toArray().map(n=>Math.round(n*1e4)).join('/');
    if (weld.has(key)) parent[i]=weld.get(key);
    else weld.set(key,i);
  }
  for(let i=0,n=index?.length??pos.count;i<n;i+=3) {
    const a=root(index?index[i]:i);
    parent[root(index?index[i+1]:i+1)]=a;
    parent[root(index?index[i+2]:i+2)]=a;
  }
  const boxes=[];
  for(let i=0;i<points.length;i++) (boxes[root(i)] ||= new THREE.Box3()).expandByPoint(points[i]);
  return i=>boxes[root(i)];
}

export function bmwDoors(body) {
  const doors={};
  for (const s of [-1,1]) {
    const side=s>0?'L':'R';
    doors['F'+side]=hinge(body,s*.937,2.285);
    doors['R'+side]=hinge(body,s*.945,1.18);
  }
  return doors;
}

export function fitBMW(mesh,matrix,body,doors,interior) {
  mesh.matrix.copy(matrix);
  mesh.matrixAutoUpdate=false;
  body.add(mesh);
  const cuts=[];
  const material=mesh.material;
  const paint=material.userData.wet;
  const solid=paint || material.transparent;
  if (material.transparent) material.side=THREE.DoubleSide;
  const seams=new Map();
  for (const s of [-1,1]) {
    const side=s>0?'L':'R', front=doors['F'+side], rear=doors['R'+side];
    // Split the continuous door cards and the window trim at the two
    // sloping edges of the B post. The fixed quarter light stays behind.
    const inner=interior ? .737 : .81;
    cuts.push(panel(front,s,[[1.205,.347],[2.275,.347],[2.303,.98],[2.253,1.081],[1.196,1.081]],inner));
    cuts.push(panel(rear,s,[[.48,.348],[1.185,.348],[1.177,1.081],[.026,1.081],[.075,.815]],inner));
    cuts.push(panel(front,s,[[1.196,1.081],[2.253,1.081],[1.926,1.411],[1.646,1.597],[1.073,1.597]],.661));
    cuts.push(panel(rear,s,[[.026,1.081],[1.177,1.081],[1.048,1.597],[.219,1.592]],.661));
  }
  const component=islands(mesh.geometry,matrix);
  cutMesh(mesh,matrix,cuts,(i,j,k,point)=>{
    const {min,max}=component(i);
    const side=min.x>0?'L':'R', x=side==='L'?min.x:-max.x;
    if (solid) {
      if (x<.62 || max.z-min.z>1.31 || min.z<-.01 || max.z>2.32) return null;
      const pivot=doors[(min.z>1?'F':'R')+side];
      if (paint && min.y<.4) {
        // Interior returns follow the actual perimeter of each painted
        // panel. Shared edges cancel even at duplicated UV vertices.
        if (!seams.has(pivot)) seams.set(pivot,new Map());
        const boundary=seams.get(pivot);
        for(const [a,b] of [[i,j],[j,k],[k,i]]) {
          const u=point(a), v=point(b);
          const key=[u.toArray().join(','),v.toArray().join(',')].sort().join(':');
          if (!boundary.delete(key)) boundary.set(key,[u,v]);
        }
      }
      return pivot;
    }
    if (interior && x>0 && x<.66) return null;
    if (x>.85 && min.z>1.89 && max.z<2.18 && min.y>1) return doors['F'+side];
    // Keep the complete windscreen, roof and pillars on the chassis.
    if (!interior && x<.6) return null;
    if (max.z<0 || min.z>2.32 || max.y<.346) return null;
  });
  for (const [pivot,boundary] of seams) {
    const verts=[], s=Math.sign(pivot.position.x);
    for (const [a,b] of boundary.values()) {
      const u=a.clone().setX(s*.839), v=b.clone().setX(s*.839);
      verts.push(a,b,u, u,b,v);
    }
    const g=new THREE.BufferGeometry().setFromPoints(verts);
    g.computeVertexNormals();
    const d=details(pivot);
    d.add(g,0x30363a);
    d.box(alloy,s*.888,.922,pivot.position.z>2?1.193:.055,.053,.065,.018);
    d.finish();
  }
}

// Work in the unrotated cab frame. Keep the original hierarchy and material
// on stationary surfaces, even on independently slewing excavator cabs.
function splitCab(parent,cuts,select=()=>true) {
  parent.updateWorldMatrix(true,true);
  const inv=parent.matrixWorld.clone().invert(), meshes=[];
  parent.traverseVisible(o=>{
    if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && !Array.isArray(o.material) && select(o)) meshes.push(o);
  });
  const bounds=new THREE.Box3();
  for (const mesh of meshes) {
    const g=mesh.geometry;
    if (!g.boundingBox) g.computeBoundingBox();
    const local=inv.clone().multiply(mesh.matrixWorld);
    bounds.copy(g.boundingBox).applyMatrix4(local);
    const nearby=cuts.filter(({planes})=>planes.every(([x,y,z,h])=>
      x*(x>0?bounds.max.x:bounds.min.x)+y*(y>0?bounds.max.y:bounds.min.y)+z*(z>0?bounds.max.z:bounds.min.z)+h>=0));
    if (nearby.length) cutMesh(mesh,local,nearby);
  }
}

const trim=0x24262a, rubber=0x14171a, alloy=0xbababa;
const detailing=new THREE.MeshPhongMaterial({vertexColors:true,side:THREE.DoubleSide,shininess:22});
function details(parent) {
  const parts=[];
  function add(geometry,color) {
    const g=geometry.index?geometry.toNonIndexed():geometry;
    g.deleteAttribute('uv');
    g.translate(-parent.position.x,-parent.position.y,-parent.position.z);
    const c=new THREE.Color(color), col=new Float32Array(g.attributes.position.count*3);
    for (let i=0;i<col.length;i+=3) c.toArray(col,i);
    g.setAttribute('color',new THREE.BufferAttribute(col,3));
    parts.push(g);
  }
  function box(color,x,y,z,w,h,d,r=0) {
    const g=r ? new RoundedBoxGeometry(w,h,d,1,r) : new THREE.BoxGeometry(w,h,d);
    add(g.translate(x,y,z),color);
  }
  function bar(color,r,a,b) {
    const dir=b.clone().sub(a), p=a.clone().lerp(b,.5);
    const g=new THREE.CylinderGeometry(r,r,dir.length(),8);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(vec(0,1,0),dir.normalize()));
    add(g.translate(p.x,p.y,p.z),color);
  }
  // Door card in the YZ plane. The bevel catches light around the edge.
  function card(color,x,profile,depth) {
    const path=new THREE.Shape(profile.map(([z,y])=>new THREE.Vector2(z,y)));
    const g=new THREE.ExtrudeGeometry(path,{depth,bevelThickness:.006,bevelSize:.006,bevelSegments:1});
    add(g.rotateY(-Math.PI/2).translate(x+.5*depth,0,0),color);
  }
  function finish() {
    const mesh=new THREE.Mesh(mergeGeometries(parts),detailing);
    parent.add(mesh);
  }
  return {box,bar,card,add,finish};
}

function doorCard(pivot,s,x,profile,seal) {
  // Profiles start at the lower rear corner and follow the arch back
  // down after the upper rear corner. Use the actual beltline for trim.
  const d=details(pivot), top=profile[2][1];
  const back=profile[3][0], front=profile[2][0];
  const mid=(front+back)*.5, w=front-back;
  d.card(trim,s*x,profile,.069);
  // The rear cards taper sharply over the wheel arch.
  const taper=Math.max(0,profile[0][0]-back);
  d.box(rubber,s*(x-.046),top-.16,mid+taper*.22,.026,.157,w*.83-taper*.44);
  d.box(0x3e4147,s*(x-.071),top-.248,mid+taper*.29,.096,.063,w*.72-taper*.58,.02);
  d.box(alloy,s*(x-.065),top-.119,mid+w*.23,.023,.023,.142);
  d.bar(rubber,.023,vec(s*(x-.092),top-.25,mid+.045),vec(s*(x-.074),top-.156,mid+.148));
  d.box(0xaa2822,s*(x-.042),top-.42,profile[0][0]+.124,.014,.036,.093);
  if (seal) {
    const line=seal.map(([x,y,z])=>vec(s*x,y,z));
    for(let i=0;i<line.length;i++) d.bar(rubber,.021,line[i],line[(i+1)%line.length]);
  }
  d.finish();
}

// The photo scans have no interior surface behind their exterior skins.
// Fit a floor, seat backs, sills and dashboard inside the cutouts.
function cabin(parent,x,base,rear,front,seat,rearSeat) {
  const group=new THREE.Group(); parent.add(group);
  const d=details(group), mid=(rear+front)*.5;
  d.box(rubber,0,base,mid,x*2,.085,front-rear);
  d.box(trim,0,base+.47,front-.105,x*1.97,.27,.22,.036);
  d.box(rubber,0,base+.22,front-.025,x*2,.43,.064);
  d.box(trim,0,base+.31,rear,x*2,.61,.048);
  const wheel=vec(-x*.51,base+.61,front-.358);
  d.add(new THREE.TorusGeometry(.173,.019,6,24).rotateX(-.36).translate(...wheel.toArray()),rubber);
  d.bar(trim,.049,wheel,vec(wheel.x,base+.466,front-.18));
  d.bar(rubber,.018,wheel.clone().add(vec(-.17,0,0)),wheel.clone().add(vec(.17,0,0)));
  d.box(0x35393c,0,base+.23,mid,.25,.43,front-rear-.19);
  for(const s of [-1,1]) {
    d.box(trim,s*x,base+.043,mid,.145,.102,front-rear);
    for(const z of [seat,rearSeat]) if (z!==undefined) {
      const u=x*.51*s;
      d.box(trim,u,base+.209,z,.49,.27,.47,.058);
      d.box(0x383c40,u,base+.492,z-.211,.502,.675,.14,.054);
      d.box(trim,u,base+.914,z-.225,.292,.223,.14,.058);
      for(const j of [-1,1]) d.box(rubber,u+j*.2,base+.504,z-.14,.093,.562,.103);
    }
  }
  d.finish();
}

function passengerCar(model,kind) {
  const b=model.body, doors={}, cuts=[];
  for (const s of [-1,1]) {
    const side=s>0?'L':'R';
    const front=doors['F'+side]=hinge(b,s*(kind==='ute' ? .88 : .985),kind==='ute'?2.61:2.332);
    const rear=doors['R'+side]=hinge(b,s*(kind==='ute' ? .88 : .985),kind==='ute'?1.565:1.005);
    if (kind==='ute') {
      cuts.push(panel(front,s,[[1.62,.541],[2.596,.541],[2.664,1.311],[2.623,1.498],[2.107,1.852],[1.61,1.875]],.53,1.089));
      cuts.push(panel(rear,s,[[.733,.541],[1.577,.541],[1.569,1.875],[.78,1.894],[.696,1.745]],.53));
    } else {
      cuts.push(panel(front,s,[[1.074,.574],[2.328,.574],[2.328,1.244],[1.605,1.764],[1.074,1.764]],.773));
      cuts.push(panel(rear,s,[[.658,.574],[.981,.574],[.981,1.764],[.083,1.764],[.083,1.091],[.447,.914]],.773));
    }
  }
  splitCab(b,cuts);
  if (kind==='ute') cabin(b,.78,.499,.71,2.61,1.824,1.01);
  else cabin(b,.873,.51,.118,2.32,1.426,.516);
  return doors;
}

const tint=new THREE.MeshPhongMaterial({color:0x536672,transparent:true,opacity:.46,side:THREE.DoubleSide,depthWrite:false});
function uteWindow(p,s,outline) {
  // The scan only has a partial outside surface. Line the inside of the
  // raked window without extending the glass beyond the window rubber.
  const g=new THREE.BufferGeometry().setFromPoints(outline.map(([x,y,z])=>
    vec(s*(x-.009),y,z).sub(p.position)));
  g.setIndex([0,1,2,0,2,3,...(outline.length===5?[0,3,4]:[])]);
  g.computeVertexNormals();
  p.add(new THREE.Mesh(g,tint));
}
function carTrim(model,kind,doors) {
  for (const [k,p] of Object.entries(doors)) {
    const s=k[1]==='L'?1:-1, front=k[0]==='F';
    if (kind==='bmw') {
      doorCard(p,s,.843,front?[[1.218,.39],[2.224,.39],[2.249,1.025],[1.214,1.025]]:[[.477,.392],[1.16,.392],[1.16,1.064],[.106,1.064],[.174,.855]],
        front?[[.876,1.04,1.212],[.682,1.569,1.097],[.688,1.568,1.596],[.725,1.495,1.78],[.803,1.30,2.044],[.87,1.04,2.224]]:
          [[.858,1.068,.081],[.691,1.554,.233],[.685,1.565,1.028],[.865,1.068,1.152]]);
    } else if (kind==='ute') {
      const outline=front?[[.78,1.247,1.641],[.626,1.83,1.64],[.625,1.814,2.091],[.734,1.475,2.58],[.78,1.247,2.597]]:
        [[.78,1.247,.75],[.627,1.838,.815],[.627,1.831,1.536],[.78,1.247,1.548]];
      uteWindow(p,s,outline);
      doorCard(p,s,.771,front?[[1.64,.575],[2.562,.575],[2.588,1.231],[1.634,1.231]]:[[.75,.575],[1.555,.575],[1.55,1.231],[.737,1.231]],outline);
    } else {
      doorCard(p,s,.929,front?[[1.092,.616],[2.29,.616],[2.29,1.246],[1.092,1.246]]:[[.653,.62],[.96,.62],[.96,1.24],[.136,1.24],[.136,1.116],[.484,.923]]);
      const d=details(p);
      const a=front?1.086:.091, z=front?2.3:.965, top=front?1.598:.965;
      d.bar(trim,.021,vec(.923*s,1.28,a),vec(.923*s,1.745,a));
      d.bar(trim,.021,vec(.923*s,1.745,a),vec(.923*s,1.745,top));
      d.bar(trim,.021,vec(.923*s,1.745,top),vec(.923*s,1.28,z));
      d.box(alloy,s*1.028,1.112,a+.223,.038,.049,.191);
      d.finish();
    }
  }
  if (kind==='ute') {
    const group=new THREE.Group(); model.body.add(group);
    const d=details(group);
    d.box(trim,0,1.857,1.45,1.29,.06,1.442);
    for(const s of [-1,1]) {
      d.bar(trim,.042,vec(s*.755,.55,1.593),vec(s*.765,1.27,1.593));
      d.bar(trim,.039,vec(s*.765,1.27,1.593),vec(s*.609,1.852,1.593));
      d.bar(trim,.042,vec(s*.779,1.252,2.636),vec(s*.608,1.853,2.121));
      d.bar(trim,.043,vec(s*.779,1.252,.717),vec(s*.608,1.853,.793));
    }
    d.finish();
  }
  if (kind==='bmw') {
    const group=new THREE.Group();model.body.add(group);
    const d=details(group);
    d.box(rubber,0,.35,1.38,1.65,.198,1.95);
    d.box(trim,0,.712,2.282,1.688,.621,.127,.04);
    d.box(trim,0,1.592,.944,1.37,.04,1.407,.02);
    for(const s of [-1,1]) {
      d.box(0x35383a,s*.844,.355,1.406,.151,.147,1.874);
      d.card(trim,s*.793,[[-.181,.85],[.08,.813],[.28,.739],[.465,.513],[.48,.415],[.531,.432],[.464,.649],[.313,.82],[.115,.953],[.024,1.12],[-.17,1.43]],.12);
      d.box(alloy,s*.854,.433,1.745,.065,.009,.625);
      d.bar(trim,.042,vec(s*.79,.42,1.184),vec(s*.79,1.077,1.184));
      d.bar(trim,.038,vec(s*.79,1.077,1.184),vec(s*.684,1.592,1.061));
      d.bar(trim,.051,vec(s*.791,.424,.472),vec(s*.785,1.055,.046));
      d.bar(trim,.052,vec(s*.79,.42,2.267),vec(s*.806,1.088,2.25));
      d.bar(trim,.036,vec(s*.806,1.079,2.25),vec(s*.675,1.572,1.631));
    }
    d.finish();
  }
}

function sideDoors(parent,x,z) {
  return {FL:hinge(parent,x,z),FR:hinge(parent,-x,z)};
}
function truckCab(model) {
  const b=model.body, doors=sideDoors(b,1.196,3.756);
  const cuts=[];
  for (const s of [-1,1]) {
    const p=s>0?doors.FL:doors.FR;
    cuts.push(panel(p,s,[[2.43,1.845],[3.748,1.845],[3.748,3.224],[2.43,3.224]],1.04,1.25));
  }
  splitCab(b,cuts);
  cabin(b,1.1,1.79,2.425,3.772,3.04);
  for (const p of Object.values(doors)) {
    const s=Math.sign(p.position.x);
    doorCard(p,s,1.137,[[2.454,1.89],[3.719,1.89],[3.719,2.458],[2.454,2.458]]);
    const d=details(p);
    d.box(alloy,s*1.227,2.347,2.666,.062,.061,.231);
    for (const y of [2.668,3.013]) d.bar(alloy,.016,vec(s*1.19,y,3.652),vec(s*1.58,y,3.61));
    d.box(rubber,s*1.578,2.842,3.61,.182,.458,.095,.037);
    d.box(alloy,s*1.578,2.842,3.565,.148,.416,.016,.007);
    for (const z of [2.492,3.7]) d.box(0xa3211b,s*1.19,2.835,z,.073,.774,.109);
    for (const y of [2.478,3.193]) d.box(0xa3211b,s*1.19,y,3.09,.071,.061,1.31);
    d.finish();
  }
  return doors;
}
function mackDoors(model) {
  const b=model.body, doors=sideDoors(b,.959,5.246);
  const cuts=[];
  for (const s of [-1,1]) {
    const p=s>0?doors.FL:doors.FR;
    cuts.push(panel(p,s,[[4.40,1.3],[5.204,1.3],[5.287,1.458],[5.287,2.023],[5.084,2.575],[4.322,2.575],[4.315,1.431]],.802,1.466));
    // Mirror heads and their upper and lower brackets sit above the
    // stamped skin but are bolted to it, not to the windscreen pillar.
    cuts.push(panel(p,s,[[4.689,1.613],[5.16,1.613],[5.16,2.62],[4.689,2.62]],1.001,1.46));
  }
  splitCab(b,cuts,o=>!/grain|chassis|wheel|light|particle|effect|tank/i.test(o.name));
  return doors;
}
function buggyDoors(model) {
  const b=model.body, doors={FL:hinge(b,.71,.63),FR:hinge(b,-.797,.63)};
  const cuts=[];
  for (const s of [-1,1]) {
    const p=s>0?doors.FL:doors.FR;
    cuts.push(panel(p,s,[[.956,.38],[1.436,.38],[1.536,1.035],[.626,1.052],[.702,.677]],.52));
    cuts.push(panel(p,s,[[.626,1.052],[.867,1.049],[.76,1.22],[.58,1.22]],.52));
  }
  splitCab(b,cuts);
  for (const p of Object.values(doors)) {
    const s=Math.sign(p.position.x);
    doorCard(p,s,Math.abs(p.position.x)-.116,[[.976,.421],[1.395,.421],[1.48,.986],[.667,.991],[.753,.702]]);
  }
  return doors;
}
function glassGate(parent,s,x,z,bottom,top,length,glass) {
  const p=hinge(parent,s*x,z);
  const frame=details(p);
  const middle=(bottom+top)*.5;
  const pane=new THREE.Mesh(new THREE.BoxGeometry(.017,top-bottom,length),glass);
  pane.position.set(0,middle,length/2);
  p.add(pane);
  for(const y of [bottom,top]) frame.box(rubber,x*s,y,z+length/2,.043,.044,length);
  for(const end of [z,z+length]) frame.box(rubber,x*s,middle,end,.043,top-bottom,.042);
  frame.box(alloy,s*(x+.03),middle,z+length-.096,.039,.166,.04);
  frame.finish();
  return p;
}
function netDoors(model) {
  const doors=sideDoors(model.body,.9,1.195);
  for (const p of Object.values(doors)) {
    const x=p.position.x;
    p.position.y=1.362;
    const d=details(p);
    for(let i=0;i<=10;i++) d.box(rubber,x,1.545,1.195+i*.099,.013,.365,.017);
    for(let i=0;i<=4;i++) d.box(rubber,x,1.363+i*.091,1.69,.014,.017,1.01);
    d.box(0xd4341b,x,1.727,1.45,.024,.048,.096);
    d.finish();
  }
  return doors;
}
function pickerDoor(model) {
  const b=model.body,p=hinge(b,.789,5.883);
  // Glass and the small black latch fit between the stationary grab rails.
  splitCab(b,[panel(p,1,[[5.199,2.365],[5.718,2.365],[5.925,3.804],[4.829,3.804],[4.819,3.557]],.62,.864)],
    o=>/windowLeft|^interior|^cp690_vis/.test(o.name));
  const d=details(p);
  d.bar(trim,.0165,vec(.761,2.385,5.2),vec(.751,3.79,4.852));
  d.bar(trim,.019,vec(.769,3.18,4.984),vec(.77,3.18,5.191));
  d.finish();
  return {D:p};
}
function caseDoor(model) {
  const b=model.body,p=hinge(b,1.461,.413);
  const outline=[[.417,1.617],[1.434,1.617],[1.516,1.835],[1.455,2.672],[1.268,3.179],[1.15,3.224],[.417,3.224]];
  splitCab(b,[panel(p,1,outline,1.327,1.511)],o=>/cabin_138|windows(In|Out)|decal_015/.test(o.name));
  // The upper, not the undercarriage, carries the operator's door.
  model.upper.attach(p);
  return {D:p};
}

function wrapHinge(node) {
  const group=hinge(node.parent,node.position.x,node.position.z,node.position.y);
  group.add(node); node.position.set(0,0,0);
  return group;
}

// Called once per assembled vehicle. Positive local Y rotation moves a
// rear-hinged left door outward. Front-hinged doors use the opposite sign.
export function installDoors(v) {
  const m=v.model, n=v.name;
  let doors, angle=1.12, driver='FR', axis='y', label='door';
  switch(n) {
    case 'bmw':
      doors=m.doors;
      carTrim(m,n,doors);
      break;
    case 'suv': case 'ute':
      doors=passengerCar(m,n);
      carTrim(m,n,doors);
      break;
    case 'truck': doors=truckCab(m); break;
    case 'mack': doors=mackDoors(m); break;
    case 'buggy': doors=buggyDoors(m); driver='FL'; angle=-1.07; break;
    case 'trophy':
      doors=netDoors(m); axis='z'; angle=2.73; label='window net'; break;
    case 'dozer':
      doors={FL:glassGate(m.body,1,.844,-.238,1.542,2.623,1.321,m.doorGlass),
        FR:glassGate(m.body,-1,.844,-.238,1.542,2.623,1.321,m.doorGlass)};
      angle=-1.29; driver='FL'; break;
    case 'tractor': case 'tele':
      doors={D:m.door}; angle=n==='tractor'?1.38:1.3; break;
    case 'picker':
      doors=pickerDoor(m); angle=-1.15; break;
    case 'cx':
      doors=caseDoor(m); angle=1.42; break;
    case 'exc':
      doors={D:wrapHinge(m.nodes.door)}; angle=1.48; break;
    case 'rx':
      doors={D:wrapHinge(m.nodes.doorLeft_ANIM)}; angle=-1.25; break;
    case 'duster': case 'gyro':
      doors={D:m.canopy}; axis='z'; angle=1.12; label='canopy'; break;
    default: return;
  }
  v.doors={};
  for (const [k,obj] of Object.entries(doors)) {
    const max=k.endsWith('L')?-angle:angle;
    obj.name='Opening '+n+' '+k;
    v.doors[k]={obj,max,axis,label,a:0,tgt:0,slamT:0};
  }
  v.door=v.doors[driver] || v.doors.D;
  m.door=v.door.obj;
  m.doors=doors;
}
