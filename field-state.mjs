// A bit per sample. Field 6 fits in 330 bytes before base64 encoding.
export function packBits(bytes) {
  let text='';
  for (let i=0;i<bytes.length;i+=8192) text+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(text);
}
export function readBits(text,length) {
  if (typeof text!=='string' || text.length!==4*Math.ceil(length/3)) return null;
  try {
    const data=atob(text);
    if (data.length===length) return Uint8Array.from(data,c=>c.charCodeAt(0));
  } catch {}
  return null;
}

// Preserve the original field boundaries and 12 m saves. Sixteen 3 m
// samples per cell let a narrow drone pass count between old cell centres.
export function coverage(mask,nx,x0,z0,saved) {
  const bytes=2*mask.length;
  const bits=readBits(saved?.bits,bytes) || new Uint8Array(bytes);
  const legacy=typeof saved==='string' && saved.length===mask.length;
  let done=0,total=0;
  for (let k=0;k<mask.length;k++) {
    if (!mask[k]) continue;
    total+=16;
    if (legacy && saved[k]==='2') bits[k*2]=bits[k*2+1]=255;
    for (let b=0;b<16;b++) if (bits[k*2+(b>>3)] & (1<<(b&7))) done++;
  }
  return {x0,z0,nx,nz:mask.length/nx,mask,bits,C:3,done,total};
}

// Rasterise the same rectangle as the ground mesh. Repeated and
// overlapping passes only credit newly covered samples.
export function paintSwath(c,[ax,az],[bx,bz],width) {
  const dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz);
  if (!len || !(width>0)) return 0;
  const r=width/2, count=c.done;
  const i0=Math.max(0,Math.floor((Math.min(ax,bx)-r-c.x0)/c.C));
  const i1=Math.min(4*c.nx-1,Math.floor((Math.max(ax,bx)+r-c.x0)/c.C));
  const j0=Math.max(0,Math.floor((Math.min(az,bz)-r-c.z0)/c.C));
  const j1=Math.min(4*c.nz-1,Math.floor((Math.max(az,bz)+r-c.z0)/c.C));
  for (let j=j0;j<=j1;j++) for (let i=i0;i<=i1;i++) {
    const k=(j>>2)*c.nx+(i>>2);
    if (!c.mask[k]) continue;
    const x=c.x0+(i+.5)*c.C-ax, z=c.z0+(j+.5)*c.C-az;
    const along=x*dx+z*dz;
    if (along<0 || along>len*len || Math.abs(x*dz-z*dx)>r*len) continue;
    const n=k*2+((j&3)>>1), bit=1<<((j&1)*4+(i&3));
    if (!(c.bits[n]&bit)) { c.bits[n]|=bit; c.done++; }
  }
  return c.done-count;
}
