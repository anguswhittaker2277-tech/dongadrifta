import * as THREE from 'three';
import { bridges, bridgeRise, TOWN, roadSurface, roadAccess, sections, onForecourt, LANE, PARALLEL } from '../warren-road.mjs';
import { streetside } from './detail.mjs';
import { rails, streams, areas, buildings } from './streets.mjs';
import { footprints } from './footprints.mjs';

// Group fixed geometry by location, not by property. A view across a block
// costs one draw for the buildings and one for the street surfaces in each cell.
function meshData() {
  const position=[],colour=[],uv=[];
  const rgb=new THREE.Color();
  function face(points,tint) {
    rgb.setHex(tint);
    for (let i=2;i<points.length;i++) {
      for (const [x,y,z] of [points[0],points[i-1],points[i]]) {
        position.push(x,y,z);
        colour.push(rgb.r,rgb.g,rgb.b);
        uv.push((x+y)/16,(z-y)/16);
      }
    }
  }
  function finish(group,mat) {
    if (!position.length) return;
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(position,3));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(colour,3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    geo.computeVertexNormals();
    const mesh=new THREE.Mesh(geo,mat);
    mesh.receiveShadow=true;
    group.add(mesh);
  }
  return {face,finish};
}
function fill(face,points,h,c) {
  const contour=points.map(([x,z])=>new THREE.Vector2(x,z));
  for (const ids of THREE.ShapeUtils.triangulateShape(contour,[])) {
    face(ids.map(i=>[points[i][0],h,points[i][1]]),c);
  }
}
function between(a,b,t) {
  return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
}

export function makeTown({sector,batch,solid,random,grainMap}) {
  const cells=new Map(), landscape=meshData();
  function cell(x,z) {
    const i=Math.floor(x/240),j=Math.floor(z/240),id=i+64*j;
    if (!cells.has(id)) {
      const group=sector(TOWN.x+240*i+120,TOWN.z+240*j+120,278);
      group.position.set(TOWN.x,0,TOWN.z);
      cells.set(id,{group,streets:meshData(),walls:meshData(),props:batch(group)});
    }
    return cells.get(id);
  }
  const ground=(x,z)=>.2+bridgeRise(TOWN.x+x,TOWN.z+z);
  function strip(points,half,tint,y,lines=false,parking=false) {
    for (let i=1;i<points.length;i++) {
      const [x,z]=points[i-1], [x1,z1]=points[i];
      const length=Math.hypot(x1-x,z1-z);
      if (length<.01) continue;
      const dx=(x1-x)/length, dz=(z1-z)/length;
      function at(d,s,h) {
        const u=x+d*dx+s*dz,v=z+d*dz-s*dx;
        return [u,h+(y<.02?.2:ground(u,v)),v];
      }
      // Small chords keep the carriageway on the same grade as the wheels.
      const step=lines?6:32;
      for (let d=0;d<length;d+=step) {
        const end=Math.min(length,d+step);
        const {face}=cell(x+dx*d,z+dz*d).streets;
        const a=d===0?-Math.min(half*.26,1.6):d;
        const b=end===length?end+Math.min(half*.26,1.6):end;
        face([at(a,-half,y),at(b,-half,y),at(b,half,y),at(a,half,y)],tint);
        if (parking) {
          for (const side of [-1,1]) {
            const k=LANE*side;
            face([at(d,k-.06,y+.01),at(end,k-.06,y+.01),at(end,k+.06,y+.01),at(d,k+.06,y+.01)],0xdcd7c8);
          }
        }
        if (parking && half>7) {
          for (const k of [-.13,.13]) {
            face([at(d,k-.056,y+.01),at(end,k-.056,y+.01),at(end,k+.056,y+.01),at(d,k+.056,y+.01)],0xe1deca);
          }
        } else if (lines && length>13 && end-d>3 && d%12===0) {
          face([at(d,-.069,y+.017),at(d+3,-.069,y+.017),at(d+3,.069,y+.017),at(d,.069,y+.017)],0xe2dfcb);
        }
      }
    }
  }
  // Streams, railway alignments and public open spaces use the same projected
  // points as the minimap. The large rural parcels stay in the terrain shader.
  for (const [type,,points] of areas) {
    const c={residential:0xaba373,industrial:0xa99780,park:0x708348,pitch:0x859d59,swimming_pool:0x69b5c6,water:0x556c64,
      wetland:0x627855,recreation_ground:0x889553,golf_course:0x7d9054,cemetery:0x898764}[type];
    if (c) fill(landscape.face,points,type==='residential'?.204:.207,c);
  }
  for (const [w,p] of streams) {
    strip(p,w/2+3,0x58694f,.011);
    strip(p,w/2,0x526f68,.014);
    if (w<20) continue;
    for (let i=1;i<p.length;i++) {
      const a=p[i-1], b=p[i], n=Math.hypot(b[0]-a[0],b[1]-a[1])/16;
      for (let k=0;k<n;k++) {
        const [u,v]=between(a,b,k/n), offset=(random()<.5?1:-1)*(w/2+4+random()*14);
        const x=u+(b[1]-a[1])*offset/(16*n), z=v-(b[0]-a[0])*offset/(16*n);
        if (roadAccess(TOWN.x+x,TOWN.z+z) && !roadSurface(TOWN.x+x,TOWN.z+z)) cell(x,z).props.tree(x,.2,z,.7+random()*.7,true,random()*6);
      }
    }
  }
  for (const line of rails) strip(line,1.35,0x786653,.018);
  for (const [name,w,kind,bridge,points] of sections) {
    const main=kind===0 && (w>4 || w===3.65) && !bridge;
    // Grass verges and street trees along built-up blocks, kept clear of
    // junctions and the river. Thin LOD geometry keeps long views cheap.
    if (kind===0 && w>=3.5 && !bridge && name) {
      for (let i=1;i<points.length;i++) {
        const a=points[i-1],b=points[i], dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
        if (len<1) continue;
        streetside({cell,solid,random},name,w,a,b);
        if (Math.hypot(...a)>875) continue;
        const cbd=w>=PARALLEL;
        strip([a,b],w+(cbd?4:5.5),cbd?0xb57e62:0x87884e,.017);
        strip([a,b],w+1.65,0xc7ae94,.02);
        for (let d=11;d<len-6;d+=16+random()*21) {
          const side=random()<.5?-1:1, k=side*(w+2.4+random()*1.6);
          const x=a[0]+(dx*d+dz*k)/len,z=a[1]+(dz*d-dx*k)/len;
          const wx=x+TOWN.x,wz=z+TOWN.z;
          if (onForecourt(x,z) || Math.hypot(x,z)<55 || !roadAccess(wx,wz) || roadSurface(wx,wz) || bridgeRise(wx,wz)>0) continue;
          const p=cell(x,z).props, scale=.64+random()*.6;
          p.put('trunk',0x756856,x,2.7*scale,z,.24*scale,5.3*scale,.24*scale);
          for (let j=0;j<4;j++) {
            const h=scale*(2+random()*1.4);
            p.put('leaf',j%2?0x58633a:0x71784b,x+(random()-.5)*4,scale*(4.8+j*.9),z+(random()-.5)*4,h,h*.8,h,random()*6);
          }
          p.shadow(x,.25,z,10*scale,9*scale);
        }
      }
    }
    const width=bridge && w>2?5:w;
    if (kind===0 && !bridge) strip(points,width+(width>=PARALLEL?.28:.7),width>=PARALLEL?0xbfb6a5:0xae9676,.021);
    strip(points,width,[0x565554,0xaf9073,0xc1b69f][kind],kind===2?.023:.035,main,w>=PARALLEL);
  }

  for (const bridge of bridges) {
    const {x,z,len,yaw,dx,dz}=bridge;
    for (const s of [-1,1]) {
      const u=x-TOWN.x+dz*s*4.95,v=z-TOWN.z-dx*s*4.95;
      const b=cell(u,v).props;
      b.box(0x99958b,u,1.37,v,.6,.96,len,yaw);
      b.box(0xbfc4be,u,2.05,v,.24,.22,len,yaw);
      b.box(0xd0d3cd,u,2.51,v,.12,.13,len,yaw);
      for(let i=1;i<len;i+=3) b.box(0xbfc4be,u+i*dx-len*dx/2,2.12,v+i*dz-len*dz/2,.13,.93,.15,yaw);
      solid(u,2.06,v,.34,1.13,len,yaw);
    }
  }

  // Extrude the actual outline. A pitched roof follows the longest edge of a
  // four-sided house. Complex commercial roofs retain all the mapped corners.
  function building(points,estimate,type) {
    const [x,z]=points[0], u=.6*x+.8*z,v=-.8*x+.6*z;
    // The servo has a custom exterior on this mapped building.
    if (x===419.8 && z===-384.2) return;
    const highStreet=Math.abs(u)<205 && Math.abs(v)<65;
    const club=u>11 && u<20 && v<0 && v>-24;
    const church=type==='church';
    const height=church?9:club?7.2:highStreet?4.8:Math.max(2.9,Math.min(16,estimate>0?estimate:3.15+random()*1.1));
    const y=.2+height;
    const {walls:{face},streets,props}=cell(x,z);
    const centre=points.reduce((p,q)=>[p[0]+q[0]/points.length,p[1]+q[1]/points.length],[0,0]);
    // Ambient shade and a small lawn around each dwelling.
    const expand=(scale,ox,oz)=>points.map(([x,z])=>[centre[0]+(x-centre[0])*scale+ox,centre[1]+(z-centre[1])*scale+oz]);
    if (!highStreet && !church) fill(streets.face,expand(1.38,0,0),.211,random()<.6?0x94945f:0xa29a70);
    fill(streets.face,expand(1.06,-1.7,1.6),.216,0x686042);
    const choose=a=>a[Math.floor(random()*a.length)];
    const colour=church?0x99513c:club?0xe2cfad:choose([0xc79573,0xddcbb2,0xe0dbca,0xa56047,0xb4a08c,0xa49d87]);
    const roof=church?0x58675f:choose([0xa2a5a1,0xb5afa5,0x7a8980,0xb8b6ac,0x8d5342,0x777e79]);
    let longest=0,index=0;
    for (let i=0;i<points.length;i++) {
      const a=points[i],b=points[(i+1)%points.length];
      const len=Math.hypot(b[0]-a[0],b[1]-a[1]);
      if (len<.04) continue;
      if (len>longest) {longest=len; index=i;}
      const yaw=Math.atan2(a[1]-b[1],b[0]-a[0]);
      if (points.length!==4) solid((a[0]+b[0])/2,.2+height/2,(a[1]+b[1])/2,len,height,.23,yaw);
      const side=(t,h)=>[a[0]+t*(b[0]-a[0]),h,a[1]+t*(b[1]-a[1])];
      face([side(0,.15),side(1,.15),side(1,y),side(0,y)],colour);
      face([side(0,y),side(1,y),side(1,y+.18),side(0,y+.18)],roof);
      // Window panes sit just clear of either winding of the outline.
      if (len>3 && len<55) {
        const n=Math.min(6,Math.floor(len/3));
        for (let j=0;j<n;j++) {
          const t=(j+.5)/n, r=(highStreet?1.23:.72)/len;
          for (const d of [-.025,.025]) {
            const pane=(k,h)=>{const p=side(k,h);p[0]+=d*Math.sin(yaw);p[2]+=d*Math.cos(yaw);return p;};
            const sill=church?2.2:highStreet?.62:1.32,top=church?6.85:highStreet?3.1:2.55;
            face([pane(t-r,sill),pane(t+r,sill),pane(t+r,top),pane(t-r,top)],0x434c4d);
            if (church) face([pane(t-r,top),pane(t,top+.94),pane(t+r,top)],0x434c4d);
          }
        }
      }
    }
    if (points.length===4) {
      const [a,b,c,d]=[0,1,2,3].map(i=>points[(index+i)%4]);
      const mid=between(a,c,.5),depth=Math.hypot(a[0]-d[0],a[1]-d[1]);
      const yaw=Math.atan2(a[1]-b[1],b[0]-a[0]);
      solid(mid[0],.2+height/2,mid[1],longest,height,depth,yaw);
      if (!highStreet && depth<20) {
        if (longest>7 && depth>4) {
          // Low eaves on the long sides, and a recessed entry.
          for (const s of [-1,1]) {
            const dist=s*(depth/2+.22), x=mid[0]+dist*Math.sin(yaw), z=mid[1]+dist*Math.cos(yaw);
            props.box(roof,x,y+.065,z,longest+.45,.17,.62,yaw);
            props.box(0x625043,x,1.39,z,1.05,2.39,.08,yaw);
          }
        }
        const top=p=>[p[0],y+.17,p[1]], ridge=p=>[p[0],y+.17+depth*.175,p[1]];
        const left=ridge(between(a,d,.5)),right=ridge(between(b,c,.5));
        face([top(a),top(b),right,left],roof);
        face([top(c),top(d),left,right],roof);
        face([top(a),left,top(d)],colour);
        face([top(b),right,top(c)],colour);
        return;
      }
    }
    fill(face,points,y+.17,roof);
  }
  for (const [type,p] of buildings) building(p,0,type);
  for (const [h,p] of footprints) building(p,h,'');
  const surfaces=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide,map:grainMap,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
  const masonry=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  const land=sector(TOWN.x,TOWN.z,4600);
  land.position.set(TOWN.x,0,TOWN.z);
  landscape.finish(land,surfaces);
  for (const {group,streets,walls,props} of cells.values()) {
    streets.finish(group,surfaces); walls.finish(group,masonry); props.finish();
  }
  return surfaces;
}
