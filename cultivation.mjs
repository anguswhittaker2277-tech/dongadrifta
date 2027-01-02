// One bit per operation per square metre across the farm and original yard.
import {farmBounds} from './wingfield.mjs';
const left=farmBounds.x0, top=farmBounds.z0, width=270-left, height=farmBounds.z1-top;
export const DISC = 1, RIP = 2, GAS = 3, PLANT = 4, LISTER = 5;
export function cell(x,z) {
  const i = Math.floor(x)-left, j = Math.floor(z)-top;
  return i>=0 && i<width && j>=0 && j<height ? j*width+i : -1;
}

export function newGround() {
  return { grid: new Uint8Array(width*height), area: Array(LISTER+1).fill(0) };
}

// Test the two triangles of the actual strip, including in a turn. Never count
// overlapping passes twice, even when the tractor doubles back in reverse order.
function triangle(ground,op,a,b,c,visit) {
  const bit=1<<op;
  const dx=b.x-a.x, dz=b.z-a.z, ex=c.x-a.x, ez=c.z-a.z;
  const det=dx*ez-dz*ex;
  if (Math.abs(det)<1e-8) return;
  const x0=Math.max(left,Math.floor(Math.min(a.x,b.x,c.x)));
  const x1=Math.min(left+width,Math.ceil(Math.max(a.x,b.x,c.x)));
  const z0=Math.max(top,Math.floor(Math.min(a.z,b.z,c.z)));
  const z1=Math.min(top+height,Math.ceil(Math.max(a.z,b.z,c.z)));
  for (let z=z0;z<z1;z++) for (let x=x0;x<x1;x++) {
    const k=cell(x,z), before=ground.grid[k];
    if (before & bit) continue;
    // Break edge ties consistently when a boundary runs along a line of
    // sample centres. Including both outside edges would credit an extra row.
    const u=x+.5000001-a.x, v=z+.50000001-a.z;
    const s=(u*ez-v*ex)/det, t=(v*dx-u*dz)/det;
    if (s<0 || t<0 || s+t>1) continue;
    ground.grid[k]=before|bit;
    if (visit) visit(x+.5,z+.5);
    ground.area[op]++;
  }
}
export function cultivate(ground,op,a,b,c,d,visit) {
  triangle(ground,op,a,b,c,visit);
  triangle(ground,op,b,c,d,visit);
}

// Use one GPS grid across the cotton fields. The centre of each full
// swath sits half a pass from a multiple of its working width.
export function rowGuide(x,yaw,width) {
  const target=(Math.floor(x/width)+.5)*width;
  const forward=Math.cos(yaw);
  if (Math.abs(forward)<.94) return 'GPS align with rows';
  // Local +X is the driver's left, which reverses on the return pass.
  const cm=Math.round((target-x)*Math.sign(forward)*100);
  if (Math.abs(cm)<=4) return Math.abs(forward)>.9998 ? 'GPS on line' : 'GPS straighten';
  return `GPS ${cm>0 ? '←' : '→'} ${Math.abs(cm)} cm`;
}

// The governor backs off power at working speed. Drag eases in as the hydraulics
// lower the frame, and pulls a fast tractor down to speed without locking its tyres.
export function draftForce(tool,speed,pull) {
  if (!tool || tool.low<=.25 || speed<=0) return 0;
  const load=(tool.low-.25)/.75, d=tool.D;
  const soil=d.draft*.38*Math.min(1,speed);
  const governor=Math.max(0,Math.min(1,(speed-d.workV+.18)/.18))*Math.max(0,pull);
  return load*(soil+governor+Math.min(2.5,Math.max(0,speed-d.workV)*2));
}

// A third of a metre of flat top with 1:1.7 shoulders and a 20 cm rise.
// The rig, irrigation and planter all share the same one-metre pitch.
export function hillHeight(across){
  const t=across-Math.floor(across);
  return .20*Math.min(1,t*3,(1-t)*3);
}

// The tyre contact surface follows the same numbered strips as the soil
// mesh. Index only nearby quads so driving costs stay local. A later disc,
// ripper or tiller flattens a pass. Knives and seed units follow its shape.
export function hillSurface(){
  const bins=new Map(), slots=new Map();
  const bin=n=>Math.floor(n/4);
  const key=(x,z)=>z*8192+x;
  function remove(slot){
    const old=slots.get(slot);
    if(!old)return;
    for(const id of old.keys){
      const bucket=bins.get(id);
      bucket.splice(bucket.indexOf(old),1);
      if(!bucket.length)bins.delete(id);
    }
    slots.delete(slot);
  }
  function stamp(slot,op,a,b,c,d){
    remove(slot);
    if(op===PLANT || op===GAS || (op!==LISTER && !bins.size))return;
    const x0=bin(Math.min(a.x,b.x,c.x,d.x)),x1=bin(Math.max(a.x,b.x,c.x,d.x));
    const z0=bin(Math.min(a.z,b.z,c.z,d.z)),z1=bin(Math.max(a.z,b.z,c.z,d.z));
    if(x1-x0>5 || z1-z0>5)return;
    const patch={a,b,c,d,raised:op===LISTER,keys:[]};
    for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){
      const id=key(x,z);
      if(!bins.has(id)){
        if(!patch.raised)continue;
        bins.set(id,[]);
      }
      bins.get(id).push(patch);
      patch.keys.push(id);
    }
    if(patch.keys.length)slots.set(slot,patch);
  }
  // Barycentric distance across the first or second half of a turned swath.
  function fraction(a,b,c,x,z){
    const ux=b.x-a.x,uz=b.z-a.z,vx=c.x-a.x,vz=c.z-a.z;
    const det=ux*vz-uz*vx;
    if(Math.abs(det)<1e-8)return -1;
    const u=((x-a.x)*vz-(z-a.z)*vx)/det,v=((z-a.z)*ux-(x-a.x)*uz)/det;
    return u>=0 && v>=0 && u+v<=1 ? u : -1;
  }
  function height(x,z){
    if(!bins.size)return 0;
    const bucket=bins.get(key(bin(x),bin(z)));
    if(!bucket)return 0;
    for(let i=bucket.length-1;i>=0;i--){
      const {a,b,c,d,raised}=bucket[i];
      let u=fraction(a,b,c,x,z);
      if(u<0){
        const back=fraction(d,c,b,x,z);
        if(back<0)continue;
        u=1-back;
      }
      return raised?hillHeight(u*8):0;
    }
    return 0;
  }
  return {stamp,height,clear(){bins.clear();slots.clear();}};
}
