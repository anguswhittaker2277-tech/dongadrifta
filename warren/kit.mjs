import * as THREE from 'three';
import { T, SIZE } from './tiles.mjs?v=3';

// Fixed scenery is written straight into one indexed mesh per cell and
// material. Positions are town metres: x east, y up, z south. Vertices collect
// in blocks, because copying ever larger arrays took longer than filling them.
const BLOCK=1024;
export function mesher() {
  const blocks=[], faces=[];
  let n=0, k=BLOCK, pos,nor,col,tex, count=0, m=BLOCK*3, idx;
  function vertex(p,nx,ny,nz,colour,shade,alpha,u,v,layer) {
    if (k===BLOCK) { blocks.push([pos=new Float32Array(BLOCK*3),nor=new Int8Array(BLOCK*4),col=new Uint8ClampedArray(BLOCK*4),tex=new Float32Array(BLOCK*3)]); k=0; }
    const i=k*3,j=k*4;
    pos[i]=p[0]; pos[i+1]=p[1]; pos[i+2]=p[2];
    nor[j]=nx*127; nor[j+1]=ny*127; nor[j+2]=nz*127;
    col[j]=(colour>>16&255)*shade; col[j+1]=(colour>>8&255)*shade; col[j+2]=(colour&255)*shade; col[j+3]=alpha*255;
    tex[i]=u; tex[i+1]=v; tex[i+2]=layer;
    k++; return n++;
  }
  function triangle(a,b,c) {
    if (m===BLOCK*3) { faces.push(idx=new Uint32Array(BLOCK*3)); m=0; }
    idx[m++]=a; idx[m++]=b; idx[m++]=c; count+=3;
  }
  function normal(a,b,c) {
    const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2], u=c[0]-a[0],v=c[1]-a[1],w=c[2]-a[2];
    const i=y*w-z*v,j=z*u-x*w,k=x*v-y*u, l=Math.hypot(i,j,k)||1;
    return [i/l,j/l,k/l];
  }
  // Corners run anticlockwise from the lower left as seen from the front.
  // uv is [left, top, right, bottom] in repeats of the layer.
  function quad(a,b,c,d,layer,uv,colour=0xffffff,{glow=0,low=1,high=1,left=1,right=1,turn=false,soft=null}={}) {
    const [i,j,k]=soft||normal(a,b,Math.hypot(c[0]-b[0],c[1]-b[1],c[2]-b[2])>1e-6?c:d), [u0,v0,u1,v1]=uv;
    const put=(p,s,u,v)=>vertex(p,i,j,k,colour,s,glow,turn?v:u,turn?u:v,layer);
    const e=put(a,low*left,u0,v1), f=put(b,low*right,u1,v1), g=put(c,high*right,u1,v0), h=put(d,high*left,u0,v0);
    triangle(e,f,g); triangle(e,g,h);
  }
  // A flat outline. `map` turns a point into texture repeats.
  function poly(points,layer,map,colour=0xffffff,shade=null,glow=0) {
    if (points.length<3) return;
    // Newell's method, so a concave outline still has the right normal.
    let x=0,y=0,z=0;
    points.forEach((p,i)=>{ const q=points[(i+1)%points.length]; x+=(p[1]-q[1])*(p[2]+q[2]); y+=(p[2]-q[2])*(p[0]+q[0]); z+=(p[0]-q[0])*(p[1]+q[1]); });
    const l=Math.hypot(x,y,z)||1; x/=l; y/=l; z/=l;
    const flat=Math.abs(y)>.7?p=>[y>0?p[0]:-p[0],-p[2]]:Math.abs(x)>Math.abs(z)?p=>[x>0?-p[2]:p[2],p[1]]:p=>[z>0?p[0]:-p[0],p[1]];
    const start=points.map(p=>{ const [u,v]=map(p); return vertex(p,x,y,z,colour,shade?shade(p):1,glow,u,v,layer); });
    // A convex outline is a plain fan. Only the rest need cutting up.
    const convex=points.every((p,i)=>{ const q=points[(i+1)%points.length],r=points[(i+2)%points.length], a=q[0]-p[0],b=q[1]-p[1],c=q[2]-p[2],d=r[0]-q[0],e=r[1]-q[1],f=r[2]-q[2]; return (b*f-c*e)*x+(c*d-a*f)*y+(a*e-b*d)*z>-1e-6; });
    if (convex) { for (let i=2;i<start.length;i++) triangle(start[0],start[i-1],start[i]); return; }
    for (const [a,b,c] of THREE.ShapeUtils.triangulateShape(points.map(p=>new THREE.Vector2(...flat(p))),[])) triangle(start[a],start[b],start[c]);
  }
  // A convex piece of ground facing up. `map` and `shade` take [x, z].
  function fan(points,layer,map,colour=0xffffff,shade=null) {
    const first=n;
    for (const p of points) { const at=[p[0],p[2]],[u,v]=map(at); vertex(p,0,1,0,colour,shade?shade(at):1,0,u,v,layer); }
    for (let i=2;i<points.length;i++) triangle(first,first+i-1,first+i);
  }
  function finish(parent,material) {
    if (!count) return null;
    const g=new THREE.BufferGeometry();
    const whole=(list,out,used)=>{ list.forEach((b,i)=>out.set((i+1)*b.length>used?b.subarray(0,used-i*b.length):b,i*b.length)); return out; };
    const attribute=(name,at,Type,size,norm)=>g.setAttribute(name,new THREE.BufferAttribute(whole(blocks.map(b=>b[at]),new Type(n*size),n*size),size,norm));
    attribute('position',0,Float32Array,3); attribute('normal',1,Int8Array,4,true); attribute('color',2,Uint8Array,4,true); attribute('tile',3,Float32Array,3);
    g.setIndex(new THREE.BufferAttribute(whole(faces,new (n<65536?Uint16Array:Uint32Array)(count),count),1));
    blocks.length=faces.length=0; pos=nor=col=tex=idx=null; k=BLOCK; m=BLOCK*3;      // (there are hundreds of these, and each would keep its last block for good)
    if (!parent) return g;
    const mesh=new THREE.Mesh(g,material);
    mesh.receiveShadow=true;
    parent.add(mesh);
    return mesh;
  }
  return {quad,poly,fan,finish,get triangles(){ return count/3; },get vertices(){ return n; }};
}

const FULL=[0,0,1,1];
// A local frame for one building or object. `a` runs left to right along the
// front as seen from the street, `t` comes out towards the viewer.
export function frame({wall,leaf,signs},x,z,yaw,base=.2) {
  const cos=Math.cos(yaw), sin=Math.sin(yaw);
  const at=(a,y,t)=>[x+a*cos+t*sin,base+y,z-a*sin+t*cos];
  const uv=(layer,a0,a1,y0,y1)=>{ const [w,h]=SIZE[layer]; return [a0/w,-y1/h,a1/w,-y0/h]; };
  const pick=(layer,fit,...args)=>fit===true?FULL:fit||uv(layer,...args);
  const mesh=o=>o&&o.leaf?leaf:wall;
  // Six axis-aligned faces. `fit` shows the layer once, or gives its corners.
  const front=(a0,a1,y0,y1,t,tile,colour,o={})=>mesh(o).quad(at(a0,y0,t),at(a1,y0,t),at(a1,y1,t),at(a0,y1,t),T[tile],pick(T[tile],o.fit,a0,a1,y0,y1),colour,o);
  const back=(a0,a1,y0,y1,t,tile,colour,o={})=>mesh(o).quad(at(a1,y0,t),at(a0,y0,t),at(a0,y1,t),at(a1,y1,t),T[tile],pick(T[tile],o.fit,-a1,-a0,y0,y1),colour,o);
  const right=(t0,t1,y0,y1,a,tile,colour,o={})=>mesh(o).quad(at(a,y0,t1),at(a,y0,t0),at(a,y1,t0),at(a,y1,t1),T[tile],pick(T[tile],o.fit,-t1,-t0,y0,y1),colour,o);
  const left=(t0,t1,y0,y1,a,tile,colour,o={})=>mesh(o).quad(at(a,y0,t0),at(a,y0,t1),at(a,y1,t1),at(a,y1,t0),T[tile],pick(T[tile],o.fit,t0,t1,y0,y1),colour,o);
  const top=(a0,a1,t0,t1,y,tile,colour,o={})=>mesh(o).quad(at(a0,y,t1),at(a1,y,t1),at(a1,y,t0),at(a0,y,t0),T[tile],pick(T[tile],o.fit,a0,a1,-t1,-t0),colour,o);
  const under=(a0,a1,t0,t1,y,tile,colour,o={})=>mesh(o).quad(at(a0,y,t0),at(a1,y,t0),at(a1,y,t1),at(a0,y,t1),T[tile],pick(T[tile],o.fit,a0,a1,-t1,-t0),colour,o);
  // Faces are f(ront), b(ack), l(eft), r(ight), t(op) and u(nderside).
  function box(a0,a1,y0,y1,t0,t1,tile,colour,faces='flrt',o={}) {
    for (const f of faces) {
      if (f==='f') front(a0,a1,y0,y1,t1,tile,colour,o);
      else if (f==='b') back(a0,a1,y0,y1,t0,tile,colour,o);
      else if (f==='l') left(t0,t1,y0,y1,a0,tile,colour,o);
      else if (f==='r') right(t0,t1,y0,y1,a1,tile,colour,o);
      else if (f==='t') top(a0,a1,t0,t1,y1,tile,colour);
      else under(a0,a1,t0,t1,y0,tile,colour,{low:.6,high:.6});
    }
  }
  // An outline on the front face, given as [a, y] pairs anticlockwise.
  function outline(points,t,tile,colour,o={}) {
    const layer=T[tile],[w,h]=SIZE[layer];
    const map=o.fit?([p,q])=>[(p-o.fit[0])/(o.fit[2]-o.fit[0]),(o.fit[3]-q)/(o.fit[3]-o.fit[1])]:([p,q])=>[p/w,-q/h];
    const uvs=points.map(map); let i=0;
    mesh(o).poly((o.back?[...points].reverse():points).map(([a,y])=>at(a,y,t)),layer,()=>uvs[o.back?points.length-1-i++:i++],colour,null,o.glow||0);
  }
  // Extruded outline with its edges, for parapets, gables and mouldings.
  function prism(points,t0,t1,tile,colour,edge=colour,o={}) {
    outline(points,t1,tile,colour,o);
    if (o.rear) outline(points,t0,tile,o.rear===true?colour:o.rear,{back:true});
    points.forEach(([a,y],i)=>{
      const [b,z]=points[(i+1)%points.length];
      if (o.open && Math.abs(y-z)<.01 && y<=o.open) return;
      wall.quad(at(a,y,t1),at(a,y,t0),at(b,z,t0),at(b,z,t1),T.plain,[0,0,.1,.1],edge);
    });
  }
  // Thin square bar between two points, open at the ends.
  function bar(p,q,r,colour,tile='plain') {
    const A=at(...p),B=at(...q), d=[B[0]-A[0],B[1]-A[1],B[2]-A[2]], l=Math.hypot(...d)||1;
    d[0]/=l; d[1]/=l; d[2]/=l;
    const u=Math.abs(d[1])>.9?[1,0,0]:[d[2]/Math.hypot(d[0],d[2]),0,-d[0]/Math.hypot(d[0],d[2])];
    const v=[d[1]*u[2]-d[2]*u[1],d[2]*u[0]-d[0]*u[2],d[0]*u[1]-d[1]*u[0]];
    const corner=(P,i)=>{ const s=[[1,1],[-1,1],[-1,-1],[1,-1]][i&3]; return P.map((p,k)=>p+r*(s[0]*u[k]+s[1]*v[k])); };
    const layer=T[tile], h=l/SIZE[layer][1];
    for (let i=0;i<4;i++) wall.quad(corner(A,i),corner(A,i+1),corner(B,i+1),corner(B,i),layer,[i*.1,0,i*.1+.1,h],colour);
  }
  // Upright round column or drum.
  function drum(a,t,y0,y1,r0,r1,sides,tile,colour,{cap=false,o={},wrap}={}) {
    const layer=T[tile],[w,h]=SIZE[layer], round=wrap||Math.max(1,Math.round(2*Math.PI*r0/w));
    const pt=(i,r,y)=>at(a+r*Math.sin(i/sides*2*Math.PI),y,t+r*Math.cos(i/sides*2*Math.PI));
    for (let i=0;i<sides;i++) mesh(o).quad(pt(i,r0,y0),pt(i+1,r0,y0),pt(i+1,r1,y1),pt(i,r1,y1),layer,[i/sides*round,-y1/h,(i+1)/sides*round,-y0/h],colour,o);
    if (cap) wall.poly(Array.from({length:sides},(_,i)=>pt(i,r1,y1)),layer,p=>[p[0]/w,p[2]/h],typeof cap==='number'?cap:colour);
  }
  function ball(a,y,t,r,colour,sides=7,rows=4) {
    for (let j=0;j<rows;j++) {
      const p=j/rows*Math.PI,q=(j+1)/rows*Math.PI;
      drum(a,t,y-r*Math.cos(p),y-r*Math.cos(q),Math.max(.001,r*Math.sin(p)),Math.max(.001,r*Math.sin(q)),sides,'plain',colour,{wrap:.1});
    }
  }
  // One pane or door, centred on `a`, standing just clear of the wall.
  function opening(tile,a,y,w,h,t,{trim=null,colour=0xffffff,glow=0,sill=null,edge=.09,hood=null}={}) {
    if (trim!=null) front(a-w/2-edge,a+w/2+edge,y-edge*.6,y+h+edge,t+.018,'plain',trim);
    front(a-w/2,a+w/2,y,y+h,t+.032,tile,colour,{fit:trim==null?true:[.06,.05,.94,.95],glow});
    if (sill!=null) box(a-w/2-.1,a+w/2+.1,y-.13,y-.02,t,t+.1,'plain',sill,'ft');
    if (hood!=null) box(a-w/2-.12,a+w/2+.12,y+h+.02,y+h+.2,t,t+.12,'plain',hood);
  }
  // Round-headed window. The arch is cut from the outline, not the picture.
  function arched(tile,a,y,w,h,t,{trim=null,colour=0xffffff,glow=0,sill=null,steps=6,rise=.5,edge=.1}={}) {
    const shape=(m)=>{ const r=w/2+m,H=y+h-w*rise,p=[[a-r,y-(m?m*.4:0)],[a+r,y-(m?m*.4:0)]];
      for (let i=0;i<=steps;i++) { const k=Math.PI*i/steps; p.push([a+r*Math.cos(k),H+(w*rise+m)*Math.sin(k)]); } return p; };
    if (trim!=null) outline(shape(edge),t+.018,'plain',trim);
    outline(shape(0),t+.034,tile,colour,{fit:[a-w/2,y,a+w/2,y+h],glow});
    if (sill!=null) box(a-w/2-.12,a+w/2+.12,y-.14,y-.02,t,t+.12,'plain',sill);
  }
  // Awning over the footpath: roof, lined underside and fascia.
  function awning(a0,a1,{y=3.1,t0=0,depth=3,fall=0,thick=.34,colour=0xffffff,fascia=0xf0eee6,soffit=0xb0a69a,tile='iron',ends=true,valance=null,drop=.75,rods=null,rise=2.1,every=4.2,posts=null,post=.09}={}) {
    const t1=t0+depth, h=y+thick, edge=h-fall;
    wall.quad(at(a0,edge,t1),at(a1,edge,t1),at(a1,h+fall*0,t0),at(a0,h,t0),T[tile],[a0/SIZE[T[tile]][0],0,a1/SIZE[T[tile]][0],depth/SIZE[T[tile]][1]],colour);
    wall.quad(at(a0,y,t0),at(a1,y,t0),at(a1,y-fall,t1),at(a0,y-fall,t1),T.batten,[a0/2.4,0,a1/2.4,depth/2.4],soffit,{low:.52,high:.72});
    front(a0,a1,y-fall-.03,edge+.05,t1,'plain',fascia);
    if (ends) for (const [a,side] of [[a0,left],[a1,right]]) {
      if (fall) wall.poly((side===left?[[t0,y],[t1,y-fall-.03],[t1,edge+.05],[t0,h+.05]]:[[t1,y-fall-.03],[t0,y],[t0,h+.05],[t1,edge+.05]]).map(([t,q])=>at(a,q,t)),T.plain,()=>[0,0],fascia);
      else side(t0,t1,y-.03,h+.05,a,'plain',fascia);
    }
    if (valance!=null) {
      const uvs=[0,-drop/2.28,(a1-a0)/3.2,0];
      wall.quad(at(a0,y-fall-drop,t1-.03),at(a1,y-fall-drop,t1-.03),at(a1,y-fall,t1-.03),at(a0,y-fall,t1-.03),T.iron,uvs,valance,{turn:true});
      wall.quad(at(a1,y-fall-drop,t1-.05),at(a0,y-fall-drop,t1-.05),at(a0,y-fall,t1-.05),at(a1,y-fall,t1-.05),T.iron,uvs,valance,{turn:true,low:.62,high:.5});
    }
    const n=Math.max(2,Math.round((a1-a0)/every)+1);
    for (let i=0;i<n;i++) {
      const a=a0+.25+(a1-a0-.5)*i/(n-1);
      if (rods!=null) bar([a,h+rise,t0+.02],[a,edge,t1-.35],.022,rods);
      if (posts!=null) box(a-post/2,a+post/2,0,y-fall,t1-.2-post,t1-.2,'plain',posts,'flrb');
    }
  }
  // Lettering from the shared sign sheet.
  function text(words,a,y,w,h,t,style,turn=0) {
    const s=signs.place(words,w,h,style), half=w/2*s.kept, c=Math.cos(turn)*half, k=Math.sin(turn)*half;
    signs.mesh.quad(at(a-c,y-h/2,t+k),at(a+c,y-h/2,t-k),at(a+c,y+h/2,t-k),at(a-c,y+h/2,t+k),0,s,0xffffff);
  }
  // Sign on the left or right hand wall.
  function sideText(words,t,y,w,h,a,sign,style) {
    const s=signs.place(words,w,h,style), e=sign*w/2*s.kept;
    signs.mesh.quad(at(a,y-h/2,t+e),at(a,y-h/2,t-e),at(a,y+h/2,t-e),at(a,y+h/2,t+e),0,s,0xffffff);
  }
  // Lettering painted on the road, upright to a viewer out in front.
  function flatText(words,a,t,w,h,y,style) {
    const s=signs.place(words,w,h,style), half=w/2*s.kept;
    signs.mesh.quad(at(a-half,y,t+h/2),at(a+half,y,t+h/2),at(a+half,y,t-h/2),at(a-half,y,t-h/2),0,s,0xffffff);
  }
  // Solid block under a rectangle of the plan.
  const footing=(solid,a0,a1,t0,t1,h)=>{ const [u,,v]=at((a0+a1)/2,0,(t0+t1)/2); solid(u,base+h/2,v,a1-a0,h,t1-t0,yaw); };
  return {at,front,back,left,right,top,under,box,outline,prism,bar,drum,ball,opening,arched,awning,text,sideText,flatText,footing,wall,leaf,yaw,x,z,base,
    sub:(a,t,turn=0,up=0)=>{ const [u,,v]=at(a,0,t); return frame({wall,leaf,signs},u,v,yaw+turn,base+up); }};
}

// ---------- roofs, over a rectangle in a frame: a0..a1 wide, t0..t1 deep ----------
// The ridge follows the longer side unless `along` says otherwise.
export function roof(f,a0,a1,t0,t1,y,{pitch=.42,eave=.45,kind='hip',tile='iron',colour=0xc8ccca,trim=0xe8e4d8,gable='fibro',infill=0xe4dcc8,along=null,gutter=true}={}) {
  const wide=along??(a1-a0>=t1-t0), layer=T[tile],[w,h]=SIZE[layer];
  // Work in ridge coordinates: r along the ridge, s across it.
  const R0=(wide?a0:t0)-eave, R1=(wide?a1:t1)+eave, S0=(wide?t0:a0)-eave, S1=(wide?t1:a1)+eave;
  const half=(S1-S0)/2, mid=(S0+S1)/2, low=y-eave*pitch, high=low+half*pitch;
  const p=(r,q,s)=>wide?f.at(r,q,s):f.at(s,q,r);
  const run=Math.hypot(half,half*pitch)/h, hipped=kind==='hip', in0=hipped?Math.min(half,(R1-R0)/2):0;
  const slope=(a,b,c,d,u0,u1,u2,u3)=>{
    // Quads and hips, with sheets always running down the fall.
    const uvs=[[u0,run],[u1,run],[u2,0],[u3,0]]; let i=0;
    const pts=Math.abs(u2-u3)<.001?[a,b,c]:[a,b,c,d];
    f.wall.poly(pts,layer,()=>uvs[i++],colour);
  };
  const r0=R0+in0, r1=R1-in0;
  // Long sides. The order keeps both facing outwards whichever way the ridge runs.
  const near=wide?1:-1;
  for (const side of [1,-1]) {
    const S=side>0?S1:S0, flip=side*near>0;
    const L=flip?[R0,R1,r1,r0]:[R1,R0,r0,r1];
    slope(p(L[0],low,S),p(L[1],low,S),p(L[2],high,mid),p(L[3],high,mid),L[0]/w,L[1]/w,L[2]/w,L[3]/w);
  }
  for (const end of [1,-1]) {
    const R=end>0?R1:R0, tip=end>0?r1:r0, flip=end*near>0;
    const S=flip?[S1,S0]:[S0,S1];
    if (hipped) { slope(p(R,low,S[0]),p(R,low,S[1]),p(tip,high,mid),null,S[0]/w,S[1]/w,mid/w,mid/w); continue; }
    // Gable wall, set back under the verge, with barge boards.
    const g=R-end*eave, e=eave;
    const tri=[p(g,y,flip?S1-e:S0+e),p(g,y,flip?S0+e:S1-e),p(g,high-.06,mid)];
    const [gw,gh]=SIZE[T[gable]];
    f.wall.poly(tri,T[gable],([X,Y,Z])=>[((wide?f.at(0,0,1):f.at(1,0,0))[0]-f.x)*(X-f.x)/gw+((wide?f.at(0,0,1):f.at(1,0,0))[2]-f.z)*(Z-f.z)/gw,-(Y-f.base)/gh],infill);
    for (const s of [S0,S1]) {
      const A=p(R,low-.2,s),B=p(R,low+.03,s),C=p(R,high+.03,mid),D=p(R,high-.2,mid);
      f.wall.poly((s===S1)===flip?[A,D,C,B]:[A,B,C,D],T.plain,()=>[0,0],trim);
      const A2=p(R-end*.03,low-.2,s),D2=p(R-end*.03,high-.2,mid);
      f.wall.poly((s===S1)===flip?[A2,p(R-end*.03,low,s),p(R-end*.03,high,mid),D2]:[A2,D2,p(R-end*.03,high,mid),p(R-end*.03,low,s)],T.plain,()=>[0,0],trim,()=>.6);
    }
  }
  if (gutter) for (const side of [1,-1]) {
    const S=side>0?S1:S0, flip=side*near>0, L=flip?[R0,R1]:[R1,R0];
    f.wall.quad(p(L[0],low-.17,S),p(L[1],low-.17,S),p(L[1],low+.02,S),p(L[0],low+.02,S),T.plain,[0,0,1,.1],trim);
    // Eaves lining, dark enough to read as shade.
    const I=S-side*eave;
    f.wall.quad(p(L[1],low-.1,S),p(L[0],low-.1,S),p(L[0],low-.1,I),p(L[1],low-.1,I),T.plain,[0,0,1,.1],trim,{low:.5,high:.42});
  }
  if (hipped && gutter) for (const end of [1,-1]) {
    const R=end>0?R1:R0, flip=end*near>0, S=flip?[S1,S0]:[S0,S1], I=R-end*eave;
    f.wall.quad(p(R,low-.17,S[0]),p(R,low-.17,S[1]),p(R,low+.02,S[1]),p(R,low+.02,S[0]),T.plain,[0,0,1,.1],trim);
    f.wall.quad(p(R,low-.1,S[1]),p(R,low-.1,S[0]),p(I,low-.1,S[0]),p(I,low-.1,S[1]),T.plain,[0,0,1,.1],trim,{low:.5,high:.42});
  }
  return {low,high,mid};
}

// ---------- lettering ----------
// Signs are packed on one sheet. Those without a board keep the ink's colour
// in the clear pixels, which stops a dark fringe round the letters.
export function signSheet() {
  const W=2048,H=1280, c=document.createElement('canvas'); c.width=W; c.height=H;
  const g=c.getContext('2d',{willReadFrequently:true}), done=new Map(), clear=[];
  const mesh=mesher(), shelves=new Map();
  let bottom=0;
  function place(words,w,h,{ink='#1c2224',board=null,font='bold',face='Arial, Helvetica, sans-serif',rim=null,size=.72,px=null,draw=null}={}) {
    const key=[words,(w/h).toFixed(2),ink,board,font,face,rim,size].join('|');
    if (done.has(key)) return done.get(key);
    // Signs of about the same height share a shelf.
    const sizes=[34,40,48,58,72,92,120], ph=sizes.find(s=>s>=Math.min(120,px||h*76)), L=words.split('\n'), step=ph/L.length;
    let pw=Math.min(1000,Math.round(ph*w/h)), kept=1;
    if (!board && !rim && !draw) {
      // Only the letters need room when there's no board behind them.
      g.font=`${font} ${Math.round(step*size)}px ${face}`;
      const need=Math.ceil(Math.max(...L.map(t=>g.measureText(t).width)))+6;
      if (need<pw) { kept=need/pw; pw=need; }
    }
    let shelf=shelves.get(ph);
    if (!shelf || shelf.x+pw+4>W) {
      if (bottom+ph+4>H) return Object.assign([0,0,.001,.001],{kept:1});
      shelves.set(ph,shelf={x:0,y:bottom}); bottom+=ph+4;
    }
    const {x,y}=shelf; shelf.x+=pw+4;
    g.save(); g.translate(x+2,y+2);
    g.beginPath(); g.rect(0,0,pw,ph); g.clip();
    if (board) { g.fillStyle=board; g.fillRect(0,0,pw,ph); }
    if (rim) { g.strokeStyle=rim; g.lineWidth=ph*.05; g.strokeRect(ph*.05,ph*.05,pw-ph*.1,ph*.9); }
    if (draw) draw(g,pw,ph);
    else {
      g.fillStyle=ink; g.textAlign='center'; g.textBaseline='middle';
      L.forEach((t,i)=>{ g.font=`${font} ${Math.round(step*size)}px ${face}`; g.fillText(t,pw/2,step*(i+.53),pw*(board?.92:.99)); });
    }
    g.restore();
    if (!board) clear.push([x+2,y+2,pw,ph,ink]);
    const uv=[(x+2.5)/W,(y+2.5)/H,(x+1.5+pw)/W,(y+1.5+ph)/H];
    uv.kept=kept; done.set(key,uv);
    return uv;
  }
  function material() {
    const img=g.getImageData(0,0,W,H), d=img.data, tint=new THREE.Color();
    for (const [i,j,w,h,ink] of clear) {
      tint.set(ink).convertLinearToSRGB();
      for (let v=j;v<j+h;v++) for (let u=i;u<i+w;u++) { const k=(v*W+u)*4; if (d[k+3]<200) { d[k]=tint.r*255; d[k+1]=tint.g*255; d[k+2]=tint.b*255; } }
    }
    c.width=c.height=0;      // (the sheet's full now: nothing else goes on it)
    const map=new THREE.DataTexture(new Uint8Array(d.buffer),W,H);
    map.colorSpace=THREE.SRGBColorSpace; map.magFilter=THREE.LinearFilter; map.minFilter=THREE.LinearMipmapLinearFilter;
    map.generateMipmaps=true; map.anisotropy=8; map.needsUpdate=true;
    return new THREE.MeshLambertMaterial({map,alphaTest:.4,emissiveMap:map,emissive:0x000000,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  }
  return {place,mesh,material,get used(){ return bottom; },canvas:c};
}
