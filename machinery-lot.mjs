// The old equipment is baked into the drone mesh. Its footprints stay put
// when a tool moves or changes size. Distances are metres in the levelled yard.
import * as T from 'three';

// Each footprint runs from u0 to u1 along the row, v0 to v1 across it.
// Leave the track between machines and the edges of the road in the scan.
function strip(x,z,angle,height,boxes) {
  const min=i=>Math.min(...boxes.map(b=>b[i]));
  const max=i=>Math.max(...boxes.map(b=>b[i]));
  return {x,z,c:Math.cos(angle),s:Math.sin(angle),height,boxes,u0:min(0),u1:max(1),v0:min(2),v1:max(3)};
}
const west=(height,boxes)=>strip(54,10,1.227,height,boxes);
const verge=strip(69,-4.6,.505,.048,[
  [-.8,7,-1.1,1.3], [5.7,16.7,-3.8,1.5], [16,28,-2.5,2],
  [27,39,-1.6,1.9], [38,47.8,-1.6,3.1]
]);
const rows=[
  west(.13,[[-5.8,-2,-2.2,4],[-3,5,-1,4.5],[-1.3,5.3,-7,1.8],[6.3,13,-6.5,3.2]]),
  west(.13,[[17,24,-3.8,2],[23,30.5,-4.7,2.8]]),
  west(.182,[[42.15,46.5,-13.1,.5],[46,53.4,-7.8,.3]]),
  verge
];

function point(row,u,v) {
  return [row.x+u*row.c-v*row.s,row.z+u*row.s+v*row.c];
}

// Keep a clear approach from the middle. The tank couples nose first, so
// its mounting rails point the opposite way to the three-point linkage.
export const lotParking={
  tiller:{hitch:[54.7,19.8],yaw:-1.287},
  disc:{hitch:[51,12],yaw:-1.38},
  // Next bay along, set back to align the shorter ripper with the tiller’s rear roller.
  ripper:{hitch:[58.4,26.7],yaw:-1.287},
  dragbucket:{hitch:[60.6,33.2],yaw:-1.287},
  lister:{hitch:point(verge,12.05,1.04),yaw:-.505},
  gasRig:{hitch:point(verge,32.35,1.33),yaw:-.505},
  planter:{hitch:point(verge,42.55,1.65),yaw:-.505},
  tank:{hitch:point(verge,22,0),yaw:Math.PI-.505}
};

const blend=1.9;
function edge(row,u,v) {
  let d=Infinity;
  for (const [u0,u1,v0,v1] of row.boxes) {
    const du=Math.max(u0-u,u-u1), dv=Math.max(v0-v,v-v1);
    d=Math.min(d,du>0 && dv>0 ? Math.hypot(du,dv) : Math.max(du,dv));
  }
  return d;
}

// Do this once, before building either render tiles or the collision BVH.
// Ease the existing ground up to the new edge. Only discard triangles with
// all three vertices inside the same strip, so no gap can escape the repair.
export function gradeMachineryLot(pos) {
  const masks=new Uint8Array(pos.count);
  for (let i=0;i<pos.count;i++) {
    const x=pos.getX(i), z=pos.getZ(i);
    if (x<43 || x>117 || z< -13 || z>66) continue;
    for (let j=0;j<rows.length;j++) {
      const r=rows[j], dx=x-r.x, dz=z-r.z;
      const d=edge(r,dx*r.c+dz*r.s,dz*r.c-dx*r.s);
      if (d>=blend+1) continue;
      if (d<=0) masks[i]=1<<j;
      const t=T.MathUtils.smoothstep(d,blend,blend+1);
      pos.setY(i,T.MathUtils.lerp(r.height-.008,pos.getY(i),t));
      break;
    }
  }
  return masks;
}

// Mix several scales of grain into a seamless tile. Match the changing
// colour of the bare ground and the lighter wheel tracks separately below.
function dirt(rng) {
  const c=document.createElement('canvas'), n=256;
  c.width=c.height=n;
  const ctx=c.getContext('2d');
  ctx.fillStyle='#ccc'; ctx.fillRect(0,0,n,n);
  const tile=document.createElement('canvas');
  for (const size of [8,16,32,64,128]) {
    tile.width=tile.height=size;
    const layer=tile.getContext('2d'), pixels=layer.createImageData(size,size);
    for (let i=0; i<pixels.data.length; i+=4) {
      const tone=rng()*255;
      pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=tone;
      pixels.data[i+3]=255;
    }
    layer.putImageData(pixels,0,0);
    ctx.globalAlpha=size<=32 ? .15 : .085;
    ctx.drawImage(tile,0,0,n,n);
  }
  const t=new T.CanvasTexture(c);
  t.wrapS=t.wrapT=T.RepeatWrapping; t.anisotropy=4;
  return t;
}

const {smoothstep,lerp}=T.MathUtils;
function soilTone(r,u,v,rng) {
  // The back road runs from dark loam at the container end to pale sand
  // by the dam. The worn lane down the west side curves towards the truck.
  const grain=rng()-.5, drift=.23*Math.sin(u*1.3)+.38*grain;
  let base;
  if (r===verge) {
    const sand=smoothstep(u+drift,10,20);
    const track=smoothstep(v+drift,-4.6,-2.5)*(1-smoothstep(v+drift,1.5,5));
    base=.3+sand*(.06+.35*track)+.09*smoothstep(u,36,46);
  } else {
    const lane=5.2-.135*u+drift;
    const track=1-smoothstep(Math.abs(v-lane),.2,1.65);
    base=.17+.14*smoothstep(u,5,48)+.56*track*smoothstep(u,4,11);
  }
  const light=base*(1+.48*grain+.11*Math.sin(u*.77+v)+.07*Math.cos(v*1.8-u*.41));
  return [light,light*lerp(.66,.77,base),light*lerp(.46,.63,base)];
}

export function machineryGround(rng) {
  const xyz=[], uv=[], rgba=[], indices=[];
  for (const r of rows) {
    const w=r.u1-r.u0+2*blend, h=r.v1-r.v0+2*blend;
    const nx=Math.ceil(w/.56), nz=Math.ceil(h/.56);
    for (let j=0;j<=nz;j++) for (let i=0;i<=nx;i++) {
      const u=r.u0-blend+i*w/nx, v=r.v0-blend+j*h/nz;
      const [x,z]=point(r,u,v), k=xyz.length/3;
      xyz.push(x,r.height,z);
      uv.push(u/11,v/8);
      const alpha=1-smoothstep(edge(r,u,v),.14,blend-.74*rng());
      rgba.push(...soilTone(r,u,v,rng),alpha);
      if (i && j) {
        const a=k-nx-2;
        if (rgba[a*4+3] || rgba[(a+1)*4+3] || rgba[(k-1)*4+3] || alpha)
          indices.push(a,k-1,k,a,k,a+1);
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('color',new T.Float32BufferAttribute(rgba,4));
  g.setIndex(indices);
  const mat=new T.MeshBasicMaterial({map:dirt(rng),vertexColors:true,transparent:true,alphaTest:.01});
  mat.userData.wet=1; mat.userData.scan=1; // ddShadowify already applies the daylight tint
  const mesh=new T.Mesh(g,mat);mesh.name='East machinery lot';
  return mesh;
}
