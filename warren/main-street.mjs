import { roof } from './kit.mjs?v=4';

// Dubbo and Burton Streets, one building at a time. Fronts, depths and awning
// lines are measured in street metres from the roundabout: u runs south-east
// along Dubbo Street, v south-west along Burton Street. The shapes and colours
// follow street-level photographs. The signs are plain lettering.
const PI=Math.PI;
const NAVY=0x26324c, WHITE=0xf2f0ea, INK=0x24282b, STEEL=0x9ea4a5, TEAL=0x4f7f8c;
const serif='Georgia, "Times New Roman", serif';

// Side and rear walls, and a low roof tucked behind the parapet.
function mass(f,a0,a1,depth,h,{tile='painted',colour=0xd2c8b8,sides='lrb',sheet=0xb4b8b6,lift=.45,fall=.5,roofTile='iron',t=0,dock=null}={}) {
  const shade={low:.8};
  if (sides.includes('l')) f.left(t-depth,t,0,h,a0,tile,colour,shade);
  if (sides.includes('r')) f.right(t-depth,t,0,h,a1,tile,colour,shade);
  if (sides.includes('b')) { f.back(a0,a1,0,h-fall,t-depth,tile,colour,shade); deliveries(f.sub(a1,t-depth,PI),a1-a0,h-fall,dock); }
  const y=h-lift;
  f.wall.quad(f.at(a0+.1,y,t-.2),f.at(a1-.1,y,t-.2),f.at(a1-.1,y-fall,t-depth),f.at(a0+.1,y-fall,t-depth),RT(roofTile),[a0/2.28,0,a1/2.28,depth/3.2],sheet);
}
let RT;
// What faces the back lane: a roller door, the staff door with its step and
// bins, an air conditioner and downpipes. The mix depends on the building.
function deliveries(f,w,h,dock) {
  const k=Math.round(w*13+h*29), flip=k%2, side=x=>flip?w-x:x, r=Math.min(3.6,w*.34), high=Math.min(3.2,h-.5), a=dock??side(w*.7), d=side(w*.26);
  f.opening('roller',a,.02,r,high,0,{trim:0x6a6f72,colour:[0xc3c6c4,0x9fa8a6,0xb9b4a6][k%3]});
  f.opening(k%4?'door':'flyscreen',d,.16,.95,2.1,0,{trim:0xb9b6ae,colour:[0x8b9a94,0x9a8672,0xd5d2c8][k%3]}); f.box(d-.7,d+.7,0,.16,0,.9,'concrete',0xaaa59b,'flrt');
  let c=side(w*.45); if (Math.abs(c-a)<r/2+.6) c=a+(c<a?-1:1)*(r/2+.9);
  f.box(c-.45,c+.45,h>4?2.6:2.2,h>4?3.3:2.8,.06,.46,'plain',0xd3d3cc,'flrtu');
  for (const x of [.12,w-.12]) f.box(x-.05,x+.05,0,h,0,.1,'plain',0x9a9d9b,'flr');
  for (let i=0;i<Math.min(2+k%2,(w*.26-.95)/.72|0);i++) { const b=side(.56+i*.72); f.box(b-.29,b+.29,.06,.96,.12,.84,'plain',0x2f4a38,'flr'); f.box(b-.31,b+.31,.96,1.06,.1,.88,'plain',[0x9c2f2a,0xc7a233,0x2f4a38][(k+i)%3],'flrt'); }
}
// Ground floor bays: w(indow), d(ouble door), D(oor), r(oller door), b(lank).
function shopfront(f,a0,a1,bays,{t=0,sill=.55,head=2.6,trim=0x3a4247,stall=null,glow=.7,door=0xffffff,roller=0xd0d2ce,gap=.16}={}) {
  const w=(a1-a0)/bays.length;
  [...bays].forEach((k,i)=>{
    const c=a0+(i+.5)*w, wide=w-2*gap;
    if (k==='w') {
      f.front(c-wide/2-.08,c+wide/2+.08,.06,sill,t+.02,'plain',stall??trim,{low:.7,high:.62});
      f.opening('shop',c,sill,wide,head-sill,t,{trim,glow,colour:0xd8d8d6});
    } else if (k==='d') f.opening('glazed',c,.08,Math.min(wide,2.1),head-.08,t,{trim,glow,colour:0xdadada});
    else if (k==='D') f.opening('door',c,.08,1,2.15,t,{trim,colour:door});
    else if (k==='r') f.opening('roller',c,.02,wide,head+.2,t,{trim,colour:roller});
  });
}
// Row of upstairs windows. `ac` hangs an air conditioner in some of them.
function windows(f,a0,a1,n,{y,w=1,h=1.7,t=0,tile='sash',trim=null,colour=0xffffff,sill=null,hood=null,ac=0,glow=.5,panel=null,random}) {
  for (let i=0;i<n;i++) {
    const a=a0+(a1-a0)*(i+.5)/n;
    f.opening(tile,a,y,w,h,t,{trim,colour,sill,hood,glow:random()<.3?glow:0});
    if (panel!=null) f.front(a-w/2,a+w/2,y-.95,y-.12,t+.03,'plain',panel);
    if (random()<ac) f.box(a-.3,a+.3,y+h*.42,y+h*.42+.38,t,t+.34,'plain',0xdedcd2,'flrtu');
  }
}
// A wide arched entry with doors in the middle of it: blinds either side of them, `half` out from the centre, and more over the top.
function archway(f,a,y,w,h,half,top,trim) {
  const H=y+h-w*.42;
  for (const [m,t,tile,colour,o] of [[.1,.018,'plain',trim,{}],[0,.034,'blinds',0xffffff,{fit:[a-w/2,y,a+w/2,y+h],glow:.9}]]) {
    const r=w/2+m, R=w*.42+m, lo=y-m*.4, k0=Math.acos(half/r), bow=(p,q)=>Array.from({length:7},(_,i)=>{ const k=p+(q-p)*i/6; return [a+r*Math.cos(k),H+R*Math.sin(k)]; });
    f.outline([[a+half,lo],[a+r,lo],...bow(0,k0)],t,tile,colour,o);
    f.outline([...bow(PI-k0,PI),[a-r,lo],[a-half,lo]],t,tile,colour,o);
    f.outline([[a-half,top],[a+half,top],...bow(k0,PI-k0)],t,tile,colour,o);
  }
}
const arc=(a,y,r,from,to,n,squash=1)=>Array.from({length:n+1},(_,i)=>{ const k=from+(to-from)*i/n; return [a+r*Math.cos(k),y+r*squash*Math.sin(k)]; });

export function mainStreet({street,block,floor,random,tiles}) {
  RT=name=>tiles[name];
  // Frames with the street at the viewer's back. N is the even-numbered side.
  const N=(u,v=-15.2)=>street(u,v,0), S=(u,v=14.3)=>street(u,v,PI);
  const E=(v,u=14.3)=>street(u,v,-PI/2), W=(v,u)=>street(u,v,PI/2);
  const under={low:.74,high:.5};           // walls in the shade of an awning
  // Darker paving below an awning, so it sits on the street.
  const shade=(u0,u1,v0,v1)=>floor([[u0,v0],[u1,v0],[u1,v1],[u0,v1]],.024,'paver',0x9d9490);

  // ---------- north-east side of Dubbo Street, from the roundabout ----------
  // The newsagency turns the corner: brown block below, red rails above.
  {
    const wrap=[[26.9,-12.1],[14.1,-12.1],[11.25,-15],[11.25,-36.9]], base=[[26.9,-15.2],[16.2,-15.2],[14.3,-17.1],[14.3,-36.9]];
    const f=N(14.3), w=12.6, block0=0x9b8c7c, dark=0x4b3b31, red=0x7c2c2a;
    f.front(1.9,w,0,3.2,0,'block',block0,under);
    f.front(2,w,2.62,3.2,.05,'plain',dark,{low:.8,high:.6});
    shopfront(f,2.1,12.4,'wwdw',{trim:dark,stall:0x75665a,head:2.55});
    f.text('NEWSAGENCY',5.1,2.92,4.6,.5,.1,{ink:'#e9e2d2',size:.86});
    const e=E(-36.5), l=19.4;
    e.front(0,l,0,3.2,0,'block',block0,under);
    for (let i=0;i<7;i++) { const a=1.7+i*2.65; i===3?e.opening('glazed',a,.08,1.7,2.4,0,{trim:dark,glow:.6}):e.opening('shop',a,.6,1.9,1.95,0,{trim:dark,glow:.6,colour:i%2?0xd8d0c4:0xb9a898}); }
    const c=street(14.3,-17.1,-PI/4);
    c.front(0,2.69,0,3.2,0,'block',block0,under);
    c.opening('glazed',1.34,.08,1.9,2.45,0,{trim:dark,glow:.7});
    for (const [a,k] of [[.72,0xd9b23c],[1.96,0xb8433b]]) c.front(a-.36,a+.36,1.35,2.2,.05,'plain',k);
    // Magazine racks by the door.
    for (const a of [3.2,4.6,6.1]) { f.box(a-.55,a+.55,0,.72,.35,.62,'plain',0x6d7174,'flrt'); f.front(a-.5,a+.5,.18,.68,.63,'shop',0xffffff,{fit:[.1,.75,.9,.93]}); }
    // Awning, following the two kerbs round the corner.
    const ring=[...wrap].reverse().concat(base);
    floor([...wrap,...[...base].reverse()],.024,'paver',0x9d9490);
    street.deck(ring,3.72,3.22,0xb8bcb8,0xb6a79a);
    const seg=[[wrap[1],wrap[0]],[wrap[2],wrap[1]],[wrap[3],wrap[2]]];
    for (const [p,q] of seg) { const s=street.along(p,q); s.f.front(0,s.len,3.14,3.78,0,'plain',WHITE); }
    const [A,B,C]=seg.map(([p,q])=>street.along(p,q));
    A.f.text('NEWSAGENCY',4.1,3.46,6.2,.58,.02,{ink:'#1d1f22',board:'#f2f0ea',size:.9});
    A.f.text('BOOKS   TOYS   CARDS',9.9,3.46,4.6,.5,.02,{ink:'#f2f0ea',board:'#273c78'});
    B.f.text('OPEN 7 DAYS',B.len/2,3.46,3.2,.48,.02,{ink:'#ffffff',board:'#b3342c'});
    ['PAPERS','MAGAZINES','STATIONERY','TOYS & GAMES'].forEach((t,i)=>C.f.text(t,3+i*5,3.46,3.9,.46,.02,i%2?{ink:'#a22a26',board:'#f2f0ea'}:{ink:'#ffffff',board:i?'#a22a26':'#273c78'}));
    const cap=street.along(wrap[0],base[0]); cap.f.front(0,cap.len,3.14,3.78,0,'plain',WHITE);
    const cap2=street.along(base[3],wrap[3]); cap2.f.front(0,cap2.len,3.14,3.78,0,'plain',WHITE);
    // Upper floor, set behind the rails.
    f.front(1.9,w,3.72,6.6,0,'block',WHITE,{low:.9,high:.66}); e.front(0,l,3.72,6.6,0,'block',WHITE,{low:.9,high:.66}); c.front(0,2.69,3.72,6.6,0,'block',WHITE,{low:.9,high:.66});
    windows(f,2.2,w,4,{y:4.7,w:1.3,h:1.2,tile:'slider',random}); windows(e,.4,l,6,{y:4.7,w:1.3,h:1.2,tile:'slider',random});
    const rail=[[26.9,-14.05],[15.72,-14.05],[13.15,-16.62],[13.15,-36.7]];
    for (let i=0;i<3;i++) {
      const s=street.along(rail[i+1],rail[i]), n=Math.max(1,Math.round(s.len/3.1));
      for (let k=0;k<5;k++) s.f.box(0,s.len,3.98+k*.5,4.26+k*.5,-.05,.02,'plain',red,'fbtu');
      for (let k=0;k<=n;k++) { const a=s.len*k/n; s.f.box(a-.05,a+.05,3.74,6.5,-.13,-.05,'plain',0xd9d4ca,'flrb'); }
      s.f.box(-.05,s.len+.05,6.5,6.82,-.6,.18,'plain',red,'fu');
    }
    for (const [p,q] of [[rail[0],base[0]],[base[3],rail[3]]]) { const s=street.along(p,q); s.f.front(-.1,s.len,6.5,6.82,0,'plain',red); for (let k=0;k<5;k++) s.f.front(0,s.len,3.98+k*.5,4.26+k*.5,0,'plain',red); }
    street.deck([[26.9,-36.7],...rail.slice(1).reverse(),[26.9,-14.05]],6.82,null,0xbfc1bd);
    f.right(-21.5,0,3.2,6.7,w,'block',0xdedbd2); e.left(-12.6,0,0,6.7,0,'block',0xcfcac0,{low:.8});
    street(26.9,-36.7,PI).front(0,12.6,3.2,6.7,0,'block',0xcfcac0);
    block(14.3,26.9,-36.7,-15.2,6.7); block(16,26.9,-17,-15.2,6.7);
    // Lower white shop behind it on Burton Street.
    const b=E(-61.6);
    const sky=0xa9c7d8;
    mass(b,0,24.7,15.6,4.2,{tile:'painted',colour:sky,sides:'lb'});
    b.front(0,24.7,0,4.2,0,'painted',sky,{low:.8});
    for (const a of [3.2,8.6]) b.opening('plain',a,.02,4.4,3,0,{trim:WHITE,colour:0x2c3236}); shopfront(b,12,24.2,'wdwr',{trim:NAVY,stall:0x8fb0c4});
    // Drive through under a deep flat canopy with a white fascia.
    b.box(-.3,25,3.2,3.95,0,3,'plain',WHITE,'flrt'); b.under(-.3,25,0,3,3.2,'batten',0xd9dcdb,{low:.6,high:.72}); for (const a of [.2,8.3,16.4,24.5]) b.box(a-.08,a+.08,0,3.2,2.7,2.86,'plain',WHITE,'flrb');
    b.text('BOTTLE SHOP',5.8,3.58,5.6,.56,3.03,{ink:'#f2f0ea',board:'#26324c',size:.8}); b.text('DRIVE THROUGH',18.6,3.58,5.6,.56,3.03,{ink:'#f2f0ea',board:'#26324c',size:.8});
    shade(11.4,14.3,-61.6,-36.9);
    block(14.3,29.9,-61.6,-36.7,4.6);
  }

  // 128 to 136: a brick terrace under one long iron roof with louvred gablets.
  {
    const f=N(26.9), w=28.9, brick=0xffffff;
    f.front(0,w,0,3.25,0,'render',0xb9ab98,under);
    f.front(3.4,w,3.25,6.75,0,'brick',brick,{high:.72}); f.front(0,3.4,3.25,6.75,.04,'ribbed',0xe2e4e0,{high:.75});
    windows(f,3.7,w-.3,8,{y:4.35,w:1.05,h:1.75,trim:0x6e3a30,sill:0x8a5144,ac:.25,random});
    f.awning(0,w,{y:3.15,depth:3.05,fascia:WHITE,soffit:0xbcae9c,colour:0xc9cdca,thick:.42,rods:0xd6d6d2,rise:2,every:5.7});
    shopfront(f,.3,7.2,'wdw',{trim:NAVY,stall:0x3a5a86}); shopfront(f,7.6,14.2,'wDw',{trim:0x56656f,stall:0x687a84,door:0xe8e6df});
    shopfront(f,14.6,21.4,'wdw',{trim:0x7c5a44,stall:0x8d705c}); shopfront(f,21.8,28.6,'wwd',{trim:0x3f4b4a,stall:0x66706a});
    f.text('ACCOUNTANT',3.6,2.82,3.6,.3,.06,{ink:'#f0ead8'}); f.text('LANE CAFE',10.9,3.36,4.6,.4,3.07,{ink:'#1f3f6b',board:'#f2f0ea'}); f.text('GIFTS',18,3.36,2.4,.4,3.07,{ink:'#7c3a50',board:'#f2f0ea'}); f.text('HAIR',25.2,3.36,2.2,.4,3.07,{ink:'#222',board:'#f2f0ea'});
    // One pitch, three ages of iron.
    const eave=6.72, ridge=10.1, back=-14.4, top=-6.6;
    for (const [a0,a1,tile,colour] of [[0,11.4,'iron',0xa3bfae],[11.4,20.3,'iron',0xc9c08f],[20.3,w,'rust',0xe2d6ac]]) {
      const u=[a0/2.28,0,a1/2.28,7.9/3.2];
      f.wall.quad(f.at(a0,eave-.2,.55),f.at(a1,eave-.2,.55),f.at(a1,ridge,top),f.at(a0,ridge,top),tiles[tile],u,colour);
      f.wall.quad(f.at(a1,eave-.2,back-.4),f.at(a0,eave-.2,back-.4),f.at(a0,ridge,top),f.at(a1,ridge,top),tiles[tile],u,colour);
    }
    f.box(0,w,eave-.42,eave-.2,.4,.55,'plain',0xdcd8cc,'fu');
    for (const [a,k] of [[0,'left'],[w,'right']]) {
      f[k](back,0,0,eave,a,k==='left'?'board':'brick',k==='left'?0xe4e5e1:0xffffff,{low:.85});
      const p=[f.at(a,eave,back),f.at(a,eave,0),f.at(a,ridge-.1,top)];
      f.wall.poly(k==='left'?p:p.reverse(),tiles.board,([x,y])=>[x/3,-y/1.44],0xe6e7e3);
    }
    f.back(0,w,0,eave,back,'brick',0xe8e0da,{low:.8});
    for (const [a,colour] of [[7.4,0xa3bfae],[19.8,0xd0c488]]) {
      const r=1.9, y=7.05, hi=9.15, t=-.35, t2=-4.1;
      f.outline([[a-r-.1,y-.1],[a+r+.1,y-.1],[a,hi]],t,'louvre',0x8c7f72,{fit:[a-r,y,a+r,hi]});
      f.wall.quad(f.at(a-r-.15,y-.12,t+.3),f.at(a,hi,t+.3),f.at(a,hi,t2-.9),f.at(a-r-.15,y-.12,t+.1),tiles.iron,[0,0,1.2,.9],colour);
      f.wall.quad(f.at(a,hi,t+.3),f.at(a+r+.15,y-.12,t+.3),f.at(a+r+.15,y-.12,t+.1),f.at(a,hi,t2-.9),tiles.iron,[0,0,1.2,.9],colour);
      for (const s of [-1,1]) f.bar([a+s*(r+.15),y-.14,t+.31],[a,hi-.02,t+.31],.09,0x6f6156);
    }
    shade(26.9,55.8,-15.2,-12.15);
    block(26.9,55.8,-38.4,-15.2,7);
    mass(N(26.9,-29.6),0,28.9,8.8,3.8,{tile:'painted',colour:0xcfc6b6});
  }

  // The Club House Hotel, 1900. Red brick and cream mouldings, with black
  // balls along the parapet and a tall pediment over the middle.
  {
    const f=N(55.8), w=30.3, m=w/2, cream=0xf0e8d6, tan=0xcdbca4, slate=0x3b4046;
    mass(f,0,w,26,9,{tile:'brick',colour:0xf3e6de});
    f.front(0,w,0,3.4,0,'render',tan,under);
    f.front(0,w,3.4,9.35,0,'brick',0xffffff,{low:.94});
    f.front(0,w,.0,.34,.03,'plain',0x6f6459);
    // Mouldings: string course, main cornice with a dark line, and coping.
    for (const [y0,y1,t,c] of [[7.42,7.62,.09,cream],[8.02,8.36,.2,cream],[8.36,8.44,.13,slate],[9.32,9.46,.14,cream]]) f.box(0,w,y0,y1,0,t,'plain',c,'ftulr');
    const piers=[.45,6.1,11.4,w-11.4,w-6.1,w-.45];
    for (const a of piers) {
      f.box(a-.36,a+.36,3.5,8.05,0,.12,'brick',0xf6ece6,'flr');
      f.box(a-.42,a+.42,8.36,10.2,-.42,.3,'plain',cream,'flrbt'); f.box(a-.52,a+.52,10.2,10.38,-.52,.4,'plain',cream,'flrbtu');
      f.front(a-.2,a+.2,8.72,9.85,.31,'plain',slate); f.ball(a,10.62,-.06,.26,0x24262a,8,5);
    }
    windows(f,.9,5.7,2,{y:4.6,w:1,h:1.75,trim:0xd9cfbc,panel:cream,ac:.5,random}); windows(f,6.5,11,2,{y:4.6,w:1,h:1.75,trim:0xd9cfbc,panel:cream,ac:.5,random});
    windows(f,11.8,w-11.8,3,{y:4.6,w:1,h:1.75,trim:0xd9cfbc,panel:cream,ac:.2,random});
    windows(f,w-11,w-6.5,2,{y:4.6,w:1,h:1.75,trim:0xd9cfbc,panel:cream,ac:.6,random}); windows(f,w-5.7,w-.9,2,{y:4.6,w:1,h:1.75,trim:0xd9cfbc,panel:cream,ac:.6,random});
    // Pediment. Scrolls either side of a panel with the name in an oval.
    const P=[[m-3.3,8.4],[m+3.3,8.4],[m+3.3,9.5],...arc(m+3.45,10.75,1.05,-PI/2,-PI,4).map(([a,y])=>[a-.05,y]),[m+2.3,12.5],[m-2.3,12.5],...arc(m-3.45,10.75,1.05,0,-PI/2,4).map(([a,y])=>[a+.05,y]),[m-3.3,9.5]];
    f.prism(P,-.5,.36,'render',cream,0xdfd5c0,{rear:0xd9cfba});
    f.box(m-2.45,m+2.45,11.55,11.75,.3,.52,'plain',cream,'ftulr'); f.box(m-2.5,m+2.5,12.42,12.62,-.55,.5,'plain',cream,'ftulrb');
    for (let i=0;i<9;i++) f.front(m-1.5+i*.375-.07,m-1.5+i*.375+.07,11.84,12.34,.38,'plain',0x877d6d);
    f.outline(arc(m,10.05,1.28,0,2*PI,20,1.02).slice(0,-1),.4,'plain',0xcfc5b0); f.outline(arc(m,10.05,1.12,0,2*PI,20,1.02).slice(0,-1),.43,'plain',cream);
    f.text('CLUB HOUSE',m,10.5,1.7,.34,.46,{ink:'#2b2e33',size:.95}); f.text('1900',m,10.08,.8,.34,.46,{ink:'#2b2e33',size:.95}); f.text('HOTEL',m,9.64,1.05,.34,.46,{ink:'#2b2e33',size:.95});
    for (const s of [-1,1]) {
      f.box(m+s*2.05-.3,m+s*2.05+.3,12.62,13.05,-.3,.32,'plain',cream,'flrbt'); f.ball(m+s*2.05,13.32,0,.27,0x24262a,8,5);
      f.drum(m+s*1.9,.45,9.75,10.9,.08,.17,6,'plain',slate);
    }
    f.drum(m,.0,12.62,13.2,.1,.24,7,'plain',slate); f.drum(m,.0,13.2,13.95,.2,.02,7,'plain',slate);
    // Ground floor: arches at the left, a wide arched entry at the right.
    for (const [a,k] of [[1.9,'lead'],[3.5,'glazed'],[5.6,'lead'],[7.2,'lead']]) k==='glazed'?f.arched('glazed',a,.1,1.15,2.75,0,{trim:0xb5a48c,glow:.7}):f.arched('sash',a,.95,.95,1.95,0,{trim:0xb5a48c,glow:.6,sill:0xb5a48c});
    windows(f,8.4,20.5,4,{y:1,w:1.5,h:1.6,trim:0x4b4640,glow:1,sill:0xa8977f,random}); f.opening('door',14.4,.08,1.1,2.35,0,{trim:0x4b4640,colour:0x565b5e});
    archway(f,25.6,.1,3.4,2.95,1.04,2.67,0xb5a48c); f.opening('glazed',25.6,.08,1.9,2.5,0,{trim:0xb5a48c,glow:.9}); f.front(23.2,23.7,1.1,2.2,.04,'plain',0x4a3630); f.front(27.6,28.1,1.1,2.2,.04,'plain',0x4a3630);
    f.awning(0,4.4,{y:3.15,depth:3.05,thick:.42,fascia:WHITE,rods:0xe6e4dc,every:4});
    f.awning(4.4,w,{y:3.2,depth:3.05,thick:.5,colour:0x4a4e52,fascia:slate,soffit:0xa7a199,valance:0xf4f4f0,drop:.85,rods:0xefeee8,rise:2.1,every:5});
    f.text('CLUB HOUSE HOTEL',11.6,3.42,6.4,.4,3.08,{ink:'#efe9da',board:'#3b4046'});
    shade(55.8,86.1,-15.2,-12.15); block(55.8,86.1,-41.2,-15.2,9);
    // Projecting sign and the drive-through yard behind.
    f.box(13.9,14.02,4.9,5.8,.25,1.75,'plain',NAVY,'flrtu'); f.sideText('HOTEL',1,5.35,1.4,.62,14.03,1,{ink:'#f0ead8',board:'#26324c'}); f.sideText('HOTEL',1,5.35,1.4,.62,13.89,-1,{ink:'#f0ead8',board:'#26324c'});
    mass(N(76.1,-43),0,6.4,17,3.4,{tile:'ribbed',colour:0xb9beb4}); N(76.1,-43).front(0,6.4,0,3.4,0,'ribbed',0xb9beb4); block(76.1,82.5,-60,-43,3.4);
  }

  // Number 140: yellow mouldings, blue piers and a fan in the round pediment.
  {
    const f=N(86.1), w=9.4, m=w/2, gold=0xe7c983;
    mass(f,0,w,23.4,7.4,{tile:'brick',colour:0xf0e2da});
    f.front(0,w,0,3.4,0,'render',0x8c3f30,under); f.front(0,w,3.4,7.3,0,'brick',0xffffff);
    f.box(0,w,7.05,7.45,0,.2,'plain',gold,'ftu');
    const top=[[0,7.4],[w,7.4],...arc(w-.2,10.2,2.1,-PI/2,-PI*.96,5).map(([a,y])=>[Math.min(w,a),y-.35]),[m+2.15,9.35],...arc(m,9.35,2.15,0,PI,10),[m-2.15,9.35],...arc(.2,10.2,2.1,-PI*.04,-PI/2,5).map(([a,y])=>[Math.max(0,a),y-.35])];
    f.prism(top,-.35,.02,'brick',0xffffff,gold,{rear:0xc9b7aa});
    f.outline([...arc(m,9.45,1.85,0,PI,10)],.06,'plain',TEAL); for (let i=1;i<8;i++) { const k=PI*i/8; f.bar([m,9.5,.09],[m+1.7*Math.cos(k),9.5+1.7*Math.sin(k),.09],.03,0xa9d0d4); }
    f.box(m-2.2,m+2.2,9.2,9.42,0,.22,'plain',gold,'ftulr'); f.front(m-1.6,m+1.6,8,9,.05,'plain',0x9c5550);
    for (const s of [-1,1]) { f.box(m+s*2.35-.22,m+s*2.35+.22,7.45,9.9,0,.2,'plain',TEAL,'flrt'); f.box(m+s*2.35-.32,m+s*2.35+.32,7.2,7.6,0,.3,'plain',TEAL,'flrtu'); f.box(m+s*4.5-.2,m+s*4.5+.2,3.5,8.6,0,.16,'plain',s<0?TEAL:0xffffff,'flrt'); }
    windows(f,.6,w-.6,2,{y:4.5,w:1.2,h:1.9,trim:gold,colour:0x9cc2c4,sill:gold,random});
    f.awning(0,w,{y:3.1,depth:3,colour:0x5d7188,fascia:0x4d6078,valance:0xf0f0ea,drop:.8,rods:0xd98c7a,every:4});
    shopfront(f,.2,4.3,'r',{trim:0x6a4a40,roller:0xc9b79c}); shopfront(f,4.6,9.2,'wd',{trim:TEAL,stall:0x8c3f30});
    f.text('BOOKKEEPING',5.7,2.05,1.8,.34,.05,{ink:'#e8c53a'});
    shade(86.1,95.5,-15.2,-12.2); block(86.1,95.5,-38.5,-15.2,7.4);
  }

  // Museum and art gallery: a pale blue front with a sunburst pediment.
  {
    const f=N(95.5), w=11.8, m=w/2, blue=0x9ec4de, deep=0x6b9cc4, stone=0xd9d6ca;
    mass(f,0,w,46,6.6,{tile:'painted',colour:0xb9c9d2,roofTile:'rust',sheet:0xd9c7b4});
    f.front(0,w,0,6.2,0,'painted',blue,{low:.86});
    const top=[[0,6.2],[w,6.2],[w,6.9],...arc(w-.5,8.6,1.8,-PI/2,-PI,5),[m+3,8.7],[m,10.4],[m-3,8.7],...arc(.5,8.6,1.8,0,-PI/2,5),[0,6.9]];
    f.prism(top,-.4,.03,'painted',blue,stone,{rear:0xb9c9d2});
    f.box(0,w,5.95,6.3,0,.26,'plain',stone,'ftulr'); f.box(m-3.15,m+3.15,8.45,8.7,0,.24,'plain',stone,'ftulr');
    for (const s of [-1,1]) f.bar([m+s*3.2,8.68,.12],[m,10.46,.12],.11,stone);
    for (let i=0;i<9;i++) { const k=PI*(i+.5)/9; f.bar([m+.5*Math.cos(k),8.78+.2*Math.sin(k),.06],[m+1.9*Math.cos(k),8.78+1.35*Math.sin(k)*(1-.25*Math.abs(Math.cos(k))),.06],.035,deep); }
    for (const a of [.35,w-.35]) { f.box(a-.35,a+.35,6.3,7.4,-.3,.24,'plain',stone,'flrbt'); f.ball(a,7.72,0,.28,0xc2c9c8,8,5); }
    // My own mural: a river bend, gums and a rising sun.
    f.outline(arc(m,6.5,1.25,0,PI,12),.05,'plain',0xe9bf62); f.front(m-2.85,m+2.85,6.34,6.75,.055,'plain',0x4e7f99);
    for (const [a,k] of [[m-2.3,1],[m+2.2,.8],[2,.8],[w-2,.9]]) { f.front(a-.08,a+.08,6.4,6.4+1.1*k,.06,'plain',0xe4ded0); f.outline(arc(a,6.4+1.25*k,.55*k,0,2*PI,9).slice(0,-1),.065,'plain',0x5d7f5a); }
    f.text('MUSEUM & ART GALLERY',m,5.35,7.6,.62,.04,{ink:'#f4f1e6',font:'bold',face:serif});
    shopfront(f,.6,4.4,'ww',{head:3.1,trim:0x3f5f86,glow:.4}); shopfront(f,7.4,11.2,'ww',{head:3.1,trim:0x3f5f86,glow:.4}); f.opening('glazed',m,.1,2,3,0,{trim:0x3f5f86,glow:.6});
    // Entry porch.
    for (const s of [-1,1]) f.box(m+s*1.65-.07,m+s*1.65+.07,0,3.3,2.3,2.44,'plain',0x2f55a0,'flrb');
    f.wall.quad(f.at(m-1.9,3.35,2.6),f.at(m+1.9,3.35,2.6),f.at(m+1.9,4.3,0),f.at(m-1.9,4.3,0),tiles.iron,[0,0,1.6,.9],0x48556e); f.under(m-1.9,m+1.9,0,2.6,3.3,'plain',0x55637d,{low:.6,high:.5}); f.box(m-1.9,m+1.9,3.12,3.38,2.5,2.62,'plain',0x2f55a0,'fu');
    block(95.5,107.3,-61.5,-15.2,6.6);
  }

  // 144 to 156. One long awning in front of three quite different parapets.
  {
    const f=N(107.3), white=0xe9eaea, grey=0xb9b7b2, maroon=0x8e4238;
    mass(f,0,7.8,23.4,5.6); f.front(0,7.8,0,5.9,0,'render',white,{low:.8}); f.box(0,7.8,5.75,5.98,-.2,.12,'plain',0xd4d6d4,'ftub'); f.box(0,.5,5.9,6.7,-.3,.16,'plain',white,'flrbt'); f.ball(.25,7,-.06,.26,0xd8dcdc,8,5);
    shopfront(f,.7,7.4,'wdw',{trim:0x3b4657,stall:0xe2e2e0}); f.text('OP SHOP',3.9,4.7,3.4,.6,.03,{ink:'#2a3f7d'});
    const g=N(115.1);
    mass(g,0,11.1,23.4,5.8,{roofTile:'rust'}); g.front(0,11.1,0,3.3,0,'plain',0x5b2a27,under); g.front(0,11.1,3.3,6.3,0,'render',grey);
    g.box(0,11.1,5.05,5.2,0,.1,'plain',0xd3d1cb,'ftu');
    for (const a of [.4,3.4,7.7,10.7]) { g.box(a-.35,a+.35,3.4,7.3,-.35,.16,'render',grey,'flrb'); g.box(a-.45,a+.45,7.3,7.56,-.45,.26,'plain',maroon,'flrbtu'); }
    g.prism([[3.7,6.3],[7.4,6.3],...arc(5.55,6.35,1.8,0,PI,9)],-.3,.02,'render',grey,maroon,{rear:grey}); g.front(4.2,6.9,5.4,6.6,.05,'plain',maroon); for (const a of [1.05,8.45]) g.front(a,a+1.6,5.45,6,.05,'plain',maroon);
    shopfront(g,.4,10.8,'wwdww',{trim:0x5a3a34,stall:0x6e302b}); g.text('FASHION',5.55,2.85,3,.36,.06,{ink:'#efe3cf'});
    const h=N(126.2);
    mass(h,0,19.5,23.4,5.4,{roofTile:'iron'}); h.front(0,19.5,0,3.3,0,'plain',0x6b2f2a,under);
    h.prism([[0,3.3],[19.5,3.3],[19.5,6.4],[18.4,6.4],[18.4,5.5],[9.5,7.6],[.9,7.6],[.9,8],[0,8]],-.3,.02,'render',0xc4c2be,0xa8a6a2,{rear:0xb5b3ae}); h.front(4.6,11.4,5.5,6.8,.05,'plain',maroon); h.text('SPORT & WORKWEAR',8,6.15,5.8,.62,.08,{ink:'#efe6d6'});
    shopfront(h,.4,9.4,'wwdw',{trim:0x4c3a36,stall:0x6e302b}); shopfront(h,10,19.2,'wdww',{trim:0x4c3a36,stall:0x6e302b});
    f.awning(0,7.8,{y:3.1,depth:3,fascia:grey,posts:0xb9bab6,every:7}); g.awning(0,11.1,{y:3.1,depth:3,fascia:grey,posts:0xb9bab6,every:5.4});
    h.awning(0,19.5,{y:3.2,depth:3,fall:.45,thick:.5,colour:0xb4564c,fascia:0x9e9c97,posts:0xb9bab6,every:4.7});
    block(107.3,145.7,-38.6,-15.2,6);
    // Mechanics' Institute: curved brick parapet over a plain flat awning.
    const k=N(145.7), w=9.5;
    mass(k,0,w,23.4,5.2,{tile:'brick',colour:0xf0e2da}); k.front(0,w,0,3.3,0,'brick',0xd8c8c0,under);
    k.prism([[0,3.3],[w,3.3],[w,7.6],[w-.7,7.6],[w-.7,7.25],...arc(w-1.9,7.55,1.2,-.1*PI,-PI*.5,4).map(([a,y])=>[a,y-.05]),...arc(w/2,1.05,6.35,PI*.38,PI*.62,9),...arc(1.9,7.55,1.2,-PI*.5,-PI*.9,4).map(([a,y])=>[a,y-.05]),[.7,7.25],[.7,7.6],[0,7.6]],-.35,.02,'brick',0xffffff,0x9c5a48,{rear:0xc9b7aa});
    k.front(2.2,7.4,5.35,6,.05,'plain',0xe9e7e0); k.front(3.9,5.7,6,6.35,.05,'plain',0xe9e7e0); k.text("MECHANICS' INSTITUTE",4.8,5.68,5,.5,.07,{ink:'#8d8880',size:.8});
    for (const a of [1.3,2.8,4.9]) k.opening('sash',a,1,.95,1.65,0,{trim:0xd8d4ca}); k.opening('glazed',6.7,.1,1,2.6,0,{trim:0xd8d4ca}); k.opening('door',8.5,.1,1,2.6,0,{trim:0xd8d4ca,colour:0xf0eee8});
    k.awning(-.1,w+.1,{y:3.15,depth:3,thick:.4,fascia:0x7b746c,soffit:0xb98f66,rods:0x9c968e,every:3.1});
    shade(107.3,155.4,-15.2,-12.2); block(145.7,155.2,-38.6,-15.2,5.4);
  }

  // Past the vacant block: the land council's shop and the brick office.
  {
    const f=N(170), w=13.2;
    mass(f,0,w,44,4.7,{tile:'painted',colour:0xd9c9a8}); f.front(0,w,0,5.1,0,'painted',0xe3cfa4,{low:.8}); f.box(0,w,4.95,5.2,-.2,.14,'plain',0x7a4a34,'ftub');
    shopfront(f,.5,w-.4,'wwdww',{trim:0x6b3f2c,stall:0xb98a54}); f.awning(0,w,{y:3.05,depth:3,fascia:0x7a4a34,posts:0x6b3f2c,every:4.3});
    f.outline(arc(w/2,4.1,.6,0,2*PI,14).slice(0,-1),.03,'plain',0xe8b93a); f.front(w/2-1.6,w/2-.7,3.75,4.45,.03,'plain',0x8f2d25); f.front(w/2+.7,w/2+1.6,3.75,4.45,.03,'plain',0x2a2523);
    shade(170,183.2,-15.2,-12.2); block(170,183.2,-59.2,-15.2,5);
    const g=N(183.6,-22.6); mass(g,0,11.4,13,3.4,{sides:'rb'}); g.front(0,11.4,0,3.5,0,'painted',0xe0d2b4,{low:.82}); windows(g,.5,10.9,3,{y:1,w:1.6,h:1.3,tile:'slider',random}); block(183.6,195,-35.6,-22.6,3.4);
    const h=N(198,-22); h.front(0,17.4,0,3,0,'tapestry',0xffffff,{high:.75}); h.left(-17.9,0,0,3,0,'tapestry',0xffffff); h.right(-17.9,0,0,3,17.4,'tapestry',0xffffff); h.back(0,17.4,0,3,-17.9,'tapestry',0xffffff);
    windows(h,.6,12,4,{y:.95,w:1.8,h:1.35,tile:'slider',random}); h.opening('glazed',14.6,.1,1.8,2.3,0,{glow:.5}); roof(h,0,17.4,-17.9,0,3,{pitch:.36,tile:'tiles',colour:0x8c5a48,trim:0xe8e2d4,eave:.6});
    block(198,215.4,-39.9,-22,3);
  }

  // ---------- south-west side of Dubbo Street ----------
  // Red brick corner office with a dark band of windows and a hipped roof.
  {
    const w=19.5, f=S(35.3,15.8), black=0x23272a, plinth=0xd9d4ca;
    f.front(0,w,0,4.55,0,'brick',0xffe9dc); f.front(0,w,0,.62,.03,'plain',plinth,{low:.8}); f.box(-.1,w+.1,4.5,4.72,-.3,.14,'plain',black,'ftub');
    f.front(2.4,14.1,3.2,4.5,.05,'plain',black); f.box(2.3,14.2,1.28,1.42,0,.1,'plain',black,'ftu');
    for (let i=0;i<10;i++) f.opening('sash',3.05+i*1.155,1.42,1.02,1.75,.02,{trim:black,colour:0xe2dccf,glow:i%4===1?.6:0});
    f.front(16.1,18.6,.1,3,.02,'plain',0x1b1d1f); f.opening('glazed',17.3,.62,1.5,2.2,.03,{trim:black,glow:.6}); for (let i=0;i<4;i++) f.box(16.3,18.4,0,.62-i*.15,0,.3+i*.28,'plain',0x9b948a,'flrt');
    f.leaf && f.front(14.5,16,.6,3,.09,'lattice',0x2c3033,{leaf:true});
    const l=27.4;
    // Burton Street side, with a louvred window and a cream fence beyond.
    const b=street(15.8,15.8,-PI/2); b.front(0,l,0,4.55,0,'brick',0xf6ded2,{low:.86}); b.front(0,l,0,.62,.03,'plain',plinth,{low:.8}); b.box(0,l,4.5,4.72,-.3,.14,'plain',black,'ftu');
    b.opening('louvre',3.1,1.2,2.6,2.3,0,{trim:black,colour:0x565c60}); windows(b,7,l-1,5,{y:1.3,w:1.5,h:1.5,tile:'slider',trim:black,random});
    f.right(-l,0,0,4.55,w,'brick',0xf6ded2,{low:.86}); f.left(-l,0,0,4.55,0,'brick',0xf6ded2,{low:.8}); f.back(0,w,0,4.55,-l,'brick',0xe9d3c8,{low:.8});
    roof(f,.8,w-.8,-l+.8,-.8,4.4,{pitch:.4,eave:.2,colour:0xb9c6c9,gutter:false});
    f.text('COFFEE HOUSE',17.35,3.72,2.9,.42,.05,{ink:'#e8e2d2',face:serif});
    block(15.8,35.3,15.8,43.2,4.6);
    // Low wall and black lattice between here and the community room.
    const y=S(40.2,15.4); y.box(0,4.9,0,.62,-.2,0,'render',0xe9e6df,'ft'); y.front(0,4.9,.62,2.6,-.1,'lattice',0x24272a,{leaf:true}); block(35.3,40.2,15.2,15.7,2.4);
  }

  // Community room: dark brick, set back behind the paving, with a black portal.
  {
    const f=S(54.5,19.6), w=14.2;
    mass(f,0,w,40.4,5.6,{tile:'tapestry',colour:0xb8a4a0}); f.front(0,w,0,5.7,0,'tapestry',0xc3aea8,{low:.84}); f.box(0,w,5.6,5.8,-.2,.08,'plain',0xc9cac8,'ftub');
    f.box(5.2,12.2,0,4.1,0,1.5,'plain',0x202426,'lrtu'); for (const [a,b,c,d] of [[5.2,5.65,0,4.1],[11.75,12.2,0,4.1],[5.65,11.75,3.6,4.1]]) f.front(a,b,c,d,1.5,'plain',0x202426);
    for (let i=0;i<4;i++) f.opening(i===1||i===2?'glazed':'shop',6.45+i*1.5,.35,1.42,3.1,.05,{glow:.9,colour:0xe6eaec}); for (let i=0;i<2;i++) f.box(5.6,11.8,0,.34-i*.17,1.4,2.1+i*.45,'plain',0x7d8284,'flrt');
    f.text('COMMUNITY ROOM',8.7,3.86,5,.34,1.53,{ink:'#f2f2ee'});
    floor([[40.3,9.9],[54.5,9.9],[54.5,19.6],[40.3,19.6]],.023,'slab',0xb3b6b7);
    block(40.3,54.5,19.6,60,5.6);
  }

  // Council chambers, 1957: a long band of upstairs glass and a flat roof,
  // since repainted white with a coloured end wall.
  {
    const f=S(74.6), w=20.1, white=0xf0f1f0, d=45;
    mass(f,0,w,d,7.4,{tile:'render',colour:0xe6e8e8,sides:'lb',dock:11.5}); f.front(0,w,0,3.35,0,'render',white,{low:.84,high:.78}); f.front(0,w,3.35,7.4,0,'render',white);
    f.box(-.5,w+.5,7.4,7.78,-d,.95,'plain',0x6e757a,'flrtu'); f.top(-.5,w+.5,-d,.95,7.79,'concrete',0xbcc0c0);
    f.front(3.6,w-.6,3.6,4.75,.04,'batten',0xf4f5f4); f.box(3.5,w-.5,4.75,4.85,0,.1,'plain',white,'ftu');
    for (let i=0;i<9;i++) f.opening('blinds',4.55+i*1.68,4.9,1.6,2.2,.03,{glow:i%3===0?.8:0});
    f.front(.3,2.9,3.7,7.3,.04,'stone',0xb9b2a0); f.outline([[1.1,5.3],[1.6,4.9],[2.1,5.3],[2.1,6.1],[1.1,6.1]],.07,'plain',0x3c6b9a);
    for (const [a0,n] of [[1.4,3],[9,3],[14.9,3]]) for (let i=0;i<n;i++) i===2&&a0===1.4?f.opening('glazed',a0+i*1.75+.8,.62,1.6,2.35,0,{glow:.8}):f.opening('blinds',a0+i*1.75+.8,1.1,1.65,1.9,0,{glow:.7,colour:0xaab4b8});
    // Dark steel awning on broad columns.
    f.box(.6,16.6,3.45,3.72,0,2.6,'plain',0x23272b,'flrt'); f.under(.6,16.6,0,2.6,3.45,'plain',0xe8eaea,{low:.75,high:.62}); for (const a of [2.6,8.4,14.6]) f.box(a-.17,a+.17,0,3.45,2,2.34,'plain',0x23272b,'flrb');
    // Ramp rail and rendered planters with clipped hedges.
    f.front(6.4,w,.3,1.3,1.5,'rail',0x24282b,{leaf:true});
    for (const [a0,a1] of [[.4,5.4],[6.6,11.6],[13.4,19.2]]) { f.box(a0,a1,0,.7,2.7,3.7,'render',white,'flrb'); f.box(a0+.1,a1-.1,.6,1.18,2.8,3.6,'hedge',0x6f8a4a,'flrtb'); }
    f.text('WARREN SHIRE COUNCIL',12.2,4.4,7.4,.54,.07,{ink:'#4c5458',face:serif});
    // The painted end wall faces the community room.
    const paint=[[0,1.7,0,3.1,0xe8863a],[1.7,3.4,0,3,0xeef0ef],[0,3.4,3.1,3.9,0x7d5c9c],[0,3.4,3.9,4.35,0x596065],[0,3.4,4.35,5,0xf0f1ee],[0,1.8,5,6.1,0x6aa84c],[1.8,3.4,4.6,5.7,0x7d5c9c],[.7,2.2,5.7,7.4,0x4a86c5],[0,.7,6.1,7.4,0x7d5c9c],[2.2,3.4,5.7,7.4,0x74b04e],[3.4,3.9,2.2,6.4,0xe8863a],[3.9,5.6,3,6.2,0xf0f1ee],[3.4,5.6,6.4,7.4,0x596065],[3.9,5.6,0,3,0x4a86c5]];
    for (const [t0,t1,y0,y1,c] of paint) f.right(-t1,-t0,y0,y1,w+.02+t0*.001,'render',c); f.right(-d,-5.6,0,7.4,w,'render',0xe6e8e8,{low:.84});
    floor([[54.5,9.9],[74.6,9.9],[74.6,14.3],[54.5,14.3]],.023,'slab',0xb3b6b7);
    block(54.5,74.6,14.3,59.3,7.4);
  }

  // Bakery and the white cafe with fins, then the Royal.
  {
    const f=S(87), w=12.4, taupe=0xaaa196;
    mass(f,0,w,23.8,5.2,{tile:'painted',colour:taupe}); f.front(0,w,0,3.2,0,'render',0x6b5d52,under); f.front(0,w,3.2,5.5,0,'render',taupe); f.box(0,w,5.4,5.62,-.2,.12,'plain',0x8c8378,'ftub');
    for (const a of [.35,6.2,w-.35]) { f.box(a-.35,a+.35,3.2,6.3,-.3,.14,'render',taupe,'flrb'); f.box(a-.45,a+.45,6.3,6.5,-.4,.24,'plain',0x8c8378,'flrbtu'); }
    shopfront(f,.5,6,'wdw',{trim:0x4a3b32,stall:0x5a4a40}); shopfront(f,6.6,w-.4,'wwd',{trim:0x4a3b32,stall:0x5a4a40}); f.awning(0,w,{y:3.05,depth:3,fascia:0x5d5148,every:5.8,rods:STEEL});
    f.text('BAKERY',3.4,3.26,2.7,.36,3.03,{ink:'#5a3a20',board:'#dba45c'}); f.text('PIES   CAKES   COFFEE',9.2,3.26,4.6,.34,3.03,{ink:'#efe3cf',board:'#5d5148'});
    const g=S(97.7), v=10.7;
    mass(g,0,v,50,6.8,{tile:'painted',colour:0xe6e7e6}); g.front(0,v,0,3.2,0,'plain',0x3a434a,under); g.front(0,v,3.2,7,0,'render',0xf3f4f3); g.box(0,v,6.9,7.12,-.2,.1,'plain',0xe2e4e4,'ftub');
    for (let i=0;i<4;i++) g.box(3.9+i*.62,4.2+i*.62,3.4,8.1,0,.45,'plain',0xf6f7f6,'flrt'); g.box(6.5,7.4,3.5,7.6,0,.25,'plain',INK,'flrt'); g.text('C\nA\nF\nE',6.95,5.6,.7,3.4,.28,{ink:'#f4f2ea',size:.8,px:120});
    shopfront(g,.4,v-.4,'wwdw',{trim:0x2b3d52,stall:0x2f4a64}); g.awning(0,v,{y:3.15,depth:3,thick:.5,fascia:0x23465c,rods:0xf0f0ee,every:5}); g.text('HOUSE & GARDEN',5.3,3.42,5.6,.42,3.03,{ink:'#efe9d8',board:'#23465c',face:serif});
    shade(74.6,97.7,11.3,14.3); block(74.6,87,14.3,38.1,5.4); block(87,97.7,14.3,64.5,6.8);
  }

  // The Royal: blue painted brick, a low gable between two round knobs, and
  // white stays holding up the awning in pairs.
  {
    const f=S(135), w=37.3, split=26.2, blue=0x8ea6cb, trim=0x6b86b3, deep=0x465c8c;
    mass(f,0,w,20,8,{tile:'painted',colour:blue});
    f.front(0,split,0,3.35,0,'painted',0xa3b6d4,under); f.front(0,split,0,1.3,.02,'painted',deep,{low:.75,high:.72}); f.front(split,w,0,3.35,-.05,'render',0x9db0cf,under); f.front(split,w,0,1.2,-.03,'render',deep,{low:.75,high:.72});
    const top=[[0,3.35],[split,3.35],[split,9.6],[split-2,9.6],[split-2,9]];
    const knob=a=>arc(a,8.95,.95,.02*PI,.98*PI,8);
    top.push([18.6,8.75],...knob(17.7).map(([a,y])=>[a,y]),[16.7,8.7],[10.4,9.9],[4.9,8.75],...knob(4).map(([a,y])=>[a,y-.05]),[3,8.7],[1.5,8.7],[1.5,9.25],[0,9.25]);
    f.prism(top,-.4,0,'painted',blue,trim,{rear:0x7f96ba});
    f.prism([[split,3.35],[w,3.35],[w,9.3],[split,8.7]],-.4,-.05,'render',0x90a8cd,trim,{rear:0x7f96ba}); f.box(split,w,6.75,6.9,-.05,.1,'plain',trim,'ftu');
    for (const [a,k] of [[1.5,1],[4.4,1],[7.4,0],[10.5,0],[14.1,0],[17.3,1],[21.1,2],[24.6,3]]) {
      const tall=k===3, small=k===2; f.arched('sash',a,small?5.3:4.55,small?.95:1.05,small?1.5:tall?2.55:2.2,0,{trim:trim,rise:.18,glow:random()<.35?.6:0,colour:0xe9eef4});
      f.front(a-.5,a+.5,3.75,small?4.6:4.45,.03,'plain',deep); if (k===1) f.box(a-.32,a+.32,4.6,4.98,0,.36,'plain',0xe8e6df,'flrtu');
    }
    windows(f,split+.6,w-.6,3,{y:4.7,w:1.3,h:1.6,t:-.05,trim:0xe8e6ee,random});
    f.text('ROYAL HOTEL',12.3,7.75,6.9,1.2,.05,{ink:'#232a66',board:'#eceaee',size:.86});
    f.awning(0,w,{y:3.2,depth:3.05,thick:.26,colour:0xc4c9ca,fascia:0xa9a298,soffit:0xc6bba8,every:99});
    // Stays, in pairs from a bracket.
    for (const a of [2.9,6.3,9.5,12.6,15.9,19.2,25.4,31,36.4]) { const y=a>25?7.1:6.6; f.box(a-.08,a+.08,y-.1,y+.15,0,.14,'plain',0xb4603c,'flrt'); for (const s of [-1,1]) if (a+s*1.15>0 && a+s*1.15<w) f.bar([a,y,.1],[a+s*1.15,3.45,2.85],.035,0xf4f4f2); }
    shopfront(f,.4,9.6,'wwdww',{trim:0x7d8fb0,stall:deep,sill:.75}); f.opening('door',11.4,.1,1.9,2.5,0,{trim:0xd9d2e2,colour:0xe6dcec});
    for (const a of [14.1,15.7]) f.opening('plain',a,.95,.85,1.95,0,{trim:0xd9cfae,colour:0x33302c}); f.opening('slider',19,1.05,2.1,1.75,0,{trim:0xe6dcec,glow:1}); f.opening('glazed',22.6,.08,1.6,3.02,0,{trim:0xe6dcec,glow:1}); f.front(20.5,21.5,.5,1.6,.05,'plain',0x2b3336); f.front(23.7,24.7,.5,1.6,.05,'plain',0x2b3336);
    shopfront(f,split+.5,w-.4,'wwdw',{t:-.04,trim:0xe0dcea,stall:deep,sill:.8,glow:1});
    for (const a of [13.2,21.6]) { f.box(a-1.4,a+1.4,2.62,3,1.5,1.62,'plain',0x1f2a6b,'flrbtu'); f.text('ROYAL HOTEL',a,2.81,2.6,.32,1.64,{ink:'#f2f0ea',board:'#1f2a6b'}); }
    shade(97.7,135,11.25,14.3); block(97.7,135,14.3,34.3,8);
    mass(S(125,34.3),0,12,16,4.4,{tile:'painted',colour:0x9fb2cf}); block(113,125,34.3,50.3,4.4);
  }

  // Small blue shop beside the lane, then the 1970s bank.
  {
    const s=S(149), w=4.8; mass(s,0,w,24,4.9,{tile:'painted',colour:0x9aa9c2}); s.front(0,w,0,3,0,'plain',0x3d5a8a,under); s.front(0,w,3,5,0,'ribbed',0xb9c4d6); shopfront(s,.3,w-.3,'wd',{trim:0x3d5a8a}); s.box(0,w,4.9,5.05,-.15,.1,'plain',0x3d5a8a,'ftub'); block(144.2,149,14.3,38.3,5);
    const f=S(158.7), v=9.7, tan=0xc9b28e;
    mass(f,0,v,34.5,4.6,{tile:'tapestry',colour:0xffe6d8}); f.front(0,v,0,4.6,-2,'plain',0x2f2a26,{low:.8,high:.5}); f.opening('glazed',7.4,.1,2,2.6,-2,{glow:.8}); f.opening('shop',4.9,.6,2,2,-2,{trim:0x55504a,glow:.8});
    // Curved screen wall in pale block, and the deep canopy above it.
    const wall=arc(1.6,-1.5,2.3,PI*.52,0,7); wall.slice(1).forEach(([a,t],i)=>{ const [p,q]=wall[i]; f.wall.quad(f.at(p,0,q),f.at(a,0,t),f.at(a,3.4,t),f.at(p,3.4,q),tiles.block,[i*.45,0,i*.45+.45,2.1],tan,{high:.7}); });
    f.box(-.02,1.55,0,3.4,-2,.8,'block',tan,'fl'); f.box(-.1,v,3.4,4.35,-2,2.9,'plain',0xe9eaea,'flrt'); f.under(-.1,v,-2,2.9,3.4,'batten',0xb8935c,{low:.55,high:.8}); f.box(.6,v-.4,4.35,7.3,-7,-.6,'ribbed',0xd9e0e8,'flrbt');
    f.text('BANK',4.9,6,3.4,1.1,-.56,{ink:'#8b8f94'}); f.box(3,3.1,2.72,3.12,.8,2.6,'plain',INK,'flrtu'); f.text('ATM',.8,2.1,.7,.36,.83,{ink:'#f0b62c',board:'#24282b'}); f.front(.35,1.25,.7,1.75,.84,'plain',0x33383b);
    shade(149,158.8,11.4,14.3); block(149,158.7,14.3,48.8,4.6);
    // Garden next door behind a low fence.
    const g=S(181.5,14.6); g.front(7,22.5,0,1.05,0,'wire',0xd9d6cc,{leaf:true}); block(159,174.5,14.5,14.7,1);
    const h=S(174.6,24.9); h.front(0,12.6,0,2.9,0,'board',0xe3dcc8,{high:.7}); h.left(-15.3,0,0,2.9,0,'board',0xe3dcc8); h.right(-15.3,0,0,2.9,12.6,'board',0xe3dcc8); h.back(0,12.6,0,2.9,-15.3,'board',0xd3ccb8); windows(h,.5,12,4,{y:.95,w:1.2,h:1.4,trim:0x4d6b58,random}); roof(h,0,12.6,-15.3,0,2.9,{pitch:.48,colour:0xc4c4bc,trim:0x4d6b58}); h.awning(0,12.6,{y:2.4,depth:2,fall:.25,thick:.1,fascia:0x4d6b58,posts:WHITE,every:3.1,post:.12}); block(162,174.6,24.9,40.2,2.9);
  }

  // Rural store, mower shop and the old Federal Theatre at Hale Street.
  {
    const f=S(193.4,18.2), w=11; mass(f,0,w,37.5,5.2,{tile:'ribbed',colour:0xd9ddd6}); f.front(0,w,0,3.2,0,'painted',0xe3e4dc,{low:.8}); f.prism([[0,3.2],[w,3.2],[w,5.4],[7.6,5.4],[7.6,6.3],[3.4,6.3],[3.4,5.4],[0,5.4]],-.3,.02,'ribbed',0x3f6d4c,0x2f5539,{rear:0x9aa59a}); shopfront(f,.4,w-.4,'wdwr',{trim:0x2f5539}); f.text('RURAL SUPPLIES',5.5,4.85,7.6,.9,.05,{ink:'#f0ecdc'}); f.awning(2.4,8.6,{y:2.95,depth:2.4,fascia:0x2f5539,posts:STEEL,every:6}); block(182.4,193.4,18.2,55.7,5.4);
    const g=S(206.8), v=11.6, pale=0xe2e4e2;
    mass(g,0,v,41,5.6,{tile:'painted',colour:pale}); g.front(0,v,0,3.4,0,'painted',0xd4d7d6,under); g.front(0,v,3.4,6,0,'render',pale);
    for (const a of [.4,3.4,8.2,v-.4]) { g.box(a-.3,a+.3,3.6,a===3.4||a===8.2?7.6:6.7,-.3,.16,'render',0xc4c8c8,'flrbt'); } g.prism([[3.7,6],[7.9,6],[7.9,6.6],[7.2,6.6],[7,7.1],[4.6,7.1],[4.4,6.6],[3.7,6.6]],-.25,.02,'render',pale,0xc4c8c8,{rear:pale});
    g.awning(0,v,{y:3.25,depth:3,thick:.2,fascia:0xaab0b8,soffit:0xc9a58e,every:99}); g.box(0,v,3.4,4.35,2.85,3.02,'plain',0xb4bac4,'flrtb'); g.front(0,v,3.4,3.52,3.03,'plain',INK); g.text('MOWERS & PUMPS',5.8,3.98,6.2,.62,3.05,{ink:'#1d2226',board:'#b4bac4',font:'italic bold'}); for (let i=0;i<3;i++) g.front(1-.05*i,2.3-.05*i,3.72+i*.18,3.82+i*.18,3.04,'plain',0xd99a86);
    shopfront(g,.5,v-.4,'wwdww',{trim:0x8f9496,stall:pale,sill:.45,head:2.75}); g.front(.9,3.3,2.8,3.2,.05,'plain',0xe0622a); g.text('CHAINSAWS',2.1,3,2.2,.32,.07,{ink:'#ffffff'});
    const h=S(217.4), x=10.6, navy=0x233f6c, m=x/2;
    mass(h,0,x,41,5.4,{tile:'painted',colour:0xe9ebea}); h.front(0,x,0,3.4,0,'painted',0xe6e8e8,under);
    const G=[[0,3.4],[x,3.4],[x,6],[m+2.6,7.65],[m,8.75],[m-2.6,7.65],[0,6]]; h.prism(G,-.4,.02,'painted',0xf0f2f1,navy,{rear:0xdcdedd});
    for (const [p,q] of [[[0,5.85],[m-2.6,7.5]],[[m-2.6,7.5],[m,8.6]],[[m,8.6],[m+2.6,7.5]],[[m+2.6,7.5],[x,5.85]]]) { h.wall.quad(h.at(p[0],p[1]-.2,.06),h.at(q[0],q[1]-.2,.06),h.at(q[0],q[1]+.2,.06),h.at(p[0],p[1]+.2,.06),tiles.plain,[0,0,1,.1],navy); }
    h.text('FEDERAL THEATRE',m,6.35,6.6,.68,.06,{ink:'#6f9a35',size:.9}); h.text('1935',m,7.12,1.1,.42,.06,{ink:'#6f9a35',size:.95}); h.outline([...arc(m,7.05,.95,0,PI,9),...arc(m,7.05,.8,PI,0,9)],.06,'plain',navy); h.front(m-.6,m+1.1,4.1,5.7,.04,'plain',0xdfe2e2);
    h.awning(0,x,{y:3.2,depth:3,thick:.42,fall:.1,colour:0xc4c9ca,fascia:navy,every:99}); shopfront(h,.5,x-.5,'wdw',{trim:0x24417c,stall:0xe6e8e8,sill:.8,head:2.55}); h.text('PUMPS & IRRIGATION',m,2.95,4.6,.36,.05,{ink:'#26304a',board:'#eceeee'}); for (const a of [1.9,x-1.9]) h.front(a-1.5,a+1.5,2.75,3.15,.05,'plain',0x7f9a2e);
    shade(195.2,217.4,11.3,14.3); block(195.2,217.4,14.3,55.3,6);
  }

  // Beyond Hale Street: the vehicle dealer's white showroom and workshop.
  {
    const f=S(266.4,15.2), w=20; mass(f,0,w,43.5,5.2,{tile:'ribbed',colour:0xe9eceb,sheet:0xdde0df}); f.front(0,w,0,5.4,0,'plain',0xeef0ef,{low:.9}); f.front(0,w,4.3,5.5,.05,'plain',0xb3231f); f.box(0,w,5.4,5.55,-.2,.1,'plain',0xdadcdb,'ftub'); shopfront(f,.4,13.4,'wwdww',{sill:.3,head:3.7,trim:0xc9cccb,glow:1}); f.opening('roller',16.8,.02,4.4,3.7,0,{trim:0xb9bcbb,colour:0xe6e6e2}); f.text('WARREN MOTORS',6.9,4.9,8.4,.86,.08,{ink:'#ffffff'}); block(246.4,266.4,15.2,58.7,5.4);
    const g=S(286,23); g.front(0,19.6,0,4.6,0,'ribbed',0xe4e7e6,{low:.85}); g.left(-18,0,0,4.6,0,'ribbed',0xe4e7e6); g.back(0,19.6,0,4.6,-18,'ribbed',0xd9dcdb); for (const a of [3.8,9.8,15.8]) g.opening('roller',a,.02,4.4,3.6,0,{trim:0xb9bcbb,colour:a>9&&a<10?0x2b2e30:0xdfe1df}); roof(g,0,19.6,-18,0,4.6,{kind:'gable',pitch:.16,colour:0xdde0df,trim:0xc9cccb,gable:'ribbed',infill:0xe4e7e6,eave:.3}); block(266.4,286,23,41,4.6);
    floor([[266.4,9.8],[286,9.8],[286,23],[266.4,23]],.0225,'concrete',0xc9c2b6);
  }

  // Court house, police station, the historical society and the dentist.
  {
    const back=-1.3, f=N(248,-15.7+back), w=27.4, stone=0xe6d6b4, plot=(a,b,c,d,h)=>block(a,b,c+back,d+back,h);
    // Rendered court house with a tall central block and lower wings.
    f.front(0,w,0,3.9,0,'brick',0xffe9dc,{high:.72}); f.left(-8.7,0,0,3.9,0,'brick',0xf6e0d4); f.right(-7.4,0,0,3.9,w,'brick',0xf6e0d4); f.back(0,w,0,3.9,-8.7,'brick',0xe9d3c8); f.front(0,w,0,.45,.03,'plain',stone,{low:.8}); f.box(0,w,3.72,3.95,0,.1,'plain',stone,'ftu');
    roof(f,0,8.8,-8.7,0,3.9,{pitch:.52,colour:0xb9bfbd,trim:stone}); roof(f,18.6,w,-8.7,0,3.9,{pitch:.52,colour:0xb9bfbd,trim:stone});
    for (const a of [2.3,5.4,w-5.4,w-2.3]) f.arched('sash',a,1,1.1,2.2,0,{trim:stone,sill:stone,colour:0xf2efe6});
    f.front(8.8,18.6,0,6.1,.35,'brick',0xffeee4,{high:.75}); f.left(-19,.35,0,6.1,8.8,'brick',0xf3ddd0); f.right(-19,.35,0,6.1,18.6,'brick',0xf3ddd0); f.back(8.8,18.6,0,6.1,-19,'brick',0xe9d3c8); roof(f,8.8,18.6,-19,.35,6.1,{pitch:.6,along:false,kind:'gable',colour:0xb9bfbd,trim:stone,gable:'brick',infill:0xffeee4,eave:.4});
    for (const a of [11,13.7,16.4]) f.arched('sash',a,3.55,1.1,2.1,.35,{trim:stone,sill:stone,colour:0xf2efe6});
    // Arcaded porch.
    f.box(9.6,17.8,0,3.1,.35,2.6,'render',stone,'flrt'); for (const a of [11,13.7,16.4]) f.arched('plain',a,.1,1.7,2.5,2.6,{colour:0x3a2f28}); f.box(9.4,18,3.05,3.3,.3,2.75,'plain',0xf0e6cc,'flrtu'); f.text('COURT HOUSE',13.7,2.84,4,.32,2.63,{ink:'#5b4636',face:serif});
    plot(248,275.4,-24.4,-15.7,4); plot(256.8,266.6,-34.7,-15.3,6); plot(248,266.1,-44.2,-34.7,3.4); const r=N(248,-34.7+back); mass(r,0,18.1,9.5,3.6,{tile:'brick',colour:0xf3ddd0}); r.front(0,18.1,0,3.6,0,'brick',0xf3ddd0);
    const p=N(270.4,-26.8+back), q=10.3; p.front(0,q,0,3.1,0,'tapestry',0xffe9dc,{high:.72}); p.left(-20.5,0,0,3.1,0,'tapestry',0xffe9dc); p.right(-20.5,0,0,3.1,q,'tapestry',0xffe9dc); p.back(0,q,0,3.1,-20.5,'tapestry',0xffe9dc); roof(p,0,q,-20.5,0,3.1,{pitch:.36,colour:0x5d6a78,trim:0xe9e9e6,eave:.7}); windows(p,.4,6.2,2,{y:1,w:1.8,h:1.3,tile:'slider',random}); p.opening('glazed',8.2,.1,1.7,2.3,0,{glow:1}); p.box(6.4,q,2.5,2.95,0,2.2,'plain',0x20366e,'flrtu'); p.text('POLICE',8.3,2.73,2.4,.4,2.23,{ink:'#ffffff',board:'#20366e'}); for (const a of [6.6,q-.2]) p.box(a-.06,a+.06,0,2.5,2,2.12,'plain',0xe9e9e6,'flr'); plot(270.4,280.7,-47.3,-26.8,3.1);
    // Historical society: arched windows, a white frieze and a gablet roof.
    const h=N(290.5,-13.6+back), v=9.4; h.front(0,v,0,4.2,0,'brick',0xffe2d2,{high:.78}); h.left(-13,0,0,4.2,0,'brick',0xf6d9c9); h.right(-13,0,0,4.2,v,'brick',0xf6d9c9); h.back(0,v,0,4.2,-13,'brick',0xe9cfc2); h.front(1.7,7.7,3.35,3.8,.03,'plain',0xe9e2d6); h.box(1.6,7.8,1.02,1.18,0,.1,'plain',0xe9e2d6,'ftu'); for (const a of [2.9,4.7,6.5]) { h.arched('sash',a,1.18,1,1.95,0,{trim:0xf0eae0}); h.outline([[a-.13,3.02],[a+.13,3.02],[a+.2,3.36],[a-.2,3.36]],.05,'plain',0xf0eae0); }
    roof(h,0,v,-13,0,4.2,{pitch:.5,colour:0xcfcfca,trim:0xd6cfc2,eave:.5}); for (const [a,t] of [[1.6,-4],[1.6,-9]]) { h.box(a-.35,a+.35,4.4,7.2,t-.35,t+.35,'block',0xcdb48c,'flrb'); h.box(a-.45,a+.45,7.2,7.4,t-.45,t+.45,'plain',0xbfa680,'flrbtu'); } for (const t of [-5.4,-7,-8.6]) h.drum(v/2,t,6.4,7.4,.13,.13,6,'plain',0xb4b8b6);
    h.box(v+1,v+1.08,0,2.8,.7,.78,'plain',0x1f6b45,'flrb'); h.box(v+2.2,v+2.28,0,2.8,.7,.78,'plain',0x1f6b45,'flrb'); h.outline([[v+1,1.9],[v+2.28,1.9],...arc(v+1.64,2.8,.64,0,PI,8)],.8,'plain',0x1f6b45); h.text('HISTORICAL\nSOCIETY',v+1.64,2.45,1.1,.6,.82,{ink:'#f0f0e6'}); plot(290.5,299.9,-26.6,-13.6,4.2);
    const d=N(304.2,-13.8+back), z=26.2; d.front(0,z,0,2.9,0,'tapestry',0xffe4d2,{high:.72}); d.left(-13.6,0,0,2.9,0,'tapestry',0xf6d9c9); d.right(-13.6,0,0,2.9,z,'tapestry',0xf6d9c9); d.back(0,z,0,2.9,-13.6,'tapestry',0xe9cfc2); roof(d,0,z,-13.6,0,2.9,{pitch:.36,tile:'tiles',colour:0x9a5f4b,trim:0xe9e4d8,eave:.7}); windows(d,.8,18,5,{y:.95,w:2,h:1.35,tile:'slider',random}); d.opening('glazed',20.4,.1,1.8,2.2,0,{glow:.4}); d.text('DENTIST',23.6,2.05,2.6,.44,.05,{ink:'#f4f0e4'}); plot(304.2,330.4,-27.4,-13.8,2.9);
  }

  // ---------- west of the roundabout ----------
  // Pharmacy and grocer, facing both the street and their car park.
  {
    const f=N(-54.8,-15.3), w=19.5; mass(f,0,w,44,5.2,{tile:'painted',colour:0xe6e2d6}); f.front(0,w,0,3.2,0,'painted',0xe9e5da,under); f.front(0,w,3.2,5.6,0,'ribbed',0xe9ebe6); f.box(0,w,5.5,5.66,-.2,.1,'plain',0xc9cdc9,'ftub'); shopfront(f,.5,w-.5,'wwwdww',{trim:0x5b6a62,stall:0xc9c4b6}); f.awning(0,w,{y:3.05,depth:2.7,thick:.5,fascia:0x2f7a4d,posts:STEEL,every:6.4}); f.text('PHARMACY',9.7,4.4,7,.95,.05,{ink:'#2f7a4d',size:.86}); f.text('CHEMIST  •  PHOTOS  •  GIFTS',9.7,3.31,8,.38,2.73,{ink:'#f2f2ea',board:'#2f7a4d'}); shade(-54.8,-35.3,-15.3,-12.6);
    const e=street(-35.4,-15.3,PI/2); e.front(0,31,0,5.2,0,'painted',0xe6e2d6,{low:.82}); e.front(10,31,3.4,5.3,.05,'ribbed',0xb3231f); e.text('GROCER',20.5,4.35,6.6,1,.08,{ink:'#ffffff'}); shopfront(e,11,30,'wwwdwww',{trim:0x8f9496,stall:0xd8d4c8}); e.awning(10,31,{y:2.95,depth:2.4,fascia:0xe9ebe6,posts:STEEL,every:5}); e.text('PHARMACY',5,3.6,4.6,.6,.03,{ink:'#2f7a4d'}); block(-54.8,-35.4,-59,-15.3,5.2); block(-35.4,-29.4,-59,-47.8,5.2); const k=N(-35.4,-47.8); k.front(0,6,0,4.6,0,'painted',0xe0dccf); k.right(-11,0,0,4.6,6,'painted',0xe0dccf); k.top(0,6,-11,0,4.6,'iron',0xb4b8b6);
    // New toilet block: grey block, timber screens and a skillion roof.
    const t=N(-62.7,-12.4), x=6.3; t.front(0,x,0,2.8,0,'block',0xa9adae,{high:.8}); t.left(-6.6,0,0,3.1,0,'block',0xa9adae); t.right(-6.6,0,0,3.1,x,'block',0xa9adae); t.front(.5,2.7,0,2.4,.12,'deck',0xb4804e); t.front(3.6,5.8,0,2.4,.12,'deck',0xb4804e); t.wall.quad(t.at(-.4,2.85,.9),t.at(x+.4,2.85,.9),t.at(x+.4,3.5,-7),t.at(-.4,3.5,-7),tiles.iron,[0,0,3,2.4],0x5d6468); t.box(-.4,x+.4,2.68,2.86,.8,.9,'plain',0x4a5054,'fu'); t.text('TOILETS',x/2,2.62,1.8,.3,.14,{ink:'#f4f4f0'}); block(-62.7,-56.4,-19,-12.4,2.9);
    // Supermarket under one long awning.
    const g=N(-101.7,-15.4), l=25.8; mass(g,0,l,49,6,{tile:'ribbed',colour:0xdedfd8}); g.front(0,l,0,3.3,0,'painted',0xe9e8e0,under); g.front(0,l,3.3,6.4,0,'ribbed',0xeceee8); g.box(0,l,6.3,6.46,-.2,.1,'plain',0xb3231f,'ftub'); g.front(5.4,20.4,4,6,.05,'plain',0xb3231f); g.text('SUPERMARKET',12.9,5,13,1.5,.08,{ink:'#ffffff'}); shopfront(g,.5,l-.5,'wwwddwww',{trim:0x7e8486,stall:0xb3231f,sill:.7});
    const n=N(-75.7,-15.4), o=13; mass(n,0,o,20.6,4.8,{tile:'painted',colour:0xdcd6c6}); n.front(0,o,0,3.3,0,'painted',0xd9cdb4,under); n.front(0,o,3.3,5.1,0,'render',0xd9cdb4); n.box(0,o,5,5.2,-.2,.12,'plain',0x8d5a44,'ftub'); shopfront(n,.4,o-.4,'wdwwd',{trim:0x6e4a3a,stall:0x9a6a52}); n.text('BUTCHER',3.6,4.3,3.8,.6,.03,{ink:'#8b2a22'}); n.text('COTTON AGRONOMY',9.4,4.3,5.2,.5,.03,{ink:'#3d5a3a'});
    g.awning(0,38.9,{y:3.15,depth:3.4,thick:.45,fascia:0xe9ebe6,posts:STEEL,every:6.4}); shade(-101.7,-62.8,-15.4,-12); block(-101.7,-75.7,-64.4,-15.4,6); block(-75.7,-62.7,-36,-15.4,5);
    const s=N(-112.4,-20.6); mass(s,0,8.6,24.6,3.8,{tile:'brick',colour:0xf6e0d4}); s.front(0,8.6,0,3.9,0,'brick',0xffe9dc,{low:.86}); shopfront(s,.4,8.2,'wdw',{trim:0x57646a}); s.awning(0,8.6,{y:2.8,depth:2,fall:.2,thick:.12,fascia:0x57646a,posts:WHITE,every:4}); block(-112.4,-103.8,-45.2,-20.6,3.8);
  }
  // Shops and offices on to Readford Street.
  {
    const f=N(-150.6,-15.6); mass(f,0,16.6,14,4.4,{tile:'painted',colour:0xd9cbb0}); f.front(0,16.6,0,4.7,0,'painted',0xe3d6bb,{low:.8}); f.box(0,16.6,4.6,4.76,-.2,.12,'plain',0x4a5c70,'ftub'); shopfront(f,.4,16.2,'wdwwdw',{trim:0x4a5c70}); f.awning(0,16.6,{y:2.95,depth:2.6,fascia:0x4a5c70,posts:STEEL,every:5.4}); f.text('PLUMBING & GAS',4.4,3.95,5.4,.56,.03,{ink:'#39506b'}); f.text('NEWSPAPER',12.6,3.95,4.4,.56,.03,{ink:'#7a2f28'}); shade(-150.6,-134,-15.6,-13); block(-150.6,-134,-29.6,-15.6,4.6);
    const house=(u,v,w,d,tile,wall,sheet,trim,kind='hip')=>{ const h=N(u,v); h.front(0,w,0,2.95,0,tile,wall,{high:.68}); h.left(-d,0,0,2.95,0,tile,wall); h.right(-d,0,0,2.95,w,tile,wall); h.back(0,w,0,2.95,-d,tile,wall); windows(h,.4,w-.4,3,{y:.9,w:1.3,h:1.5,trim,sill:trim,random}); roof(h,0,w,-d,0,2.95,{pitch:.5,colour:sheet,trim,kind}); h.awning(0,w,{y:2.4,depth:2.2,fall:.28,thick:.12,fascia:trim,posts:WHITE,every:3.2,post:.12,colour:sheet}); block(u,u+w,v-d,v,2.95); };
    house(-165.4,-22.6,12.6,15.6,'board',0xe6e2d2,0xc4c6be,0x3f5f4c); house(-188.2,-19,11.6,19,'fibro',0xd9d2c0,0xb97b62,0xe9e4d8); house(-211,-23.6,16.6,17,'tapestry',0xffe9dc,0x6f4a3e,0xe9e4d8);
  }
  // South-west side: accountants in plum brick under a ribbed fascia.
  {
    const f=S(-13.8,16.4), w=22.2; mass(f,0,w,15.4,3.5,{tile:'tapestry',colour:0xffffff,lift:.1}); f.front(0,w,0,3.4,0,'tapestry',0xffffff,{high:.8}); f.box(-.7,w+.7,3.3,4.25,-15.9,.8,'ribbed',0xdccbb8,'flrbt'); f.under(-.7,w+.7,-15.9,.8,3.3,'plain',0xb8a894,{low:.55,high:.7});
    const b=street(-13.8,16.4,PI/2); b.front(-15.4,0,0,3.4,0,'tapestry',0xffffff,{high:.8}); b.front(-9.6,-6.3,.2,3,.03,'plain',0x2c2420,{low:.8,high:.6}); b.opening('glazed',-8,.2,2.2,2.6,.04,{trim:0x4a382c,glow:.7}); b.opening('shop',-10.7,1.1,1.3,1.9,0,{trim:0x4a382c,glow:.5}); b.front(-11.4,-10,.15,1.05,.04,'block',0x3d2c26); b.text('BRANCH OFFICE',-13.4,2.15,2,.26,.03,{ink:'#efeae0'}); b.text('ACCOUNTANTS',-7.9,3.78,4.6,.7,.84,{ink:'#ffffff',board:'#1c2740'});
    f.text('ACCOUNTANTS',6.5,3.78,4.6,.62,.84,{ink:'#ffffff',board:'#1c2740'}); windows(f,2,w-2,5,{y:.9,w:1.2,h:2,tile:'shop',trim:0x4a382c,random}); block(-36,-13.8,16.4,31.8,3.6);
    const c=S(-50.6), v=28; mass(c,0,v,22,4,{tile:'painted',colour:0xe0d8c6}); c.front(0,v,0,4.1,0,'painted',0xe9e1d0,{low:.82}); c.front(0,v,3.35,4.3,.06,'ribbed',0x3d5a78); c.box(0,v,4.24,4.36,-.2,.12,'plain',0x2f4660,'ftub'); shopfront(c,.6,v-.6,'wwdwwwdww',{trim:0x3d4c58,stall:0xcfc5b2,glow:.35}); c.text('SOLICITORS',8.5,3.83,5.4,.66,.1,{ink:'#f0ecdf',face:serif}); c.text('BUSINESS SUITE',20.4,3.83,6.2,.6,.1,{ink:'#f0ecdf'}); block(-78.6,-50.6,14.3,36.3,4.1);
    const n=S(-18,71), q=39; mass(n,0,q,18.2,4.4,{tile:'tapestry',colour:0xf0dcd0}); n.front(0,q,0,4.5,0,'tapestry',0xf0dcd0,{low:.86}); windows(n,1,q-1,9,{y:.9,w:1.7,h:1.9,tile:'blinds',random}); const nb=street(-18,71,PI/2); nb.front(-18.2,0,0,4.5,0,'tapestry',0xf6e2d6,{low:.86}); nb.box(-18.2,0,3.4,4.6,0,1.8,'plain',0xe9e7e0,'flrtu'); nb.opening('glazed',-9,.1,2.2,2.7,0,{glow:.6}); nb.opening('shop',-13.4,.5,3.4,2.4,0,{trim:0x4a4a4a,glow:.6}); nb.opening('shop',-4.6,.5,3.4,2.4,0,{trim:0x4a4a4a,glow:.6}); nb.text('BANK',-9,4,3,.8,1.83,{ink:'#b3231f'}); block(-57,-18,71,89.2,4.5);
    const nt=street(-57,89.2,0), nw=street(-57,71,-PI/2); windows(nt,1,27,6,{y:.9,w:1.7,h:1.9,tile:'blinds',random}); nt.opening('door',29.4,.05,1,2.2,0,{trim:0xe9e7e0,colour:0x5b6468}); windows(nt,31,38,2,{y:.9,w:1.7,h:1.9,tile:'blinds',random}); nt.box(28.4,30.4,2.5,2.62,0,1.1,'plain',0xe9e7e0,'flrtu'); windows(nw,1,17.2,4,{y:.9,w:1.7,h:1.9,tile:'blinds',random}); for (const [e,l] of [[nt,39],[nw,18.2]]) e.box(0,l,4.4,4.56,-.1,.1,'plain',0xe9e7e0,'ftu');
  }
  // Services club: two grey storeys and a red-columned porch to the kerb.
  {
    const f=S(-97.6,14.6), w=44, grey=0x7e7672, red=0x8c3a2c, pale=0xd9d2c4;
    mass(f,0,20,37,4.2,{tile:'render',colour:grey}); mass(f,20,w,39.5,7.6,{tile:'render',colour:grey}); f.front(0,w,0,3.5,0,'render',grey,{low:.84}); f.front(20,w,3.5,7.4,-2,'render',grey); f.front(23,33.5,3.5,8,-.4,'render',grey); f.box(0,w,3.4,4.05,-.1,.5,'plain',pale,'flrtu'); f.box(19.4,w+.4,7.4,7.65,-39.5,-1.4,'plain',pale,'flrtu');
    f.prism([[22.4,8],[34.2,8],[34.2,8.4],[28.4,9.1],[22.4,8.4]],-3,.3,'plain',pale,pale); for (const a of [22.9,33.6]) f.box(a-.35,a+.35,3.6,8,-.45,-.1,'plain',red,'flr');
    for (const [a0,a1,n,y,t] of [[.8,8.4,2,.9,0],[9.6,17,2,.9,0],[23.6,33,4,5.3,-.4],[35,43,3,5.3,-2],[36,43.4,3,.9,0]]) for (let i=0;i<n;i++) { const a=a0+(a1-a0)*(i+.5)/n, b=(a1-a0)/n-.7; f.opening('blinds',a,y,b,1.5,t,{glow:i%2?.8:0}); f.box(a-b/2-.1,a+b/2+.1,y+1.5,y+2.1,t,t+.45,'louvre',0xf0efe8,'flr'); }
    f.front(18.4,34.4,0,3.4,.05,'render',red,{low:.7,high:.55}); f.opening('glazed',29.6,.5,2.4,2.6,.05,{trim:0x4a2420,glow:1}); f.text('SERVICES CLUB',23.4,2.1,6,.8,.1,{ink:'#efe4cf',face:serif});
    f.box(17.6,35,3.35,4.1,0,4.2,'plain',pale,'flrtu'); for (const a of [18.8,26.4,33.8]) { f.box(a-.45,a+.45,0,3.35,3.3,4.1,'render',red,'flrb'); f.box(a-.6,a+.6,0,.5,3.1,4.25,'render',red,'flrbt'); }
    for (const [a,k] of [[24.8,0x24346e],[36.4,0x24346e]]) { f.drum(a,4.6,0,10.5,.06,.04,6,'plain',0xe9ebeb); f.wall.quad(f.at(a+.05,9.2,4.6),f.at(a+1.7,8.9,4.75),f.at(a+1.6,9.9,4.7),f.at(a+.05,10.3,4.6),tiles.plain,[0,0,1,1],k); f.wall.quad(f.at(a+1.7,8.9,4.74),f.at(a+.05,9.2,4.59),f.at(a+.05,10.3,4.59),f.at(a+1.6,9.9,4.69),tiles.plain,[0,0,1,1],k); }
    f.box(27.6,29.6,4.2,8.9,-.2,.55,'plain',0x9aa0a4,'flrt'); f.text('WARREN\nSERVICES\nCLUB',28.6,7.6,1.8,1.7,.58,{ink:'#f4f4f0'}); f.front(27.7,29.5,5,6.4,.57,'plain',0x3a1412);
    floor([[-141.6,9.8],[-97.6,9.8],[-97.6,14.6],[-141.6,14.6]],.0225,'paver',0xf0e8e2); shade(-132.6,-115.2,10.4,14.6);
    block(-117.6,-97.6,14.6,51.6,4.2); block(-141.6,-117.6,14.6,54.1,7.6);
    // Pale blue hall with a stepped parapet next door.
    const g=S(-143.4,22.8), v=11.6; mass(g,0,v,46,5,{tile:'painted',colour:0xb9d3e4}); g.front(0,v,0,3.4,0,'painted',0xa9cbe2,{low:.8}); g.prism([[0,3.4],[v,3.4],[v,5.2],[v-1.8,5.2],[v-1.8,5.9],[v-3.4,5.9],[v-3.4,6.5],[3.4,6.5],[3.4,5.9],[1.8,5.9],[1.8,5.2],[0,5.2]],-.3,.02,'painted',0xa9cbe2,0xf0f0ea,{rear:0xb9d3e4}); for (const y of [4,4.4,4.8]) g.box(0,v,y,y+.1,0,.08,'plain',0xf0f0ea,'ftu'); shopfront(g,.6,v-.6,'wdw',{trim:0xf0f0ea}); g.awning(2,v-2,{y:2.8,depth:1.8,fascia:0xf0f0ea}); block(-155,-143.4,22.8,68.7,5);
  }
  // Library: plum painted brick, a raking roofline and tall slot windows.
  {
    const f=S(-246,19.2), w=17.4, plum=0x6a6476, dark=0x2b3850;
    f.prism([[0,0],[7.6,0],[7.6,5.6],[0,8.2]],-6,-10,'painted',plum,0xd8d2bc); const g=f.sub(0,-10); g.front(0,7.4,0,6.4,0,'painted',plum,{low:.86}); g.left(-11.5,0,0,6.4,0,'painted',plum); g.back(0,7.4,0,6.4,-11.5,'painted',plum);
    f.prism([[7.6,0],[w,0],[w,4.2],[7.6,6.9]],-17,0,'painted',0x77718a,0xd8d2bc,{rear:0x77718a}); f.left(-17,0,0,6.9,7.6,'painted',0x77718a,{low:.86}); f.right(-17,0,0,4.2,w,'painted',plum,{low:.86});
    f.text('LIBRARY',12.4,3.5,6.6,1.35,.05,{ink:'#f2f0ea',face:serif,size:.96}); for (const a of [9.1,15.8]) f.opening('plain',a,.8,.5,2,.0,{trim:0xd8d2bc,colour:dark});
    f.box(2.6,5.2,5.6,9.4,-13,-10.4,'ribbed',dark,'flrbt'); f.opening('slider',3.9,8.2,2.2,.8,-10.4,{trim:dark,glow:.6}); f.awning(0,7.6,{y:2.9,t0:-10,depth:3.4,fascia:0x55506a,posts:STEEL,every:3.4}); f.opening('glazed',3.8,.4,2.4,2.5,-10,{trim:dark,glow:1}); for (let i=0;i<4;i++) f.box(1.2,6.4,0,.4-i*.1,-10,-6.6+i*.34,'plain',0xa66a52,'ft'); f.front(1.2,6.4,.4,1.4,-6.4,'rail',0xc4c8c8,{leaf:true});
    block(-263.4,-253.6,19.2,36.4,6); block(-253.6,-246,29,40.7,6.4);
    const h=S(-196.8,23.6); h.front(0,17.8,0,3,0,'tapestry',0xffe9dc,{high:.72}); h.left(-23.6,0,0,3,0,'tapestry',0xffe9dc); h.right(-23.6,0,0,3,17.8,'tapestry',0xffe9dc); h.back(0,17.8,0,3,-23.6,'tapestry',0xffe9dc); windows(h,.8,17,5,{y:.95,w:1.8,h:1.35,tile:'slider',random}); roof(h,0,17.8,-23.6,0,3,{pitch:.36,tile:'tiles',colour:0x8a8e8c,trim:0xe9e9e6,eave:.6}); block(-214.6,-196.8,23.6,47.2,3);
  }

  // ---------- Burton Street, towards the river ----------
  // Former post office of about 1910, now visitor information.
  {
    const f=E(-90.4,14.6), w=15.4, cream=0xeee2bb, sage=0xa9b98a, red=0xb4514c;
    f.front(4,w,0,4,0,'render',cream,{high:.72}); f.front(4,w,0,.5,.03,'plain',sage,{low:.8}); f.left(-13,0,0,4,4,'render',cream); f.right(-13,0,0,4,w,'render',cream); f.back(4,w,0,4,-13,'render',cream); roof(f,4,w,-13,0,4,{pitch:.42,colour:red,trim:0x9b3f3a,eave:.55});
    for (const a of [7,8.6,10.2]) f.arched('sash',a,1.35,.95,2,0,{trim:sage,sill:sage}); for (const a of [5.4,11.5]) f.opening('sash',a,1.7,.35,1.1,0,{trim:sage,sill:sage}); f.text('VISITORS INFORMATION CENTRE',8.6,3.62,6.8,.42,.05,{ink:'#7e95ad',face:serif});
    f.front(12.2,w,.1,2.9,-.02,'plain',0x6d6656); f.box(12,w+.1,2.95,3.35,0,1.9,'plain',cream,'flrt'); f.under(12,w+.1,0,1.9,2.95,'plain',cream,{low:.5,high:.6}); f.box(11.9,w+.2,3.3,3.45,-.1,2.05,'plain',0x9b3f3a,'flrt'); for (const a of [12.25,w-.15]) { f.box(a-.18,a+.18,.4,2.95,1.45,1.8,'render',cream,'flrb'); } for (let i=0;i<3;i++) f.box(12,w,0,.4-i*.13,1.8,2.1+i*.3,'plain',0xb4a894,'flrt'); f.opening('door',13.2,.42,1,2.2,.0,{trim:sage,colour:0x7a7466}); f.front(14,15.1,1.3,2.2,.02,'plain',0xe6ecec);
    f.front(0,4,0,3.2,0,'render',cream,{high:.75}); f.left(-6,0,0,3.2,0,'render',cream); f.box(-.2,4,3.05,3.3,-6,.5,'plain',0x9b3f3a,'flrtu'); f.opening('door',.9,.1,1,2.2,0,{trim:sage,colour:cream}); f.arched('sash',2.7,1.2,.9,1.4,0,{trim:sage}); for (const [y,h,words,size] of [[5.55,.42,'TOURIST',.8],[4.95,.74,'i',.98],[4.42,.3,'INFORMATION',.74]]) { f.box(6.7,9.3,y-h/2,y+h/2,.42,.5,'plain',NAVY,'flrtb'); f.text(words,8,y,2.5,h,.53,{ink:words==='i'?'#f3cf3e':'#f4f4f0',size}); } for (const a of [6.9,9.1]) f.box(a-.04,a+.04,3.9,5.7,.3,.38,'plain',0x8d9294,'flrb'); block(14.6,27.6,-90.4,-75,4); block(27.6,30,-86,-78,3);
    // Post office: a long tiled roof over a brick colonnade.
    const p=E(-119.4,15.4), l=26.6, step=(l-2)/8; p.front(0,l,0,3.3,-2.6,'painted',0xcb9067,{low:.7,high:.5}); p.left(-17,-2.6,0,3.3,0,'painted',0xcf9468); p.right(-17,-2.6,0,3.3,l,'painted',0xcf9468); p.back(0,l,0,3.3,-17,'painted',0xc48a60); p.box(0,l,0,.55,-2.6,0,'concrete',0xb9b0a0,'flrt');
    for (let i=0;i<9;i++) p.box(1+i*step-.28,1+i*step+.28,.55,2.9,-.56,0,'painted',0xcf9468,'flrb'); p.box(-.4,l+.4,2.85,3.25,-.6,.15,'plain',0x9b4a40,'flrbu'); for (const a of [4.7,7.8,11,14.2]) p.opening('slider',a,1.15,2.5,1.35,-2.6,{trim:0x57646a,glow:.5}); p.opening('glazed',23.4,.6,2,2.3,-2.6,{glow:.8}); p.left(-17,-2.6,0,.6,-.02,'concrete',0xb9b0a0); { const e=p.sub(0,-17,-PI/2); for (const a of [3,5.6,8.2,10.8]) e.opening('slider',a,2,1.2,.62,.02,{trim:WHITE,glow:.4}); } for (let i=0;i<4;i++) p.box(-.3-i*.32,0,0,.55-i*.14,-2.4,0,'concrete',0xb9b0a0,'flt'); p.front(17.4,18.6,.8,2.4,-2.55,'plain',0xc9cccb);
    roof(p,0,l,-17,0,3.3,{pitch:.5,tile:'tiles',colour:0x57504e,trim:0x9b4a40,eave:.4}); p.box(13.6,18,2.8,3.24,.15,.22,'plain',0xc8201c,'flrtu'); p.text('POST',15.8,3.02,2,.4,.24,{ink:'#ffffff',board:'#c8201c'}); p.text('WARREN  2824',20.4,3.03,3,.36,.17,{ink:'#f4f0e6'}); p.front(-0,l,.55,1.5,-.3,'rail',0x9b4a40,{leaf:true}); block(15.4,32.4,-119.4,-92.8,3.3);
  }
  // Agents and offices across the road.
  {
    const f=W(-73.2,-16), w=20; mass(f,0,w,13,4.2,{tile:'painted',colour:0xd9d2c2}); f.front(0,w,0,4.5,0,'painted',0xe6dfcf,{low:.82}); f.box(0,w,4.4,4.56,-.2,.1,'plain',0x3d5a4a,'ftub'); shopfront(f,.5,w-.5,'wdwwdww',{trim:0x3d5a4a}); f.awning(0,w,{y:2.95,depth:2.8,fascia:0x3d5a4a,posts:STEEL,every:4.9}); f.text('REAL ESTATE',4,3.8,4.4,.56,.03,{ink:'#7a5a1f'}); f.text('COTTON GROWERS',10.8,3.8,5.4,.52,.03,{ink:'#3d5a4a'}); f.text('AGRONOMY',17.2,3.8,3.8,.52,.03,{ink:'#3d5a4a'}); block(-29,-16,-93.2,-73.2,4.3);
  }
}
