import {fields,rowAngle} from './wingfield.mjs?v=1';

// The arrows on the plan point up the page. Water runs north from each
// head ditch, along the beds, to a shallower tail drain. Keep the centre
// road open above the piped connections between the two sides.
const profiles={
  head:   {half:2.6, water:.74, crest:.72, level:.49},
  tail:   {half:1.6, water:.50, crest:.27, level:.11},
  supply: {half:3.1, water:1.2, crest:.86, level:.60}
};
export const channels=[];
function reach(id,kind,a,b){
  const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);
  const c={id,kind,a,b,length,tx:dx/length,tz:dz/length,...profiles[kind]};
  channels.push(c);
  return c;
}
export function channelPoint(c,s,t=0){
  return [c.a[0]+s*c.tx+t*c.tz,c.a[1]+s*c.tz-t*c.tx];
}
function inset(id,kind,a,b,start,end){
  const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);
  const off=kind==='head'?-3:2.5;
  const at=d=>[a[0]+(d*dx-off*dz)/l,a[1]+(d*dz+off*dx)/l];
  return reach(id,kind,at(start),at(l-end));
}
for(const {id,poly:p} of fields){
  // The two western storage cut-outs and the stepped yard edge have
  // shorter runs. Leave a turn-in at the top of each field by its sign.
  const left=id===1?p.at(-2):id===5?p[4]:p.at(-1);
  const right=id===1?p.at(-3):id===5?p[3]:p.at(-2);
  const head=inset(id,'head',left,right,id%2?5:4,8);
  if(id===1)reach(1,'head',[-889,648],head.a);
  if(id===5)reach(5,'head',[-917,111],[-798,88]);
  const start=id===3?1:0;
  inset(id,'tail',p[start],p[start+1],9,9);
  if(id===2)inset(2,'tail',p[2],p[3],2,9);
  if(id===4)inset(4,'tail',p[2],p[3],7,6);
  if(id%2===0){
    // Two main supply runs follow the offset spines. Under-road sections
    // and field entrances are culverted, so the full track remains usable.
    const north=p[0],south=p.at(-1);
    const at=t=>[north[0]+(south[0]-north[0])*t+4,north[1]+(south[1]-north[1])*t];
    reach(id,'supply',channelPoint(head,1,3.25),at(.20));
    reach(id,'supply',at(.09),at(.035));
  }
}
// Delivery from the reservoirs to the paired head ditches through culverts.
reach(1,'supply',[-683,650],[-563,630]);
reach(5,'supply',[-777,223],[-757,221]);
reach(13,'supply',[-910,-749],[-900,-751]);

// Siphons run along the 1 m rows, not normal to the sloping ditch.
// In the ground shader, plants sit on half metres and furrows on integers.
const sin=Math.sin(rowAngle),cos=Math.cos(rowAngle);
export const cottonHeads=channels.filter(c=>c.kind==='head'&&fields[c.id-1].t===1);
export function siphonRows(c){
  const u=c.a[0]*cos-c.a[1]*sin,du=c.tx*cos-c.tz*sin,rows=[];
  for(let n=Math.ceil(u+4);n<u+c.length*du-3;n++)rows.push(channelPoint(c,(n-u)/du));
  return rows;
}

// The same cross section feeds the mesh and wheel contact. Bucket by
// 32 m squares so a wheel checks only banks in its immediate vicinity.
const grid=new Map();
const key=(x,z)=>Math.floor(x/32)+128*Math.floor(z/32);
for(const c of channels){
  for(let i=0;i<=Math.ceil(c.length/16);i++){
    const [x,z]=channelPoint(c,Math.min(i*16,c.length));
    for(const u of [-12,12])for(const v of [-12,12]){
      const k=key(x+u,z+v);
      if(!grid.has(k))grid.set(k,[]);
      const bin=grid.get(k);
      if(!bin.includes(c))bin.push(c);
    }
  }
}
export function bankHeight(c,d){
  if(d<c.water)return .02;
  const t=(d-c.water)/(c.half-c.water);
  return c.crest*Math.max(0,Math.min(t/.26,1,(1-t)/.48));
}
export function irrigationAt(x,z,mode='height',state=null){
  if(x>100 || x< -960 || z< -1275 || z>700)return 0;
  const bin=grid.get(key(x,z));
  if(!bin)return 0;
  let rise=0;
  for(const c of bin){
    const u=x-c.a[0],v=z-c.a[1],along=u*c.tx+v*c.tz;
    if(along<0 || along>c.length)continue;
    const d=Math.abs(u*c.tz-v*c.tx);
    if(d>=c.half)continue;
    if(mode==='bank')return 1;
    if(mode==='water'){
      const fill=state?state.level(c):1;
      if(d<c.water && fill>=.055)return c.level*fill;
      continue;
    }
    rise=Math.max(rise,bankHeight(c,d));
  }
  return rise;
}
