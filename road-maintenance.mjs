import {packBits,readBits} from './field-state.mjs';

// Sample each wheel track every metre. The main road takes two grading
// passes, the narrower track past the dongas takes one.
export const stripWidth=1.6;
export const bladeWidth=3.6;
const key=(x,z)=>Math.floor(x/10)+4096*Math.floor(z/10);

export function farmTracks(gateRoad,link,seal) {
  return [
    {tracks:4,points:[[12,-24],[25,0],...gateRoad.slice(1,12),[174,322],[179,345],[184,377],[190,404],
      ...link.filter(p=>p.z<=seal).map(p=>[p.x,p.z])]},
    {tracks:2,points:[[39,-29],[65,-19],[91,-6],[116,7],[139,20],[153,33],[150,49],
      [143,65],[134,90],[121,112],[103,135],[96,143]]}
  ];
}

function stations(points) {
  const rows=[];
  let left=0;
  for (let i=1;i<points.length;i++) {
    const [x,z]=points[i-1], dx=points[i][0]-x, dz=points[i][1]-z, len=Math.hypot(dx,dz);
    for (;left<len;left++) rows.push({x:x+dx*left/len,z:z+dz*left/len});
    left-=len;
  }
  for (let i=0;i<rows.length;i++) {
    const a=rows[Math.max(0,i-1)],b=rows[Math.min(rows.length-1,i+1)];
    const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);
    rows[i].nx=dz/d; rows[i].nz=-dx/d;
  }
  return rows;
}

export function roadState(routes) {
  const cells=[], nearby=new Map();
  for (const {tracks,points} of routes) {
    const rows=stations(points);
    for(let j=1;j<rows.length;j++) {
      const a=rows[j-1], b=rows[j];
      for (let i=0;i<tracks;i++) {
        const offset=(i+.5-tracks/2)*stripWidth;
        const x=(a.x+b.x+(a.nx+b.nx)*offset)/2, z=(a.z+b.z+(a.nz+b.nz)*offset)/2;
        const id=cells.length;
        cells.push({x,z,a,b,offset,along:j-1});
        // A short blade stroke or a tyre needs just one bucket lookup.
        for (let u=Math.floor((x-4)/10);u<=Math.floor((x+4)/10);u++)
          for (let v=Math.floor((z-4)/10);v<=Math.floor((z+4)/10);v++) {
            const k=u+4096*v;
            if (!nearby.has(k)) nearby.set(k,[]);
            nearby.get(k).push(id);
          }
      }
    }
  }
  let bits=new Uint8Array(Math.ceil(cells.length/8)), storm=0, raining=false, done=0, revision=0;
  const fixed=i=>!!(bits[i>>3]&(1<<(i&7)));
  const empty=[];
  function reset(epoch=0,wet=false) {
    storm=epoch; raining=wet; bits.fill(0); done=0; revision++;
  }
  function weather(rain,wet) {
    if (rain<.05 && raining) { raining=false; revision++; }
    if (raining || rain<.15 || wet<.25) return false;
    reset(storm+1,true);
    return true;
  }
  function sample(x,z) {
    let closest=-1, best=1;
    for (const i of nearby.get(key(x,z))||empty) {
      const p=cells[i], d=(x-p.x)**2+(z-p.z)**2;
      if (d<best) { best=d; closest=i; }
    }
    return closest;
  }
  function bump(x,z) {
    if (!storm) return 0;
    const i=sample(x,z);
    if (i<0 || fixed(i)) return 0;
    const p=cells[i], dx=x-p.x,dz=z-p.z;
    const u=dx*p.a.nx+dz*p.a.nz, v=p.along+.5+dz*p.a.nx-dx*p.a.nz;
    return Math.max(0,1-u*u*1.7)*(.65*Math.sin(3.8*v+p.offset)+.35*Math.sin(7.1*v));
  }
  function grade(x,z,u,v) {
    const dx=u-x,dz=v-z,len=Math.hypot(dx,dz);
    if (!storm || !(len>.05 && len<3.1)) return 0;
    const before=done;
    for (const i of nearby.get(key((x+u)/2,(z+v)/2))||empty) {
      if (fixed(i)) continue;
      const px=cells[i].x-x, pz=cells[i].z-z, along=px*dx+pz*dz;
      if (along<-.01*len || along>(len+.01)*len || Math.abs(px*dz-pz*dx)>bladeWidth*.5*len) continue;
      bits[i>>3]|=1<<(i&7); done++;
    }
    if (before!==done) revision++;
    return done-before;
  }
  function restore(data) {
    if (!Array.isArray(data) || !Number.isSafeInteger(data[0]) || data[0]<0 || typeof data[1]!=='boolean') return false;
    const next=readBits(data[2],bits.length);
    if (!next) return false;
    reset(data[0],data[1]); bits=next;
    for (let i=0;i<cells.length;i++) if (fixed(i)) done++;
    return true;
  }
  return {cells,weather,reset,sample,bump,grade,fixed,restore,
    snapshot:()=>[storm,raining,packBits(bits)],
    get storm(){return storm}, get revision(){return revision}, get area(){return Math.round(done*stripWidth)}};
}
