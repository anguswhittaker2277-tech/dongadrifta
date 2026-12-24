import { T, SIZE } from './tiles.mjs?v=2';
import { frame, roof } from './kit.mjs?v=2';
import { TOWN, bridges, SERVO } from '../warren-road.mjs?v=2';
import { areas } from './streets.mjs';
import { ribbon } from './ground.mjs?v=2';

// The places people steer by. Positions are mapped, shapes and colours follow
// photographs. Coordinates are metres east and south of the roundabout.
const PI=Math.PI, WHITE=0xf3f1e9, serif='Georgia, "Times New Roman", serif';
const xy=(u,v)=>[.6*u-.8*v,.8*u+.6*v];
export const KEPT={presbyterian:[71,-100],catholic:[120,-135],anglican:[198,-32],hall:[209,-11],convent:[94,-155],tafe:[181,-84],toilets:[238.2,-230.9]};

// Extrude a plan outline, given as [a, t] pairs from the front left round to
// the right.
function column(f,ring,y0,y1,tile,colour,o) {
  const [w,h]=SIZE[T[tile]]; let run=0;
  ring.forEach(([a,t],i)=>{ const [b,s]=ring[(i+1)%ring.length], l=Math.hypot(b-a,s-t); f.wall.quad(f.at(a,y0,t),f.at(b,y0,s),f.at(b,y1,s),f.at(a,y1,t),T[tile],[run/w,-y1/h,(run+l)/w,-y0/h],colour,o); run+=l; });
}
const cut=(a,t,r,c)=>[[a-r+c,t+r],[a+r-c,t+r],[a+r,t+r-c],[a+r,t-r+c],[a+r-c,t-r],[a-r+c,t-r],[a-r,t-r+c],[a-r,t+r-c]];
const cross=(f,a,t,y,h,ink)=>{ f.box(a-.06,a+.06,y,y+h,t-.06,t+.06,'plain',ink,'flrb'); f.box(a-h*.3,a+h*.3,y+h*.6,y+h*.6+.12,t-.06,t+.06,'plain',ink,'flrbtu'); };

export function makeLandmarks({houses,cellOf,paint,solid,scenery}) {
  const {kept,block}=houses, {tree,bush,pools}=scenery;
  const here=(x,z,yaw,base=.2)=>frame(cellOf(x,z),x,z,yaw,base), site=b=>here(b.x,b.z,b.yaw);
  const walls=(f,[a0,a1,t0,t1],h,tile,colour,o={low:.86})=>{ f.front(a0,a1,0,h,t1,tile,colour,o); f.back(a0,a1,0,h,t0,tile,colour,o); f.left(t0,t1,0,h,a0,tile,colour,o); f.right(t0,t1,0,h,a1,tile,colour,o); };
  const row=(f,side,lo,hi,at,n,draw)=>{ const g=side==='front'?f.sub(0,at):side==='back'?f.sub(0,at,PI):side==='right'?f.sub(at,0,PI/2):f.sub(at,0,-PI/2), [p,q]=side==='front'||side==='left'?[lo,hi]:[-hi,-lo]; for (let i=0;i<n;i++) draw(g,p+(i+.5)*(q-p)/n,i); };
  const shadow=(b)=>{ const c=cellOf(b.x,b.z); c.shade.skirt(b.p,.232,1.6,.55); paint.flat(b.p.map(([x,z])=>[b.x+(x-b.x)*1.7,b.z+(z-b.z)*1.7]),'grass',0x8ba351,{drop:true}); };
  // A fence between two points in street metres.
  const rail=(p,q,tile='rail',ink=0x2f5a45,h=1.2)=>{ const [x,z]=xy(...p),[a,b]=xy(...q), l=Math.hypot(a-x,b-z), g=here(x,z,Math.atan2(z-b,a-x)); g.front(0,l,0,h,0,tile,ink,{leaf:true}); const n=Math.max(1,Math.round(l/Math.max(2.4,l/40))); for (let i=0;i<=n;i++) g.box(i*l/n-.03,i*l/n+.03,0,h+.05,-.03,.03,'plain',ink,'flrb'); g.footing(solid,0,l,-.05,.05,h); };
  const lancet=(g,a,y,w,h,trim)=>g.arched('lead',a,y,w,h,0,{trim,rise:.95,steps:6,glow:.4,edge:.09});

  // White weatherboard, with a square tower whose corners are cut off.
  if (kept.presbyterian) {
    const b=kept.presbyterian, f=site(b), r=b.rects[0], [a0,a1,t0,t1]=r, sheet=0x8fa3ad; shadow(b);
    b.rects.forEach((q,i)=>{ walls(f,q,i?3.4:4.2,'board',WHITE); roof(f,...q,i?3.4:4.2,{pitch:i?.6:.95,kind:'gable',colour:sheet,trim:WHITE,gable:'board',infill:WHITE,eave:.35}); });
    for (const side of ['left','right']) row(f,side,t0+1,t1-1,side==='left'?a0:a1,4,(g,a)=>lancet(g,a,1.3,.85,2.3,0xd8dcdc));
    const w=a0+1.3,s=t1+.6; column(f,cut(w,s,1.75,.55),0,10.6,'board',WHITE,{low:.86}); column(f,cut(w,s,1.95,.6),10.6,11,'plain',WHITE); f.wall.poly([...cut(w,s,1.95,.6)].reverse().map(([a,t])=>f.at(a,10.6,t)),T.plain,()=>[0,0],0xb9bab4); f.wall.poly(cut(w,s,1.8,.55).map(([a,t])=>f.at(a,11.5,t)),T.plain,()=>[0,0],0xc9c9c2); column(f,cut(w,s,1.8,.55),11,11.9,'plain',0xe9e7de);
    for (let i=0;i<4;i++) { const g=f.sub(w,s,i*PI/2); for (const a of [-.55,.55]) g.front(a-.2,a+.2,5.6,9.7,1.77,'louvre',0x53595b); if (i===0) { g.opening('door',0,.1,1.3,2.6,1.75,{trim:0x8fa3ad,colour:0x4f6b7c}); lancet(g.sub(0,1.75),0,3.3,.7,1.3,0xd8dcdc); } for (const a of [-1.15,0,1.15]) g.box(a-.3,a+.3,11.9,12.5,1.45,1.8,'plain',WHITE,'flrbt'); }
    f.bar([w,11.6,s],[w,16,s],.045,0xd8dcdc); const m=(t0+t1)/2, y=4.2+(Math.min(a1-a0,t1-t0)/2+.35)*.95-.35; f.drum((a0+a1)/2,m,y,y+.7,.42,.42,6,'plain',WHITE); f.drum((a0+a1)/2,m,y+.7,y+2.4,.55,.02,6,'plain',0x5f8fb0);
    block(b,...r,5); block(b,w-1.75,w+1.75,s-1.75,s+1.75,11);
    const e=b.road?(b.road.x-b.x)*b.sin+(b.road.z-b.z)*b.cos-15:t1+6; if (e>t1+3) f.front(b.box[0]-6,b.box[1]+6,0,.85,e,'wire',0xe8e6de,{leaf:true});
  }
  // St Mary's faces the corner: a low brick gable with a cross, dark doorways
  // up a few steps, and a slender tower standing back on the right.
  if (kept.catholic) {
    const f=here(120.3,-114.3,-.1475), brick=0xcf8a68, stone=0xeeeade, slate=0x565a62, dark=0x241f1d, n=3.95, w=6.1, L=-31.5, lit={low:.86};
    cellOf(120,-120).shade.skirt([[-w,0],[w,0],[w,L],[-w,L]].map(([a,t])=>{ const [x,,z]=f.at(a,0,t); return [x,z]; }),.232,1.8,.55);
    f.left(L,0,0,9.8,-n,'painted',brick,lit); f.right(L,0,0,9.8,n,'painted',brick,lit); f.back(-n,n,0,9.8,L,'painted',brick,lit);
    roof(f,-n,n,L,0,9.8,{pitch:.5,kind:'gable',tile:'tiles',colour:slate,trim:stone,gable:'painted',infill:brick,eave:.55,along:false});
    f.front(-n,n,3.2,9.8,0,'painted',brick,{low:.9}); f.box(-n,n,3.05,3.45,-.1,.16,'plain',0xc9b49c,'flrtu'); f.front(-n,n,1,3.05,-1.6,'plain',dark); f.under(-n,n,-1.6,0,3.05,'plain',0x6b5548);
    for (let i=0;i<5;i++) { const a=-n+.3+i*(2*n-.6)/4; f.box(a-.3,a+.3,0,3.05,-.5,0,'painted',brick,'flr'); f.box(a-.2,a+.2,3.45,10.2-Math.abs(a)*.32,0,.2,'painted',brick,'flrt'); }
    f.outline(Array.from({length:14},(_,i)=>[1.05*Math.cos(i/7*PI),8.4+1.05*Math.sin(i/7*PI)]),.03,'plain',0x3c474d); f.box(-.1,.1,5.4,9.9,.06,.24,'plain',0xb99a6c,'flrtb'); f.box(-1.2,1.2,8.3,8.5,.06,.24,'plain',0xb99a6c,'flrtu');
    for (let i=0;i<5;i++) f.box(-n-.2,n+.2,0,1-i*.2,-1.6+i*.38,.3+i*.38,'concrete',0xb9ad9c,'flrt');
    for (const s of [-1,1]) {                          // aisles
      const [a0,a1]=s>0?[n,w]:[-w,-n]; f.front(a0,a1,0,5.4,-1.1,'painted',brick,lit); f.back(a0,a1,0,5.4,L+2,'painted',brick,lit); (s>0?f.right:f.left)(L+2,-1.1,0,5.2,s*w,'painted',brick,lit);
      const g=s>0?f.sub(w,0,PI/2):f.sub(-w,0,-PI/2), [p,q]=s>0?[1.1,-L-2]:[L+2,-1.1]; g.wall.quad(g.at(p-.1,5.15,.35),g.at(q+.1,5.15,.35),g.at(q+.1,6.4,-2.15),g.at(p-.1,6.4,-2.15),T.tiles,[p/2.4,0,q/2.4,1.1],slate); g.front(p-.1,q+.1,5,5.2,.35,'plain',stone);
      f.opening('lead',s*(n+1.15),1.9,.65,2.3,-1.1,{trim:stone,glow:.5}); for (let i=0;i<7;i++) g.opening('lead',p+(i+.5)*(q-p)/7,1.7,.9,2.3,0,{trim:stone,glow:.4});
      const [b0,b1,t0,t1]=s>0?[w,w+4.1,-28.9,-21.3]:[-w-5.7,-w,-32,-25]; walls(f,[b0,b1,t0,t1],3.4,'painted',brick,lit); roof(f,b0,b1,t0,t1,3.4,{pitch:.4,tile:'tiles',colour:slate,trim:stone}); f.footing(solid,b0,b1,t0,t1,3.4);
    }
    const q=f.sub(6.3,-5.4), s=2.05; q.box(-s,s,0,19.2,-s,s,'painted',brick,'flrb',{low:.9}); q.box(-s-.2,s+.2,19.2,19.7,-s-.2,s+.2,'plain',stone,'flrbtu');
    for (let i=0;i<4;i++) { const c=q.sub(0,0,i*PI/2); c.opening('louvre',0,15.2,1.9,3,s,{trim:stone,colour:0xf2f2ec}); } q.drum(0,0,19.7,20.9,2,1.3,8,'plain',0xd3d6d3); q.drum(0,0,20.9,31.4,1.22,.13,8,'plain',slate); q.drum(0,0,31.4,31.8,.3,.2,6,'plain',0x3b3f45); cross(q,0,0,31.8,1.7,0x3b3f45);
    f.footing(solid,-w,w,L,0,9); f.footing(solid,4.2,8.4,-7.5,-3.3,16);
    // Green pool fence along both streets, with the corner left open.
    rail([-92,-152.6],[-22,-152.6]); rail([-17.1,-157],[-17.1,-203]);
    for (const [a,t,k] of [[13,-1,1.7],[17.5,-6,1.9],[14.5,-12,1.6],[-12,-9,1.3]]) { const [x,,z]=f.at(a,0,t); tree('bushy',x,z,k,{tint:0x7f9c5c}); } const g=f.sub(-8.6,3.4,-.2); g.box(-1.3,1.3,.5,2.2,-.05,.05,'plain',0xf4f3ee,'flrtb'); g.text("ST MARY'S\nCATHOLIC CHURCH",0,1.35,2.4,1.5,.07,{ink:'#2c4a7c'});
  }
  // The old school on the other corner, now a college: a long brick range
  // with cream lean-tos, and a red hood over the tall classroom windows.
  if (kept.tafe) {
    const f=here(...xy(33,-163),TOWN.yaw-PI/2), cream=0xf3ead0, red=0xb5483a, sheet=0xd6dada, lit={low:.86}, L=-50.2, iron={pitch:.32,kind:'gable',colour:sheet,trim:cream,gable:'brick',infill:0xffffff,eave:.45};
    cellOf(181,-84).shade.skirt(kept.tafe.p,.232,1.8,.55);
    const hood=(g,a0,a1,y)=>{ const p=(a,t)=>g.at(a,y-t*.72,t); g.wall.quad(p(a0,1.3),p(a1,1.3),p(a1,0),p(a0,0),T.iron,[a0/2.28,0,a1/2.28,.5],red); g.wall.quad(p(a0,0),p(a1,0),p(a1,1.3),p(a0,1.3),T.batten,[0,0,3,.5],0x9a6a58,{low:.6,high:.7}); g.front(a0,a1,y-1.08,y-.93,1.31,'plain',cream); const n=Math.round((a1-a0)/2.1); for (let i=0;i<=n;i++) { const a=a0+.1+(a1-a0-.2)*i/n; g.bar([a,y-1.9,.04],[a,y-1,1.2],.045,cream); } };
    walls(f,[L,0,-12,0],5.2,'brick',0xffffff,lit); f.box(L,0,0,.7,-12.04,.04,'plain',0xe6dfcd,'flrb'); roof(f,L,0,-12,0,5.2,{...iron,along:true}); f.footing(solid,L,0,-12,0,5.2);
    const end=f.sub(0,0,PI/2); for (const a of [2.8,5.2,7.7]) end.opening('sash',a,1.65,1.05,2.7,0,{trim:cream,sill:cream,glow:.5}); hood(end,1.4,9.1,5.1);
    // Small gabled wing half way along, then a porch and two lean-tos.
    walls(f,[-28.9,-18.3,-.1,3],4.4,'brick',0xffffff,lit); f.box(-28.9,-18.3,0,.6,0,3.04,'plain',0xe6dfcd,'flr'); roof(f,-28.9,-18.3,-6,3,4.4,{...iron,along:false}); f.footing(solid,-28.9,-18.3,0,3,4.4);
    for (const a of [-27.3,-25.4,-23.5]) f.opening('sash',a,1.7,1,1.6,3,{trim:cream,sill:cream}); hood(f.sub(0,3),-28.4,-22.4,4.3);
    for (const [a0,a1,d,n] of [[-18.3,-14.2,2.6,2],[-8,-.9,3,3]]) {
      walls(f,[a0,a1,-.1,d],2.9,'board',cream,lit); f.wall.quad(f.at(a0-.2,2.9,d+.3),f.at(a1+.2,2.9,d+.3),f.at(a1+.2,3.75,-.05),f.at(a0-.2,3.75,-.05),T.iron,[a0/2.28,0,a1/2.28,1],sheet); f.front(a0-.2,a1+.2,2.72,2.92,d+.3,'plain',cream); for (const [a,s] of [[a0,-1],[a1,1]]) f.wall.poly((s<0?[[0,2.9],[d,2.9],[0,3.72]]:[[d,2.9],[0,2.9],[0,3.72]]).map(([t,y])=>f.at(a,y,t)),T.board,()=>[0,0],cream);
      for (let i=0;i<n;i++) f.opening('sash',a0+(i+.5)*(a1-a0)/n,1.25,.85,1.05,d,{trim:0xffffff}); f.footing(solid,a0,a1,0,d,3);
    }
    f.box(-14.2,-8,0,.35,0,2.8,'concrete',0xc9c0ae,'ft'); f.awning(-14.2,-8,{y:3.05,depth:2.9,fall:.5,thick:.1,colour:sheet,fascia:cream,posts:cream,every:3,ends:false}); f.opening('door',-12.8,.35,1,2.2,0,{trim:cream,colour:0x8a3f33}); f.opening('door',-9.6,.35,1,2.2,0,{trim:cream,colour:0xe9e2d0}); f.opening('sash',-11.2,1.2,1,1.4,0,{trim:cream});
    f.awning(L+1,-29.2,{y:2.9,depth:2.6,fall:.4,thick:.1,colour:sheet,fascia:cream,posts:cream,every:3.6}); for (let i=0;i<6;i++) i%3===1?f.opening('door',L+3+i*3.4,.1,1,2.2,0,{trim:cream,colour:0x8a3f33}):f.opening('sash',L+3+i*3.4,1,1.1,1.6,0,{trim:cream,sill:cream});
    for (const a of [-1.8,-5.7]) f.front(a-.45,a+.45,4,4.7,.03,'plain',cream); for (let i=0;i<9;i++) f.sub(0,-12,PI).opening('sash',3+i*4.6,1.4,1.1,1.8,0,{trim:cream,sill:cream}); for (const a of [-12,-34]) { f.box(a-.5,a+.5,6,8.9,-6.5,-5.5,'brick',0xf0ddd2,'flrb'); f.box(a-.6,a+.6,8.9,9.1,-6.6,-5.4,'plain',0xb8a898,'flrbtu'); }
    walls(f,[L,-40.6,-20,-12],4.4,'brick',0xffffff,lit); roof(f,L,-40.6,-20,-8,4.4,{...iron,along:false}); f.footing(solid,L,-40.6,-20,-12,4.4);
    paint.flat([[14.8,-222],[58,-222],[58,-152.4],[14.8,-152.4]].map(p=>xy(...p)),'dirt',0xc9b79c,{convex:true}); paint.flat([[15,-222],[27,-222],[27,-176],[15,-176]].map(p=>xy(...p)),'grass',0x9aa65a,{convex:true}); paint.flat([[45.6,-200],[58,-200],[58,-153],[45.6,-153]].map(p=>xy(...p)),'grass',0x8fa152,{convex:true});
    const mesh=['chain',0x8f9796,1.15]; rail([15,-221],[15,-170.6],...mesh); rail([15,-166],[15,-152.6],...mesh); rail([15,-152.6],[41,-152.6],...mesh); rail([45,-152.6],[58,-152.6],...mesh);
    for (const [u,v,k] of [[17.4,-163,1.15],[18.6,-157,1.35],[21,-186,1.05],[20,-203,1.2]]) tree('shade',...xy(u,v),k,{hard:true});
  }
  // White weatherboard under a steep iron roof, with an eight-sided belfry.
  if (kept.anglican) {
    const b=kept.anglican, f=site(b), r=b.rects[0], [a0,a1,t0,t1]=r, green=0x3f6b52; shadow(b);
    walls(f,r,3.7,'board',WHITE); roof(f,...r,3.7,{pitch:1.15,kind:'gable',colour:0xc6cbca,trim:green,gable:'board',infill:WHITE,eave:.5}); block(b,...r,4.5);
    const deep=t1-t0>a1-a0; for (const side of deep?['left','right']:['front','back']) row(f,side,(deep?t0:a0)+1,(deep?t1:a1)-1,side==='left'?a0:side==='right'?a1:side==='front'?t1:t0,5,(g,a)=>lancet(g,a,1.1,.8,1.9,green));
    const w=deep?a1-.4:a1+.5,s=t1+.7, g=f.sub(w,s,PI/8);
    g.drum(0,0,0,8.4,1.75,1.65,8,'board',WHITE); g.drum(0,0,8.4,8.75,2.05,2.05,8,'plain',green); g.drum(0,0,8.75,10.4,1.62,1.62,8,'board',WHITE); g.drum(0,0,10.4,10.65,2.1,2.1,8,'plain',green); g.drum(0,0,10.65,14.8,2.05,.05,8,'iron',0xb9c0be); cross(f,w,s,14.6,1.3,0xe9e7de);
    for (let i=0;i<8;i++) { const c=f.sub(w,s,i*PI/4); c.arched('plain',0,8.9,.72,1.2,1.52,{colour:0x2c3133,rise:.5}); if (i%2===0) lancet(c.sub(0,1.56),0,3.4,.55,1.9,green); }
    f.sub(w,s).opening('door',0,.1,1.05,2.5,1.68,{trim:green,colour:green}); block(b,w-1.6,w+1.6,s-1.6,s+1.6,10);
  }
  if (kept.hall) {
    const b=kept.hall, f=site(b), r=b.rects[0], [a0,a1,t0,t1]=r, trim=0x8c4a3a; shadow(b); walls(f,r,3.5,'board',0xeadfa9); roof(f,...r,3.5,{pitch:.62,kind:'gable',colour:0xc6cbca,trim,gable:'board',infill:0xeadfa9});
    for (const side of ['front','left','right','back']) row(f,side,side==='front'||side==='back'?a0:t0,side==='front'||side==='back'?a1:t1,{front:t1,back:t0,left:a0,right:a1}[side],4,(g,a,i)=>side==='front'&&i===1?g.opening('door',a,.4,1.4,2.2,0,{trim,colour:trim}):g.opening('sash',a,1.2,1.1,1.6,0,{trim}));
    f.box(a0,a1,0,.4,t1,t1+2.4,'deck',0xa0584a,'flrt'); f.front(a0,a1,.4,1.35,t1+2.3,'rail',trim,{leaf:true}); f.awning(a0,a1,{y:2.7,t0:t1,depth:2.5,fall:.2,thick:.12,fascia:trim,posts:trim,every:3}); block(b,a0,a1,t0,t1+2.4,4);
  }
  // Two storeys of red brick inside deep verandahs on three sides.
  if (kept.convent) {
    const b=kept.convent, f=site(b), [A0,A1,t0,T1]=b.rects[0], d=2.5, a0=A0+d,a1=A1-d,t1=T1-d, trim=0x9fb3bd, sheet=0xb4b9b7; shadow(b); walls(f,[a0,a1,t0,t1],7.2,'brick',0xffffff); roof(f,a0,a1,t0,t1,7.2,{pitch:.72,colour:sheet,trim,eave:.05,gutter:false}); block(b,a0,a1,t0,t1,7.3);
    for (const [y,k] of [[.35,1],[3.95,0]]) { row(f,'front',a0,a1,t1,6,(g,a,i)=>i%3===1?g.opening('door',a,y,1.1,2.4,0,{trim,colour:0x6d3a30}):g.opening('sash',a,y+.6*k+.3*(1-k),1.1,1.8,0,{trim,sill:0xd9d0c0})); row(f,'back',a0,a1,t0,6,(g,a)=>g.opening('sash',a,y+.7,1.1,1.7,0,{trim})); for (const s of ['left','right']) row(f,s,t0,t1,s==='left'?a0:a1,3,(g,a)=>g.opening('sash',a,y+.7,1.1,1.7,0,{trim})); }
    // Each side is a verandah in its own frame, running corner to corner.
    for (const [g,p,q] of [[f.sub(0,t1),A0,A1],[f.sub(a1,0,PI/2),-t1,-t0],[f.sub(a0,0,-PI/2),t0,t1]]) {
      g.box(p,q,0,.3,0,d,'concrete',0xb9b1a4,'flrt'); g.box(p,q,3.5,3.8,0,d,'plain',trim,'flrtu'); g.awning(p,q,{y:7,depth:d+.2,fall:.75,thick:.14,colour:sheet,fascia:trim,every:99,ends:false});
      const n=Math.round((q-p)/3); for (let i=0;i<=n;i++) { const a=p+.1+(q-p-.2)*i/n; g.box(a-.06,a+.06,0,6.3,d-.2,d-.08,'plain',trim,'flrb'); for (const y of [3.1,5.95]) g.box(a-.5,a+.5,y,y+.32,d-.15,d-.12,'plain',trim,'fbu'); } g.front(p,q,3.8,4.75,d-.12,'lattice',trim,{leaf:true});
    }
    for (const s of [.3,.7]) { const a=a0+(a1-a0)*s,t=(t0+t1)/2; f.box(a-.45,a+.45,8.4,12.4,t-.4,t+.4,'painted',0xb9736a,'flrb'); f.box(a-.6,a+.6,12.4,12.7,t-.55,t+.55,'plain',0xa9645c,'flrbtu'); }
    const [x,z]=xy(-70,-154), g=here(x,z,TOWN.yaw); g.box(-1.3,1.3,.9,2.7,-.06,.06,'plain',0xf4f3ee,'flrb'); g.box(-1.4,1.4,2.7,3,-.09,.09,'plain',0x2d5b8f,'flrbt'); g.text("ST MARY'S SCHOOL",0,2.42,2.4,.36,.08,{ink:'#2d4f86'}); g.text('WELCOME BACK',0,1.65,2.2,.42,.08,{ink:'#23262a'}); for (const a of [-1.1,1.1]) g.box(a-.05,a+.05,0,.9,-.05,.05,'plain',0x8d9294,'flrb');
  }

  // The telephone mast behind the shops: sixty metres of lattice, in red and
  // white bands, standing corner on to the street.
  {
    const x=93,z=-11, f=here(x,z,TOWN.yaw+PI/4), H=60, n=16, w=y=>Math.max(.92,4.3-.0715*y), grey=0xd5dde2;
    for (let i=0;i<n;i++) { const y0=H*i/n,y1=H*(i+1)/n,p=w(y0),q=w(y1), ink=i%2?0xb4553d:0xe6e9e9, uv=i<6?[0,i%2?0:.5,1,i%2?.5:1]:[0,0,1,i<11?1:2], r=i<8?.1:.07;
      for (let k=0;k<4;k++) { const g=f.sub(0,0,k*PI/2); g.leaf.quad(g.at(-p,y0,p),g.at(p,y0,p),g.at(q,y1,q),g.at(-q,y1,q),T.truss,uv,ink); g.bar([p,y0,p],[q,y1,q],r,ink); } }
    f.box(-.16,.16,0,H-1,-.16,.16,'plain',0x343a3d,'flrb'); for (const g of [f,f.sub(0,0,PI/2)]) g.front(.2,.75,0,H-1,.3,'truss',0x8d9496,{leaf:true,fit:[0,0,.5,60]});
    const dish=(phi,y,r,t0,t1,ink=grey)=>f.sub(0,0,phi).prism(Array.from({length:12},(_,i)=>[r*Math.cos(i/6*PI),y+r*Math.sin(i/6*PI)]),w(y)+t0,w(y)+t1,'plain',ink,0xb9c1c6,{rear:0x9aa3a8});
    for (const [phi,y,r,t] of [[0,57.3,1.2,.5],[0,49.4,1.2,.5],[0,46,.75,.95],[PI/2,55.6,1.1,.5],[PI/2,47.4,1.2,.5],[PI,38.8,.85,1],[-PI/2,32.2,.8,1]]) dish(phi,y,r,.25,t);
    for (let k=0;k<4;k++) { const g=f.sub(0,0,k*PI/2); for (const [y,h] of [[50.6,2.2],[53.2,2]]) for (const a of [-1.15,1.15]) g.box(a-.15,a+.15,y,y+h,1.2,1.36,'plain',0xc3c9c8,'flrbt'); g.box(-1.25,1.25,50.2,50.3,.9,1.35,'plain',0x6a6f70,'flrtu'); g.bar([.9,H,.9],[.9,H+3.5+k%2*2,.9],.03,0x7b8284); }
    f.bar([0,H-1,0],[0,H+6,0],.04,0x7b8284); solid(x,3,z,8.4,6,8.4,TOWN.yaw+PI/4);
    for (const [p,q] of [[[40.6,-87.6],[53.4,-87.6]],[[53.4,-87.6],[53.4,-74.6]],[[40.6,-74.6],[53.4,-74.6]],[[40.6,-87.6],[40.6,-74.6]]]) rail(p,q,'chain',0x9ba3a0,2);
  }
  // Water tower: a wide drum on a narrower one, with my own painted band.
  {
    const x=-331,z=-373,f=here(x,z,TOWN.yaw), c=0xd6cfc1;
    f.drum(0,0,0,10.2,3.35,3.25,16,'concrete',c); f.drum(0,0,10.2,11.3,3.25,4.15,16,'concrete',0xb9b1a3); f.drum(0,0,11.3,20.6,4.15,4.15,16,'concrete',0xe3ddd0); f.drum(0,0,20.6,21.1,4.4,4.4,16,'plain',0xc6beb0,{cap:0xb0aba1}); f.drum(0,0,21.1,22,.9,.9,8,'plain',0xa9a498,{cap:true});
    const g=f.sub(0,0); g.drum(0,0,14,15.2,4.17,4.17,16,'plain',0x3f7f98); g.drum(0,0,15.2,15.7,4.17,4.17,16,'plain',0xe0b24a); g.drum(0,0,13.5,14,4.17,4.17,16,'plain',0x6f8f4c);
    f.front(-.35,.35,2.4,20.6,4.2,'truss',0x6f7678,{leaf:true,fit:[0,0,.5,26]}); solid(x,5.2,z,5.6,10,5.6); solid(x,5.2,z,5.6,10,5.6,PI/4); cellOf(x,z).shade.disc(x+1,.235,z+1,6,6,0,.6);
  }

  // Swimming pool, courts and football posts.
  for (const [type,,p] of areas) {
    const n=p.length, c=p.reduce((s,q)=>[s[0]+q[0]/n,s[1]+q[1]/n],[0,0]); if (Math.hypot(...c)>1200) continue;
    if (type==='swimming_pool') { paint.flat(p.map(([x,z])=>[c[0]+(x-c[0])*1.35,c[1]+(z-c[1])*1.35]),'slab',0xd6d0c2); paint.flat(p,'plain',0x58b9d3); }
    if (type!=='pitch') continue;
    let s=0; p.forEach(([a,b],i)=>{ const [d,e]=p[(i+1)%n]; s+=a*e-d*b; }); const size=Math.abs(s)/2;
    let l=0,yaw=0; p.forEach(([a,b],i)=>{ const [d,e]=p[(i+1)%n],k=Math.hypot(d-a,e-b); if (k>l) { l=k; yaw=Math.atan2(b-e,d-a); } });
    if (size<470) {
      const f=here(...c,yaw), at=(a,t)=>{ const [x,,z]=f.at(a,0,t); return [x,z]; }, w=size/l, court=(a0,a1,t0,t1,tile,ink)=>paint.flat([at(a0,t0),at(a1,t0),at(a1,t1),at(a0,t1)],tile,ink,{convex:true});
      court(-l/2,l/2,-w/2,w/2,'asphalt',0x6f8f72); court(-11.9,11.9,-5.5,5.5,'asphalt',0x54789a); for (const t of [-5.5,-4.1,4.1,5.4]) court(-11.9,11.9,t,t+.08,'plain',WHITE); for (const a of [-11.9,-6.4,6.3,11.8]) court(a,a+.08,-5.5,5.5,'plain',WHITE);
      f.sub(0,0,PI/2).front(-5.8,5.8,0,.95,0,'wire',0xe8e8e2,{leaf:true}); for (const t of [-w/2,w/2]) f.front(-l/2,l/2,0,3,t,'chain',0x9ba3a0,{leaf:true}); for (const a of [-l/2,l/2]) f.sub(a,0,PI/2).front(-w/2,w/2,0,3,0,'chain',0x9ba3a0,{leaf:true});
    } else if (size>900 && size<1700 && l*l<size*1.3) {      // bowling green in its ditch, under lights
      const f=here(...c,yaw), rect=(g,tile,ink)=>paint.flat([[-l/2-g,-w-g],[l/2+g,-w-g],[l/2+g,w+g],[-l/2-g,w+g]].map(([a,t])=>{ const [x,,z]=f.at(a,0,t); return [x,z]; }),tile,ink,{convex:true}), w=size/l/2;
      rect(3,'grass',0x93b054); rect(.2,'concrete',0xd3cbb9); rect(-.1,'dirt',0x9d8463); rect(-.75,'grass',0xb0dd6c);
      for (const [a,t] of [[-1,-1],[1,-1],[1,1],[-1,1]]) { const p=a*(l/2+1.3),q=t*(w+1.3); f.drum(p,q,0,12,.11,.07,6,'plain',0x9aa0a0); f.box(p-.9,p+.9,11.7,11.8,q-.04,q+.04,'plain',0x6d7476,'flrbtu'); for (const e of [-.65,.65]) f.box(p+e-.24,p+e+.24,11.45,11.95,q-t*.12-.12,q-t*.12+.12,'plain',0x3d4446,'flrbtu'); const [x,,z]=f.at(p,0,q); solid(x,1.6,z,.24,3,.24); }
    } else if (size>6000) for (const e of [-1,1]) { const f=here(...c,yaw), a=e*(l/2-8); for (const [t,h] of [[-3.2,9],[3.2,9]]) f.drum(a,t,0,h,.07,.06,5,'plain',WHITE); f.bar([a,3,-3.2],[a,3,3.2],.05,WHITE); }
  }

  // Macquarie Park, on the left before the bridge: gold letters on an arch
  // between two hedges, then the war memorial on its lawn, with red-leaved
  // photinias along the bowling greens behind it.
  {
    paint.flat([[-68,-270],[-14.5,-270],[-14.5,-262],[-68,-262]].map(p=>xy(...p)),'grass',0x89a94f,{convex:true,low:true});
    const way=(points,half,tile,ink,o)=>ribbon(paint.flat,points.map(p=>xy(...p)),half,tile,ink,o), slab=(u0,u1,v0,v1)=>paint.flat([[u0,v0],[u1,v0],[u1,v1],[u0,v1]].map(p=>xy(...p)),'concrete',0xd6cfc0,{convex:true});
    for (const [half,tile,ink] of [[1.35,'concrete',0xb9ad98],[1.2,'asphalt',0x8a7d76]]) { way([[-34,-279.6],[-41,-279.6],[-47,-281.8],[-51,-287],[-52.6,-296],[-52.2,-310],[-52.6,-324],[-56,-334],[-128,-334]],half,tile,ink); way([[-52.4,-320],[-46.6,-322.8]],half,tile,ink); }
    slab(-34.4,-12.6,-280.4,-278.7); slab(-45,-43,-278.5,-273); slab(-47.3,-40.7,-273.8,-267.2);
    const g=here(...xy(-34,-279.6),TOWN.yaw+PI/2), gold=0xc0913c, words='MACQUARIE  PARK', bow=a=>2.5+.5*(1-(a/1.45)**2);
    for (const a of [-1.45,1.45]) g.box(a-.045,a+.045,0,2.95,-.045,.045,'plain',gold,'flrbt');
    for (let i=0;i<10;i++) { const a=-1.45+i*.29,b=a+.29; for (const y of [0,.38]) g.bar([a,bow(a)+y,0],[b,bow(b)+y,0],.022,gold); g.leaf.quad(g.at(a,bow(a),0),g.at(b,bow(b),0),g.at(b,bow(b)+.38,0),g.at(a,bow(a)+.38,0),T.chain,[a,0,b,.38],gold); }
    [...words].forEach((c,i)=>{ if (c===' ') return; const a=(i-(words.length-1)/2)*.182; for (const s of [0,PI]) g.sub(0,0,s).text(c,s?-a:a,bow(a)+.19,.23,.3,.03,{ink:'#d9a83f',size:.98,px:44}); });
    for (const a of [-1.45,1.45]) { const [x,,z]=g.at(a,0,0); solid(x,1.4,z,.2,2.6,.2); }
    for (const [u,v,k] of [[-37.4,-283.4,1],[-40.3,-283.7,1.08],[-37.1,-275.8,1.05],[-39.6,-275.5,.95]]) { const [x,z]=xy(u,v); tree('hedge',x,z,k); solid(x,1.6,z,3.6,3,3.6,TOWN.yaw); }
    for (let i=0;i<12;i++) { const [x,z]=xy(-25+i*-3.35,-264.4); tree('photinia',x,z,.94+i%3*.07); } for (let i=0;i<14;i++) bush(...xy(-24-i*2.9,-263.4),.75,'tuft',0x5f7f45);
    rail([-22,-262.7],[-67,-262.7],'rail',0x24282a,1.1); rail([-21.4,-262.7],[-21.4,-224],'rail',0xe6dab6,1.2); for (const v of [-266.4,-270.6,-274.8]) tree('cypress',...xy(-21.4,v),.82,{tint:0x55753f});
    const f=here(...xy(-44,-270.5),TOWN.yaw+PI), stone=0x9aa0a2, pale=0xc9c5bb, tile=0xffbfa0, [x,z]=xy(-44,-270.5);
    for (const [r,y] of [[2.9,.17],[2.1,.34],[1.5,.51]]) f.box(-r,r,y-.17,y,-r,r,'paver',tile,'flrbt'); f.box(-.72,.72,.51,.8,-.72,.72,'plain',pale,'flrbt'); f.box(-.58,.58,.8,2.05,-.58,.58,'plain',pale,'flrb');
    for (let k=0;k<4;k++) { const q=f.sub(0,0,k*PI/2); q.front(-.42,.42,.9,1.95,.59,'plain',0x6f7577); q.outline([[-.6,2.22],[.6,2.22],[0,2.45]],.64,'plain',pale); for (let i=0;i<(k?0:5);i++) q.front(-.3,.3,1.02+i*.14,1.06+i*.14,.6,'plain',0xb9bdbc); }
    f.box(-.66,.66,2.05,2.22,-.66,.66,'plain',pale,'flrbtu'); f.box(-.5,.5,2.22,2.5,-.5,.5,'plain',pale,'flrbt'); f.drum(0,0,2.5,2.66,.34,.28,12,'plain',stone); for (const [a,b,p,q] of [[2.66,4.05,.255,.24],[4.05,4.09,.25,.25],[4.09,5.4,.24,.225]]) f.drum(0,0,a,b,p,q,12,'plain',a===4.05?0x767c7e:stone);
    f.drum(0,0,5.4,5.62,.24,.42,8,'plain',stone); f.drum(0,0,5.62,5.74,.44,.44,8,'plain',stone,{cap:true}); f.drum(0,0,5.74,5.95,.2,.15,8,'plain',stone); f.ball(0,6.14,0,.24,stone,9,6); f.text('LEST WE FORGET',0,1.84,.8,.13,.605,{ink:'#d8c48a',face:serif}); solid(x,1.4,z,3.2,2.4,3.2,TOWN.yaw);
    // Plane trees and picnic tables along the avenue to the river, and poplars by the bridge.
    for (const [u,v,k] of [[13.5,-309,1],[18,-305.5,1.1],[22.6,-301.6,.95]]) tree('poplar',...xy(u,v),k,{hard:true});
    for (let i=0;i<7;i++) for (const s of [-1,1]) { const u=-61-i*9.6; tree('bushy',...xy(u,-334+s*4.2),1+.08*(i%3),{tint:0x9cbc62}); if (i%2===(s>0?0:1)) { const t=here(...xy(u-4.6,-334+s*4.4),TOWN.yaw), pale=0xdfe2e0; paint.flat([[-1.8,-1.5],[1.8,-1.5],[1.8,1.5],[-1.8,1.5]].map(([a,b])=>{ const [x,,z]=t.at(a,0,b); return [x,z]; }),'dirt',0xb79a80,{convex:true}); t.box(-.95,.95,.7,.75,-.38,.38,'plain',pale,'flrbtu'); for (const b of [-.72,.72]) t.box(-.95,.95,.42,.46,b-.14,b+.14,'plain',pale,'flrbtu'); for (const a of [-.7,.7]) { t.bar([a,0,-.55],[a,.7,-.25],.025,0x8d9496); t.bar([a,0,.55],[a,.7,.25],.025,0x8d9496); t.bar([a,.42,-.8],[a,.42,.8],.025,0x8d9496); } const [x,,z]=t.at(0,0,0); solid(x,.55,z,1.9,.7,1.7,TOWN.yaw); } }
  }
  // The park's toilet block, tan brick under a steep iron roof.
  if (kept.toilets) {
    const b=kept.toilets, f=site(b), [a0,a1]=b.rects[0], t0=-2.4,t1=2.4, cream=0xe9dcb8; shadow(b); walls(f,[a0,a1,t0,t1],2.5,'painted',0xe0b67e); roof(f,a0,a1,t0,t1,2.5,{pitch:.72,kind:'gable',colour:0xd8dedb,trim:cream,gable:'batten',infill:cream,eave:.4,along:true}); f.opening('door',.8,.05,.95,2.1,t1,{trim:0x58775f,colour:0x6d8f76}); f.sub(0,t0,PI).opening('door',.8,.05,.95,2.1,0,{trim:0x58775f,colour:0x6d8f76}); for (const [g,p] of [[f.sub(a1,0,PI/2),0],[f.sub(a0,0,-PI/2),0]]) g.opening('louvre',p,1.9,1.6,.4,0,{trim:cream}); f.box(a0-1,a1+1,0,.06,t0-1,t1+1.2,'concrete',0xcfc8ba,'flrbt'); block(b,a0,a1,t0,t1,2.6);
  }

  // Bottle tree on the verge opposite the old bank, now the history rooms.
  { const [x,z]=xy(304,13.3); tree('bottle',x,z,1); solid(x,1.5,z,1.3,2.6,1.3); }

  // Sandstone wall sign on the south-west approach.
  for (const [x,z,yaw] of [[-1436.7,1343,2.45]]) { const f=here(x,z,yaw); f.box(-4.2,4.2,0,1.5,-.3,.3,'stone',0xffffff,'flrb'); f.box(-4.4,4.4,1.5,1.66,-.4,.4,'brick',0xf3e6de,'flrbtu'); f.box(-4.6,4.6,0,.25,-.5,.5,'brick',0xf3e6de,'flrbt'); f.text('W A R R E N',0,.88,6.9,1,.32,{ink:'#25221f',size:.95}); f.sub(0,-.01,PI).text('W A R R E N',0,.88,6.9,1,.31,{ink:'#25221f',size:.95}); solid(x,.95,z,8.6,1.5,.8,yaw); for (let i=0;i<6;i++) { const [u,,v]=f.at(-4+i*1.6,0,1); bush(u,v,.8,i%2?'blooms':'leaves',i%2?0xe08a5a:0x7d9450); } }
  return {
    // Rails, deck edges and lights on every bridge.
    decks() {
      for (const b of bridges) {
        const f=here(b.x-TOWN.x,b.z-TOWN.z,b.yaw+PI/2), h=b.len/2, main=b.name==='Burton Street', y=1.35, pale=0xc9cccb;
        for (const s of [-1,1]) {
          const g=f.sub(0,s*5.05,s>0?0:PI);
          g.front(-h,h,.55,y+.05,.32,'concrete',0xbdb8ad,{low:.7}); g.front(-h,h,-.1,.55,-.5,'concrete',0x7d7a72,{low:.45,high:.6}); g.box(-h,h,y,y+.28,-.22,.32,'concrete',0xcfcabf,'fbt');
          g.front(-h,h,y+.28,y+1.28,.05,'rail',pale,{leaf:true}); g.box(-h,h,y+1.24,y+1.34,-.02,.12,'plain',pale,'fbtu'); for (const a of [-h,h]) g.box(a-.18,a+.18,0,y+1.4,-.24,.34,'concrete',0xcfcabf,'flrbt');
          const [x,,z]=g.at(0,0,.05); solid(x,2.06,z,b.len,1.3,.4,b.yaw+PI/2);
          if (main) for (let i=0;i<3;i++) { const a=(i-1)*19+(s>0?0:9); if (Math.abs(a)>h) continue; g.drum(a,.16,y+.2,9,.09,.06,6,'plain',0xaab0b0); g.bar([a,8.9,.16],[a,9.1,-.6],.045,0xaab0b0); g.bar([a,9.1,-.6],[a,9.2,-2],.045,0xaab0b0); g.box(a-.16,a+.16,9.08,9.26,-2.7,-1.9,'plain',0x7d8486,'flrbt'); g.under(a-.13,a+.13,-2.65,-1.95,9.075,'lamp',0xffffff,{glow:1,fit:true}); const [u,,v]=g.at(a,0,-2.3); pools.push([u,1.6,v,9]); }
        }
      }
    },
    // Uncle Clarrie's keeps its own model, so only the planting is new here.
    servo() { for (const [a,b] of [[-31,24],[-31,-33],[10,-30],[12,20]]) { const c=Math.cos(SERVO.yaw),s=Math.sin(SERVO.yaw),x=SERVO.x+a*c+b*s,z=SERVO.z-a*s+b*c; if (houses.clear(x,z,2)) tree('shade',x,z,1.1); } }
  };
}
