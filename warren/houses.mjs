import { frame, roof } from './kit.mjs?v=2';
import { TOWN, lines, roadSurface, onForecourt, approachRise } from '../warren-road.mjs?v=2';
import { buildings, areas } from './streets.mjs';
import { footprints } from './footprints.mjs';

const PI=Math.PI;
// Each lot has its own dice, so moving one house never reshuffles the rest.
function dice(x,z) {
  let s=(Math.round(x*10)*73856093^Math.round(z*10)*19349663)>>>0;
  return ()=>{ s=(s+0x6d2b79f5)>>>0; let t=Math.imul(s^s>>>15,1|s); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; };
}
const area=p=>{ let s=0; p.forEach(([a,b],i)=>{ const [c,d]=p[(i+1)%p.length]; s+=a*d-c*b; }); return Math.abs(s)/2; };
const inside=(p,x,z)=>{ let c=false; for (let i=0,j=p.length-1;i<p.length;j=i++) { const [a,b]=p[i],[d,e]=p[j]; if ((b>z)!==(e>z) && x<(d-a)*(z-b)/(e-b)+a) c=!c; } return c; };

// Split a right-angled outline into rectangles, largest first.
function rectangles(p) {
  if (p.length===4) { const a=p.map(q=>q[0]),t=p.map(q=>q[1]); return [[Math.min(...a),Math.max(...a),Math.min(...t),Math.max(...t)]]; }
  const grid=k=>{ const v=[...new Set(p.map(q=>q[k]))].sort((a,b)=>a-b),out=[v[0]]; for (const x of v) if (x-out.at(-1)>.7) out.push(x); return out; };
  const A=grid(0),B=grid(1), full=A.slice(1).map((a,i)=>B.slice(1).map((b,j)=>inside(p,(a+A[i])/2,(b+B[j])/2))), out=[];
  while (out.length<5) {
    let best=null;
    for (let i=0;i<full.length;i++) for (let j=0;j<B.length-1;j++) {
      let high=B.length-1;
      for (let k=i;k<full.length && high>j;k++) {
        let m=j; while (m<high && full[k][m]) m++;
        high=m; if (high===j) break;
        const s=(A[k+1]-A[i])*(B[high]-B[j]);
        if (!best || s>best.s) best={s,i,k,j,m:high};
      }
    }
    if (!best || best.s<5) break;
    for (let k=best.i;k<=best.k;k++) for (let m=best.j;m<best.m;m++) full[k][m]=false;
    const r=[A[best.i],A[best.k+1],B[best.j],B[best.m]];
    if (r[1]-r[0]>1 && r[3]-r[2]>1) out.push(r); else if (!out.length) break;
  }
  return out;
}

const BOARD=[0xece6d8,0xe6e8e4,0xd9d3c0,0xc8d0c4,0xd9c8a8,0xbccad0,0xe5d6bd,0xb3b8ac,0xa8a094];
const FIBRO=[0xe6e2d4,0xd5dccf,0xcfd6da,0xe3d3c0,0xd8cfbd,0xb8b1a4,0xdfe3df];
const IRON=[0xd2d6d6,0xc6cbca,0xbcc3c1,0xc9ccc6,0xa8b4ae,0x9c5747,0x66756c,0x7c868d];
const TILE=[0x9a5f4b,0x86503f,0x66605d,0x8a6a55,0xa9745a,0x77706b];
const TRIM=[0xf0ebdf,0xf0ebdf,0xe8e4d8,0x4b6b57,0x73362e,0x3a5470,0x565c5d];
const FENCE=[0xc9bfa6,0x8f9b86,0x9aa0a0,0xb5a689,0x6f7f72,0xb1b5b3];
const LAWN=[0x86a050,0x93a558,0xa3a65f,0x9aa05c,0xb0a76a,0x7f9a4c];

export function makeHouses({cellOf,paint,solid,scenery,skip,claimed,rise,extra=[],keep={}}) {
  const {tree,bush,parked}=scenery, all=[], near=new Map(), roads=new Map(), kept={};
  const bucket=(map,x,z)=>{ const k=(z>>6)*512+(x>>6); return map.get(k)||map.set(k,[]).get(k); };
  for (const line of lines) {
    if (line.kind===2 || line.bridge) continue;
    for (let i=1;i<line.points.length;i++) {
      const [x,z]=line.points[i-1],[u,v]=line.points[i], s={x,z,dx:u-x,dz:v-z,l:Math.hypot(u-x,v-z),half:Math.max(line.half[i-1],line.half[i]),line};
      if (s.l<.1) continue;
      for (let j=(Math.min(z,v)-70)>>6;j<=(Math.max(z,v)+70)>>6;j++) for (let k=(Math.min(x,u)-70)>>6;k<=(Math.max(x,u)+70)>>6;k++) bucket(roads,k*64+1,j*64+1).push(s);
    }
  }
  // Nearest road, with proper streets preferred over lanes and tracks.
  function frontage(x,z) {
    let best=null;
    for (const s of bucket(roads,x,z)) {
      const t=Math.max(0,Math.min(1,((x-s.x)*s.dx+(z-s.z)*s.dz)/s.l**2)), px=s.x+t*s.dx,pz=s.z+t*s.dz, d=Math.hypot(px-x,pz-z), score=d+(s.line.name && !/Lane|Cobb/.test(s.line.name)?0:14);
      if (!best || score<best.score) best={score,d,x:px,z:pz,s};
    }
    return best;
  }
  const industrial=areas.filter(([t])=>t==='industrial').map(a=>a[2]);
  for (const [type,estimate,p,own] of [...buildings.map(([t,p])=>[t,0,p]),...footprints.map(([h,p])=>['',h,p]),...extra.map(([t,p])=>[t,0,p,true])]) {
    const c=p.reduce((s,q)=>[s[0]+q[0]/p.length,s[1]+q[1]/p.length],[0,0]);
    if (!own && skip(c[0],c[1],p,type)) continue;
    let long=0,yaw=0;
    p.forEach(([a,b],i)=>{ const [d,e]=p[(i+1)%p.length],l=Math.hypot(d-a,e-b); if (l>long) { long=l; yaw=Math.atan2(b-e,d-a); } });
    const road=frontage(...c);
    if (road) {
      // Turn the front to the street, a quarter at a time.
      const want=Math.atan2(road.x-c[0],road.z-c[1]);
      yaw+=Math.round((want-yaw)/(PI/2))*PI/2;
    }
    const cos=Math.cos(yaw),sin=Math.sin(yaw), local=p.map(([x,z])=>[(x-c[0])*cos-(z-c[1])*sin,(x-c[0])*sin+(z-c[1])*cos]);
    const rects=rectangles(local); if (!rects.length) continue;
    const box=[Math.min(...rects.map(r=>r[0])),Math.max(...rects.map(r=>r[1])),Math.min(...rects.map(r=>r[2])),Math.max(...rects.map(r=>r[3]))];
    const b={type,estimate,own,p,seed:p[0],x:c[0],z:c[1],yaw,cos,sin,rects,box,road,size:area(p),reach:Math.hypot(Math.max(-box[0],box[1]),Math.max(-box[2],box[3]))};
    const name=Object.keys(keep).find(k=>Math.hypot(keep[k][0]-b.x,keep[k][1]-b.z)<6);
    if (name) kept[name]=b; else all.push(b);
    bucket(near,b.x,b.z).push(b);
  }
  // Some outlines were traced a few metres off, and end up on the road. Set those
  // back to a front yard's depth, or leave them out where there's no room.
  function settle(b) {
    const edge=[];
    for (const [a0,a1,t0,t1] of b.rects) {
      const m=Math.ceil((a1-a0)/2),n=Math.ceil((t1-t0)/2);
      for (let i=0;i<=m;i++) for (let j=0;j<=n;j++) if (i%m===0 || j%n===0) edge.push([a0+(a1-a0)*i/m,t0+(t1-t0)*j/n]);
    }
    const at=(x,z)=>edge.map(([a,t])=>[x+a*b.cos+t*b.sin,z-a*b.sin+t*b.cos]);
    // The deepest that it reaches into a road, or into the verge beside one.
    const overlap=(x,z,verge)=>{
      const worst={by:0}, points=at(x,z);
      for (const s of bucket(roads,b.x,b.z)) {
        if (b.size>450 && !s.line.name) continue;           // sheds with a lane to the door
        const gap=s.half+verge*(s.line.kerb?1:s.half>4?.9:.7), across=(X,Z)=>((X-s.x)*s.dz-(Z-s.z)*s.dx)/s.l, side=across(x,z)<0?-1:1;
        if (Math.abs(across(x,z))>b.reach+gap) continue;
        for (const [X,Z] of points) {
          const t=((X-s.x)*s.dx+(Z-s.z)*s.dz)/s.l**2, by=gap-side*across(X,Z);
          if (t>=0 && t<=1 && by>worst.by) Object.assign(worst,{by,x:side*s.dz/s.l,z:-side*s.dx/s.l});
        }
      }
      return worst;
    };
    const within=(n,x,z,gap)=>{ const dx=x-n.x,dz=z-n.z,a=dx*n.cos-dz*n.sin,t=dx*n.sin+dz*n.cos; return a>n.box[0]-gap && a<n.box[1]+gap && t>n.box[2]-gap && t<n.box[3]+gap; };
    if (overlap(b.x,b.z,4.3).by<.1) return true;
    const others=beside(b.x,b.z).filter(n=>n!==b);
    for (const verge of [4.3,2.4,1]) {
      let x=b.x,z=b.z;
      for (let i=0;i<4;i++) { const w=overlap(x,z,verge); if (w.by<.05) break; x+=w.x*(w.by+.05); z+=w.z*(w.by+.05); }
      if (Math.hypot(x-b.x,z-b.z)>15 || overlap(x,z,0).by>0) continue;
      const moved={...b,x,z};
      if (at(x,z).some(([X,Z])=>claimed(X,Z,.3) || others.some(n=>within(n,X,Z,.6) && !within(n,X+b.x-x,Z+b.z-z,.6))) || others.some(n=>within(moved,n.x,n.z,0))) continue;
      const old=bucket(near,b.x,b.z), s=b.road?.s; old.splice(old.indexOf(b),1); bucket(near,x,z).push(b);
      b.p=b.p.map(([u,v])=>[u+x-b.x,v+z-b.z]); b.x=x; b.z=z;
      if (s) { const t=Math.max(0,Math.min(1,((x-s.x)*s.dx+(z-s.z)*s.dz)/s.l**2)), u=s.x+t*s.dx,v=s.z+t*s.dz; b.road={...b.road,x:u,z:v,d:Math.hypot(u-x,v-z)}; }
      b.moved=true; return true;
    }
    if (overlap(b.x,b.z,0).by<.4) return true;
    const old=bucket(near,b.x,b.z); old.splice(old.indexOf(b),1); return false;
  }
  // Is a spot clear of buildings, roads and water?
  const beside=(x,z)=>{ const out=[]; for (let j=-1;j<2;j++) for (let i=-1;i<2;i++) out.push(...(near.get(((z>>6)+j)*512+(x>>6)+i)||[])); return out; };
  function clear(x,z,gap,list=beside(x,z)) {
    for (const b of list) { const dx=x-b.x,dz=z-b.z,a=dx*b.cos-dz*b.sin,t=dx*b.sin+dz*b.cos; if (a>b.box[0]-gap && a<b.box[1]+gap && t>b.box[2]-gap && t<b.box[3]+gap) return false; }
    return !claimed(x,z,gap) && !onForecourt(x,z) && !roadSurface(TOWN.x+x,TOWN.z+z) && !approachRise(TOWN.x+x,TOWN.z+z);
  }

  // Room for a parked car, nose to tail.
  const fits=(x,z,yaw,gap,list)=>[-2.7,0,2.7].every(e=>clear(x+e*Math.cos(yaw),z-e*Math.sin(yaw),gap,list));
  const standing=all.filter(b=>b.own || settle(b)); all.length=0; all.push(...standing);

  // Lengths of each face that no other part of the building covers.
  function faces(rects) {
    const out=[];
    rects.forEach((r,n)=>{
      const [a0,a1,t0,t1]=r;
      for (const [side,lo,hi,at,dir,axis] of [['front',a0,a1,t1,1,2],['back',a0,a1,t0,-1,2],['right',t0,t1,a1,1,0],['left',t0,t1,a0,-1,0]]) {
        let free=[[lo,hi]];
        rects.forEach((q,m)=>{
          if (m===n) return;
          const e=dir>0?q[axis]:q[axis+1], far=dir>0?q[axis+1]:q[axis];
          if ((e-at)*dir>.8 || (far-at)*dir<.3) return;
          const [c,d]=axis===2?[q[0],q[1]]:[q[2],q[3]];
          free=free.flatMap(([x,y])=>[[x,Math.min(y,c)],[Math.max(x,d),y]]).filter(([x,y])=>y-x>.25);
        });
        for (const [x,y] of free) out.push({n,side,lo:x,hi:y,at});
      }
    });
    return out;
  }
  const wallOn=(f,{side,lo,hi,at},y0,y1,tile,colour,o)=>side==='front'||side==='back'?f[side](lo,hi,y0,y1,at,tile,colour,o):f[side](lo,hi,y0,y1,at,tile,colour,o);
  // A frame whose front lies on that face, so windows go on any side alike.
  const facing=(f,{side,at})=>side==='front'?f.sub(0,at):side==='back'?f.sub(0,at,PI):side==='right'?f.sub(at,0,PI/2):f.sub(at,0,-PI/2);
  const span=({side,lo,hi})=>side==='front'||side==='left'?[lo,hi]:[-hi,-lo];

  // Roofs. A wing runs its ridge into the main roof.
  function roofs(f,rects,y,o) {
    const [m0,m1,n0,n1]=rects[0];
    rects.forEach((r,i)=>{
      let [a0,a1,t0,t1]=r, along=null;
      if (i) {
        const wide=a1-a0,deep=t1-t0;
        if (t0>=n1-.8 && wide<(m1-m0)*.8) { along=false; t0-=wide/2+.3; } else if (t1<=n0+.8 && wide<(m1-m0)*.8) { along=false; t1+=wide/2+.3; }
        else if (a0>=m1-.8 && deep<(n1-n0)*.95) { along=true; a0-=deep/2+.3; } else if (a1<=m0+.8 && deep<(n1-n0)*.95) { along=true; a1+=deep/2+.3; }
      }
      const small=Math.min(a1-a0,t1-t0)<2.6;
      roof(f,a0,a1,t0,t1,y-(i?.03*i:0),{...o,along,pitch:small?Math.min(.25,o.pitch):o.pitch,kind:i && o.kind==='hip'?'hip':o.kind});
    });
  }

  function dwelling(b,r) {
    const {x,z,yaw,rects}=b, cell=cellOf(x,z), f=frame(cell,x,z,yaw), pick=a=>a[r()*a.length|0], far=Math.hypot(x,z);
    const old=far<720?r()<.74:r()<.3, kind=old?(r()<.62?'board':'fibro'):pick(['brick','brick','tapestry','painted','painted']);
    const colour=kind==='board'?pick(BOARD):kind==='fibro'?pick(FIBRO):kind==='painted'?pick([0xe3cda6,0xd9b98c,0xcf9468,0xefece4,0xdcc9a4]):0xffffff;
    const tiled=!old && r()<.62, sheet=tiled?pick(TILE):pick(IRON), rusty=old && r()<.16, trim=pick(TRIM);
    const base=old?.35+r()*.3:.12, top=base+2.65, gable=old && r()<.34;
    const list=faces(rects), dim={low:.84,high:.8};
    for (const s of list) { wallOn(f,s,0,top,kind,colour,dim); if (old) wallOn(f,{...s,at:s.at+(s.side==='front'||s.side==='right'?.02:-.02)},0,base-.05,r()<.5?'batten':'plain',old?0x6f665b:0x8a7f73,{low:.7}); }
    roofs(f,rects,top,{pitch:tiled?.42:gable?.46+r()*.16:.38+r()*.22,eave:old?.4:.62,kind:gable?'gable':'hip',tile:rusty?'rust':tiled?'tiles':'iron',colour:rusty?0xe6d9c9:sheet,trim,gable:kind==='board'?'board':'fibro',infill:colour});
    // The street front gets the door. Everything else gets windows.
    const fronts=list.filter(s=>s.side==='front').sort((p,q)=>(q.hi-q.lo)*(1+q.at*.02)-(p.hi-p.lo)*(1+p.at*.02)), face=fronts[0];
    let door=null;
    for (const s of list) {
      const g=facing(f,s), [lo,hi]=span(s), wide=hi-lo; if (wide<1.7) continue;
      const main=s===face, pane=old?'sash':'slider', w=old?1.05:1.75, h=old?1.45:1.15, n=Math.min(4,Math.max(1,Math.round(wide/(main?3:4.4)))), step=wide/n, at=main && n>1?1+(r()*Math.max(1,n-1)|0):-1;
      for (let i=0;i<n;i++) {
        const a=lo+(i+.5)*step;
        if (i===at || (main && n===1)) { door=a; g.opening(old?'door':'glazed',a+(n===1?wide*.22:0),base,.95,2.05,0,{trim,colour:old?pick([0x8a3a30,0x3f5f4c,0xf0ebdf,0x5c4632]):0xffffff}); if (n>1) continue; }
        if (!main && s.side==='back' && i===0 && wide>3) { g.opening('flyscreen',a,base,.9,2.05,0,{trim}); continue; }
        if (r()<.88) g.opening(pane,a-(n===1 && main?wide*.18:0),base+.85,Math.min(w,wide-.5),h,0,{trim,sill:old?trim:null,glow:r()<.45?.75:0});
      }
      if (!main && r()<.14) g.box(lo+.5,lo+1.2,.9+base,1.45+base,0,.4,'plain',0xe3e2da,'flrtu');
    }
    // Verandah or porch.
    if (face) {
      const g=facing(f,face), [lo,hi]=span(face), wide=hi-lo, style=old?(r()<.72?'verandah':'porch'):r()<.4?'porch':'none', deep=1.7+r()*.7, rest=beside(x,z).filter(n=>n!==b);
      const room=[lo,(lo+hi)/2,hi].every(a=>{ const [u,,v]=g.at(a,0,deep+1); return clear(u,v,0,rest); });
      if (style!=='none' && wide>3 && room) {
        const a0=style==='verandah'?lo-.1:Math.max(lo,(door??0)-1.5), a1=style==='verandah'?hi+.1:Math.min(hi,(door??0)+1.5);
        g.awning(a0,a1,{y:base+2.3,depth:deep,fall:.24,thick:.12,colour:rusty?0xc9a588:tiled?0xb9bebd:sheet,fascia:trim,soffit:0xd9d3c6,posts:pick([0xf0ebdf,0xf0ebdf,trim]),every:2.9,post:.11});
        g.box(a0,a1,0,base,0,deep,old?'deck':'concrete',old?0xa58f78:0xc6bfb2,'flrt',{low:.6});
        if (old && r()<.55 && door!=null) { for (const [p,q] of [[a0+.1,door-.8],[door+.8,a1-.1]]) if (q-p>.8) g.front(p,q,base,base+.85,deep-.12,pick(['rail','rail','lattice']),pick([0xf0ebdf,trim]),{leaf:true}); }
        if (door!=null) for (let i=0;i<2;i++) g.box(door-.65,door+.65,0,base*(.66-.33*i),deep,deep+.3*(i+1),'concrete',0xb9b1a4,'flrt');
      } else if (door!=null) g.box(door-.8,door+.8,0,base,0,1.1,'concrete',0xb9b1a4,'flrt');
    }
    const [a0,a1,t0,t1]=rects[0];
    if (old && r()<.6) { const a=a0+(a1-a0)*(.25+r()*.5),t=t0+(t1-t0)*(.2+r()*.6), q=top+Math.min(a1-a0,t1-t0)*.18+1.4; f.box(a-.42,a+.42,top-.2,q,t-.3,t+.3,'brick',0xf0ddd2,'flrb'); f.box(a-.5,a+.5,q,q+.14,t-.38,t+.38,'plain',0xb8a898,'flrbtu'); }
    if (r()<.4) { const a=a0+(a1-a0)*r(),t=(t0+t1)/2,h=top+Math.min(a1-a0,t1-t0)*.2; f.drum(a,t,h-.4,h+3.2+r()*2,.024,.02,3,'plain',0xaab0b0); f.box(a-.8,a+.8,h+2.9,h+2.94,t-.02,t+.02,'plain',0xaab0b0,'fbtu'); for (const e of [-.5,0,.5]) f.box(a+e-.02,a+e+.02,h+2.88,h+2.92,t-.5,t+.5,'plain',0xaab0b0,'lrt'); }
    garden(b,f,r,{door,face,old,trim});
    for (const [p,q,s,t] of rects) block(b,p,q,s,t,top);
  }
  function block(b,a0,a1,t0,t1,h) {
    const a=(a0+a1)/2,t=(t0+t1)/2; solid(b.x+a*b.cos+t*b.sin,.2+h/2,b.z-a*b.sin+t*b.cos,a1-a0,h,t1-t0,b.yaw);
  }

  // Lawn, drive, fences and planting, out to the edge of the street reserve.
  function garden(b,f,r,{door,face,old,trim}) {
    const {box,road,yaw,cos,sin,x,z}=b, pick=a=>a[r()*a.length|0], world=(a,t)=>[x+a*cos+t*sin,z-a*sin+t*cos], list=beside(x,z);
    const deep=road?(road.x-x)*sin+(road.z-z)*cos:0, square=road && deep>box[3]+2 && Math.abs((road.s.dx*sin+road.s.dz*cos)/road.s.l)<.2;
    // Half way to the neighbours, or a comfortable yard when there are none.
    let left=box[0]-7,right=box[1]+7;
    for (const n of list) {
      if (n===b) continue;
      const pts=[[0,2],[1,2],[1,3],[0,3]].map(([i,j])=>{ const X=n.x+n.box[i]*n.cos+n.box[j]*n.sin-x,Z=n.z-n.box[i]*n.sin+n.box[j]*n.cos-z; return [X*cos-Z*sin,X*sin+Z*cos]; });
      if (Math.min(...pts.map(p=>p[1]))>box[3]-1 || Math.max(...pts.map(p=>p[1]))<box[2]+1) continue;
      const lo=Math.min(...pts.map(p=>p[0])),hi=Math.max(...pts.map(p=>p[0]));
      if (lo>=box[1]-.5) right=Math.min(right,(lo+box[1])/2); else if (hi<=box[0]+.5) left=Math.max(left,(hi+box[0])/2);
    }
    const lawn=pick(LAWN);
    if (!square) { paint.flat([world(left,box[2]-6),world(right,box[2]-6),world(right,box[3]+6),world(left,box[3]+6)],'grass',lawn,{convex:true,drop:true}); return planting(null); }
    const kerb=deep-road.s.half, edge=Math.max(box[3]+1.2,Math.min(deep-(road.s.line.kerb?Math.min(15,road.s.half+7):road.s.half+4),kerb-1.4)), rear=box[2]-9-r()*5;
    paint.flat([world(left,rear),world(right,rear),world(right,edge),world(left,edge)],'grass',lawn,{convex:true,drop:true});
    // Drive on the roomier side, else straight at the house.
    const side=right-box[1]>box[0]-left?1:-1, room=side>0?right-box[1]:box[0]-left, d0=room>3?(side>0?box[1]+.3:box[0]-3.1):side>0?box[1]-3.2:box[0]+.3, d1=d0+2.8, end=room>3?Math.min(box[3]-2,(box[2]+box[3])/2):box[3];
    const surface=pick([['concrete',0xc9c2b5],['concrete',0xbcb4a6],['dirt',0xbfa88a],['dirt',0xc7b498]]);
    paint.flat([world(d0,end),world(d1,end),world(d1,kerb),world(d0,kerb)],surface[0],surface[1],{convex:true,drop:true});
    if (door!=null && r()<.7) paint.flat([world(door-.55,(face?.at??box[3])+1),world(door+.55,(face?.at??box[3])+1),world(door+.55,edge),world(door-.55,edge)],'slab',0xc4bcae,{convex:true,drop:true});
    if (room>3.1 && r()<.42) {                        // carport
      const g=f.sub(0,0), t1=Math.min(box[3]-.6,end+5.6), t0=end, h=2.35;
      g.box(d0-.05,d1+.1,h,h+.16,t0,t1,'plain',trim,'flrb'); g.top(d0-.05,d1+.1,t0,t1,h+.165,'iron',0xbfc5c4); g.under(d0-.05,d1+.1,t0,t1,h,'iron',0x8d9191,{low:.6,high:.6});
      for (const a of [d0+.05,d1]) for (const t of [t0+.2,t1-.2]) g.box(a-.05,a+.05,0,h,t-.05,t+.05,'plain',0xe3e2da,'flrb');
    }
    if (r()<.34) { const t=end+3+r()*Math.max(0,edge-end-7),[u,v]=world((d0+d1)/2,t), rest=list.filter(n=>n!==b); if (fits(u,v,yaw+PI/2,-.3,rest)) parked(u,v,yaw+(r()<.7?-PI/2:PI/2),undefined,undefined,true); }
    // The parts of a fence that keep off roads, shops, the servo and other houses.
    const runs=(p,q,at)=>{
      const out=[], n=Math.max(1,Math.ceil(q-p)), s=i=>p+(q-p)*i/n; let from=-1;
      for (let i=0;i<=n+1;i++) { const ok=i<=n && clear(...at(s(i)),.1,list); if (ok && from<0) from=i; if (!ok && from>=0) { if ((i-1-from)*(q-p)/n>.5) out.push([s(from),s(i-1)]); from=-1; } }
      return out;
    };
    // Street fence, with a gap for the drive and one for the path.
    const style=pick(['wire','wire','wire','picket','brick','ribbed','hedge','none','none','none']), ink=style==='picket'?0xf4f1e8:style==='ribbed'?pick(FENCE):style==='wire'?0xe3e2da:0xffffff, high=style==='brick'?.75:style==='ribbed'?1.5:style==='hedge'?1.15:.95;
    if (style!=='none' && road.s.line.kerb) {
      const gaps=[[d0-.2,d1+.2],...(door!=null?[[door-.6,door+.6]]:[])].sort((p,q)=>p[0]-q[0]); let from=left;
      for (const [p,q] of [...gaps,[right,right]]) { if (p-from>.5) for (const part of runs(from,Math.min(p,right),a=>world(a,edge))) run(...part); from=Math.max(from,q); }
      function run(p,q) {
        if (style==='wire' || style==='picket') { f.front(p,q,0,high,edge,style,ink,{leaf:true,fit:[p/1.4,0,q/1.4,1]}); for (const a of [p,q]) f.box(a-.05,a+.05,0,high+.08,edge-.05,edge+.05,'plain',ink,'flrbt'); }
        else if (style==='hedge') f.box(p,q,0,high,edge-.45,edge+.35,'hedge',0x7d9450,'flrbt',{low:.6});
        else { f.box(p,q,0,high,edge-.08,edge+.08,style==='brick'?'brick':'ribbed',ink,'flrbt',{low:.8}); if (style==='brick') for (const a of [p,q]) { f.box(a-.2,a+.2,0,high+.3,edge-.2,edge+.2,'brick',0xf3e6de,'flrb'); f.box(a-.25,a+.25,high+.3,high+.4,edge-.25,edge+.25,'plain',0xe8e2d4,'flrbtu'); } }
        block(b,p,q,edge-.1,edge+.1,high);
      }
    }
    if (road.s.line.kerb && clear(...world(d0-.7*side,edge+.3),0,list)) { const a=d0-.7*side,t=edge+.15; f.box(a-.03,a+.03,0,1,t-.03,t+.03,'plain',0x6d6f6c,'flrb'); f.box(a-.14,a+.14,.95,1.22,t-.2,t+.2,'plain',pick([0x8a3830,0x355148,0xe3e2da,0x3c4a5a]),'flrbtu'); }
    // Side fence on the left, as the house next door supplies the right, and one
    // across the back.
    if (r()<.86 && road.s.line.kerb) { const y=1.65, c=pick(FENCE), t1=box[3]-1+r()*2, tile=r()<.75?'ribbed':'batten'; for (const [p,q] of runs(rear,t1,t=>world(left,t))) { f.right(p,q,0,y,left+.03,tile,c,{low:.8}); f.left(p,q,0,y,left-.03,'ribbed',c,{low:.8}); block(b,left-.08,left+.08,p,q,y); } }
    if (r()<.6 && road.s.line.kerb) { const y=1.65, c=pick(FENCE); for (const [p,q] of runs(left,right,a=>world(a,rear))) { f.front(p,q,0,y,rear+.03,'ribbed',c,{low:.8}); f.back(p,q,0,y,rear-.03,'ribbed',c,{low:.8}); block(b,p,q,rear-.08,rear+.08,y); } }
    if (old && r()<.3) { const a=side>0?box[0]-1.5:box[1]+1.5,t=box[2]+1.4,[u,v]=world(a,t); if (clear(u,v,.2,list)) { f.drum(a,t,.1,2.2,1.15,1.15,9,'iron',pick([0xc9cecd,0xb9a999,0x8f9b86]),{cap:0xb4b8b6}); block(b,a-1,a+1,t-1,t+1,2.2); } }
    planting(edge);
    function planting(edge) {
      const n=2+(r()*5|0), row=face?face.at:box[3], ink=pick([0x7d9450,0x6f8748,0x8f9d55]);
      for (let i=0;i<n;i++) { const a=(face?face.lo:box[0])+(face?face.hi-face.lo:box[1]-box[0])*(i+r()*.8)/n; if (door!=null && Math.abs(a-door)<1) continue; const [u,v]=world(a,row+(old?2.6:.6)+r()*.5), bloom=r()<.35, plant=[.8+r()*.7,bloom?'blooms':'leaves',bloom?pick([0xd98aa5,0xe3c3d2,0xc05a5a,0xe8d9a0,0xb18ad0]):ink]; if (clear(u,v,.7*plant[0],list.filter(n=>n!==b))) bush(u,v,...plant); }
      if (edge && r()<.5) for (let i=0;i<5;i++) { const [u,v]=world(left+(right-left)*(i+.5)/5,edge-.7); if (clear(u,v,0,list)) bush(u,v,.9+r()*.8,'leaves',ink); }
      for (let i=0,m=(edge?1:0)+(r()*2.4|0);i<m;i++) {
        const front=edge && i===0, a=left+1.6+r()*(right-left-3.2), t=front?box[3]+2.5+r()*Math.max(.5,edge-box[3]-4):box[2]-2.5-r()*6, [u,v]=world(a,t);
        if (a>d0Safe()-1 && a<d0Safe()+3.8 && front) continue;
        if (!clear(u,v,1.6,list)) continue;
        const k=r(); tree(k<.42?'round':k<.62?'shade':k<.82?'bushy':k<.9?'cypress':'gum',u,v,k<.42?.8+r()*.5:k<.62?.6+r()*.35:k<.82?.8+r()*.6:k<.9?.8+r()*.4:.6+r()*.3,{tint:k>.55 && k<.62?0xc6a2ff:null});
      }
      function d0Safe() { return edge?d0:-1e6; }
    }
  }

  // Garages, farm sheds, depots and halls.
  function shed(b,r,{big=false}={}) {
    const {x,z,yaw,rects,box,size,estimate,road}=b, cell=cellOf(x,z), f=frame(cell,x,z,yaw), pick=a=>a[r()*a.length|0];
    const h=big?Math.max(3.6,Math.min(8.5,estimate>3?estimate*.95:3.8+Math.sqrt(size)*.09)):size<30?2.3:2.7, clad=big?(r()<.75?'ribbed':r()<.5?'block':'brick'):r()<.8?'ribbed':'fibro';
    const colour=clad==='brick'?0xffffff:clad==='block'?pick([0xd9d2c4,0xc9c6be]):pick([0xdfe1dc,0xd6d2c2,0xb9c0b4,0xc4c9cc,0xa8b4a6,0xcfc3a8]), sheet=pick([0xd2d6d6,0xc6cbca,0xb9c0be,0xc2c0b6]);
    const list=faces(rects), rusty=!big && r()<.18;
    for (const s of list) wallOn(f,s,0,h,clad,colour,{low:.84,high:.88});
    roofs(f,rects,h,{pitch:big?.13+r()*.08:.2+r()*.14,eave:big?.25:.16,kind:'gable',tile:rusty?'rust':'iron',colour:rusty?0xe6d9c9:sheet,trim:pick([0xc6cac8,0x6f7f72,0xa9aca8]),gable:clad==='brick'||clad==='block'?'ribbed':clad,infill:clad==='brick'?0xd2d6d6:colour,gutter:big});
    const door=pick([0xc9ccca,0xe3e2da,0x8f9b9f,0xa8907a]);
    for (const s of list) {
      const g=facing(f,s), [lo,hi]=span(s), wide=hi-lo;
      if (s.side==='front' && wide>2.6) {
        const n=big?Math.min(4,Math.max(1,Math.round(wide/7.5))):wide>6?2:1, w=Math.min(big?4.6:2.9,wide/n-.5);
        for (let i=0;i<n;i++) { const a=lo+(i+.5)*wide/n; if (big && n>1 && i===0 && r()<.6) { g.opening('slider',a-1,1,2,1.2,0,{glow:.5}); g.opening('door',a+1.2,.05,.95,2.1,0,{trim:0xb9bcbb,colour:door}); } else g.opening('roller',a,.02,w,Math.min(h-.4,big?4.2:2.2),0,{trim:0xb0b5b4,colour:r()<.15?0x33383a:door}); }
      } else if (big && wide>9 && r()<.6) for (let i=0;i<3;i++) g.opening('slider',lo+(i+.5)*wide/3,1.6,1.8,.9,0,{glow:r()<.3?.6:0});
    }
    if (big && road && size<2600) {
      const deep=(road.x-x)*b.sin+(road.z-z)*b.cos, w=(a,t)=>[x+a*b.cos+t*b.sin,z-a*b.sin+t*b.cos];
      if (deep>box[3]+1 && deep<box[3]+60) { paint.flat([w(box[0]-3,box[2]-3),w(box[1]+3,box[2]-3),w(box[1]+3,deep-road.s.half),w(box[0]-3,deep-road.s.half)],r()<.4?'concrete':'dirt',r()<.4?0xbdb6aa:0xc2ad8f,{convex:true,drop:true});
        const list=beside(x,z); for (let i=0;i<3;i++) if (r()<.5) { const [u,v]=w(box[0]+(box[1]-box[0])*(i+.5)/3,box[3]+4); if (fits(u,v,yaw+PI/2,1.2,list)) parked(u,v,yaw+(r()<.5?PI/2:-PI/2)); } }
    }
    for (const q of rects) block(b,...q,h);
  }

  // Long single-storey wings with verandahs: the schools and the hospital.
  function institution(b,r,{wall='tapestry',colour=0xffe9dc,sheet=0xc6cbca,trim=0xe8e4d8,name=null}={}) {
    const {x,z,yaw,rects,box}=b, f=frame(cellOf(x,z),x,z,yaw), list=faces(rects), top=3.1;
    for (const s of list) { wallOn(f,s,0,top,wall,colour,{low:.84,high:.8}); const g=facing(f,s), [lo,hi]=span(s), wide=hi-lo; if (wide<2.4) continue; const n=Math.max(1,Math.round(wide/3.6)); for (let i=0;i<n;i++) { const a=lo+(i+.5)*wide/n; if (i%4===2) g.opening('glazed',a,.1,1.7,2.3,0,{trim,glow:.5}); else g.opening('slider',a,.95,2.2,1.35,0,{trim,glow:r()<.4?.7:0}); } if (wide>12 && (s.side==='front'||s.side==='back')) g.awning(lo,hi,{y:2.5,depth:2.1,fall:.2,thick:.12,colour:sheet,fascia:trim,posts:trim,every:3.6}); }
    roofs(f,rects,top,{pitch:.34,eave:.5,colour:sheet,trim});
    if (name) { const s=list.filter(s=>s.side==='front').sort((p,q)=>q.at-p.at||q.hi-q.lo-p.hi+p.lo)[0]; if (s) facing(f,s).text(name,(span(s)[0]+span(s)[1])/2,2.86,Math.min(7,(s.hi-s.lo)*.8),.5,2.14,{ink:'#f4f4f0',board:'#2c5a86'}); }
    for (const q of rects) block(b,...q,top);
    paint.flat([[box[0]-5,box[2]-5],[box[1]+5,box[2]-5],[box[1]+5,box[3]+5],[box[0]-5,box[3]+5]].map(([a,t])=>[x+a*b.cos+t*b.sin,z-a*b.sin+t*b.cos]),'grass',0x8fa352,{convex:true,drop:true});
  }

  function build() {
    for (const b of all) {
      const r=dice(...b.seed), {x,z,size,road,box}=b, zone=industrial.some(p=>inside(p,x,z)), wide=box[1]-box[0],deep=box[3]-box[2], back=road && road.d-road.s.half>24;
      cellOf(x,z).shade.skirt(b.p,.232+rise(x,z),1.5,.5);
      if (b.type==='hospital') institution(b,r,{wall:'painted',colour:0xe6d2ae,sheet:0xb9c4c8,name:Math.abs(z+653)<20?'HOSPITAL':null});
      else if (Math.hypot(x+23,z-326)<105 && size>150) institution(b,r,{sheet:r()<.5?0xb9c4c8:0x9c5747});
      else if (Math.hypot(x-173,z+232)<12) institution(b,r,{wall:'painted',colour:0xf6ecd2,sheet:0xc6cbca,trim:0x4f6f5c,name:'BOWLING CLUB'});
      else if (b.type==='school' || (Math.hypot(x-87,z+150)<48 && size>130)) institution(b,r,{wall:'brick',colour:0xffffff,sheet:0xb4bab8,trim:0x9fb0b8});
      else if (b.type==='shed' || size<46 || (size<105 && back) || (zone && size<300)) shed(b,r,{big:zone && size>90});
      else if (zone || size>470 || Math.min(wide,deep)>21 || Math.hypot(x,z)>2050) shed(b,r,{big:true});
      else dwelling(b,r);
    }
    return all.length;
  }
  return {build,clear,fits,beside,all,kept,block,inside};
}
