import * as THREE from 'three';
import { T, SIZE } from './tiles.mjs?v=3';
import { TOWN, bridgeRise, approachRise, lines, bridges, ISLAND, APRON } from '../warren-road.mjs?v=3';

export const CELL=240;
const PI=Math.PI, PAINT=0xe6e3d8, TAR=0x737376, SEAL=0x85827e, CONCRETE=0xcfc6b4;
const PAVING=0xffffff;
const rise=(x,z)=>approachRise(TOWN.x+x,TOWN.z+z);

// The ground is painted like a picture: every shape covers the ones before it.
// The meshes don't write depth, so layers a few millimetres apart can't
// flicker, even from a plane. Shapes are cut along the cell edges to keep that
// order between neighbours. Bridge approaches stand up from the paddock, so
// they are painted afterwards in a second mesh.
export function painter(cellAt) {
  // Shapes on an approach are cut along one grid that follows its slope.
  const ACROSS=[-14,-12,-10,-8,-6,-3,0,3,6,8,10,12,14];
  const slopes=bridges.map(b=>{
    const x=b.x-TOWN.x,z=b.z-TOWN.z, up=Array.from({length:19},(_,i)=>b.len/2+i*2.5), along=[...up.map(d=>-d).reverse(),...up];
    const from=([a,o])=>[x+a*b.dx+o*b.dz,z+a*b.dz-o*b.dx];
    return {along,from,to:([u,v])=>[(u-x)*b.dx+(v-z)*b.dz,(u-x)*b.dz-(v-z)*b.dx],high:along.map(a=>ACROSS.map(o=>rise(...from([a,o]))))};
  });
  const range=(p,axis)=>[Math.min(...p.map(q=>q[axis])),Math.max(...p.map(q=>q[axis]))];
  // A list of pieces, with heights for those that belong to the slope.
  function sloped(points) {
    for (const s of slopes) {
      const local=points.map(s.to), [a0,a1]=range(local,0),[o0,o1]=range(local,1);
      if (a0>=s.along.at(-1) || a1<=s.along[0] || o0>=14 || o1<=-14) continue;
      let list=[local];
      for (const [axis,at] of [[0,s.along],[1,ACROSS]]) for (const d of at) list=list.flatMap(p=>{
        const [lo,hi]=range(p,axis);
        return lo<d-1e-3 && hi>d+1e-3?[cut(p,axis,d,1),cut(p,axis,d,-1)].filter(q=>q.length>2):[p];
      });
      return list.map(p=>{
        const [a,o]=[0,1].map(k=>p.reduce((n,q)=>n+q[k],0)/p.length), i=s.along.findIndex(d=>d>a), j=ACROSS.findIndex(d=>d>o);
        if (i<1 || j<1) return [p.map(s.from)];
        const mix=(p,q,t)=>p+(q-p)*Math.max(0,Math.min(1,t)), [A,B]=[s.high[i-1],s.high[i]];
        return [p.map(s.from),p.map(([a,o])=>{ const t=(o-ACROSS[j-1])/(ACROSS[j]-ACROSS[j-1]); return mix(mix(A[j-1],A[j],t),mix(B[j-1],B[j],t),(a-s.along[i-1])/(s.along[i]-s.along[i-1])); })];
      });
    }
    return [[points]];
  }
  function cut(points,axis,limit,keep) {
    const out=[];
    for (let i=0;i<points.length;i++) {
      const a=points[i],b=points[(i+1)%points.length], p=a[axis]-limit,q=b[axis]-limit;
      if (p*keep>=0) out.push(a);
      if (p*q<0) {
        // Always work from the same end, so both sides get identical corners.
        const [c,d,r,s]=a[0]<b[0] || (a[0]===b[0] && a[1]<b[1])?[a,b,p,q]:[b,a,q,p], t=r/(r-s);
        const e=[c[0]+(d[0]-c[0])*t,c[1]+(d[1]-c[1])*t]; e[axis]=limit;
        out.push(e);
      }
    }
    return out;
  }
  function piece(points,layer,colour,o) {
    const xs=points.map(p=>p[0]),zs=points.map(p=>p[1]);
    const i0=Math.floor(Math.min(...xs)/CELL),i1=Math.floor((Math.max(...xs)-1e-6)/CELL),j0=Math.floor(Math.min(...zs)/CELL),j1=Math.floor((Math.max(...zs)-1e-6)/CELL);
    for (let i=i0;i<=i1;i++) for (let j=j0;j<=j1;j++) {
      let p=points;
      if (i1>i0) p=cut(cut(p,0,i*CELL,1),0,(i+1)*CELL,-1);
      if (j1>j0 && p.length>2) p=cut(cut(p,1,j*CELL,1),1,(j+1)*CELL,-1);
      if (p.length<3) continue;
      const cell=cellAt(i,j);
      const [w,h]=SIZE[layer], uv=o.map||(o.street?([x,z])=>[(.6*x+.8*z)/w,(-.8*x+.6*z)/h]:([x,z])=>[x/w,z/h]);
      for (const [q,high] of o.low?[[p]]:sloped(p)) {
        if (high && o.drop) continue;
        (high?cell.raised:cell.ground).fan(q.map(([x,z],k)=>[x,.222+(high?high[k]:0),z]),layer,uv,colour,o.shade);
      }
    }
  }
  const area=p=>{ let s=0; for (let i=0;i<p.length;i++) { const [a,b]=p[i],[c,d]=p[(i+1)%p.length]; s+=a*d-c*b; } return s; };
  // Any outline in town metres. `convex` skips the triangulation.
  function flat(points,tile,colour,o={}) {
    const layer=T[tile], p=area(points)>0?[...points].reverse():points;
    if (o.convex || p.length===3) return piece(p,layer,colour,o);
    for (const [a,b,c] of THREE.ShapeUtils.triangulateShape(p.map(([x,z])=>new THREE.Vector2(x,-z)),[])) {
      const t=[p[a],p[b],p[c]];
      piece(area(t)>0?t.reverse():t,layer,colour,o);
    }
  }
  return {flat};
}

// Points either side of a line, mitred at the bends. Positive is the left.
export function offset(points,d,closed=false) {
  const n=points.length, at=typeof d==='number'?()=>d:i=>d[i];
  const normal=i=>{ const [a,b]=points[i],[c,e]=points[(i+1)%n], l=Math.hypot(c-a,e-b)||1; return [(e-b)/l,(a-c)/l]; };
  return points.map(([x,z],i)=>{
    const p=i||closed?normal((i+n-1)%n):normal(0), q=i<n-1||closed?normal(i):p;
    const mx=p[0]+q[0],mz=p[1]+q[1],l=mx*mx+mz*mz, k=at(i)*Math.min(2/Math.max(l,.1),1.6);
    return [x+mx*k,z+mz*k];
  });
}
// Extra points on long pieces near a bridge, so the deck follows its curve.
function eased(points,half) {
  const p=[points[0]],h=[half[0]];
  for (let i=1;i<points.length;i++) {
    const [a,b]=points[i-1],[c,d]=points[i], l=Math.hypot(c-a,d-b);
    let near=false;
    for (let k=0;k<=l && !near;k+=8) near=rise(a+(c-a)*k/l,b+(d-b)*k/l)>0;
    const n=near?Math.ceil(l/4):1;
    for (let k=1;k<=n;k++) { p.push([a+(c-a)*k/n,b+(d-b)*k/n]); h.push(half[i-1]+(half[i]-half[i-1])*k/n); }
  }
  return [p,h];
}
export function ribbon(flat,points,half,tile,colour,{from=null,cap=false,...o}={}) {
  const all=typeof half==='number'?points.map(()=>half):half, [p,h]=eased(points,all);
  const left=offset(p,h), right=offset(p,from==null?h.map(v=>-v):from);
  for (let i=1;i<p.length;i++) flat([left[i-1],left[i],right[i],right[i-1]],tile,colour,{convex:true,...o});
  if (cap) for (const [e,f] of [[0,1],[p.length-1,p.length-2]]) {
    const a=Math.atan2(p[e][1]-p[f][1],p[e][0]-p[f][0]);
    flat(Array.from({length:9},(_,k)=>[p[e][0]+h[e]*Math.cos(a+(k/8-.5)*PI),p[e][1]+h[e]*Math.sin(a+(k/8-.5)*PI)]),tile,colour,{convex:true,...o});
  }
}

// Where two roads meet, round the corner between each pair of arms and leave a
// gap in the kerb. Distances run along each line from its first point.
function junctions(list) {
  const segs=[], corners=[], gaps=new Map(list.map(l=>[l,[]]));
  for (const line of list) {
    let d=0; line.length=0;
    for (let i=1;i<line.points.length;i++) {
      const [x,z]=line.points[i-1],[u,v]=line.points[i], l=Math.hypot(u-x,v-z);
      if (l<.01) continue;
      segs.push({line,x,z,dx:(u-x)/l,dz:(v-z)/l,l,d,h:Math.max(line.half[i-1],line.half[i]),i});
      d+=l; line.length=d;
    }
  }
  // Sweep from west to east, so only pieces that can touch are compared.
  const box=segs.map(s=>{ const x=s.x+s.dx*s.l,z=s.z+s.dz*s.l, m=12; return [Math.min(s.x,x)-m,Math.max(s.x,x)+m,Math.min(s.z,z)-m,Math.max(s.z,z)+m]; });
  const order=segs.map((_,i)=>i).sort((p,q)=>box[p][0]-box[q][0]), pairs=[], K=segs.length;
  order.forEach((i,m)=>{
    for (let n=m+1;n<K && box[order[n]][0]<=box[i][1];n++) { const j=order[n]; if (box[j][2]<=box[i][3] && box[j][3]>=box[i][2]) pairs.push(Math.min(i,j)*K+Math.max(i,j)); }
  });
  // Distance from a point to a line that may bend away from the junction.
  const away=(line,[x,z])=>{
    let best=1e9;
    for (let i=1;i<line.points.length;i++) { const [a,b]=line.points[i-1],[c,d]=line.points[i], l=(c-a)**2+(d-b)**2||1, t=Math.max(0,Math.min(1,((x-a)*(c-a)+(z-b)*(d-b))/l)); best=Math.min(best,Math.hypot(x-a-t*(c-a),z-b-t*(d-b))); }
    return best;
  };
  const seen=[];
  for (const pair of pairs.sort((p,q)=>p-q)) {
    const a=segs[Math.floor(pair/K)],b=segs[pair%K];
    if (a.line===b.line && Math.abs(a.i-b.i)<2) continue;
    const cross=a.dx*b.dz-a.dz*b.dx;
    if (Math.abs(cross)<.3) continue;
    const X=b.x-a.x,Z=b.z-a.z, s=(X*b.dz-Z*b.dx)/cross, t=(X*a.dz-Z*a.dx)/cross;
    if (s<-b.h-1 || s>a.l+b.h+1 || t<-a.h-1 || t>b.l+a.h+1) continue;
    const x=a.x+s*a.dx,z=a.z+s*a.dz;
    if (seen.some(q=>Math.hypot(q.x-x,q.z-z)<3 && (q.a===a.line && q.b===b.line || q.a===b.line && q.b===a.line))) continue;
    seen.push({x,z,a:a.line,b:b.line,da:[a.dx,a.dz],db:[b.dx,b.dz]});
    const A=a.d+s,B=b.d+t;
    for (const p of [1,-1]) for (const q of [1,-1]) {
      // How far each arm carries on beyond the crossing.
      const ra=p>0?a.line.length-A:A, rb=q>0?b.line.length-B:B;
      if (ra<b.h+2 || rb<a.h+2) continue;
      const px=p*a.dx,pz=p*a.dz,qx=q*b.dx,qz=q*b.dz, cos=px*qx+pz*qz, sin=Math.abs(cross);
      const small=a.line.kerb && b.line.kerb?7:3.5, half=Math.atan2(sin,1+cos), T=Math.min(small/Math.tan(half),ra-b.h,rb-a.h), R=T*Math.tan(half);
      const cx=x+(b.h*px+a.h*qx)/sin, cz=z+(b.h*pz+a.h*qz)/sin;
      const mx=px+qx,mz=pz+qz,m=Math.hypot(mx,mz), ox=cx+mx/m*R/Math.sin(half), oz=cz+mz/m*R/Math.sin(half);
      const p0=[cx+T*px,cz+T*pz],p1=[cx+T*qx,cz+T*qz], n=R>5?6:4, arc=[];
      let a0=Math.atan2(p0[1]-oz,p0[0]-ox), a1=Math.atan2(p1[1]-oz,p1[0]-ox);
      if (a1-a0>PI) a1-=2*PI; if (a0-a1>PI) a1+=2*PI;
      for (let k=0;k<=n;k++) { const w=a0+(a1-a0)*k/n; arc.push([ox+R*Math.cos(w),oz+R*Math.sin(w)]); }
      if (away(a.line,p0)>a.h+.8 || away(b.line,p1)>b.h+.8) continue;
      corners.push({corner:[cx,cz],arc,a:a.line,b:b.line,x,z});
      // Side of each line that the other arm leaves from.
      const sideA=Math.sign(qx*a.dz-qz*a.dx), sideB=Math.sign(px*b.dz-pz*b.dx);
      const gA=(b.h+a.h*cos)/sin+T, gB=(a.h+b.h*cos)/sin+T;
      gaps.get(a.line).push([sideA,p>0?A:A-gA,p>0?A+gA:A]); gaps.get(b.line).push([sideB,q>0?B:B-gB,q>0?B+gB:B]);
    }
  }
  return {corners,gaps,nodes:seen};
}

// Low concrete kerb along a line with the road on its right. The back slopes
// away to nothing, because the ground under the wheels is level.
export function kerb(cellOf,points,{closed=false,back=PAVING,backTile='paver',top=CONCRETE,high=.11,deep=.55,striped=false}={}) {
  if (striped) {
    const p=[points[0]];
    for (let i=1;i<points.length;i++) { const [a,b]=points[i-1],[c,d]=points[i], n=Math.max(1,Math.round(Math.hypot(c-a,d-b)/.75)); for (let k=1;k<=n;k++) p.push([a+(c-a)*k/n,b+(d-b)*k/n]); }
    points=p;
  }
  const rows=[[0,0],[0,high],[.16,high],[deep,0]].map(([d,y])=>[offset(points,d,closed),y]);
  const n=points.length-(closed?0:1);
  let run=0;
  for (let i=0;i<n;i++) {
    const j=(i+1)%points.length, l=Math.hypot(points[j][0]-points[i][0],points[j][1]-points[i][1]);
    if (l<.02) continue;
    const {wall}=cellOf((points[i][0]+points[j][0])/2,(points[i][1]+points[j][1])/2);
    for (let k=1;k<4;k++) {
      const [p,y]=rows[k-1],[q,h]=rows[k], at=(r,e,f)=>[r[e][0],.2+rise(...r[e])+f,r[e][1]];
      const tile=k===3?backTile:'concrete', [w]=SIZE[T[tile]];
      wall.quad(at(p,i,y),at(p,j,y),at(q,j,h),at(q,i,h),T[tile],[run/w,0,(run+l)/w,.1],k===3?back:striped?(i%2?0xf2f1ea:0x2b2c2e):top,{low:k===1?.62:1});
    }
    run+=l;
  }
}
// The parts of a line's edge outside the gaps, as separate runs of points.
export function runs(line,side,gaps,extra=0) {
  const cuts=gaps.filter(g=>g[0]===side).map(g=>[g[1]-extra,g[2]+extra]).sort((a,b)=>a[0]-b[0]);
  const free=[]; let from=0;
  for (const [a,b] of cuts) { if (a>from) free.push([from,a]); from=Math.max(from,b); }
  if (from<line.length) free.push([from,line.length]);
  const out=[];
  for (const [a,b] of free) {
    if (b-a<3) continue;
    const pts=[],half=[]; let d=0;
    const put=(p,q,t,h,g)=>{ pts.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]); half.push(h+(g-h)*t); };
    for (let i=1;i<line.points.length;i++) {
      const p=line.points[i-1],q=line.points[i], l=Math.hypot(q[0]-p[0],q[1]-p[1]);
      if (l<.01) continue;
      const s=Math.max(0,(a-d)/l),e=Math.min(1,(b-d)/l);
      if (s<1 && e>0 && e>s) { if (!pts.length) put(p,q,s,line.half[i-1],line.half[i]); put(p,q,e,line.half[i-1],line.half[i]); }
      d+=l;
    }
    if (pts.length>1) out.push({points:pts,half,from:a,to:b});
  }
  return out;
}

// Mown banks either side of each bridge approach, matching the height that the
// wheels feel, with a face towards the river.
function banks({paint,cellOf}) {
  for (const b of bridges) {
    const x=b.x-TOWN.x,z=b.z-TOWN.z, at=(l,o)=>[x+b.dx*l+b.dz*o,z+b.dz*l-b.dx*o], h=b.len/2;
    for (const s of [-1,1]) {
      const p=Array.from({length:13},(_,i)=>s*(h+i*3.75));
      for (let i=1;i<p.length;i++) for (const [o,q] of [[-14,-6],[-6,6],[6,14]]) paint.flat([at(p[i-1],o),at(p[i],o),at(p[i],q),at(p[i-1],q)],'grass',0x93a058,{convex:true});
      const face=[[-14,0],[-6,1.35],[6,1.35],[14,0]].map(([o,y])=>{ const [u,v]=at(s*h,o); return [u,.2+y,v]; });
      cellOf(...at(s*(h+1),0)).wall.poly(s>0?face:face.reverse(),T.concrete,([a,y,c])=>[Math.hypot(a-face[0][0],c-face[0][2])/3,-y/3],0xa79f90,([,y])=>y>1?1:.6);
    }
  }
}

// `centre` draws the Burton Street corners by hand, so clear the usual ones.
function openCorner(motor,{corners,gaps}) {
  const clip=(name,axis,cuts)=>{
    for (const l of motor) {
      if (l.name!==name) continue;
      let d=0;
      for (let i=1;i<l.points.length;i++) {
        const [p,q]=[l.points[i-1],l.points[i]].map(([x,z])=>axis?-.8*x+.6*z:.6*x+.8*z), n=Math.hypot(l.points[i][0]-l.points[i-1][0],l.points[i][1]-l.points[i-1][1]);
        for (const [side,a,b] of cuts) {
          const s=Math.max(0,Math.min(1,(a-p)/(q-p))),t=Math.max(0,Math.min(1,(b-p)/(q-p)));
          if (Math.abs(s-t)>1e-6) gaps.get(l).push([side*Math.sign(q-p),d+Math.min(s,t)*n,d+Math.max(s,t)*n]);
        }
        d+=n;
      }
    }
  };
  // Left of a line that runs with the axis is the side with the lower other axis.
  clip('Lawson Street',0,[[1,-31,17]]); clip('Burton Street',1,[[1,-174,-119],[-1,-174,-119]]); clip('Cobb Street',0,[[1,-13.7,12.2],[-1,-11.5,12.2],[1,223.6,250],[-1,223.6,250]]);
  for (let i=corners.length;i--;) { const {corner:[x,z]}=corners[i], u=.6*x+.8*z,v=-.8*x+.6*z; if (Math.abs(u)<18 && v>-160 && v<-55) corners.splice(i,1); }
}

// ---------- streets outside the centre ----------
const inCentre=([x,z])=>{ const u=.6*x+.8*z,v=-.8*x+.6*z; return u>-286 && u<341 && v>-153 && v<109; };
export function streets(k) {
  const {flat}=k.paint, cellOf=k.cellOf;
  const motor=lines.filter(l=>l.kind!==2 && !(l.half[0]===4.8 && !l.name));
  const joined=junctions(motor), {corners,gaps}=joined;
  openCorner(motor,joined);
  // The two halves of a divided street part without a kerb across the gap.
  for (let i=corners.length;i--;) { const {a,b}=corners[i]; if (a!==b && /^(Readford Street|River Avenue)$/.test(a.name) && b.name===a.name && !a.plan && !b.plan) corners.splice(i,1); }
  k.country?.();
  // Reserves: mown verges in town, dry gravel shoulders outside it.
  banks(k);
  for (const l of motor) {
    if (l.bridge) continue;
    if (l.kerb) ribbon(flat,l.points,l.half.map(h=>l.name==='Cobb Street'?h+1.2:Math.max(h+4.6,Math.min(15,h+7))),'grass',l.plan||l.half[0]>9?0x8b9a55:0x959a5c,{drop:true});
    else if (l.half[0]>4) { ribbon(flat,l.points,l.half.map(h=>h+7.5),'grass',0xa39a63,{drop:true}); ribbon(flat,l.points,l.half.map(h=>h+1.5),'dirt',0xb3a088); }
    else ribbon(flat,l.points,l.half.map(h=>h+1),l.kind?'dirt':'grass',l.kind?0xb8a081:0xa09a68,{drop:true});
  }
  k.lots?.(joined);
  // Concrete footpaths near the property line, on the closer streets.
  for (const l of motor) {
    if (!l.kerb || l.bridge || l.name==='Cobb Street' || l.points.every(p=>Math.hypot(...p)>640)) continue;
    for (const side of [1,-1]) for (const {points,half} of runs(l,side,gaps.get(l),-3)) {
      if (points.every(inCentre) && l.plan && !/Hale|Readford/.test(l.name)) continue;
      const out=half.map(h=>side*Math.min(13.8,h+4.1));
      ribbon(flat,points,out,'slab',0xc9c4b8,{from:out.map(v=>v-side*1.25),drop:true});
    }
  }
  for (const l of motor) ribbon(flat,l.points,l.half,l.kind?'dirt':'asphalt',l.kind?0xbf9f80:l.plan?TAR:SEAL,{cap:!l.bridge && !l.plan});
  for (const {corner,arc,a,b} of corners) flat([corner,...arc],a.kind && b.kind?'dirt':'asphalt',a.kind && b.kind?0xbf9f80:a.plan || b.plan?TAR:SEAL);
  // Kerbs, with a pale channel that still shows from the air.
  for (const l of motor) {
    if (!l.kerb || l.bridge) continue;
    for (const side of [1,-1]) for (const {points,half} of runs(l,side,gaps.get(l))) {
      const edge=offset(points,half.map(h=>side*h)), line=side>0?edge:[...edge].reverse();
      if (l.plan && points.every(inCentre) && !/Hale|Readford/.test(l.name)) continue;
      ribbon(flat,line,0,'concrete',CONCRETE,{from:-.4});
      kerb(cellOf,line,{back:0x8f9a5a,backTile:'grass'});
    }
  }
  for (const {arc,a,b} of corners) {
    if (!a.kerb || !b.kerb || (a.plan && b.plan)) continue;
    // Order the arc with the road on its right.
    const [p,q]=[arc[0],arc.at(-1)], m=arc[arc.length>>1], turn=(q[0]-p[0])*(m[1]-p[1])-(q[1]-p[1])*(m[0]-p[0]);
    const line=turn>0?arc:[...arc].reverse();
    ribbon(flat,line,0,'concrete',CONCRETE,{from:-.4}); kerb(cellOf,line,{back:0x8f9a5a,backTile:'grass'});
  }
  // Paint: broken centre lines, and edge lines on the highway.
  for (const l of motor) {
    if (l.kind || !l.name || l.half[0]<4 || l.name==='Cobb Street') continue;
    const breaks=gaps.get(l).map(g=>[g[1]-1,g[2]+1]);
    const main=l.half.every(h=>h<5);
    if (main && !l.kerb) for (const s of [1,-1]) for (const {points,half} of runs(l,s,gaps.get(l))) { const e=half.map(h=>s*(h-.55)); ribbon(flat,points,e,'plain',PAINT,{from:e.map(v=>v-s*.13)}); }
    if (!main && l.points.every(p=>Math.hypot(...p)>560)) continue;
    let d=0;
    for (let i=1;i<l.points.length;i++) {
      const [x,z]=l.points[i-1],[u,v]=l.points[i], n=Math.hypot(u-x,v-z), dx=(u-x)/n,dz=(v-z)/n;
      for (let s=(12-d%12)%12;s+3<n;s+=12) {
        const c=[x+dx*(s+1.5),z+dz*(s+1.5)];
        if (breaks.some(([a,b])=>d+s+3>a && d+s<b) || (l.plan && !/Hale|Readford/.test(l.name) && inCentre(c))) continue;
        const e=(a,b)=>[x+dx*a+dz*b,z+dz*a-dx*b];
        flat([e(s,.07),e(s+3,.07),e(s+3,-.07),e(s,-.07)],'plain',PAINT,{convex:true});
      }
      d+=n;
    }
  }
  return joined;
}

// ---------- the town centre, in street metres ----------
// Kerb lines of the roundabout and its four crossings, traced from the plan
// with the road on the right.
const NE=[[9.6,-46],[9.4,-43.5],[7.5,-41.3],[5.8,-40.2],[5.3,-38.5],[5.7,-34],[6.1,-28],[6.5,-22],[7.2,-18.5],[8.6,-15.2],[10.7,-12.6],[13.5,-10.4],[16.8,-8.7],[21,-7.6],[26,-6.5],[31,-5.6],[37,-5.2],[42,-5.1],[43.3,-5.7],[43.8,-7.2],[43.2,-8.8],[42.2,-10.5],[46,-10.5]];
const SE=[[46,9.8],[43.9,8.2],[43.6,5.9],[42,4.6],[40,4.7],[35,5.3],[30,6.1],[25,7],[20,8.2],[17,9.3],[14.5,10.8],[12.5,12.6],[10.7,15],[9.3,17.8],[8.2,21],[7.2,25],[6.5,29],[6.2,33],[6.1,37.5],[6.5,38.9],[7.8,39.6],[9.6,40.6],[10.7,42.6],[10.7,46]];
const NW=[[-45,-10.5],[-44.9,-7.8],[-42.5,-4.5],[-41,-4.1],[-34,-4.4],[-29,-4.9],[-24,-6],[-19,-7.8],[-15,-9.8],[-11.5,-12.5],[-9,-15.5],[-7.5,-19.5],[-6.8,-24.5],[-6,-29.5],[-5,-36.5],[-5.4,-38.2],[-6.5,-39.1],[-7.9,-40],[-8.9,-42],[-8.9,-46]];
const SW=[[-9.8,46],[-9.4,45.4],[-6.5,44],[-5.2,42],[-4.9,40],[-5,35.5],[-5.2,30],[-6,25.5],[-6.8,21],[-7.8,17.5],[-9.5,14.5],[-12,12.1],[-15,10.2],[-19,8.5],[-24,7.4],[-28,6.5],[-32,5.6],[-35.5,5.6],[-37.2,6.4],[-37.5,7.8],[-38.2,9.8],[-45,9.8]];
// Splitter islands: a brick panel in a pale concrete surround.
const SPLIT=[
  {brick:[[17.2,-1.2],[30.2,-.5],[30.2,.4],[25,1],[20,2.6],[15.8,4]],edge:[[14.9,-4.5],[30.3,-1.2],[30.3,1.3],[14.9,5]],nose:[36,0,1,0]},
  {brick:[[-3.5,15],[2.5,16.8],[1.1,20],[.5,29.4],[-.5,29.4]],edge:[[-4.5,13.6],[4.6,13.3],[1.4,29.6],[-1.7,29.6]],nose:[0,35.4,0,1]},
  {brick:[[-1,-17],[3.4,-15.9],[1.2,-29.1],[.15,-29.1],[.4,-25],[.1,-21]],edge:[[-4.1,-14],[4.6,-14.4],[1.4,-29.8],[-.8,-29.8]],nose:[.3,-35.6,0,-1]},
  {brick:[[-14.2,-4.3],[-19,-2.4],[-24,-.8],[-29,-.3],[-29,.7],[-22,1],[-16.3,2.1]],edge:[[-13.3,-5.4],[-13.9,4.4],[-29.2,1.3],[-29.2,-.7]],nose:[-34.8,.3,-1,0]}
];
const N_KERB=-10.5, S_KERB=9.8;
// Angle parking, given as runs of kerb: from, to, side of Dubbo Street.
const BAYS=[[-216,-46.5,-1],[46.5,221.5,-1],[250,335,-1],[-214,-46,1],[46.5,221,1],[262,335,1]];
const PITCH=3.25;
const BEDS=[[28.6,-1],[38.2,-1],[66.6,-1],[87.3,-1],[106.5,-1],[123.6,-1],[141.9,-1],[158.5,-1],[176.9,-1],[197,-1],[213,-1],[261,-1],[285,-1],[309,-1],[331,-1],
  [-55.5,-1],[-75.3,-1],[-92.5,-1],[-110,-1],[-140,-1],[-158,-1],[-176,-1],[-193,-1],[-210,-1],
  [22.7,1,9.8],[38.6,1],[58,1],[76.3,1],[93.5,1],[115,1],[132,1],[149.5,1],[171.6,1],[186.5,1],[209,1],[266,1],[292,1],[322,1],
  [-18.3,1,11.2],[-24.9,1,9.35],[-32.9,1],[-49.4,1],[-67.8,1],[-85.3,1],[-108,1],[-136,1],[-162,1],[-181,1],[-200,1],[-258,1]];

export function centre(k) {
  const {paint,cellOf,street,lamp,tree,car,random}=k, {flat}=paint;
  const xy=([u,v])=>[.6*u-.8*v,.8*u+.6*v];
  const lay=(points,tile,colour,o)=>flat(points.map(xy),tile,colour,{street:true,...o});
  const rect=(u0,u1,v0,v1,tile,colour,o)=>lay([[u0,v0],[u1,v0],[u1,v1],[u0,v1]],tile,colour,{convex:true,...o});
  const ring=(points,o)=>kerb(cellOf,points.map(xy),o);
  // Yards behind the shops, then brick footpaths out to the kerbs.
  for (const [a,b] of [[-221.5,-9],[9,222]]) { rect(a,b,-61.7,-15,'dirt',0xb9a68a); rect(a,b,14,94,'dirt',0xb9a68a); }
  for (const [a,b] of [[-221.5,-8],[8,223]]) { rect(a,b,-15.6,N_KERB,'paver',PAVING); rect(a,b,S_KERB,14.7,'paver',PAVING); }
  rect(241,341,-15.6,N_KERB,'paver',PAVING); rect(241,266,S_KERB,14.7,'paver',PAVING);
  rect(-286,-242,S_KERB,14.7,'paver',PAVING);
  lay([[8,-62],[14.4,-62],[14.4,-15.4],[48,-15.4],[48,-5],[20,-5],[8,-14],[5.8,-24],[4.6,-38]],'paver',PAVING); lay([[5,30],[16,30],[16,16],[48,16],[48,4.5],[20,6],[10,12],[5.8,28]],'paver',PAVING); rect(6,16,28,46,'paver',PAVING);
  lay([[-48,-15.6],[-48,-4],[-20,-6],[-8,-14],[-4.8,-36],[-8.5,-46],[-8.9,-62],[-14,-62],[-14,-26],[-30,-15.6]],'paver',PAVING);
  lay([[-48,14.7],[-48,5.4],[-30,5.4],[-19,7.6],[-11,12],[-7,18],[-4.6,30],[-4.6,42],[-5,44],[-10,47],[-14,47],[-14,16.4]],'paver',PAVING);
  lay([[9.6,-120],[10.6,-124],[13.4,-126.6],[18.6,-126.9],[18.6,-119.4],[16,-119.4],[16,-72],[9.6,-72]],'paver',PAVING); rect(9.6,14.8,-61.6,-46,'paver',PAVING); rect(9.6,14.8,-57.4,-48.8,'concrete',CONCRETE); lay([[-11.1,-120],[-12.1,-124],[-14.6,-126.2],[-16.4,-126.5],[-16.4,-72],[-11.1,-72]],'paver',PAVING); rect(-16.4,-11.1,-111.4,-108.4,'concrete',CONCRETE); rect(-13.4,-8.8,-61.6,-46,'concrete',0xc4b6a4); rect(10.7,15.8,46,90,'slab',0xc4bcae); rect(-14,-9.8,47,90,'slab',0xc4bcae);
  // Car parks and driveways between the shops.
  rect(-35.4,-15,-46,-15.6,'asphalt',0x77787a); lay([[-35.4,-46],[-10,-46],[-10,-62],[-35.4,-62]],'asphalt',0x77787a,{convex:true}); rect(-133,-116,-66,-15.6,'asphalt',0x77787a); rect(174.8,182.2,9.8,96,'asphalt',0x7b7a78); rect(-57,-18,36.5,70.9,'asphalt',0x7b7a78); rect(40.3,78,62,94,'asphalt',0x7b7a78);
  rect(57,77,-131,-71,'asphalt',0x7b7a78);
  rect(-133,-116,-15.6,N_KERB,'concrete',CONCRETE); rect(174.8,182.2,S_KERB,14.7,'concrete',CONCRETE); rect(-28.5,-23.6,-17,-5,'concrete',CONCRETE);
  lay([[-34.6,-15.8],[-29,-15.8],[-23,-12.5],[-12.5,-14.6],[-9.4,-22],[-8.6,-33],[-12,-44],[-20,-44],[-22,-26],[-34.6,-22]],'grass',0x7f9a4c); lay([[-33.5,17],[-14,17],[-14,34],[-9.8,34],[-9.8,44],[-50,44],[-50,17]],'grass',0x86a052);
  // Seal, in one piece round the roundabout and as straight runs beyond it.
  lay([...NE,...SE,[-9.8,46],...SW.slice(1),...NW],'asphalt',TAR);
  for (const [a,b] of [[46,341],[-286,-45]]) rect(a,b,N_KERB,S_KERB,'asphalt',TAR);
  rect(-11.1,9.6,-127,-71,'asphalt',TAR); rect(-8.9,9.6,-71,-46,'asphalt',TAR); rect(-9.8,10.7,46,109,'asphalt',TAR);
  // Mouths of the cross streets.
  const mouth=(u,v,su,sv,r)=>{ const arc=Array.from({length:8},(_,i)=>{ const t=PI/2*i/7; return [u+su*r*(1-Math.sin(t)),v+sv*r*(1-Math.cos(t))]; }); lay([[u,v],...arc],'asphalt',TAR); return su*sv>0?arc:arc.reverse(); };
  const corners=[];
  for (const [c,h] of [[232.3,9.05],[-231.8,9.9]]) { rect(c-h,c+h,N_KERB-8,S_KERB+8,'asphalt',TAR); for (const s of [-1,1]) { corners.push(mouth(c+s*h,N_KERB,s,-1,6.5)); corners.push(mouth(c+s*h,S_KERB,s,1,6.5)); } }
  for (const [u,v,h,w,r] of [[-8.9,-61.6,-1,1,2.6],[9.6,-61.6,1,1,2.6],[-11.1,-71,-1,-1,2.6],[9.6,-71,1,-1,2.6],[-11.1,-126.6,-1,1,6.9],[9.6,-126.4,1,1,6.9]]) corners.push(mouth(u,v,h,w,r));
  for (const [u,h] of [[-9.8,-1],[10.7,1]]) corners.push(mouth(u,95,h,-1,5));
  // Gutters and kerbs.
  const lines=[NE,SE,SW,NW,...corners];
  const straight=(a,b,v,skip)=>{ let from=a; for (const [p,q] of [...skip,[b,b]]) { if (p-from>1) lines.push(v<0?[[from,v],[p,v]]:[[p,v],[from,v]]); from=q; } };
  straight(46,341,N_KERB,[[216.7,247.9]]); straight(-286,-45,N_KERB,[[-248.3,-215.4],[-131,-118]]);
  straight(46,341,S_KERB,[[175.6,181.4],[216.7,247.9]]); straight(-286,-45,S_KERB,[[-248.3,-215.4]]);
  const side=(a,b,u,skip)=>{ let from=a; for (const [p,q] of [...skip,[b,b]]) { if (p-from>1) lines.push(u<0?[[u,p],[u,from]]:[[u,from],[u,p]]); from=q; } };
  side(-119.6,-46,9.6,[[-73.6,-59]]); side(-119.7,-73.6,-11.1,[]); side(-59,-46,-8.9,[]); side(46,90,10.7,[]); side(46,90,-9.8,[[50,56]]);
  lines.push([[223.6,-71.3],[241.6,-71.3]]);                // the closed end of Hale Street
  for (const p of lines) { ribbon((q,...r)=>flat(q,...r),p.map(xy),0,'concrete',CONCRETE,{from:-.42}); ring(p); }
  // Bays at sixty degrees, reversed into, with the noses pointing along the traffic.
  const stripe=(a,b,w,colour=PAINT)=>{ const du=b[0]-a[0],dv=b[1]-a[1],l=Math.hypot(du,dv),p=-dv/l*w/2,q=du/l*w/2; lay([[a[0]+p,a[1]+q],[b[0]+p,b[1]+q],[b[0]-p,b[1]-q],[a[0]-p,a[1]-q]],'plain',colour,{convex:true}); };
  const shut=(u,s)=>BEDS.some(([b,t])=>t===s && Math.abs(b-u)<2.3) || (s<0 && u>-134.5 && u<-114.5) || (s>0 && u>173.6 && u<183.4);
  const cars=[];
  for (const [a,b,s] of BAYS) {
    const n=Math.floor((b-a)/PITCH), along=s<0?1:-1, start=s<0?a:b, v=s<0?N_KERB:S_KERB;
    for (let i=0;i<=n;i++) {
      const u=start+along*i*PITCH;
      stripe([u,v-s*.25],[u+along*3.05,v-s*5.5],.1);
      const c=u+along*(PITCH/2+1.62);
      if (i<n && !shut(u+along*PITCH*.5,s) && !shut(u+along*PITCH*1.1,s)) cars.push([c,v-s*2.85,s]);
    }
  }
  for (const [u0,u1] of [[-221,-46],[47,221],[250,340],[-286,-243]]) for (let u=u0;u+3<u1;u+=9) rect(u,u+3,-.42,-.3,'plain',PAINT);
  for (let v=47;v+3<88;v+=9) rect(.3,.42,v,v+3,'plain',PAINT);
  for (const [v0,v1] of [[-118,-74],[-60,-45]]) rect(.3,.42,v0,v1,'plain',PAINT);
  rect(4.5,4.6,-119,-74,'plain',PAINT);
  // Rear to kerb parking by the post office, as on the plan.
  for (let v=-118;v<-75;v+=PITCH) { stripe([9.35,v],[4.6,v+2.74],.1); if (random()<.55 && v<-81) cars.push([6.95,v+PITCH/2+1.4,0]); }
  for (const v of [-104.5,-97.8,-84]) k.parked(...xy([-9.9,v]),TOWN.yaw+PI/2);
  // Crossings: broad bars along the traffic, with give way lines before them.
  for (const v of [-4.2,-3,-1.8,-.6,.6,1.8,3,4.2]) rect(30.6,34,v-.21,v+.21,'plain',PAINT);
  for (const u of [-4.9,-3.5,-2.2,-.8,.5,1.9,3.2,4.6]) rect(u-.21,u+.21,-33,-29.7,'plain',PAINT);
  for (const v of [-3.7,-2.3,-1,.4,1.8,3.1,4.5]) rect(-32.9,-29.5,v-.21,v+.21,'plain',PAINT);
  for (const u of [-4.2,-2.9,-1.5,-.2,1.2,2.5,3.9,5.2]) rect(u-.21,u+.21,29.7,33.1,'plain',PAINT);
  for (let i=0;i<12;i++) rect(-238+i*1.15,-237.6+i*1.15,24.4,27.6,'plain',PAINT);
  for (let q=0;q<4;q++) for (let i=0;i<5;i++) { const a=q*PI/2-.42+i*.1+(q%2?.02:0), r=17.4; stripe([r*Math.cos(a),r*Math.sin(a)],[r*Math.cos(a+.055),r*Math.sin(a+.055)],.24); }
  // Splitter islands and the small noses beyond each crossing.
  for (const {brick,edge,nose:[u,v,du,dv]} of SPLIT) {
    lay(edge,'concrete',0xc9c0ae,{convex:true}); lay(brick,'paver',PAVING);
    const at=(a,b)=>[u+a*du-b*dv,v+a*dv+b*du];
    lay([at(1.6,.5),at(9.4,.12),at(9.4,-.12),at(1.6,-.5)],'plain',0xd9d5c8,{convex:true});
    const block=[at(-1.7,.5),at(1.5,.42),at(1.75,0),at(1.5,-.42),at(-1.7,-.5)];
    lay(block,'paver',PAVING); ring([...block].reverse(),{closed:true,top:0xd8d2c4,high:.12,deep:.3});
    k.bollard(...at(-.9,0),true); k.bollard(...at(1.05,0),true);
  }
  for (const {edge} of SPLIT) ring(edge,{closed:true,top:0xd2cab9,high:.09,deep:.32,back:0xc9c0ae,backTile:'concrete'});
  // ---------- Lawson Street corner ----------
  // Paved build-outs with striped kerbs either side of a zebra crossing.
  {
    const west=[[-31,-146.2],[-27,-146.1],[-25.2,-143.4],[-22.4,-141.5],[-19.2,-140.6],[-16.3,-140.9],[-15.7,-141.8],[-15.7,-145.5],[-14.9,-146.1],[-11.4,-146.1],[-10.7,-145.4],[-10.7,-142.6],[-10,-142],[-8,-142.9],[-6.2,-145.1],[-5,-148.2],[-4.5,-151.7],[-5,-163.4],[-5.8,-165.4],[-7.4,-166.2],[-9.3,-165.2],[-11.2,-163.2],[-12,-165.2],[-12,-174]];
    const east=[[7,-174],[7,-169.8],[5.8,-168.8],[4.5,-167.2],[3.8,-164.7],[3.8,-151.2],[4.2,-148.8],[5.6,-147.1],[8.2,-146.1],[17,-145.9]];
    lay([...west.slice(1,-2),[-16.6,-163.2],[-16.6,-151.4],[-37,-151.4],[-37,-146.2]],'paver',PAVING); lay([...east.slice(1),[17,-151.4],[14.4,-151.4],[14.4,-169.8]],'paver',PAVING);
    lay([[-218,-152.8],[-37,-151.7],[-37,-146.8],[-218,-148]],'grass',0x8b9a55,{convex:true}); lay([[17,-151],[62,-150.6],[62,-146.2],[17,-146.5]],'concrete',0xc4bdb0,{convex:true});
    for (const p of [west,east]) { ribbon(flat,p.map(xy),0,'concrete',CONCRETE,{from:-.4}); ring(p,{striped:true,high:.14}); }
    for (let i=0;i<6;i++) rect(-3.95+i*1.36,-3.45+i*1.36,-157.9,-154.4,'plain',PAINT);
    for (let v=-141.6;v<-136.8;v+=1.2) rect(-10.9,-10.6,v,v+.7,'plain',PAINT); for (let v=-136;v<-127.8;v+=1.2) rect(10.2,10.5,v,v+.7,'plain',PAINT);
    // School zones: a yellow 40 and rows of white teeth in the lane beyond it.
    for (const [u,v,du,dv] of [[47,-132,-1,0],[-172,-140.5,1,0],[-3,-55.3,0,-1]]) {
      street(u,v,Math.atan2(-du,-dv)).flatText('40',0,0,4.2,3.3,.055,{ink:'#1c1d1f',board:'#f0cf24',size:.8,px:92});
      for (let i=0;i<8;i++) for (const e of [-1,1]) { const at=(a,b)=>[u+a*du-b*dv,v+a*dv+b*du], a=3.6+i*3; lay([at(a-.6,e*2.2),at(a+.6,e*2.2),at(a,e*1.35)],'plain',PAINT,{convex:true}); }
    }
  }
  // ---------- the island ----------
  {
    const f=street(0,0,0), n=40, at=(r,i,up)=>{ const a=i/n*2*PI, c=r*Math.cos(a),s=r*Math.sin(a), [x,z]=xy([c,s]); return [x,.2+bridgeRise(TOWN.x+x,TOWN.z+z)+up,z]; };
    const band=(r0,r1,h0,h1,tile,colour,o)=>{ for (let i=0;i<n;i++) f.wall.quad(at(r0,i+1,h0),at(r0,i,h0),at(r1,i,h1),at(r1,i+1,h1),T[tile],[i*r0*.157/SIZE[T[tile]][0],-r1/SIZE[T[tile]][1],(i+1)*r0*.157/SIZE[T[tile]][0],-r0/SIZE[T[tile]][1]],colour,o); };
    band(APRON+.06,APRON,0,.07,'plain',0xd9d6cc,{low:.7}); band(APRON,APRON-.3,.07,.075,'plain',0xe6e4da); band(APRON-.3,ISLAND+.18,.075,.05,'concrete',0xb9ab97);
    band(ISLAND+.18,ISLAND+.18,.03,.12,'concrete',0xb0a490,{low:.7}); band(ISLAND+.18,ISLAND,.12,.12,'concrete',0xc9bda8); band(ISLAND,5.4,.08,.06,'grass',0x79a043); band(5.4,3.5,.06,.05,'grass',0x82a84a); band(3.5,.05,.05,.12,'dirt',0x8a6f55);
  }
  k.island();
  // ---------- beds, lamps and bollards along the kerbs ----------
  for (const [u,s,v=s<0?-9.05:8.35] of BEDS) {
    const f=[[-1.5,-1.35],[1.5,-1.35],[1.5,1.35],[-1.5,1.35]].map(([a,b])=>[u+a,v+b]);
    lay(f,'dirt',0x7d654d,{convex:true}); ring([...f].reverse(),{closed:true,high:.13,deep:.24,back:0x7d654d,backTile:'dirt',top:0xc3b8a6});
    tree('street',u,v,.98+random()*.34);
  }
  for (const [u,v] of [[7.9,-42.8],[9,-28.8],[11,22],[10.2,32.5],[-11,19],[-11.5,32],[-13,-52],[12.2,52],[12.6,66],[-11.8,60]]) tree('street',u,v,1.1);
  for (const [u,v] of [[-20,-20],[-32,-18.6],[-15,-27],[-12.5,-37],[-18.6,-47],[-17,-55]]) tree('shade',u,v,1.7);
  for (let i=0;i<9;i++) { const v=i%2?-11.7:11, a=i%2?0:PI; if (i!==6) lamp(i?24+i*36:26.6,v,a); if (i!==6) lamp(i===3?-135.4:-21-i*34,v,a); }
  for (const [u,v,a] of [[-11.2,-58,PI/2],[11.6,-46,-PI/2],[12.2,45,-PI/2],[-11.4,49,PI/2]]) lamp(u,v,a);
  // Chained bollards round the four corners.
  for (const line of [NE,SE,SW,NW]) {
    const p=offset(line.map(xy),.75).map(([x,z])=>[.6*x+.8*z,-.8*x+.6*z]).slice(6,-9);
    let d=0,last=null;
    for (let i=1;i<p.length;i++) { const l=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]); while (d<=l) { const t=d/l, q=[p[i-1][0]+(p[i][0]-p[i-1][0])*t,p[i-1][1]+(p[i][1]-p[i-1][1])*t]; k.bollard(q[0],q[1],false,last); last=q; d+=2.7; } d-=l; }
  }
  // Parked cars. Fuller near the roundabout, thinner towards the ends.
  let drawn=0;
  for (const [u,v,s] of cars) {
    const busy=s===0?1:Math.abs(u)<150?.5:.24;
    if (random()>=busy) continue;
    car(u,v,s<0?PI/3:s>0?-2*PI/3:5*PI/6); drawn++;
  }
  return {cars:drawn};
}
