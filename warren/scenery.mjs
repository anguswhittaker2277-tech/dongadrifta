import * as THREE from 'three';
import { T } from './tiles.mjs?v=3';
import { mesher, frame } from './kit.mjs?v=4';
import { TOWN } from '../warren-road.mjs?v=4';

const PI=Math.PI, TOWN_YAW=TOWN.yaw;

// ---------- trees ----------
// A crown is a dark core, which keeps its bulk far away, inside sprays of
// leaves. The normals point out from the middle of each clump, so a few flat
// cards catch the light like something round.
// `far` is the same crown with a quarter of the triangles, for the view from a plane.
function shape(draw,far=false) {
  const m=mesher(), f=frame({wall:m,leaf:m},0,0,0,0), clumps=[], bright=far?1.32:1;
  if (far) { const {drum}=f; f.drum=(a,t,y0,y1,r0,r1,sides,...rest)=>drum(a,t,y0,y1,r0*1.2,r1*1.2,3,...rest); f.bar=()=>{}; }
  function clump(x,y,z,r,h,{tile='leaves',cards=12,size=r*1.15,core=.76,sides=6,rows=3,low=.62,ink=0xffffff,tips=ink}={}) {
    if (far) { cards=0; core=1; sides=5; rows=2; }
    const first=m.vertices;
    const pt=(i,j)=>{ const p=j/rows*PI,a=(i+j*.5)/sides*2*PI,k=core*(1+.12*Math.sin(i*2.7+j*1.9)); return [x+r*k*Math.sin(p)*Math.cos(a),y-h*k*Math.cos(p),z-r*k*Math.sin(p)*Math.sin(a),a*r/1.6]; };
    const dim=q=>bright*(low*.72+(1-low)*Math.max(0,(q[1]-y)/h));
    for (let j=0;j<rows;j++) for (let i=0;i<sides;i++) {
      const a=pt(i,j),b=pt(i+1,j),c=pt(i+1,j+1),d=pt(i,j+1), map=q=>[q[3],q[1]/1.6];
      const paint=far && j===rows-1?tips:ink;
      if (j) m.poly([a,b,c],T.hedge,map,paint,dim,1);
      if (j<rows-1) m.poly([a,c,d],T.hedge,map,paint,dim,1);
    }
    for (let i=0;i<cards;i++) {
      const up=1-(i+.4)/cards*1.6, q=Math.sqrt(Math.max(0,1-up*up)), a=i*2.39996+x*3, c=Math.cos(a),s=Math.sin(a), roll=i*1.9+z;
      const at=[x+q*c*r*.7,y+up*h*.7,z+q*s*r*.7], t=[-s,0,c], b=[-up*c,q,-up*s];
      // Half way between facing outwards and lying flat reads best from below.
      const u=[0,1,2].map(k=>(t[k]*Math.cos(roll)+b[k]*Math.sin(roll))*size/2), v=[0,1,2].map(k=>(b[k]*Math.cos(roll)-t[k]*Math.sin(roll)+(k===1?.2:0))*size/2);
      const p=(e,g)=>[0,1,2].map(k=>at[k]+e*u[k]+g*v[k]), k=low+(1-low)*(up+1)/2;
      m.quad(p(-1,-1),p(1,-1),p(1,1),p(-1,1),T[tile],[0,0,1,1],up>-.05 && i%3?tips:ink,{glow:1,low:k*.9,high:k*1.06});
    }
    clumps.push([first,m.vertices,x,y-h*.3,z]);
  }
  draw(f,clump);
  const g=m.finish(null), p=g.attributes.position, n=g.attributes.normal, v=new THREE.Vector3();
  for (const [a,b,x,y,z] of clumps) for (let i=a;i<b;i++) { v.set(p.getX(i)-x,p.getY(i)-y,p.getZ(i)-z).normalize(); n.setXYZ(i,v.x,v.y,v.z); }
  return g;
}
const TREES={
  // Clipped round street tree, about 5 m tall at size 1.
  round:[(f,clump)=>{ f.drum(0,0,0,2.4,.13,.09,5,'bark',0x8d8172); clump(0,3.35,0,1.9,1.55,{cards:14,low:.58}); },1.9],
  // Broad shade tree of the older streets: kurrajong, white cedar, jacaranda.
  shade:[(f,clump)=>{ f.drum(0,0,0,2.6,.3,.2,6,'bark',0x7d7061); f.bar([0,2.3,0],[1.5,4,.5],.09,0x7d7061,'bark'); f.bar([0,2.3,0],[-1.4,3.9,-.7],.09,0x7d7061,'bark');
    clump(.9,4.7,.5,2.7,1.9,{cards:11,low:.55}); clump(-1.3,4.9,-.5,2.6,1.9,{cards:11,low:.55}); clump(.1,6.1,-.2,2.2,1.5,{cards:8,low:.66,sides:5}); },3.6],
  // River red gum: pale limbs and separate clumps of grey-green leaves.
  gum:[(f,clump)=>{ f.drum(0,0,0,4.6,.42,.26,6,'bark',0xc9bfae); f.bar([0,4.3,0],[2.1,8.1,.9],.13,0xd3cabb,'bark'); f.bar([0,4.3,0],[-1.7,7.7,-1.1],.14,0xd3cabb,'bark'); f.bar([0,4.3,0],[-.2,9.6,.9],.12,0xd3cabb,'bark');
    clump(2.4,8.6,1,2.5,1.7,{tile:'gumleaf',cards:8,size:3.4,low:.6,sides:5,core:.6}); clump(-2.1,8.2,-1.2,2.6,1.7,{tile:'gumleaf',cards:8,size:3.5,low:.6,sides:5,core:.6}); clump(-.1,10.7,.7,2.5,1.8,{tile:'gumleaf',cards:9,size:3.4,low:.7,sides:5,core:.6}); clump(.4,6.6,2.3,1.7,1.1,{tile:'gumleaf',cards:5,size:2.6,low:.56,sides:4,core:.55}); },4.2],
  // Dense evergreen, for gardens and windbreaks.
  bushy:[(f,clump)=>{ f.drum(0,0,0,1.2,.16,.14,5,'bark',0x75695c); clump(0,2.5,0,1.7,2,{cards:12,low:.5}); clump(.5,1.4,.4,1.4,1.1,{cards:6,low:.46,sides:5}); },2.2],
  // Tall column of a tree beside the river.
  poplar:[(f,clump)=>{ f.drum(0,0,0,3.4,.36,.26,6,'bark',0x8b8377); clump(0,5,0,2.2,3.3,{cards:12,low:.52}); clump(.2,9.4,.1,2.1,3.6,{cards:12,low:.62}); clump(-.1,13.6,0,1.5,3.2,{cards:9,low:.72,sides:5}); },2.6],
  // Queensland bottle tree: a swollen trunk under a pale round crown.
  bottle:[(f,clump)=>{ for (const [y0,y1,r0,r1] of [[0,.5,.66,.76],[.5,1.7,.76,.66],[1.7,2.7,.66,.36],[2.7,3.7,.36,.2]]) f.drum(0,0,y0,y1,r0,r1,9,'bark',0xa3a98d); f.bar([0,3.3,0],[1.7,4.8,.4],.1,0x9a9f86,'bark'); f.bar([0,3.3,0],[-1.6,4.7,-.6],.1,0x9a9f86,'bark');
    clump(1.6,5,.4,2.7,2,{cards:12,low:.58}); clump(-1.6,5.1,-.4,2.6,2,{cards:12,low:.58}); clump(0,6.9,0,2.8,2.2,{cards:12,low:.7}); clump(-.1,4.8,1.9,2,1.6,{cards:7,low:.56,sides:5}); },4],
  // Park hedge, clipped into a mound that meets the ground.
  hedge:[(f,clump)=>{ clump(0,1.25,0,2.4,2.1,{cards:22,low:.62,core:.88,size:1.5,sides:9,rows:4}); clump(.1,2.5,.1,2.1,1.8,{cards:22,low:.74,core:.88,size:1.5,sides:9,rows:4}); },2.6],
  // Photinia: green underneath, new leaves the colour of brick.
  photinia:[(f,clump)=>{ f.bar([0,0,0],[.5,1.2,.2],.05,0x6d6256,'bark'); f.bar([0,0,0],[-.45,1.2,-.25],.05,0x6d6256,'bark'); f.bar([0,0,0],[0,1.3,.4],.05,0x6d6256,'bark'); clump(0,1.95,0,1.75,1.25,{cards:16,low:.6,ink:0x94b069,tips:0xe08f66}); },1.8],
  // Clipped pencil shape.
  cypress:[(f,clump)=>{ f.drum(0,0,0,.4,.12,.12,5,'bark',0x6d6256); clump(0,1.6,0,.95,1.5,{tile:'needles',cards:6,size:1.5,core:.95,low:.5}); clump(0,3.6,0,.75,2.1,{tile:'needles',cards:6,size:1.5,core:.95,low:.6}); },1.1]
};
const GREENS={round:[0x9dbb62,0x90b058,0xaabf70],shade:[0x8aa858,0x99b064,0x7f9b52,0xa3b46c],gum:[0xb4c294,0xa6b688,0xbfc8a0,0xadba8c],bushy:[0x84a05c,0x97a868,0x789656],hedge:[0x86a454,0x7d9b4c],poplar:[0x7f9f4f,0x8aa957],bottle:[0xb9c667],photinia:[0xffffff,0xf1e6da],cypress:[0x71905a,0x7c985e]};

// Soft dark patches under trees and cars and along walls, in one mesh.
export function shades() {
  const pos=[],col=[],idx=[]; let n=0;
  const put=(x,y,z,a)=>{ pos.push(x,y,z); col.push(255,255,255,a*255); return n++; };
  return {
    disc(x,y,z,rx,rz,yaw=0,alpha=.55,sides=9) {
      const c=Math.cos(yaw),s=Math.sin(yaw), o=put(x,y,z,alpha), first=n;
      for (let i=0;i<sides;i++) { const a=i/sides*2*PI,u=rx*Math.cos(a),v=rz*Math.sin(a); put(x+u*c+v*s,y,z-u*s+v*c,0); }
      for (let i=0;i<sides;i++) idx.push(o,first+(i+1)%sides,first+i);
    },
    // Darkest against the wall. `ring` runs either way round in [x, z].
    skirt(ring,y,width,alpha=.5) {
      let s=0; ring.forEach(([a,b],i)=>{ const [c,d]=ring[(i+1)%ring.length]; s+=a*d-c*b; });
      const p=s>0?ring:[...ring].reverse(), first=n, m=p.length;
      for (let i=0;i<m;i++) {
        const [a,b]=p[(i+m-1)%m],[x,z]=p[i],[c,d]=p[(i+1)%m], l=Math.hypot(x-a,z-b)||1,k=Math.hypot(c-x,d-z)||1;
        const u=(z-b)/l+(d-z)/k, v=(a-x)/l+(x-c)/k, q=2/Math.max(.5,u*u+v*v)*width;
        put(x,y,z,alpha); put(x+u*q,y,z+v*q,0);
      }
      for (let i=0;i<m;i++) { const a=first+2*i,b=first+2*((i+1)%m); idx.push(a,b,a+1,b,b+1,a+1); }
    },
    finish(parent,material) {
      if (!n) return;
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('color',new THREE.BufferAttribute(new Uint8Array(col),4,true)); g.setIndex(idx); pos.length=col.length=idx.length=0;
      parent.add(new THREE.Mesh(g,material));
    }
  };
}

// ---------- parked cars ----------
// Side profiles in metres with the nose at +a: body, glasshouse and wheels.
const CARS={
  sedan:{w:.9,body:[[-2.28,.36],[2.2,.33],[2.31,.5],[2.26,.7],[1.3,.92],[-1.72,.99],[-2.26,.95],[-2.34,.62]],cabin:[-1.98,1.28,-1.22,.22,.95,1.44],wheels:[-1.34,1.4,.32]},
  wagon:{w:.95,body:[[-2.26,.42],[2.2,.42],[2.36,.62],[2.3,.94],[1.25,1.1],[-2.3,1.12],[-2.36,.6]],cabin:[-2.3,1.2,-2.12,.2,1.1,1.78],wheels:[-1.36,1.42,.37]},
  dual:{w:.94,body:[[-2.6,.5],[2.4,.46],[2.56,.66],[2.5,1],[1.36,1.14],[-2.62,1.14],[-2.67,.6]],cabin:[-.98,1.34,-.8,.38,1.12,1.83],wheels:[-1.6,1.52,.39]},
  tray:{w:.92,body:[[-.78,.5],[2.36,.46],[2.52,.66],[2.46,1],[1.3,1.12],[-.78,1.12]],cabin:[-.76,1.3,-.68,.34,1.1,1.8],wheels:[-1.62,1.5,.38]}
};
const PAINTS=[0xf2f2ee,0xf2f2ee,0xe9eae7,0xc9cdce,0xaab0b2,0x80878a,0x42484c,0x2a2e33,0x8f2b26,0x2f4768,0xb7a684,0x5c6b58];
export function car(f,kind,paint) {
  const {w,body,cabin:[a0,a1,b0,b1,y0,y1],wheels:[rear,front,r]}=CARS[kind], q=f.wall, plain=T.plain, uv=[0,0,.2,.2];
  f.prism(body,-w,w,'plain',paint,paint,{rear:true});
  f.box(kind==='tray'?-2.6:body[0][0]+.1,2.15,.2,.5,-w+.12,w-.12,'plain',0x191b1c,'flrb');
  const tb=w*.95,tt=w*.75, glass=0x36444c, dark={low:.75,high:1.5};
  const at=(k,h,s,e=0)=>f.at((a0+(a1-a0)*k)*(1-h)+(b0+(b1-b0)*k)*h,y0+(y1-y0)*h,s*(tb+(tt-tb)*h+e));
  q.quad(at(0,0,1),at(1,0,1),at(1,1,1),at(0,1,1),plain,uv,glass,dark); q.quad(at(1,0,-1),at(0,0,-1),at(0,1,-1),at(1,1,-1),plain,uv,glass,dark);
  q.quad(at(1,0,1),at(1,0,-1),at(1,1,-1),at(1,1,1),plain,uv,0x3d4d56,{low:.8,high:1.7}); q.quad(at(0,0,-1),at(0,0,1),at(0,1,1),at(0,1,-1),plain,uv,glass,dark);
  q.quad(at(0,1,1),at(1,1,1),at(1,1,-1),at(0,1,-1),plain,uv,paint);
  for (const [k,m] of [[0,kind==='sedan'?.13:.08],[.5,.55],[.93,1]]) if (kind!=='tray' || k!==.5) {
    q.quad(at(k,0,1,.012),at(m,0,1,.012),at(m,1,1,.012),at(k,1,1,.012),plain,uv,paint); q.quad(at(m,0,-1,.012),at(k,0,-1,.012),at(k,1,-1,.012),at(m,1,-1,.012),plain,uv,paint);
  }
  const ring=(a,k)=>Array.from({length:8},(_,i)=>[a+k*Math.cos((i+.5)*PI/4),r+k*Math.sin((i+.5)*PI/4)]);
  for (const a of [rear,front]) for (const s of [-1,1]) {
    const o=s<0?{back:true}:{};
    if (kind!=='tray' || a===front) f.outline(ring(a,r+.075).filter(p=>p[1]>.3),s*(w+.006),'plain',0x141617,o);
    f.outline(ring(a,r),s*(w+.02),'plain',0x222526,o); f.outline(ring(a,r*.6),s*(w+.03),'plain',0xb6babb,o);
    const t0=s>0?w-.2:-w-.02; f.box(a-r*.8,a+r*.8,.02,r*1.5,t0,t0+.22,'plain',0x1b1d1e,'lr');
  }
  const nose=body.reduce((m,p)=>Math.max(m,p[0]),0)+.012, tail=kind==='tray'?-2.72:body.reduce((m,p)=>Math.min(m,p[0]),0)-.012, h=body[3][1]-.24;
  f.right(-w+.05,w-.05,h-.03,h+.18,nose-.006,'plain',0x23282a); f.right(-w+.08,w-.08,.42,.56,nose,'plain',0x3a3f41);
  for (const s of [-1,1]) { f.right(s>0?.54:-w+.06,s>0?w-.06:-.54,h,h+.17,nose,'plain',0xf0eee4); f.left(s>0?w-.26:-w+.04,s>0?w-.04:-w+.26,h,h+.24,tail,'plain',0xb3231c); f.box(.72,.9,y0+.02,y0+.2,s>0?w:-w-.18,s>0?w+.18:-w,'plain',0x2a2d2f,'flrb'); }
  f.right(-.2,.2,.42,.54,nose+.01,'plain',0xe9dfae); f.left(-.2,.2,.5,.62,tail-.005,'plain',0xe9dfae);
  if (kind==='tray') {
    f.box(-2.7,-.86,.94,1.04,-w-.04,w+.04,'plain',0xb3b8b9,'flrtu');
    for (const s of [-1,1]) f.front(-2.7,-.86,1.04,1.28,s*(w+.03),'plain',0xc3c7c7); f.back(-2.7,-.86,1.04,1.28,-w-.03,'plain',0xc3c7c7); f.back(-2.7,-.86,1.04,1.28,w+.02,'plain',0x9da2a2); f.left(-w,w,1.04,1.28,-2.7,'plain',0xc3c7c7);
    for (const s of [-w,w]) f.box(-.9,-.84,1.04,1.86,s-.03,s+.03,'plain',0xc3c7c7,'flrb'); f.box(-.9,-.84,1.8,1.86,-w,w,'plain',0xc3c7c7,'lrtb');
  } else if (kind==='dual') f.top(-2.52,-1.04,-w+.1,w-.1,1.146,'plain',0x24282a);
}

export function makeScenery({cellOf,street,solid,random,rise}) {
  const pick=a=>a[random()*a.length|0], up=new THREE.Vector3(0,1,0);
  const at=(u,v)=>[.6*u-.8*v,.8*u+.6*v], ground=(x,z)=>.2+rise(x,z);
  const shapes=new Map(), pools=[];
  // Positions here are town metres unless the name says otherwise.
  function tree(kind,x,z,size=1,{tint=null,shade=true,hard=false,y=ground(x,z)}={}) {
    const cell=cellOf(x,z), list=cell.trees.get(kind)||cell.trees.set(kind,[]).get(kind);
    const k=size*(.92+random()*.16), a=random()*2*PI;
    list.push([new THREE.Matrix4().compose(new THREE.Vector3(x,y-.04,z),new THREE.Quaternion().setFromAxisAngle(up,a),new THREE.Vector3(k*(.93+random()*.14),k,k*(.93+random()*.14))),tint??pick(GREENS[kind])]);
    if (shade) cell.shade.disc(x+.5*k,y+.03,z+.4*k,TREES[kind][1]*k*1.12,TREES[kind][1]*k*1.12,a,.5);
    if (hard) solid(x,1.4,z,.34*Math.max(1,k),2.4,.34*Math.max(1,k),a);
  }
  // Two or three crossed cards. Cheap enough to fill every garden.
  function bush(x,z,size,tile='leaves',colour=0x7d9450,{y=ground(x,z),cards=2,squash=.8}={}) {
    const {leaf}=cellOf(x,z), a=random()*PI, h=size*squash;
    for (let i=0;i<cards;i++) {
      const c=Math.cos(a+i*PI/cards)*size/2, s=Math.sin(a+i*PI/cards)*size/2;
      leaf.quad([x-c,y-.05*h,z-s],[x+c,y-.05*h,z+s],[x+c,y+h,z+s],[x-c,y+h,z-s],T[tile],[0,0,1,1],colour,{low:.62,high:1.05,soft:[0,1,0]});
    }
  }
  function parked(x,z,yaw,kind=pick(['sedan','sedan','wagon','wagon','dual','dual','tray']),paint=pick(PAINTS),block=true) {
    const cell=cellOf(x,z), y=ground(x,z);
    car(frame(cell,x,z,yaw,y+.02),kind,paint);
    cell.shade.disc(x,y+.034,z,3.3,1.75,yaw,.85,10);
    if (block) solid(x,y+.76,z,kind==='sedan'?4.6:5.05,1.5,1.84,yaw);
  }
  // Dark green post with a swan neck and bell shade, as on the main street.
  function lamp(u,v,phi) {
    const f=street(u,v,phi), green=0x2c4038, [x,z]=at(u,v);
    f.drum(0,0,0,.7,.13,.1,6,'plain',green); f.drum(0,0,.7,4.7,.065,.05,6,'plain',green);
    for (const [p,q] of [[[0,4.6,0],[0,5.35,.3]],[[0,5.35,.3],[0,5.5,.85]],[[0,5.5,.85],[0,5.25,1.3]]]) f.bar(p,q,.032,green);
    f.drum(0,1.32,4.78,5.05,.33,.24,7,'plain',green); f.drum(0,1.32,5.05,5.27,.24,.05,7,'plain',green);
    f.under(-.24,.24,1.08,1.56,4.8,'lamp',0xffffff,{glow:1,fit:true});
    const [a,,b]=f.at(0,0,1.6); pools.push([a,ground(a,b),b,8.5]); solid(x,1.6,z,.24,3,.24);
  }
  // Black post with a ball top. Chains run back to the last one.
  function bollard(u,v,white=false,last=null) {
    const f=street(u,v,0), ink=white?0xeeeee8:0x23272a;
    f.drum(0,0,0,.92,.075,.065,5,'plain',ink); if (white) { f.drum(0,0,.62,.8,.082,.082,5,'plain',0xc2352c); return; }
    f.drum(0,0,.9,1.06,.1,.03,5,'plain',ink);
    if (last && Math.hypot(last[0]-u,last[1]-v)<3.2) { const [x,y,z]=[last[0]-u,.52,last[1]-v]; f.bar([0,.8,0],[x/2,y,z/2],.018,ink); f.bar([x/2,y,z/2],[x,.8,z],.018,ink); }
    const [a,b]=at(u,v); solid(a,.7,b,.18,1,.18);
  }
  // The garden in the middle of the roundabout, round its tall light pole.
  function island() {
    const f=street(0,0,0), low=.5, grey=0x8f9594;
    f.drum(0,0,.2,1.1,.2,.16,8,'plain',0x6f7574); f.drum(0,0,1.1,12.6,.1,.06,7,'plain',grey);
    for (const a of [.4,.4+PI]) { const c=Math.cos(a),s=Math.sin(a); f.bar([0,12.4,0],[1.5*c,12.9,1.5*s],.035,grey); const g=f.sub(1.75*c,1.75*s,-a,12.72); g.box(-.34,.34,.08,.2,-.13,.13,'plain',0x5d6465,'flrbt'); g.under(-.3,.3,-.1,.1,.075,'lamp',0xffffff,{glow:1,fit:true}); }
    pools.push([0,.52,0,19]);
    const ring=(n,r,turn,draw)=>{ for (let i=0;i<n;i++) { const a=turn+i/n*2*PI; draw(...at(r*Math.cos(a),r*Math.sin(a)),i); } };
    ring(8,2.35,.2,(x,z,i)=>bush(x,z,1.35,'leaves',i%3?0xd8bf45:0xc9ad3a,{y:low,cards:3,squash:.75})); ring(5,1.1,.5,(x,z)=>bush(x,z,1.2,'tuft',0x9db45e,{y:low,cards:3,squash:.95})); ring(13,3.15,0,(x,z,i)=>bush(x,z,.75,'blooms',i%2?0xa884d6:0xc3a3e4,{y:low-.03,cards:2,squash:.7}));
    for (const a of [0,PI/4]) solid(0,.8,0,5.6,1.2,5.6,TOWN_YAW+a);
  }
  // Sign on one or two posts. `face` draws or letters the board.
  function board(f,a,y,w,h,words,style,{posts=1,back=0x9da3a3,double=false}={}) {
    for (let i=0;i<posts;i++) { const p=posts===1?a:a+(i?1:-1)*(w/2-.14); f.box(p-.035,p+.035,0,y+h*.3,-.04,.03,'plain',0xa3a8a7,'flrb'); }
    f.text(words,a,y,w,h,.045,style);
    if (double) f.sub(a,-.045,PI).text(words,0,y,w,h,.005,style);
    else if (style.shape) f.sub(a,.03,PI).outline(style.shape.map(([p,q])=>[p*w/2,y+q*h/2]),0,'plain',back);
    else f.back(a-w/2,a+w/2,y-h/2,y+h/2,.03,'plain',back);
  }
  function finish(cell,materials) {
    for (const [kind,list] of cell.trees) {
      if (!shapes.has(kind)) shapes.set(kind,[shape(TREES[kind][0]),shape(TREES[kind][0],true)]);
      const mesh=new THREE.InstancedMesh(shapes.get(kind)[0],materials.leaf,list.length);
      mesh.userData.shapes=shapes.get(kind);
      list.forEach(([m,tint],i)=>{ mesh.setMatrixAt(i,m); mesh.setColorAt(i,new THREE.Color(tint)); });
      mesh.receiveShadow=true;
      cell.group.add(mesh); cell.crowns.push(mesh);
    }
  }
  // Pools of light under the lamps, in one mesh that only draws at night.
  function glow(group) {
    const pos=[],col=[],idx=[], n=14;
    for (const [x,y,z,r] of pools) {
      const o=pos.length/3; pos.push(x,y+.05,z); col.push(.62,.42,.22);
      for (const [k,a] of [[.45,.36],[1,0]]) for (let i=0;i<n;i++) { const w=i/n*2*PI; pos.push(x+k*r*Math.cos(w),y+.05,z+k*r*Math.sin(w)); col.push(.62*a,.42*a,.22*a); }
      for (let i=0;i<n;i++) { const a=o+1+i,b=o+1+(i+1)%n; idx.push(o,b,a, a,b,b+n, a,b+n,a+n); }
    }
    const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('color',new THREE.Float32BufferAttribute(col,3)); g.setIndex(idx);
    const mesh=new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-8}));
    mesh.renderOrder=2; mesh.visible=false; group.add(mesh); return mesh;
  }
  return {tree,bush,parked,lamp,bollard,island,board,finish,glow,pools,pick,ground,at};
}

// ---------- pictures for the road signs ----------
const ROUND=Array.from({length:16},(_,i)=>[.96*Math.cos(i*PI/8),.96*Math.sin(i*PI/8)]);
export const GIVEWAY={shape:[[-.95,.9],[0,-.95],[.95,.9]],draw:(g,w,h)=>{ g.fillStyle='#c8201c'; g.lineJoin='round'; g.beginPath(); g.moveTo(w*.02,h*.05); g.lineTo(w*.98,h*.05); g.lineTo(w/2,h*.98); g.fill(); g.fillStyle='#f6f4ee'; g.beginPath(); g.moveTo(w*.17,h*.14); g.lineTo(w*.83,h*.14); g.lineTo(w/2,h*.78); g.fill(); g.fillStyle='#1c1e20'; g.textAlign='center'; g.textBaseline='middle'; g.font=`bold ${h*.17|0}px Arial, sans-serif`; g.fillText('GIVE',w/2,h*.25); g.fillText('WAY',w/2,h*.42); },px:92,ink:'#c8201c'};
export const CROSSING={shape:ROUND,draw:(g,w,h)=>{ g.fillStyle='#f2c81e'; g.beginPath(); g.arc(w/2,h/2,w*.48,0,2*PI); g.fill(); g.strokeStyle=g.fillStyle='#17191a'; g.lineWidth=w*.03; g.beginPath(); g.arc(w/2,h/2,w*.44,0,2*PI); g.stroke(); g.lineWidth=w*.085; g.lineCap='round'; g.beginPath(); g.moveTo(w*.5,h*.36); g.lineTo(w*.48,h*.56); g.lineTo(w*.38,h*.77); g.moveTo(w*.48,h*.56); g.lineTo(w*.61,h*.76); g.moveTo(w*.36,h*.5); g.lineTo(w*.5,h*.38); g.lineTo(w*.65,h*.51); g.stroke(); g.beginPath(); g.arc(w*.52,h*.24,w*.065,0,2*PI); g.fill(); },px:92,ink:'#f2c81e'};
export const speed=n=>({shape:ROUND,draw:(g,w,h)=>{ g.fillStyle='#f6f5f0'; g.beginPath(); g.arc(w/2,h/2,w*.48,0,2*PI); g.fill(); g.strokeStyle='#cc2420'; g.lineWidth=w*.1; g.beginPath(); g.arc(w/2,h/2,w*.42,0,2*PI); g.stroke(); g.fillStyle='#17191a'; g.textAlign='center'; g.textBaseline='middle'; g.font=`bold ${h*.46|0}px Arial, sans-serif`; g.fillText(n,w/2,h*.53); },px:92,ink:'#cc2420'});
