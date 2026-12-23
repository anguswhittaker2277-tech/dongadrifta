import * as THREE from 'three';
import { TOWN, LANE, ANGLED, PARALLEL, BAY_ANGLE, roadSurface, roadAccess, bridgeRise, onForecourt } from '../warren-road.mjs';

const PI=Math.PI, steel=0xb9bebc, dark=0x26292a, glass=0x374c58, cream=0xe7e1cf;
const paints=[0xe4e3db,0x852b25,0x546567,0xb8bdba,0xefece5,0x24415c,0xc39971,0x33363d];
// Shared tapered glasshouse with sloped screens and a sky reflection.
export function cabinGeometry() {
  const g=new THREE.BoxGeometry(), pos=g.attributes.position, tint=[];
  for (let i=0;i<pos.count;i++) {
    const roof=pos.getY(i)>0;
    if (roof) pos.setX(i,pos.getX(i)*.89);
    else pos.setZ(i,pos.getZ(i)>0?.72:-.59);
    const light=roof?1.55:.52;
    tint.push(light,light,light);
  }
  g.setAttribute('color',new THREE.Float32BufferAttribute(tint,3));
  g.computeVertexNormals();
  return g;
}

// Stationary scenery shares the cell's draw calls. The tyres and windscreen
// are rotated in the vehicle's own frame, including in the angled bays.
export function parked(b,solid,x,z,yaw,style,paint) {
  const ute=style===0,wagon=style===1,h=ute?.72:wagon?.74:.56, r=ute?.375:wagon?.35:.315;
  const length=ute?5.04:wagon?4.66:4.45, end=length/2, c=Math.cos(yaw),s=Math.sin(yaw);
  const pos=(u,v)=>[x+u*c+v*s,z-u*s+v*c];
  function part(col,u,y,v,w,h,d) {
    const [a,f]=pos(u,v);
    b.box(col,a,.255+y,f,w,h,d,yaw);
  }
  const back=ute?-.48:wagon?-1.94:-1.35;
  b.shadow(x,.294,z,3.6,length*1.47,yaw);
  solid(x,1,z,1.88,1.52,length,yaw);
  part(dark,0,.47,0,1.83,.35,length-.18);
  part(paint,0,.77,ute?.91:0,1.89,.55,ute?3.11:length-.06);
  const cab=.89-back,[cx,cz]=pos(0,(back+.89)/2);
  b.put('cabin',glass,cx,1.255+h/2,cz,1.8,h,cab,yaw);
  part(paint,0,1+h,(back+.89)/2,1.68,.1,cab+.06);
  const axle=new THREE.Quaternion().setFromEuler(new THREE.Euler(0,yaw,PI/2,'YXZ'));
  part(0x242628,0,.78,end,1.04,.3,.045);
  for(const y of [.7,.78,.86]) part(0x8a9394,0,y,end+.03,.92,.025,.025);
  part(steel,0,.8,end+.055,.14,.11,.025);
  part(paint,0,1.025,(end+1.42)/2,1.8,.07,end-1.42);
  part(dark,0,.56,-end,1.62,.06,.12);
  for(const side of [-1,1]) {
    function pillar(col,top,low,width) {
      const [u,v]=pos(side*.81,top),[a,f]=pos(side*.91,low);
      b.beam(col,new THREE.Vector3(u,1.255+h,v),new THREE.Vector3(a,1.255,f),.068,width);
    }
    pillar(paint,.89,.89+.22*cab,.094);
    pillar(paint,back,back-.09*cab,.125);
    pillar(dark,.04,.04,.085);
    if (wagon) pillar(dark,-1.16,-1.24,.08);
    part(dark,side*1.01,1.16,.85,.26,.15,.17);
    part(steel,side*.95,.95,.24,.035,.052,.23);
    if (!ute) part(steel,side*.95,.95,-1.05,.035,.052,.23);
    part(dark,side*.95,.792,.04,.016,.5,.024);
    part(0x474c4f,side*.952,.51,0,.12,.083,1.89);
    part(0xeaa150,side*.888,.85,end,.053,.18,.085);
    part(0xf9eee0,side*.69,.85,end-.01,.41,.19,.09);
    part(0xb11e18,side*.72,.84,-end+.01,.36,.21,.08);
    part(ute?steel:dark,0,.51,side*end,1.86,.16,.105);
    part(0xe5c868,0,.605,side*(end+.06),.46,.15,.025);
    for(const v of [-end+.91,end-.87]) {
      const [a,f]=pos(side*.86,v);
      b.put('cylinder',0x16181a,a,.255+r,f,r,.28,r,axle);
      b.put('cylinder',steel,a,.255+r,f,r*.59,.292,r*.59,axle);
      b.put('cylinder',0x52565a,a,.255+r,f,r*.27,.303,r*.27,axle);
    }
    if (!ute) part(0xd02420,side*.62,1.025,-end+.02,.37,.085,.065);
    if (wagon) part(dark,.65*side,1+h+.095,-.51,.08,.095,2.56);
    if (ute) {
      part(steel,side*.912,.88,-1.58,.08,.38,1.79);
      part(steel,side*.86,1.21,-.73,.075,1.05,.075);
    }
  }
  if (ute) {
    part(0x777976,0,.7,-1.58,1.88,.11,1.8);
    part(steel,0,.89,-2.47,1.9,.37,.09);
    part(steel,0,1.73,-.73,1.79,.08,.08);
  }
}

// Apply a fixed pitch along each block. Setbacks leave cross streets, driveways
// and pedestrian crossings open. The centre strip is never a parking spot.
export function parking(half,len) {
  if (half!==ANGLED && half!==PARALLEL) return [];
  const angled=half===ANGLED, pitch=angled?3.55:6.65;
  const n=Math.floor((len-(angled?10:17))/pitch), slots=[];
  for(let i=0;i<n;i++) slots.push({along:len/2+(i-(n-1)/2)*pitch,
    offset:(half+LANE)/2, angle:angled?-BAY_ANGLE:0, pitch});
  return slots;
}

export function streetside({cell,solid,random},name,half,a,b) {
  const dx=b[0]-a[0],dz=b[1]-a[1], len=Math.hypot(dx,dz), yaw=Math.atan2(dx,dz);
  if (len<14) return;
  const at=(d,k)=>[a[0]+(dx*d+dz*k)/len,a[1]+(dz*d-dx*k)/len];
  const open=([x,z])=>!onForecourt(x,z) && roadAccess(TOWN.x+x,TOWN.z+z) &&
    !roadSurface(TOWN.x+x,TOWN.z+z) && !bridgeRise(TOWN.x+x,TOWN.z+z);
  const slots=parking(half,len);
  for (const side of [-1,1]) {
    for (const [i,{along,offset,angle,pitch}] of slots.entries()) {
      const [x,z]=at(along,offset*side);
      if (Math.hypot(x,z)<35) continue;
      const {props,streets}=cell(x,z);
      const heading=yaw+angle+(side<0?PI:0);
      // Paint in the street mesh so the bays share the asphalt depth bias.
      for (const k of (i===0?[-1,1]:[1])) {
        const mark=(width,edge)=>{
          const [u,v]=at(along+k*pitch/2+width+(angle?edge/Math.tan(angle):0),offset*side+edge);
          return [u,.247,v];
        };
        const e=(half-LANE)/2-.06;
        streets.face([mark(-.053,-e),mark(.053,-e),mark(.053,e),mark(-.053,e)],0xe1ddc9);
      }
      const front=angle && Math.hypot(x,z)<50;
      if ((front && i===1) || random()<.48) {
        parked(props,solid,x,z,heading,Math.floor(random()*3),paints[Math.floor(random()*paints.length)]);
      }
    }
    const rural=Math.hypot(...at(len/2,0))>875;
    const highway=name==='Oxley Highway'||name==='Coonamble Road';
    if (rural && !highway) continue;
    if (rural) {
      // Small stands of gums break up the horizon without filling the road reserve.
      for (let d=10;d<len;d+=28+random()*53) {
        const k=side*(13+random()*58);
        for (let j=0;j<4;j++) {
          const point=at(d+random()*14,k+random()*10-5);
          if (open(point)) cell(...point).props.tree(point[0],.2,point[1],.64+random()*.68,true,random()*6);
        }
        for (let j=0;j<9;j++) {
          const [x,z]=at(d+random()*8,side*(half+1.2+random()*2.8));
          if (open([x,z])) cell(x,z).props.put('leaf',j%2?0x948448:0x807441,x,.36,z,.38,.2+random()*.31,.39,random()*PI);
        }
      }
    }
    if (!highway && !['Burton Street','Dubbo Street','Hale Street','Readford Street','Thornton Avenue'].includes(name)) continue;
    const pitch=rural?62:21, k=side*(half+(rural?9:4.05));
    for(let d=10;d+pitch-5<len-8;d+=pitch) {
      const length=pitch-5, mid=d+length/2, [x,z]=at(mid,k);
      if (Math.hypot(x,z)<(name==='Burton Street'?138:112)) continue;
      let clear=true;
      for(let r=d;r<=d+length;r+=2) if (!open(at(r,k))) { clear=false; break; }
      if (!clear || !open(at(d+length,k))) continue;
      const batch=cell(x,z).props;
      const timber=rural || random()<.48, col=rural?0x75604a:timber?0x936c4e:cream;
      const count=Math.ceil(length/(rural?5:2.65));
      for(let i=0;i<=count;i++) {
        const [u,v]=at(d+i*length/count,k);
        batch.box(col,u,.81,v,.14,1.24,.14,yaw);
      }
      for(const y of [.58,1.15]) batch.box(rural?dark:col,x,y,z,.065,rural?.034:.134,length,yaw);
      if (!timber) for(let i=.16;i<length;i+=.255) {
        const [u,v]=at(d+i,k);
        batch.box(col,u,.842,v,.079,1.055,.154,yaw);
      }
      if (!rural) {
        const [u,v]=at(d+.4,k-side*.24);
        batch.box(random()<.5?0x8a3830:0x355148,u,1.24,v,.36,.27,.4,yaw);
        batch.box(steel,u,1.4,v,.4,.05,.46,yaw);
      }
      solid(x,.8,z,.14,1.2,length,yaw);
    }
  }
}
