import { roads, streams, areas } from './warren/streets.mjs';

// The link is shortened. The town uses projected MGA55 metres east and south
// of the roundabout. Only the shopfront details are in a rotated street frame.
export const TOWN = { x:-550, z:5000, yaw:Math.atan2(-4,3) };
export const townPoint = (u,v) => [TOWN.x + .6*u - .8*v,TOWN.z + .8*u + .6*v];
export const worldPoint = ([x,z]) => [TOWN.x+x,TOWN.z+z];
export const streamsWorld = streams.map(([w,p])=>[w,5,p.map(worldPoint)]);
export const SEAL = 1620;
// Grass on the roundabout, and the outer edge of its sloping concrete apron.
export const ISLAND = 7.15, APRON = 8.7;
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


// Kerb to kerb widths. The town centre follows the shire's 2023 streetscape
// plan. Other residential streets are kerbed with room to park on both sides.
export const LANE=3.35, PARALLEL=5.85, ANGLED=10.15, BAY_ANGLE=Math.PI/3;
const WIDE={'Lawson Street':9.7,'Thornton Avenue':4.4,'Cobb Street':4.5};
// The plan's streets are straight, while the mapped centre lines wander by a
// metre or two. Stations are [u, v, half width] in the street frame.
const PLAN={
  'Dubbo Street':[[-458.9,-1.1,PARALLEL],[-310,-.6,PARALLEL],[-285,-.35,ANGLED],[340,-.35,ANGLED],[365,1.7,PARALLEL],
    [466.8,2.4,PARALLEL],[696.8,3.8,PARALLEL],[841.6,4.6,PARALLEL],[922.4,5.1,PARALLEL],[1020.3,5.6,PARALLEL]],
  'Burton Street':[[-6.2,-323.7,4.7],[-8.9,-299.6,4.7],[-7.7,-277.3,4.7],[-3.8,-234.2,PARALLEL],[-2.6,-206,9.4],[-2.5,-147,9.5],[-.75,-126,10.35],[-.75,-73,10.35],[.35,-60,9.25],[.35,-46,9.25],[.35,0,9.7],
    [.45,46,10.25],[.45,108,10.25],[1.4,128,PARALLEL],[.9,183.6,PARALLEL],[.7,196.6,PARALLEL],[.6,214.4,PARALLEL],[.1,266.3,PARALLEL],[-.3,317.9,PARALLEL],[.7,328.5,PARALLEL],[1.7,339.5,PARALLEL]],
  'Hale Street':[[232.6,-72,9],[232,100.7,9],[232,112,9],[232.3,132,PARALLEL],[232.5,197.7,PARALLEL],[231.6,268.6,PARALLEL],[230.8,330.1,PARALLEL],[230.7,340.6,PARALLEL]],
  'Readford Street':[[-225.5,-136,9.7],[-230,-124,9.8],[-231.8,-108,9.9],[-231.8,97.1,9.9],[-231.8,108,9.9],[-231.9,128,PARALLEL],[-231.9,195.6,PARALLEL],[-232.1,207.9,PARALLEL]]
};
const square=([u,v])=>[.6*u-.8*v,.8*u+.6*v];
const kerbed=(name,w,kind,path)=>w===3.6 && !kind && name && !/Road|Lane|Kater/.test(name) && path.some(p=>Math.hypot(...p)<880);
// The plan only stands in for the stretches it runs along. Beyond it the mapped
// streets carry on, and Readford Street splits in two round its median.
const planned=(name,path)=>PLAN[name] && path.every(([x,z])=>PLAN[name].some(([c,d],i,p)=>{
  if (!i) return false;
  const [a,b]=p[i-1], u=.6*x+.8*z-a,v=-.8*x+.6*z-b, k=Math.max(0,Math.min(1,(u*(c-a)+v*(d-b))/((c-a)**2+(d-b)**2)));
  return Math.hypot(u-k*(c-a),v-k*(d-b))<9;
}));
// Two mapped service lanes run under the shops, and the driveway beside the
// rural store sits a little to one side of the one on the plan.
const starts=(path,u,v)=>Math.hypot(path[0][0]-.6*u+.8*v,path[0][1]-.8*u-.6*v)<1;
export const covered=path=>starts(path,85.8,.2) || starts(path,1.3,-51.2);
const DRIVE=[[178.6,-.35],[178.6,57.7],[190.2,75.3],[190.1,95.3],[190,100.4]].map(square);
// Streets that part round a median are two narrow carriageways.
const divided=(name,path)=>name==='Readford Street' || (name==='River Avenue' && path.every(([x,z])=>Math.hypot(x-363,z+232)<32));
// Each line carries a half width at every point, so tapers and corners can be
// drawn in one piece. Bridge decks are straight from end to end.
export const lines=roads.flatMap(([name,w,kind,bridge,mapped])=>{
  if (!kind && !bridge && planned(name,mapped) || covered(mapped)) return [];
  const points=bridge && w>2?[mapped[0],mapped.at(-1)]:starts(mapped,180.9,.8)?DRIVE:mapped;
  const street=kerbed(name,w,kind,points) || name==='Cobb Street', half=bridge && w>2?4.7:WIDE[name]||(street && !divided(name,points)?PARALLEL:w);
  return [{name,kind,bridge,points,kerb:street,half:points.map(()=>half)}];
}).concat(Object.entries(PLAN).map(([name,p])=>({name,kind:0,bridge:0,kerb:true,plan:true,points:p.map(square),half:p.map(q=>q[2])})));
export const sections=lines.flatMap(({name,kind,bridge,points,half})=>half.every(h=>h===half[0])?[[name,half[0],kind,bridge,points,half[0]]]:
  points.slice(1).map((b,i)=>[name,half[i],kind,bridge,[points[i],b],half[i+1]]));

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
function indexLine(points,width,kind,end=width) {
  const reach=Math.max(width,end);
  for (let i=1;i<points.length;i++) {
    const [x,z] = points[i-1], [x1,z1] = points[i], dx=x1-x, dz=z1-z;
    if (!dx && !dz) continue;
    const seg = {x,z,dx,dz,inv:1/(dx*dx+dz*dz),width,grow:end-width,kind};
    for (let j=(Math.min(z,z1)-reach)>>6;j<=(Math.max(z,z1)+reach)>>6;j++) {
      for (let k=(Math.min(x,x1)-reach)>>6;k<=(Math.max(x,x1)+reach)>>6;k++) {
        const key = j*256+k;
        if (!buckets.has(key)) buckets.set(key,[]);
        buckets.get(key).push(seg);
      }
    }
  }
}
indexLine(route.map(p=>[p.x,p.z]),22,'link');
for (const [,width,type,,path,end] of sections) {
  if (type!==2) indexLine(path.map(worldPoint),width,type?'gravel':'tarmac',end);
}
for (const [w,,points] of streamsWorld) indexLine(points,w/2,'water');

function sample(x,z,access) {
  if (z<415 || z>TOWN.z+2580) return;
  const u=x-TOWN.x, v=z-TOWN.z;
  const town = u>=-3850 && u<=2480 && v>=-2620 && v<=2580;
  if (town && u*u+v*v<17**2) return access || (u*u+v*v<ISLAND**2?'grass':'tarmac');
  if (town && onForecourt(u,v)) return access || 'tarmac';
  const near=buckets.get((z>>6)*256+(x>>6));
  let wet=false;
  if (near) for (const s of near) {
    const a=x-s.x, b=z-s.z;
    const t=Math.max(0,Math.min(1,(a*s.dx+b*s.dz)*s.inv));
    const gap=(a-t*s.dx)**2+(b-t*s.dz)**2;
    if (gap>(s.width+t*s.grow)**2) continue;
    if (s.kind==='water') { wet=true; continue; }
    if (access) return true;
    if (s.kind!=='link') return s.kind;
    if (gap<=4.25**2) return z<SEAL?'gravel':'tarmac';
    if (gap<=36) return 'gravel';
  }
  return access && town && !wet;
}
export const roadAccess = (x,z) => !!sample(x,z,true);
// Is that in the river, or a creek? (A bridge over it still counts: ask roadAccess as well.)
export function riverAt(x,z) {
  const near=buckets.get((z>>6)*256+(x>>6));
  if (near) for (const s of near) if (s.kind==='water') {
    const a=x-s.x, b=z-s.z, t=Math.max(0,Math.min(1,(a*s.dx+b*s.dz)*s.inv));
    if ((a-t*s.dx)**2+(b-t*s.dz)**2<=(s.width+t*s.grow)**2) return true;
  }
  return false;
}
export const roadSurface = (x,z) => sample(x,z,false);

// The sealed deck and its approaches use the same eased height as the wheels.
export const bridges = roads.filter(([,w,,bridge])=>bridge && w>2).map(([name,,,,p])=>{
  const [x,z]=worldPoint(p[0]), [x1,z1]=worldPoint(p.at(-1));
  const len=Math.hypot(x1-x,z1-z);
  return {name,x:(x+x1)/2,z:(z+z1)/2,yaw:Math.atan2(x1-x,z1-z),len,dx:(x1-x)/len,dz:(z1-z)/len};
});
export function approachRise(x,z) {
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
// The roundabout is a low mound that you can drive over.
export function bridgeRise(x,z) {
  const r=Math.hypot(x-TOWN.x,z-TOWN.z);
  if (r>=APRON) return approachRise(x,z);
  const t=Math.min(1,(APRON-r)/3.1);
  return .24*t*t*(3-2*t);
}

// The scan already shows the driveway at close zoom. Follow the gate route
// to the spray pad when showing a wider view.
const through=new Set(['Dubbo Street','Burton Street','Lawson Street']);
const extent=points=>{ const xs=points.map(p=>p[0]),zs=points.map(p=>p[1]); return {points,minX:Math.min(...xs),maxX:Math.max(...xs),minZ:Math.min(...zs),maxZ:Math.max(...zs)}; };
const mapParks=areas.filter(([type])=>/^(park|pitch|recreation_ground|golf_course)$/.test(type)).map(([,,points])=>extent(points));
const mapWater=streams.map(([width,points])=>({width,...extent(points)}));
// Streets are drawn to their real width, tapers and all.
function outline(points,half) {
  const sides=[[],[]], n=points.length;
  points.forEach(([x,z],i)=>{
    const [a,b]=points[Math.max(0,i-1)],[c,d]=points[Math.min(n-1,i+1)], e=Math.hypot(x-a,z-b)||1,f=Math.hypot(c-x,d-z)||1;
    const u=(i?(z-b)/e:0)+(i<n-1?(d-z)/f:0), v=(i?(a-x)/e:0)+(i<n-1?(x-c)/f:0), k=2*half[i]/Math.max(.5,u*u+v*v)*(i && i<n-1?1:.5);
    sides[0].push([x+u*k,z+v*k]); sides[1].unshift([x-u*k,z-v*k]);
  });
  return sides.flat();
}
const mapRoads=lines.filter(({kind})=>kind!==2).map(({name,half,kind,points})=>{
  const w=Math.max(...half), main=!kind && (through.has(name) || (w>=4 && w<5 && name!=='Thornton Avenue' && name!=='Cobb Street'));
  return {name,half:w,kind,main,edge:w>5?{points:outline(points,half)}:null,...extent(points)};
});

export function drawWarrenMap(ctx,x,z,ppm,dpr,driveway,expanded,radius=ctx.canvas.width/(2*ppm)) {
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
    const near=({minX,maxX,minZ,maxZ})=>maxX>=u-radius && minX<=u+radius && maxZ>=v-radius && minZ<=v+radius;
    const trace=({points})=>{ ctx.beginPath(); for (const [px,pz] of points) ctx.lineTo(px,pz); };
    // The river and the parks are what most people steer by.
    ctx.fillStyle='#667c46'; for (const park of mapParks) if (near(park)) { trace(park); ctx.fill(); }
    ctx.strokeStyle='#5f8c98'; for (const water of mapWater) if (near(water)) { trace(water); ctx.lineWidth=Math.max(water.width,(water.width>20?2.6:.7)*dpr/ppm); ctx.stroke(); }
    for (const road of mapRoads) {
      const {half,kind,main,edge}=road;
      if ((radius>1600 && half<3) || !near(road)) continue;
      ctx.strokeStyle=ctx.fillStyle=kind===1?'#c7af83':main?'#ffdf9b':'#efe8d8';
      if (edge) { trace(edge); ctx.fill(); }
      trace(road); ctx.lineWidth=Math.max(2*Math.min(half,4.6),(main?1.9:.85)*dpr/ppm); ctx.stroke();
    }
    if (radius<2200) {
      ctx.beginPath();
      ctx.arc(SERVO.x,SERVO.z,4.5*dpr/ppm,0,2*Math.PI);
      ctx.fillStyle='#137ea0'; ctx.fill();
      ctx.strokeStyle='white'; ctx.lineWidth=1.6*dpr/ppm; ctx.stroke();
    }
    ctx.fillStyle='#ffdf9b'; ctx.beginPath(); ctx.arc(0,0,ISLAND+8,0,2*Math.PI); ctx.fill();
    ctx.fillStyle='#507448'; ctx.beginPath(); ctx.arc(0,0,ISLAND,0,2*Math.PI); ctx.fill();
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
