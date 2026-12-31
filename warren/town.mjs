import { TOWN, approachRise } from '../warren-road.mjs?v=3';
import { paintTiles, townMaterials, T, SIZE } from './tiles.mjs?v=3';
import { mesher, frame, signSheet } from './kit.mjs?v=3';
import { painter, streets, centre, CELL } from './ground.mjs?v=3';
import { makeScenery, shades } from './scenery.mjs?v=3';
import { mainStreet } from './main-street.mjs?v=4';
import { hangDoors } from './doors.mjs?v=1';
import { makeHouses } from './houses.mjs?v=3';
import { makeLandmarks, KEPT } from './landmarks.mjs?v=3';
import { makeVerges } from './verges.mjs?v=3';
import { makeSigns } from './signs.mjs?v=4';
import * as THREE from 'three';

const rise=(x,z)=>approachRise(TOWN.x+x,TOWN.z+z);
const xy=(u,v)=>[.6*u-.8*v,.8*u+.6*v], uv=(x,z)=>[.6*x+.8*z,-.8*x+.6*z];
// Mapped outlines that the hand-built main street replaces, as [u0, u1, v0, v1].
const BUILT=[[-275,340,-75,90],[13,33,-131,-73],[-28,-12,-95,-71]];
// Buildings on the shire plan inside that area which aren't shopfronts.
const PLOTS=[['shed',195.4,204.6,-59,-54],['shed',-144.3,-134.5,-56.3,-41.4],['shed',259.4,267,-58,-47],
  ...[[200.5,212.4,71,88.5],[252,269,67,82],[286.6,298.4,23.8,43.3],[286.6,298.9,54.3,64.5],[306.9,321.6,26.4,46.2],[304.8,325.3,67,83],[330,338.5,27.4,40.9],[327.7,338.6,69,82.5],
    [-257.9,-246.7,-38.3,-22],[-271.4,-262.3,-39.9,-21.6],[-267,-246,68,85]].map(p=>['detached',...p])];

// Ground that gardens and street trees stay off: the bowling greens and the park gate.
const OPEN=[[-112,-26,-265,-221],[-68,-18,-300,-262],[-132,-46,-341,-318],[300,309,11,16],[40,54,-88,-74]];
// Outlines traced from the air that took in more than a building: the servo's
// canopy, and St Mary's classrooms together with the bowling green behind them.
const MISREAD=[[419.8,-384.2],[155.9,-167.9]];
const SCHOOL=[[155.9,-167.9],[120.9,-172.3],[121.7,-179],[117.9,-182.2],[122.2,-183],[123.6,-193.8],[104.1,-196.2],[101,-192.6],[100,-198.4],[81.9,-200.7],[69.7,-186.6],[81.1,-176.8],[107.3,-181.3],[104.4,-159.2],[152,-153.2]];

// Fixed geometry is grouped by location, not by property, so a view across a
// block costs a handful of draws per 240 m cell however much stands there.
// still: called with a picture that's finished with, so a phone can pack it small
export function makeTown({sector,solid,random,still=t=>t}) {
  const materials=townMaterials(still(paintTiles(random))), signs=signSheet(), cells=new Map(), doors=hangDoors({xy});
  // Cells out in the paddocks hold little, so nine of them share one.
  function cellAt(i,j) {
    const n=i<-6 || i>5 || j<-6 || j>5?3:1, a=Math.floor(i/n),b=Math.floor(j/n), id=(a+64*b)*4+n;
    if (!cells.has(id)) {
      const x=TOWN.x+n*CELL*(a+.5),z=TOWN.z+n*CELL*(b+.5),r=n*CELL*.75, group=sector(x,z,r);
      group.position.set(TOWN.x,0,TOWN.z);
      cells.set(id,{group,x,z,r,far:false,crowns:[],signs,wall:mesher(),leaf:mesher(),ground:mesher(),raised:mesher(),shade:shades(),trees:new Map()});
      doors.room(cells.get(id));
    }
    return cells.get(id);
  }
  const cellOf=(x,z)=>cellAt(Math.floor(x/CELL),Math.floor(z/CELL));

  // Street metres: u along Dubbo Street, v along Burton Street.
  const street=(u,v,phi)=>{ const [x,z]=xy(u,v); return doors.fit(frame(cellOf(x,z),x,z,TOWN.yaw+phi)); };
  street.along=(p,q)=>({f:street(p[0],p[1],Math.atan2(p[1]-q[1],q[0]-p[0])),len:Math.hypot(q[0]-p[0],q[1]-p[1])});
  // Flat roofs and awnings that turn a corner.
  function deck(points,y,tile,colour,down) {
    let s=0; points.forEach(([a,b],i)=>{ const [c,d]=points[(i+1)%points.length]; s+=a*d-c*b; });
    const p=(s>0)!==down?[...points].reverse():points, [w,h]=SIZE[T[tile]], [x,z]=xy(...p[0]);
    cellOf(x,z).wall.poly(p.map(([u,v])=>{ const [x,z]=xy(u,v); return [x,y,z]; }),T[tile],([x,,z])=>[(.6*x+.8*z)/w,(-.8*x+.6*z)/h],colour);
  }
  street.deck=(ring,top,low,colour,soffit)=>{ deck(ring,.2+top,'iron',colour,false); if (low!=null) deck(ring,.2+low,'batten',soffit??colour,true); };

  // Shops first, because everything else has to keep clear of them.
  const blocks=[], floors=[];
  mainStreet({street,random,tiles:T,floor:(...a)=>floors.push(a),block:(u0,u1,v0,v1,h)=>{
    const [x,z]=xy((u0+u1)/2,(v0+v1)/2); solid(x,.2+h/2,z,u1-u0,h,v1-v0,TOWN.yaw); blocks.push([u0,u1,v0,v1]);
    cellOf(x,z).shade.skirt([[u0,v0],[u1,v0],[u1,v1],[u0,v1]].map(p=>xy(...p)),.24,1.6,.55);
  }});

  blocks.push(...OPEN);
  const paint=painter(cellAt), scenery=makeScenery({cellOf,street,solid,random,rise});
  const within=(list,x,z,gap)=>{ const [u,v]=uv(x,z); return list.some(([a,b,c,d])=>u>a-gap && u<b+gap && v>c-gap && v<d+gap); };
  const houses=makeHouses({cellOf,paint,solid,scenery,rise,keep:KEPT,
    skip:(x,z,p)=>within(BUILT,x,z,0) || MISREAD.some(([a,b])=>p[0][0]===a && p[0][1]===b),
    claimed:(x,z,gap)=>within(blocks,x,z,gap),
    extra:[...PLOTS.map(([t,a,b,c,d])=>[t,[[a,c],[b,c],[b,d],[a,d]].map(p=>xy(...p))]),['school',SCHOOL]]});
  let gaps=new Map(), places;
  const verges=makeVerges({cellOf,paint,solid,scenery,houses,random,rise,gaps:{get:l=>gaps.get(l)}});
  const k={paint,cellOf,street,signs,solid,random,rise,xy,...scenery,
    tree:(kind,u,v,size,o)=>scenery.tree(kind==='street'?'round':kind,...xy(u,v),size,{hard:true,...o}),
    car:(u,v,a)=>scenery.parked(...xy(u,v),TOWN.yaw-a),
    country:verges.country,
    lots:joined=>{ gaps=joined.gaps; houses.build(); places=makeLandmarks({houses,cellOf,paint,solid,scenery}); }
  };
  const {nodes}=streets(k);
  centre(k);
  for (const [p,,tile,colour] of floors) paint.flat(p.map(([u,v])=>xy(u,v)),tile,colour,{street:true});
  places.decks(); places.servo();
  makeSigns({cellOf,street,board:scenery.board,solid,nodes,clear:houses.clear});
  verges.planting(); verges.power(); verges.river(); verges.paddocks(); verges.yards();

  const shadow=new THREE.MeshBasicMaterial({color:0x160e09,vertexColors:true,transparent:true,depthWrite:false,opacity:.6,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-4});
  // The ground is painted in order without depth, then the bridge approaches over
  // it. A last pass gives those their depth, for the shadows that come later.
  const variant=o=>{ const m=materials.ground.clone(), {onBeforeCompile,customProgramCacheKey}=materials.ground; return Object.assign(m,{onBeforeCompile,customProgramCacheKey,...o}); };
  const paintwork=variant({depthWrite:false,polygonOffsetUnits:-4}), depth=new THREE.MeshBasicMaterial({colorWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-4});
  for (const cell of cells.values()) {
    const {group,wall,leaf,ground,raised,shade}=cell;
    const base=ground.finish(group,paintwork); if (base) base.renderOrder=1;
    const slope=raised.finish(group,paintwork); if (slope) { slope.renderOrder=2; const mesh=new THREE.Mesh(slope.geometry,depth); mesh.renderOrder=3; group.add(mesh); }
    cell.cut?.(); wall.finish(group,materials.wall); cell.fine=leaf.finish(group,materials.leaf); shade.finish(group,shadow);
    scenery.finish(cell,materials);
  }

  // Lettering, wires and lamp light for the lot, out to the furthest entry sign.
  const whole=sector(TOWN.x,TOWN.z,2000); whole.position.set(TOWN.x,0,TOWN.z);
  const letters=signs.mesh.finish(null), sheet=signs.material(); still(sheet.map);
  if (letters) {
    const t=letters.attributes.tile, uv=new Float32Array(t.count*2);
    for (let i=0;i<t.count;i++) { uv[i*2]=t.getX(i); uv[i*2+1]=t.getY(i); }
    letters.setAttribute('uv',new THREE.BufferAttribute(uv,2)); letters.deleteAttribute('tile'); letters.deleteAttribute('color');
    whole.add(new THREE.Mesh(letters,sheet));
  }
  const wires=verges.finish(whole), glow=scenery.glow(whole);
  // The doors that open: all of them are along the main street.
  const [mx,mz]=xy(70,0), indoors=sector(TOWN.x+mx,TOWN.z+mz,170); indoors.position.set(TOWN.x,0,TOWN.z); doors.build(indoors,materials.wall);
  return {
    cells,signs,doors,
    light(day,wet) {
      materials.light(day,wet);
      sheet.emissive.setScalar(.5*(1-day));
      shadow.opacity=.16+.44*day;
      glow.visible=day<.96; glow.material.opacity=1-day;
    },
    // From a plane, far trees get simpler, fences and garden bushes drop out,
    // and the wires go before they turn into a grey haze.
    seen({x,y,z}) {
      wires.visible=y<60;
      for (const cell of cells.values()) {
        const far=Math.hypot(x-cell.x,y,z-cell.z)>cell.r+320;
        if (far===cell.far) continue;
        cell.far=far; if (cell.fine) cell.fine.visible=!far;
        for (const mesh of cell.crowns) mesh.geometry=mesh.userData.shapes[+far];
      }
    }
  };
}
