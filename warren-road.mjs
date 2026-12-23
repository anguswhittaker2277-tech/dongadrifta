import { roads, streams } from './warren/streets.mjs';

// The link is shortened. The town uses projected MGA55 metres east and south
// of the roundabout. Only the shopfront details are in a rotated street frame.
export const TOWN = { x:-550, z:5000, yaw:Math.atan2(-4,3) };
export const townPoint = (u,v) => [TOWN.x + .6*u - .8*v,TOWN.z + .8*u + .6*v];
export const worldPoint = ([x,z]) => [TOWN.x+x,TOWN.z+z];
export const streamsWorld = streams.map(([w,p])=>[w,5,p.map(worldPoint)]);
export const SEAL = 1620;
const entry = roads.find(([name,,,,p])=>name==='Oxley Highway' && p[0][1]===-2620)[4];
const [ex,ez] = worldPoint(entry[0]);
const [dx,dz] = worldPoint(entry[1]);

// Paired control handles give continuous tangents, including at the seal.
const bends = [
  [[193,415],[194,455],[227,575],[244,640]],
  [[244,640],[261,705],[299,893],[321,1035]],
  [[321,1035],[343,1177],[359,1453],[476,1620]],
  [[476,1620],[593,1787],[931,1775],[1054,1955]],
  [[1054,1955],[1177,2135],[ex+1.6*(ex-dx),ez+1.6*(ez-dz)],[ex,ez]]
];
export const route = [];
let length = 0;
for (const [i, [a,b,c,d]] of bends.entries()) {
  const count = Math.ceil(Math.hypot(d[0]-a[0],d[1]-a[1]) / (i === 0 ? 3 : 10));
  for (let j = i ? 1 : 0; j <= count; j++) {
    const t = j/count, s = 1-t;
    const at = k => s*s*s*a[k] + 3*s*s*t*b[k] + 3*s*t*t*c[k] + t*t*t*d[k];
    const slope = k => s*s*(b[k]-a[k]) + 2*s*t*(c[k]-b[k]) + t*t*(d[k]-c[k]);
    const x = at(0), z = at(1), prev = route.at(-1);
    if (prev) length += Math.hypot(x-prev.x, z-prev.z);
    route.push({ x,z, yaw: Math.atan2(slope(0),slope(1)), distance: length });
  }
}


// The original 8 m half-width included space for parked cars even beyond
// the shops. Use the same carriageway and bay edges for paint, tyres and map.
export const LANE=3.35, PARALLEL=5.85, ANGLED=8.45, BAY_ANGLE=.87;
export const sections=roads.flatMap(road=>{
  const [name,w,kind,bridge,path]=road;
  if (bridge && w>2) return [[name,4.7,kind,bridge,path]];
  if (w!==8) return [road];
  return path.slice(1).map((b,i)=>{
    const a=path[i], x=(a[0]+b[0])/2,z=(a[1]+b[1])/2;
    const along=name==='Burton Street'?-.8*x+.6*z:.6*x+.8*z;
    let half=Math.abs(along)<(name==='Burton Street'?142:229)?PARALLEL:3.65;
    if (name==='Burton Street' && along < -31 && along > -136) half=ANGLED;
    return [name,half,kind,bridge,[a,b]];
  });
});

// Local +z follows the shop wall towards Johns Avenue. x=0 at the front.
export const SERVO={x:417.8,z:-371.65,yaw:-Math.atan2(4,25.1)};
const sc=Math.cos(SERVO.yaw), ss=Math.sin(SERVO.yaw);
export const servoPoint=(x,z)=>worldPoint([SERVO.x+x*sc+z*ss,SERVO.z-x*ss+z*sc]);
export function onForecourt(x,z) {
  const u=x-SERVO.x,v=z-SERVO.z;
  if (Math.abs(u)>40 || Math.abs(v)>37) return false;
  const a=u*sc-v*ss,b=u*ss+v*sc;
  return a>=-29 && a<=6 && b>=-29 && b<=19 && (a>=-23 || Math.abs(b+4)>7);
}

// Bucket segments in 64 m cells. Wheel contact and the car collision grid both
// query this frequently, including for positions far away from the road.
const buckets = new Map();
function indexLine(points,width,kind) {
  for (let i=1;i<points.length;i++) {
    const [x,z] = points[i-1], [x1,z1] = points[i], dx=x1-x, dz=z1-z;
    if (!dx && !dz) continue;
    const seg = {x,z,dx,dz,inv:1/(dx*dx+dz*dz),width,kind};
    for (let j=(Math.min(z,z1)-width)>>6;j<=(Math.max(z,z1)+width)>>6;j++) {
      for (let k=(Math.min(x,x1)-width)>>6;k<=(Math.max(x,x1)+width)>>6;k++) {
        const key = j*256+k;
        if (!buckets.has(key)) buckets.set(key,[]);
        buckets.get(key).push(seg);
      }
    }
  }
}
indexLine(route.map(p=>[p.x,p.z]),22,'link');
for (const [,width,type,bridge,path] of sections) {
  if (type!==2) indexLine(path.map(worldPoint),width,type?'gravel':'tarmac');
}
for (const [w,,points] of streamsWorld) indexLine(points,w/2,'water');

function sample(x,z,access) {
  if (z<415 || z>TOWN.z+2580) return;
  const u=x-TOWN.x, v=z-TOWN.z;
  const town = u>=-3850 && u<=2480 && v>=-2620 && v<=2580;
  if (town && u*u+v*v<15.8**2) return access || (u*u+v*v<5.6**2?'grass':'tarmac');
  if (town && onForecourt(u,v)) return access || 'tarmac';
  const near=buckets.get((z>>6)*256+(x>>6));
  let wet=false;
  if (near) for (const s of near) {
    const a=x-s.x, b=z-s.z;
    const t=Math.max(0,Math.min(1,(a*s.dx+b*s.dz)*s.inv));
    const gap=(a-t*s.dx)**2+(b-t*s.dz)**2;
    if (gap>s.width*s.width) continue;
    if (s.kind==='water') { wet=true; continue; }
    if (access) return true;
    if (s.kind!=='link') return s.kind;
    if (gap<=4.25**2) return z<SEAL?'gravel':'tarmac';
    if (gap<=36) return 'gravel';
  }
  return access && town && !wet;
}
export const roadAccess = (x,z) => !!sample(x,z,true);
export const roadSurface = (x,z) => sample(x,z,false);

// The sealed deck and its approaches use the same eased height as the wheels.
export const bridges = roads.filter(([,w,,bridge])=>bridge && w>2).map(([name,,,,p])=>{
  const [x,z]=worldPoint(p[0]), [x1,z1]=worldPoint(p.at(-1));
  const len=Math.hypot(x1-x,z1-z);
  return {name,x:(x+x1)/2,z:(z+z1)/2,yaw:Math.atan2(x1-x,z1-z),len,dx:(x1-x)/len,dz:(z1-z)/len};
});
export function bridgeRise(x,z) {
  if (z<TOWN.z-1950 || z>TOWN.z+850) return 0;
  for (const b of bridges) {
    const u=x-b.x, v=z-b.z;
    if (Math.abs(u)>105 || Math.abs(v)>105) continue;
    const off=Math.abs(u*b.dz-v*b.dx), along=Math.abs(u*b.dx+v*b.dz);
    const t=Math.max(0,Math.min(1,(b.len/2+45-along)/45));
    if (off<14 && t>0) return 1.35*t*t*(3-2*t)*Math.min(1,(14-off)/8);
  }
  return 0;
}

// The scan already shows the driveway at close zoom. Follow the gate route
// to the spray pad when showing a wider view.
const mapRoads=sections.filter(([,w,t])=>t!==2).map(([name,half,kind,,points])=>{
  const xs=points.map(p=>p[0]), zs=points.map(p=>p[1]);
  return {name,half,kind,points,minX:Math.min(...xs),maxX:Math.max(...xs),
    minZ:Math.min(...zs),maxZ:Math.max(...zs)};
});

export function drawWarrenMap(ctx,x,z,ppm,dpr,driveway,expanded) {
  const radius=ctx.canvas.width/(2*ppm);
  if (z+radius<410 && !(expanded && radius>=300)) return;
  ctx.save();
  ctx.scale(ppm,ppm); ctx.translate(-x,-z);
  ctx.lineCap='round'; ctx.lineJoin='round';
  if (z-radius<ez+15) {
    ctx.beginPath();
    if (expanded && radius>=300) for (const [u,v] of driveway) ctx.lineTo(u,v);
    for (const p of route) ctx.lineTo(p.x,p.z);
    ctx.strokeStyle='#524836'; ctx.lineWidth=Math.max(11,3.8*dpr/ppm); ctx.stroke();
    ctx.strokeStyle='#ffe1a4'; ctx.lineWidth=Math.max(8,2*dpr/ppm); ctx.stroke();
  }
  if (z+radius>=ez) {
    ctx.translate(TOWN.x,TOWN.z);
    const u=x-TOWN.x,v=z-TOWN.z;
    for (const {half,kind,points,minX,maxX,minZ,maxZ} of mapRoads) {
      if ((radius>1600 && half<3) || maxX<u-radius || minX>u+radius || maxZ<v-radius || minZ>v+radius) continue;
      ctx.beginPath();
      for (const [px,pz] of points) ctx.lineTo(px,pz);
      ctx.lineWidth=Math.max(2*half,(half>=4?1.9:.85)*dpr/ppm);
      ctx.strokeStyle=kind===1?'#c7af83':half>=4?'#ffdf9b':'#efe8d8';
      ctx.stroke();
    }
    if (radius<2200) {
      ctx.beginPath();
      ctx.arc(SERVO.x,SERVO.z,4.5*dpr/ppm,0,2*Math.PI);
      ctx.fillStyle='#137ea0'; ctx.fill();
      ctx.strokeStyle='white'; ctx.lineWidth=1.6*dpr/ppm; ctx.stroke();
    }
    ctx.fillStyle='#507448'; ctx.beginPath(); ctx.arc(0,0,5.6,0,2*Math.PI); ctx.fill();
  }
  ctx.restore();
}

// Label the nearest point on each visible street. Suppress collisions and
// reserve the player's marker in the middle of the rotating map.
export function streetLabels(ctx,me,radius,dpr,toScreen) {
  if (me.z+radius<ez || radius>1200) return;
  const candidates=new Map(), u=me.x-TOWN.x, v=me.z-TOWN.z;
  for (const {name,points,minX,maxX,minZ,maxZ} of mapRoads) {
    if (!name || maxX<u-radius || minX>u+radius || maxZ<v-radius || minZ>v+radius) continue;
    for (let i=1;i<points.length;i++) {
      const [x,z]=points[i-1], dx=points[i][0]-x,dz=points[i][1]-z;
      const t=Math.max(0,Math.min(1,((u-x)*dx+(v-z)*dz)/(dx*dx+dz*dz||1)));
      const px=x+t*dx,pz=z+t*dz,dist=Math.hypot(px-u,pz-v);
      if (dist>radius*.74 || dist>= (candidates.get(name)?.dist??Infinity)) continue;
      candidates.set(name,{name,dist,px,pz});
    }
  }
  ctx.save();
  ctx.textAlign='center'; ctx.textBaseline='middle';
  ctx.font='bold '+11*dpr+'px system-ui';
  ctx.lineWidth=3*dpr; ctx.lineJoin='round';
  ctx.strokeStyle='#263528'; ctx.fillStyle='#fffce6';
  const drawn=[];
  if (Math.hypot(u-SERVO.x,v-SERVO.z)<radius*.84) {
    const [a,b]=toScreen(TOWN.x+SERVO.x,TOWN.z+SERVO.z);
    const label="Uncle Clarrie's",half=ctx.measureText(label).width/2;
    const x=Math.max(half+3,Math.min(ctx.canvas.width-half-3,a));
    const y=Math.max(12*dpr,Math.min(b-14*dpr,Math.abs(b-ctx.canvas.height/2)<29*dpr?ctx.canvas.height/2-25*dpr:b));
    ctx.strokeText(label,x,y); ctx.fillText(label,x,y);
    drawn.push({x,y,half});
  }
  for (const {name,px,pz,dist} of [...candidates.values()].sort((a,b)=>a.dist-b.dist)) {
    const [x,y]=toScreen(px+TOWN.x,pz+TOWN.z);
    const top=dist<radius*.16?ctx.canvas.height/2-24*dpr:y;
    const label=name.replace(/ Street$/,' St').replace(/ Avenue$/,' Ave').replace(/ Road$/,' Rd');
    const half=ctx.measureText(label).width/2;
    if (drawn.some(p=>Math.abs(p.x-x)<p.half+half+7*dpr && Math.abs(p.y-top)<19*dpr)) continue;
    ctx.strokeText(label,x,top); ctx.fillText(label,x,top);
    drawn.push({x,y:top,half});
    if (drawn.length===6) break;
  }
  ctx.restore();
}
