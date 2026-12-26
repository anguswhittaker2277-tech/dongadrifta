// One bit per operation per square metre. Includes all of Field 6 west of the old -130 m limit.
const left = -330, top = -260, width = 600, height = 490;
export const RIP = 2, BED = 3;
export function cell(x,z) {
  const i = Math.floor(x)-left, j = Math.floor(z)-top;
  return i>=0 && i<width && j>=0 && j<height ? j*width+i : -1;
}

export function newGround() {
  return { grid: new Uint8Array(width*height), area: [0,0,0,0], prepared: 0 };
}

// Test the two triangles of the actual strip, including in a turn. Never count
// overlapping passes twice, even when the tractor doubles back in reverse order.
function triangle(ground,op,a,b,c,visit) {
  const bit=1<<op, both=(1<<RIP)|(1<<BED);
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
    // sample centres. Including both outside edges would credit a seventh row.
    const u=x+.5000001-a.x, v=z+.50000001-a.z;
    const s=(u*ez-v*ex)/det, t=(v*dx-u*dz)/det;
    if (s<0 || t<0 || s+t>1) continue;
    ground.grid[k]=before|bit;
    if ((bit & both) && (ground.grid[k] & both)===both) ground.prepared++;
    if (visit) visit(x+.5,z+.5);
    ground.area[op]++;
  }
}
export function cultivate(ground,op,a,b,c,d,visit) {
  triangle(ground,op,a,b,c,visit);
  triangle(ground,op,b,c,d,visit);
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
