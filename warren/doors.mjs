import * as THREE from 'three';
import { TOWN } from '../warren-road.mjs?v=3';
import { DOORS } from '../townsfolk.mjs?v=4';
import { mesher } from './kit.mjs?v=4';
import { T } from './tiles.mjs?v=3';

// The shop doors people go in and out of. townsfolk.mjs says where they are,
// and whatever gets drawn there (a pair of glass doors, or one wooden one) is
// hung here for real: the wall is cut, there's a bit of a room behind it, and
// the leaves swing.
const PI=Math.PI, BASE=.2, JAMB=.2, SWING=1.32;
const mix=(a,b,k)=>a+(b-a)*k;

export function hangDoors({xy}) {
  // Each door's own directions: `a` runs left to right as seen from the street, `t` comes out towards it.
  const spots=DOORS.map(d=>{ const [x,z]=xy(d.u,d.v), yaw=TOWN.yaw+(d.side<0?0:PI), c=Math.cos(yaw), s=Math.sin(yaw); return {d,x,z,ax:c,az:-s,ox:s,oz:c,k:0,want:0,way:-1}; });
  const along=(s,p)=>(p[0]-s.x)*s.ax+(p[2]-s.z)*s.az, out=(s,p)=>(p[0]-s.x)*s.ox+(p[2]-s.z)*s.oz;
  const at=(s,a,y,t)=>[s.x+(s.mid+a)*s.ax+(s.t+t)*s.ox,BASE+y,s.z+(s.mid+a)*s.az+(s.t+t)*s.oz];

  // Anything flat against the wall by a door waits until the doorways are known.
  function flat(s,a,b,c,d) {
    const t=out(s,a), p=along(s,a), q=along(s,b);
    return Math.abs(t)<.3 && Math.max(p,q)>-1.5 && Math.min(p,q)<1.5 && a[1]<BASE+3 && Math.abs(out(s,b)-t)<.02 && Math.abs(out(s,d)-t)<.02
      && Math.abs(a[1]-b[1])<.01 && Math.hypot(a[0]+c[0]-b[0]-d[0],a[1]+c[1]-b[1]-d[1],a[2]+c[2]-b[2]-d[2])<.01;
  }
  function room(cell) {
    const mine=spots.filter(s=>Math.hypot(TOWN.x+s.x-cell.x,TOWN.z+s.z-cell.z)<cell.r+60); if (!mine.length) return;
    const {wall}=cell, quad=wall.quad, kept=[];
    wall.quad=(...q)=>{ if (mine.some(s=>flat(s,q[0],q[1],q[2],q[3]))) kept.push(q); else quad(...q); };
    cell.cut=()=>{ for (const q of kept) cut(quad,q,mine,0); };
  }
  // What's left of a quad once the doorways are out of it: up to four pieces, painted and shaded as before.
  function cut(quad,q,list,from) {
    const [a,b,,d,layer,[u0,v0,u1,v1],colour,o={}]=q;
    for (let i=from;i<list.length;i++) {
      const s=list[i], h=s.hole; if (!h || Math.abs(out(s,a))>.3) continue;
      const p=along(s,a), w=along(s,b)-p, e=[(h.a0-p)/w,(h.a1-p)/w].sort((m,n)=>m-n), s0=Math.max(0,e[0]), s1=Math.min(1,e[1]), r1=Math.min(1,(h.top-a[1])/(d[1]-a[1]));
      if (s1<=s0 || r1<=0) continue;
      const {low=1,high=1,left=1,right=1}=o, point=(m,n)=>a.map((c,j)=>c+(b[j]-c)*m+(d[j]-c)*n);
      for (const [m,n,k,l] of [[0,s0,0,1],[s1,1,0,1],[s0,s1,r1,1]]) if ((n-m)*Math.abs(w)>.002 && l-k>.001)
        cut(quad,[point(m,k),point(n,k),point(n,l),point(m,l),layer,[mix(u0,u1,m),mix(v1,v0,l),mix(u0,u1,n),mix(v1,v0,k)],colour,{...o,left:mix(left,right,m),right:mix(left,right,n),low:mix(low,high,k),high:mix(low,high,l)}],list,i+1);
      return;
    }
    quad(...q);
  }

  // A frame whose doors open, if they're ones that people use.
  function fit(f) {
    const draw=f.opening;
    f.opening=(tile,a,y,w,h,t,o={})=>{
      const pair=tile==='glazed', p=(pair || tile==='door') && f.at(a,0,t), s=p && spots.find(s=>!s.hole && Math.abs(p[0]-s.x)<.35 && Math.abs(p[2]-s.z)<.35);
      if (!s) return draw(tile,a,y,w,h,t,o);
      const {trim=null,colour=0xffffff,glow=0,edge=.09}=o, V=trim==null?[0,0,1,1]:[.06,.05,.94,.95], top=pair?y+h*(V[3]-.25)/(V[3]-V[1]):y+h, wood=trim??0xd6d8d6;
      s.mid=along(s,p); s.t=out(s,p); s.w=w; s.top=top; s.hole={a0:s.mid-w/2,a1:s.mid+w/2,top:BASE+top}; s.leaf={pair,tile,colour,glow,V}; s.d.w=w;
      if (trim!=null) f.front(a-w/2-edge,a+w/2+edge,y-edge*.6,y+h+edge,t+.018,'plain',trim);
      if (pair) f.front(a-w/2,a+w/2,top,y+h,t+.032,tile,colour,{fit:[V[0],V[1],V[2],.25],glow});      // the light over the doors
      const lip=t+(pair?.032:.018), shut={low:.62,high:.5};
      f.right(t-JAMB,lip,0,top,a-w/2,'plain',wood,shut); f.left(t-JAMB,lip,0,top,a+w/2,'plain',wood,shut); f.under(a-w/2,a+w/2,t-JAMB,lip,top,'plain',wood,{low:.4,high:.55});
      f.top(a-w/2,a+w/2,t-JAMB,t+.05,.014,'plain',0x6f6a64);
    };
    return f;
  }

  // The rooms behind: a pub has its bar, a shop its counter and shelves. They're
  // lit by a lamp of their own, so they look the same day and night.
  function rooms(group) {
    const P=[],C=[],I=[], c=new THREE.Color();
    for (const s of spots) {
      if (!s.hole) continue;
      const pub=/Royal$|Club/.test(s.d.name), n=s.d.id, W=s.w/2+.95, H=s.top+.42, F=-JAMB, B=-3.3, lamp=[0,H-.25,-1.9], over=-s.d.over*s.d.side;
      const shade=(col,a,y,t,k)=>{ const d=Math.hypot(a-lamp[0],y-lamp[1],t-lamp[2]), l=k*(.2+.95/(1+(d/1.7)**2)+.22*Math.exp((t+.2)/.9)); c.setHex(col); return [c.r*l,c.g*l*.95,c.b*l*.86]; };
      const face=(col,pts,k=1)=>{ const i=P.length/3; for (const [a,y,t] of pts) { P.push(...at(s,a+over,y,t)); C.push(...shade(col,a,y,t,k)); } I.push(i,i+1,i+2,i,i+2,i+3); };
      const wide=(col,y0,y1,t,a0=-W,a1=W,k=1)=>{ const m=(a0+a1)/2; face(col,[[a0,y0,t],[m,y0,t],[m,y1,t],[a0,y1,t]],k); face(col,[[m,y0,t],[a1,y0,t],[a1,y1,t],[m,y1,t]],k); };
      const crate=(col,a0,a1,y0,y1,t0,t1)=>{ wide(col,y0,y1,t1,a0,a1); face(col,[[a0,y1,t1],[a1,y1,t1],[a1,y1,t0],[a0,y1,t0]],1.15); face(col,[[a0,y0,t0],[a0,y0,t1],[a0,y1,t1],[a0,y1,t0]],.8); face(col,[[a1,y0,t1],[a1,y0,t0],[a1,y1,t0],[a1,y1,t1]],.8); };
      const hue=pub?[0x9a6a3c,0x47301f,0x5b2f1c,0xd8c7a0]:[[0xcdbf9f,0x8d7a5c],[0xb9c4bf,0x5f7470],[0xd2c3b4,0x7c5a48],[0xc6c8d0,0x565f78]][n%4].concat(0x8a8178,0xe2ded2);
      const [up,down,floor,roof]=hue;
      for (const [y0,y1,col] of [[.95,H,up],[0,.95,down]]) { wide(col,y0,y1,B); for (const [t0,t1] of [[B,-1.9],[-1.9,F]]) { face(col,[[-W,y0,t1],[-W,y0,t0],[-W,y1,t0],[-W,y1,t1]],.9); face(col,[[W,y0,t0],[W,y0,t1],[W,y1,t1],[W,y1,t0]],.9); } }
      for (const [t0,t1] of [[B,-1.9],[-1.9,F]]) { face(floor,[[-W,.012,t1],[W,.012,t1],[W,.012,t0],[-W,.012,t0]]); face(roof,[[-W,H,t0],[W,H,t0],[W,H,t1],[-W,H,t1]],.8); }
      if (pub) {
        crate(0x4a2a18,-W,W-.75,0,1.02,-2.85,-2.45); crate(0x8a5a32,-W,W-.7,1.02,1.08,-2.9,-2.38);
        for (const y of [1.35,1.78]) { crate(0x5a3a22,-W+.1,W-.1,y,y+.035,B,B+.2); for (let i=0;i<15;i++) { const a=-W+.2+(2*W-.4)*(i+.5)/15, h=.17+.1*((i*7+n*3)%5)/5; crate([0x8a4a16,0x2f5a34,0xc98a2a,0x6a1f1a,0xb8c4c0][(i*3+n)%5],a-.03,a+.03,y+.035,y+.035+h,B+.05,B+.12); } }
        for (const a of [-.35,.05]) { crate(0xc8ccd0,a-.03,a+.03,1.08,1.4,-2.66,-2.6); crate(0xe8e0c8,a-.045,a+.045,1.34,1.5,-2.6,-2.56); }
      } else if (/accountant|solicitor|agent|museum|hair/.test(s.d.name)) {      // (somewhere with folders rather than things to buy)
        for (const y of [1.02,1.5]) { crate(0x9a7a56,-W+.3,W-.3,y,y+.03,B,B+.3); for (let i=0;i<17;i++) { const a=-W+.4+(2*W-.8)*(i+.5)/17; if ((i*3+n+y*10|0)%6) crate([0x2f3f5a,0xe6e0d0,0x5a2f2f,0x3f5a4a,0x7c7c80][(i*7+n)%5],a-.045,a+.045,y+.03,y+.33,B+.02,B+.25); } }
        const w=n%2?1:-1, a=w*(W-.55); crate(0x8a6844,Math.min(a-.52,a+.52),Math.max(a-.52,a+.52),0,.92,-2.8,-2.1); crate(0x2a2d31,a-.2,a+.2,1.0,1.28,-2.5,-2.46);
      } else {
        for (const y of [.55,1.05,1.55]) { crate(0xded6c6,-W+.1,W-.1,y,y+.03,B,B+.32); for (let i=0;i<9;i++) { const k=(i*5+n*7+y*20|0)%7, a=-W+.25+(2*W-.5)*(i+.5)/9, h=.16+.04*k; crate([0xa8483a,0x3f6f8a,0xd4a844,0x5a7d4a,0xe6e0d0,0x7a4a6a,0xc87a3a][k],a-.11,a+.1,y+.03,y+.03+h,B+.04,B+.26); } }
        const w=n%2?1:-1, a=w*(W-.46); crate(0x9b7a52,Math.min(a-.4,a+.4),Math.max(a-.4,a+.4),0,.95,-2.75,-1.95); crate(0xe8e2d4,Math.min(a-.43,a+.43),Math.max(a-.43,a+.43),.95,.99,-2.78,-1.92);
      }
      crate(0xfff0c8,-.28,.28,H-.09,H-.03,-2.15,-1.65);
    }
    const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setAttribute('color',new THREE.Float32BufferAttribute(C,3)); g.setIndex(I);
    const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true})); group.add(m); return m;
  }

  // Every leaf in one mesh. Swinging one moves a couple of dozen corners.
  let mesh=null, corners=[], stale=false;
  function leaves(group,material) {
    const made=mesher(), bits=[];
    for (const s of spots) {
      if (!s.hole) continue;
      const {pair,tile,colour,glow,V}=s.leaf, L=pair?s.w/2-.004:s.w-.012, y0=.02, y1=s.top-.012, mid=(V[0]+V[2])/2, v0=pair?.25:V[1], v1=V[3], z=.022;
      s.from=bits.length;
      for (const way of pair?[1,-1]:[1]) {
        const quad=(pts,uv,name=tile,o={glow})=>{ made.quad(...pts.map(([x,y,t])=>at(s,way*(x-s.w/2),y,t-.06)),T[name],uv,name===tile?colour:0xb8b8b4,o); for (const [x,y,t] of pts) bits.push({s,way,x,y,t}); };
        const u=pair?(way>0?[V[0],mid]:[V[2],mid]):[V[0],V[2]], turn=p=>way>0?p:[p[1],p[0],p[3],p[2]], span=way>0?u:[u[1],u[0]];
        quad(turn([[0,y0,z],[L,y0,z],[L,y1,z],[0,y1,z]]),[span[0],v0,span[1],v1]);
        quad(turn([[L,y0,-z],[0,y0,-z],[0,y1,-z],[L,y1,-z]]),[span[1],v0,span[0],v1]);
        quad(turn([[L,y0,z],[L,y0,-z],[L,y1,-z],[L,y1,z]]),[0,0,.1,.1],'plain',{low:.8,high:.8});
      }
      s.to=bits.length;
    }
    mesh=made.finish(group,material); if (!mesh) return null;
    const {position:p,normal:n}=mesh.geometry.attributes; p.setUsage(THREE.DynamicDrawUsage); n.setUsage(THREE.DynamicDrawUsage); mesh.geometry.computeBoundingSphere(); mesh.geometry.boundingSphere.radius+=2;
    // each corner's normal, put back into its own leaf's directions
    corners=bits.map((b,i)=>{ const x=n.getX(i),z=n.getZ(i), {s,way}=b; return {...b,nx:(x*s.ax+z*s.az)*way,nt:x*s.ox+z*s.oz}; });
    return mesh;
  }
  function hang(s) {
    const {position:p,normal:n}=mesh.geometry.attributes, turn=s.k*s.k*(3-2*Math.abs(s.k))*Math.sign(s.k)*SWING, c=Math.cos(turn), k=Math.sin(turn);
    for (let i=s.from;i<s.to;i++) { const {way,x,y,t,nx,nt}=corners[i], a=way*(x*c-t*k-s.w/2), d=x*k+t*c-.06, [X,Y,Z]=at(s,a,y,d), na=way*(nx*c-nt*k), nd=nx*k+nt*c; p.setXYZ(i,X,Y,Z); n.setXYZ(i,na*s.ax+nd*s.ox,n.getY(i),na*s.az+nd*s.oz); }
    stale=true;
  }
  return {
    room,fit,spots,
    build(group,material) { const r=rooms(group); leaves(group,material); return [mesh,r]; },
    // How far open a door is: 0 is shut, 1 right out over the footpath, -1 right in.
    set(id,k) { const s=spots[id]; s.k=k; hang(s); },
    draw() { if (!stale) return; stale=false; const g=mesh.geometry.attributes; g.position.needsUpdate=g.normal.needsUpdate=true; },
    // `who` is everybody near the shops, as [u, v, how fast]. Gives back the doors that have just started to open.
    step(dt,who) {
      const rung=[];
      for (const s of spots) {
        if (!s.hole) continue; s.want=0;
        for (const [u,v,sp=1.4] of who) { const o=(v-s.d.v)*-s.d.side; if (Math.abs(u-s.d.u)<s.w/2+.1 && o>-1.25 && o<.85+Math.min(.8,sp*.12)) { if (!s.k) s.way=o>0?-1:1; s.want=1; break; } }
        const to=s.want*s.way; if (s.k===to) continue;
        if (!s.k && to) rung.push(s.d);
        s.k=Math.abs(to-s.k)<dt*3.6?to:s.k+Math.sign(to-s.k)*dt*(s.want?3.6:2.2); hang(s);
      }
      this.draw(); return rung;
    }
  };
}
