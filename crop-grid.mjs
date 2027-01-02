import {fields,wheatField,contains,rowAngle} from './wingfield.mjs?v=1';
import {packBits,readBits} from './field-state.mjs';

// Row coordinates match the furrows in the terrain shader. A column is one
// cotton bed or two metres of wheat. Both use two-metre sections along it.
const c=Math.cos(rowAngle),s=Math.sin(rowAngle);
export const across=(x,z)=>x*c-z*s, along=(x,z)=>x*s+z*c;
export const worldX=(u,v)=>u*c+v*s, worldZ=(u,v)=>v*c-u*s;
const cottonFields=fields.filter(f=>f.t===1);
function bounds(plots) {
  const points=plots.flatMap(f=>f.poly);
  const u=points.map(p=>across(...p)),v=points.map(p=>along(...p)/2);
  const left=Math.floor(Math.min(...u)/2)*2, top=Math.floor(Math.min(...v));
  return {left,top,width:Math.ceil(Math.max(...u)/2)*2-left,height:Math.ceil(Math.max(...v))-top};
}
export const cropBounds=bounds([...cottonFields,wheatField]);

function interior(poly,x,z,margin,headland) {
  if(!contains(poly,x,z))return false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const [a,b]=poly[j],dx=poly[i][0]-a,dz=poly[i][1]-b;
    const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)));
    const inset=i===poly.length-1?headland:margin;
    if((x-a-t*dx)**2+(z-b-t*dz)**2<inset*inset)return false;
  }
  return true;
}

function grid(plots,step,margin,headland=margin){
  const {width,height,left,top}=bounds(plots),stride=width/step,start=left/step;
  const ids=new Int32Array(stride*height).fill(-1);
  // Store just a linear offset for each playable cell, in row order so
  // continuous passes compress well in multiplayer.
  const offsets=new Int32Array(ids.length);
  let count=0;
  for(const f of plots){
    const b=bounds([f]);
    for(let u=b.left;u<b.left+b.width;u+=step)for(let j=b.top;j<b.top+b.height;j++){
      const a=u+step/2,v=j*2+1;
      if(!interior(f.poly,worldX(a,v),worldZ(a,v),margin,headland))continue;
      const p=(j-top)*stride+(u-left)/step;
      offsets[count]=p;
      ids[p]=count++;
    }
  }
  function index(i,j){
    if(i<start||i>=start+stride||j<top||j>=top+height)return -1;
    return ids[(j-top)*stride+i-start];
  }
  const row=(x,z)=>Math.floor(across(x,z)/step);
  const section=(x,z)=>Math.floor(along(x,z)/2);
  const u=k=>left+(offsets[k]%stride+.5)*step,v=k=>(top+Math.floor(offsets[k]/stride))*2+1;
  const x=k=>worldX(u(k),v(k)),z=k=>worldZ(u(k),v(k));
  const at=(x,z)=>index(row(x,z),section(x,z));
  const texel=k=>((v(k)-1)/2-cropBounds.top)*cropBounds.width+u(k)-step/2-cropBounds.left;
  function paint(data,k,value){
    const p=texel(k);
    data[p]=value;
    if(step===2)data[p+1]=value;
  }
  return {count,step,index,row,section,at,x,z,u,v,texel,paint};
}

// Leave the ditches and turning strips clear, with space at the wheat
// headland for the parked combine and grain bins.
export const cotton=grid(cottonFields,1,10);
export const wheat=grid([wheatField],2,12,33);

// Encode repeating bytes (including long runs of standing or cut rows).
// Dense irregular patterns fall back to the original packed bitmap.
export function cropBits(bytes){
  const runs=[];
  for(let i=0;i<bytes.length;){
    const value=bytes[i],start=i++;
    while(i<bytes.length && bytes[i]===value && i-start<65535)i++;
    const n=i-start;
    runs.push(n>>8,n&255,value);
    if(runs.length>=bytes.length)return packBits(bytes);
  }
  return '~'+packBits(Uint8Array.from(runs));
}
export function readCrop(text,length){
  if(typeof text!=='string')return null;
  if(!text.startsWith('~'))return readBits(text,length);
  if(text.length>1+4*Math.ceil(length/3))return null;
  const runs=readBits(text.slice(1),(text.length-1)*.75);
  if(!runs || runs.length%3)return null;
  const out=new Uint8Array(length);
  let pos=0;
  for(let i=0;i<runs.length;i+=3){
    const n=(runs[i]<<8)+runs[i+1];
    if(!n||pos+n>length)return null;
    out.fill(runs[i+2],pos,pos+n);pos+=n;
  }
  return pos===length?out:null;
}
