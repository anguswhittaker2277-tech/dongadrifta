import * as THREE from 'three';

// One painted sheet for the whole town. Every surface is a layer of a texture
// array, so brick, iron and glass share a material and a draw call per cell and
// still repeat in both directions. Everything here is drawn in code.
const N=256, PI=Math.PI;
const list=[];
// Layer numbers, and the size in metres that one repeat covers.
export const T={}, SIZE=[];
function tile(name,w,h,draw,cut=false) {
  T[name]=list.length;
  SIZE.push([w,h]);
  list.push({draw,cut});
}

const rgb=(r,g,b,a=1)=>`rgba(${r|0},${g|0},${b|0},${a})`;
const grey=(v,a=1)=>rgb(v,v,v,a);
// Repeat anything that crosses an edge, so the tile stays seamless.
function wrapped(c,x,y,r,draw) {
  for (const i of [-N,0,N]) for (const j of [-N,0,N]) {
    if (x+i+r<0 || x+i-r>N || y+j+r<0 || y+j-r>N) continue;
    c.save(); c.translate(x+i,y+j); draw(c); c.restore();
  }
}
function blot(c,x,y,radius,colour,edge=0) {
  wrapped(c,x,y,radius,g=>{
    const f=g.createRadialGradient(0,0,radius*edge,0,0,radius);
    f.addColorStop(0,colour); f.addColorStop(1,colour.replace(/[\d.]+\)$/,'0)'));
    g.fillStyle=f; g.fillRect(-radius,-radius,2*radius,2*radius);
  });
}
function mottled(c,r,n,size,dark,light) {
  for (let i=0;i<n;i++) blot(c,r()*N,r()*N,size*(.4+r()),r()<.5?dark:light);
}
function specks(c,r,n,w,h,colours) {
  for (let i=0;i<n;i++) {
    c.fillStyle=colours[r()*colours.length|0];
    c.fillRect(r()*N,r()*N,.5+r()*w,.5+r()*h);
  }
}
// Running bond: `pick` gives each brick its colour, with a shaded lower edge.
function bond(c,cols,rows,mortar,gap,pick,shift=.5) {
  const w=N/cols,h=N/rows;
  c.fillStyle=mortar; c.fillRect(0,0,N,N);
  for (let j=0;j<rows;j++) for (let i=0;i<cols;i++) {
    const x=(i+(j%2)*shift)*w, y=j*h, colour=pick(i,j);
    for (const k of x+w>N?[x,x-N]:[x]) {
      c.fillStyle=colour; c.fillRect(k+gap/2,y+gap/2,w-gap,h-gap);
      c.fillStyle='rgba(255,240,220,.13)'; c.fillRect(k+gap/2,y+gap/2,w-gap,Math.max(.8,h*.09));
      c.fillStyle='rgba(20,8,4,.2)'; c.fillRect(k+gap/2,y+h-gap/2-h*.11,w-gap,h*.11);
    }
  }
}
function sheets(c,ribs,base,depth,laps=1) {
  const w=N/ribs;
  for (let i=0;i<ribs;i++) {
    const g=c.createLinearGradient(i*w,0,(i+1)*w,0);
    g.addColorStop(0,grey(base-depth)); g.addColorStop(.3,grey(base+depth*.4)); g.addColorStop(.55,grey(base+depth)); g.addColorStop(1,grey(base-depth));
    c.fillStyle=g; c.fillRect(i*w,0,w+.5,N);
  }
  for (let k=0;k<laps;k++) {
    const y=N*(k+.5)/laps;
    c.fillStyle='rgba(30,24,20,.32)'; c.fillRect(0,y,N,2);
    c.fillStyle='rgba(255,255,255,.2)'; c.fillRect(0,y+2,N,1.5);
    for (let i=0;i<ribs;i+=3) { c.fillStyle='rgba(50,40,34,.4)'; c.fillRect(i*w+w*.5,y-5,1.6,1.6); }
  }
}
// Glass behind a frame. The mask marks panes that light up at night.
function pane(c,m,x,y,w,h,sky,floor,curtain) {
  const g=c.createLinearGradient(0,y,0,y+h);
  g.addColorStop(0,sky); g.addColorStop(.45,floor); g.addColorStop(1,floor);
  c.fillStyle=g; c.fillRect(x,y,w,h);
  if (curtain) {
    c.fillStyle=curtain;
    for (const [a,b] of [[0,.24],[.76,.24]]) c.fillRect(x+a*w,y,b*w,h);
    for (let i=0;i<4;i++) { c.fillStyle='rgba(40,30,26,.22)'; c.fillRect(x+(i<2?i*.1:.8+(i-2)*.1)*w,y,w*.028,h); }
  }
  c.save(); c.beginPath(); c.rect(x,y,w,h); c.clip();
  c.fillStyle='rgba(235,246,255,.13)';
  c.beginPath(); c.moveTo(x+w*.1,y+h); c.lineTo(x+w*.55,y); c.lineTo(x+w*.83,y); c.lineTo(x+w*.38,y+h); c.fill();
  c.restore();
  m.fillRect(x,y,w,h);
}

// ---------- walls ----------
tile('plain',4,4,(c,r)=>{
  c.fillStyle=grey(246); c.fillRect(0,0,N,N);
  mottled(c,r,16,52,'rgba(120,110,96,.05)','rgba(255,255,255,.08)');
});
const kiln=[[158,72,50],[150,64,45],[168,82,56],[141,58,42],[162,76,58],[132,56,45],[171,90,62]];
tile('brick',1.92,1.72,(c,r)=>{
  bond(c,8,20,'#b09a86',2.1,()=>{ const [a,b,d]=kiln[r()*kiln.length|0],k=.9+r()*.2; return rgb(a*k,b*k,d*k); });
  mottled(c,r,9,70,'rgba(60,26,16,.1)','rgba(230,170,130,.07)');
});
// The 1970s offices: orange and plum bricks mixed through each other.
tile('tapestry',1.92,1.72,(c,r)=>{
  const mix=[[172,98,66],[156,82,58],[122,76,68],[106,68,64],[184,112,74],[142,74,56]];
  bond(c,8,20,'#8f7a6b',1.8,()=>{ const [a,b,d]=mix[r()*mix.length|0],k=.9+r()*.2; return rgb(a*k,b*k,d*k); });
});
// Pale enough to tint: painted, cream and orange brickwork.
tile('painted',1.92,1.72,(c,r)=>{
  bond(c,8,20,grey(196),1.7,()=>grey(228+r()*22));
  mottled(c,r,8,60,'rgba(90,80,70,.07)','rgba(255,255,255,.1)');
});
tile('block',1.6,1.6,(c,r)=>{
  bond(c,4,8,grey(178),2.2,()=>grey(212+r()*26));
  specks(c,r,900,1.6,1.6,['rgba(70,62,54,.12)','rgba(255,255,255,.18)']);
});
tile('render',4,4,(c,r)=>{
  c.fillStyle=grey(238); c.fillRect(0,0,N,N);
  mottled(c,r,24,44,'rgba(110,98,84,.07)','rgba(255,255,255,.12)');
  specks(c,r,2400,1.5,1.5,['rgba(90,80,70,.06)','rgba(255,255,255,.09)']);
  for (let i=0;i<12;i++) { const x=r()*N; c.fillStyle='rgba(84,72,60,.05)'; c.fillRect(x,r()*N,2+r()*3,30+r()*80); }
});
tile('board',3,1.44,(c,r)=>{
  const n=9,h=N/n;
  for (let j=0;j<n;j++) {
    const g=c.createLinearGradient(0,j*h,0,(j+1)*h),k=r()*8;
    g.addColorStop(0,grey(206+k)); g.addColorStop(.16,grey(240+k)); g.addColorStop(.82,grey(232+k)); g.addColorStop(.9,grey(150)); g.addColorStop(1,grey(118));
    c.fillStyle=g; c.fillRect(0,j*h,N,h+.5);
    const x=(j*97)%N; c.fillStyle='rgba(60,52,44,.25)'; c.fillRect(x,j*h,1.4,h*.86);
  }
  mottled(c,r,8,50,'rgba(96,84,70,.06)','rgba(255,255,255,.07)');
});
tile('fibro',2.4,2.7,(c,r)=>{
  c.fillStyle=grey(238); c.fillRect(0,0,N,N);
  mottled(c,r,12,56,'rgba(110,98,84,.05)','rgba(255,255,255,.09)');
  for (const x of [0,N/2]) {
    c.fillStyle=grey(216); c.fillRect(x-4,0,10,N); c.fillStyle='rgba(50,44,38,.34)'; c.fillRect(x+6,0,2,N); c.fillStyle='rgba(255,255,255,.5)'; c.fillRect(x-4,0,2,N);
  }
  c.fillStyle='rgba(60,54,46,.12)'; c.fillRect(0,N*.62,N,1.4);
});
tile('batten',2.4,2.4,(c,r)=>{
  c.fillStyle=grey(234); c.fillRect(0,0,N,N);
  for (let i=0;i<8;i++) { const x=i*N/8; c.fillStyle='rgba(44,40,36,.3)'; c.fillRect(x,0,2.4,N); c.fillStyle='rgba(255,255,255,.45)'; c.fillRect(x+2.4,0,2,N); }
  mottled(c,r,8,60,'rgba(90,80,70,.05)','rgba(255,255,255,.06)');
});
tile('louvre',1,1,c=>{
  const n=11,h=N/n;
  for (let j=0;j<n;j++) { const g=c.createLinearGradient(0,j*h,0,(j+1)*h); g.addColorStop(0,grey(236)); g.addColorStop(.5,grey(196)); g.addColorStop(.62,grey(58)); g.addColorStop(1,grey(38)); c.fillStyle=g; c.fillRect(0,j*h,N,h+.5); }
});
tile('stone',2.4,1.6,(c,r)=>{
  bond(c,5,7,'#a08c70',2.4,()=>{ const k=.86+r()*.24; return rgb(206*k,178*k,134*k); },.37);
  specks(c,r,1500,2,1.4,['rgba(96,70,40,.14)','rgba(255,236,200,.16)']);
});

// ---------- roofs and iron ----------
tile('iron',2.28,3.2,(c,r)=>{
  sheets(c,16,212,30);
  mottled(c,r,10,64,'rgba(80,70,60,.07)','rgba(255,255,255,.1)');
});
tile('rust',2.28,3.2,(c,r)=>{
  sheets(c,16,196,30);
  for (let i=0;i<34;i++) blot(c,r()*N,r()*N,10+r()*46,r()<.6?'rgba(140,72,38,.42)':'rgba(104,54,32,.36)');
  for (let i=0;i<40;i++) { c.fillStyle=`rgba(122,62,34,${.1+r()*.22})`; const x=(r()*16|0)*16; c.fillRect(x+3,r()*N,7,40+r()*120); }
});
tile('tiles',2.4,2.64,(c,r)=>{
  const cols=8,rows=8,w=N/cols,h=N/rows;
  for (let j=0;j<rows;j++) for (let i=0;i<cols;i++) {
    const k=206+r()*40,x=(i+(j%2)*.5)*w;
    for (const a of x+w>N?[x,x-N]:[x]) {
      const g=c.createLinearGradient(a,0,a+w,0);
      g.addColorStop(0,grey(k*.72)); g.addColorStop(.2,grey(k)); g.addColorStop(.52,grey(k*.8)); g.addColorStop(.75,grey(k)); g.addColorStop(1,grey(k*.72));
      c.fillStyle=g; c.fillRect(a,j*h,w,h);
      c.fillStyle='rgba(16,12,10,.5)'; c.fillRect(a,(j+1)*h-3.4,w,3.4);
      c.fillStyle='rgba(255,255,255,.16)'; c.fillRect(a,j*h,w,2);
    }
  }
});
tile('ribbed',3,3,(c,r)=>{                          // steel fence and shed cladding
  c.fillStyle=grey(226); c.fillRect(0,0,N,N);
  for (let i=0;i<12;i++) { const x=i*N/12; c.fillStyle=grey(178); c.fillRect(x,0,3,N); c.fillStyle=grey(250); c.fillRect(x+3,0,3,N); c.fillStyle=grey(196); c.fillRect(x+10,0,2,N); }
  mottled(c,r,6,70,'rgba(80,70,60,.06)','rgba(255,255,255,.08)');
});
tile('roller',2.8,2.8,c=>{
  const n=26,h=N/n;
  for (let j=0;j<n;j++) { const g=c.createLinearGradient(0,j*h,0,(j+1)*h); g.addColorStop(0,grey(238)); g.addColorStop(.6,grey(214)); g.addColorStop(.85,grey(146)); g.addColorStop(1,grey(180)); c.fillStyle=g; c.fillRect(0,j*h,N,h+.5); }
});

// ---------- ground ----------
// Interlocking brick paving, laid in a basket weave like the main street.
tile('paver',1.92,1.92,(c,r)=>{
  c.fillStyle='#775a4c'; c.fillRect(0,0,N,N);
  const s=N/8, col=()=>{ const k=.86+r()*.24,t=r(); return t<.72?rgb(170*k,106*k,82*k):t<.88?rgb(138*k,92*k,76*k):rgb(188*k,128*k,100*k); };
  for (let j=0;j<8;j++) for (let i=0;i<8;i++) {
    c.save(); c.translate((i+.5)*s,(j+.5)*s); if ((i+j)%2) c.rotate(PI/2);
    for (const k of [-1,1]) { c.fillStyle=col(); c.fillRect(-s/2+.7,k*s/4-s/4+.7,s-1.4,s/2-1.4); }
    c.restore();
  }
  mottled(c,r,9,60,'rgba(50,26,16,.12)','rgba(240,190,150,.06)');
});
tile('slab',2.4,2.4,(c,r)=>{                         // grey pavers and footpath concrete
  bond(c,4,8,grey(150),1.8,()=>grey(208+r()*30));
  specks(c,r,1300,2,2,['rgba(70,66,60,.09)','rgba(255,255,255,.12)']);
});
tile('concrete',3,3,(c,r)=>{
  c.fillStyle=grey(224); c.fillRect(0,0,N,N);
  mottled(c,r,20,50,'rgba(96,88,76,.09)','rgba(255,255,255,.1)');
  specks(c,r,2600,1.6,1.6,['rgba(80,72,62,.1)','rgba(255,255,255,.12)']);
  c.fillStyle='rgba(66,58,50,.4)'; c.fillRect(0,0,N,1.8);
});
tile('asphalt',6,6,(c,r)=>{
  c.fillStyle=grey(224); c.fillRect(0,0,N,N);
  mottled(c,r,40,44,'rgba(70,64,60,.04)','rgba(255,250,244,.05)');
  specks(c,r,9000,1.7,1.7,['rgba(48,44,42,.17)','rgba(255,252,246,.2)','rgba(150,130,112,.12)']);
  c.strokeStyle='rgba(52,46,44,.3)'; c.lineWidth=1;
  for (let i=0;i<4;i++) {
    let x=r()*N,y=r()*N,a=r()*PI*2; c.beginPath(); c.moveTo(x,y);
    for (let k=0;k<9;k++) { a+=(r()-.5)*1.1; x+=Math.cos(a)*11; y+=Math.sin(a)*11; c.lineTo(x,y); }
    c.stroke();
  }
});
tile('grass',4,4,(c,r)=>{
  c.fillStyle=rgb(214,214,206); c.fillRect(0,0,N,N);
  mottled(c,r,44,34,'rgba(96,104,60,.07)','rgba(244,224,166,.09)');
  for (let i=0;i<7000;i++) { c.fillStyle=['rgba(70,78,40,.2)','rgba(255,246,204,.24)','rgba(140,150,84,.2)'][r()*3|0]; c.fillRect(r()*N,r()*N,1.2,1.5+r()*4); }
});
tile('dirt',5,5,(c,r)=>{
  c.fillStyle=rgb(222,212,200); c.fillRect(0,0,N,N);
  mottled(c,r,24,50,'rgba(120,88,58,.14)','rgba(255,240,214,.16)');
  specks(c,r,5200,2.4,2.2,['rgba(96,70,48,.16)','rgba(255,244,226,.22)','rgba(150,130,110,.16)']);
});
// Slow river water: long soft ripples with a little sky in them.
tile('water',14,9,(c,r)=>{
  c.fillStyle=grey(214); c.fillRect(0,0,N,N);
  for (let i=0;i<420;i++) { const x=r()*N,y=r()*N,l=14+r()*52; wrapped(c,x,y,l,g=>{ g.scale(1,.055+r()*.03); const f=g.createRadialGradient(0,0,0,0,0,l),k=i%3?'255,255,255':'40,54,52'; f.addColorStop(0,`rgba(${k},${i%3?.2:.13})`); f.addColorStop(1,`rgba(${k},0)`); g.fillStyle=f; g.fillRect(-l,-l,2*l,2*l); }); }
});
tile('deck',1.8,1.8,(c,r)=>{
  for (let i=0;i<14;i++) { const k=204+r()*40,x=i*N/14; c.fillStyle=grey(k); c.fillRect(x,0,N/14,N); c.fillStyle='rgba(28,20,14,.55)'; c.fillRect(x,0,1.8,N); }
  for (let i=0;i<90;i++) { c.fillStyle='rgba(70,52,38,.14)'; c.fillRect(r()*N,r()*N,1.2,20+r()*70); }
});

// ---------- joinery. One pane or door fills the layer ----------
const DAY='#a9c0cc', DUSK='#2f3b42', INK='#1d2529';
tile('sash',1,1,(c,r,m)=>{
  c.fillStyle='#fff'; c.fillRect(0,0,N,N);
  c.fillStyle='rgba(40,36,32,.35)'; c.strokeStyle='rgba(60,54,48,.5)'; c.lineWidth=3; c.strokeRect(2,2,N-4,N-4);
  pane(c,m,20,20,N-40,100,DAY,DUSK,'#d9d0bd'); pane(c,m,20,134,N-40,102,'#5f7079',INK,'#cfc5b2');
  c.fillStyle='rgba(30,26,22,.5)'; c.fillRect(20,20,N-40,5); c.fillRect(20,134,N-40,4);
});
tile('slider',1,1,(c,r,m)=>{
  c.fillStyle='#e9eaea'; c.fillRect(0,0,N,N);
  c.strokeStyle='rgba(60,60,60,.6)'; c.lineWidth=3; c.strokeRect(2,2,N-4,N-4);
  pane(c,m,13,14,108,N-28,DAY,DUSK); pane(c,m,135,14,108,N-28,'#8da2ad','#39464c','#e2dccd');
  c.fillStyle='rgba(20,20,20,.45)'; c.fillRect(13,14,230,5);
});
// Office glazing with blinds, one bay wide.
tile('blinds',1,1,(c,r,m)=>{
  c.fillStyle='#fff'; c.fillRect(0,0,N,N);
  const cell=(x,y,w,h)=>{
    pane(c,m,x,y,w,h,'#c3d2d8','#8f9ea2');
    for (let i=0;i<w;i+=9) { c.fillStyle='rgba(236,232,220,.62)'; c.fillRect(x+i,y,6.5,h); c.fillStyle='rgba(60,58,52,.2)'; c.fillRect(x+i+6.5,y,1.5,h); }
    c.fillStyle='rgba(20,20,20,.4)'; c.fillRect(x,y,w,5);
  };
  cell(10,10,114,82); cell(134,10,112,82); cell(10,102,114,144); cell(134,102,112,144);
});
tile('shop',1,1,(c,r,m)=>{                             // shop window with a dressed sill
  c.fillStyle='#fff'; c.fillRect(0,0,N,N);
  pane(c,m,9,9,N-18,N-18,'#9fb6c1','#28343a');
  c.fillStyle='rgba(18,16,14,.6)'; c.fillRect(9,9,N-18,30);
  for (let i=0;i<15;i++) {
    const w=10+r()*24,h=16+r()*50,x=16+r()*(N-34-w);
    c.fillStyle=['rgba(214,190,150,.5)','rgba(168,72,56,.5)','rgba(92,124,128,.55)','rgba(222,222,212,.45)','rgba(208,164,72,.5)'][r()*5|0];
    c.fillRect(x,N-14-h,w,h);
  }
  c.fillStyle='rgba(230,244,255,.12)'; c.beginPath(); c.moveTo(30,N-9); c.lineTo(120,9); c.lineTo(170,9); c.lineTo(80,N-9); c.fill();
});
tile('glazed',1,1,(c,r,m)=>{                           // double glass doors
  c.fillStyle='#fff'; c.fillRect(0,0,N,N);
  pane(c,m,14,12,N-28,44,'#8aa0ab','#4b5a61');
  pane(c,m,18,72,98,168,DAY,INK); pane(c,m,140,72,98,168,DAY,INK);
  c.fillStyle='rgba(20,18,16,.6)'; c.fillRect(126,66,4,184);
  c.fillStyle='#d6d8d6'; c.fillRect(106,150,5,36); c.fillRect(145,150,5,36);
});
tile('door',1,1,c=>{
  c.fillStyle=grey(236); c.fillRect(0,0,N,N);
  c.strokeStyle='rgba(30,26,22,.55)'; c.lineWidth=6; c.strokeRect(3,3,N-6,N+6);
  for (const [x,y,w,h] of [[36,28,76,86],[144,28,76,86],[36,138,76,92],[144,138,76,92]]) {
    c.fillStyle='rgba(30,24,18,.24)'; c.fillRect(x,y,w,h); c.fillStyle='rgba(255,255,255,.25)'; c.fillRect(x+7,y+8,w-12,h-12);
  }
  c.fillStyle='#d8b65c'; c.fillRect(214,126,12,12);
});
tile('flyscreen',1,1,c=>{
  c.fillStyle=grey(230); c.fillRect(0,0,N,N);
  c.fillStyle='#3b4043'; c.fillRect(26,18,N-52,N-30);
  c.strokeStyle='rgba(235,232,222,.9)'; c.lineWidth=5;
  for (let i=1;i<7;i++) { c.beginPath(); c.moveTo(26+i*29,18); c.lineTo(26+i*29,N-12); c.stroke(); }
  for (const y of [90,160]) { c.beginPath(); c.moveTo(26,y); c.lineTo(N-26,y); c.stroke(); }
});
// Leadlight for the churches.
tile('lead',1,1,(c,r,m)=>{
  c.fillStyle='#f2ead8'; c.fillRect(0,0,N,N);
  m.fillRect(18,8,N-36,N-14);
  const tint=['#46606c','#7d4a3c','#8a7a44','#3f5a4a','#5b4a66','#96a4a4','#6d7f86'];
  for (let j=0;j<9;j++) for (let i=0;i<4;i++) { c.fillStyle=tint[r()*tint.length|0]; c.fillRect(20+i*54,10+j*27,51,24); }
  c.strokeStyle='#26241f'; c.lineWidth=4; c.beginPath();
  for (let i=0;i<5;i++) { c.moveTo(19+i*54.5,8); c.lineTo(19+i*54.5,N-6); }
  c.stroke();
});

tile('lamp',1,1,(c,r,m)=>{ c.fillStyle='#fff6df'; c.fillRect(0,0,N,N); m.fillRect(0,0,N,N); });

// ---------- greenery and timber ----------
function foliage(c,r,n,colours,size) {
  for (let i=0;i<n;i++) {
    const a=r()*PI, s=size*(.6+r()*.8);
    wrapped(c,r()*N,r()*N,s*2,g=>{ g.rotate(a); g.fillStyle=colours[r()*colours.length|0]; g.beginPath(); g.ellipse(0,0,s*1.7,s*.75,0,0,2*PI); g.fill(); });
  }
}
tile('hedge',1.6,1.6,(c,r)=>{
  c.fillStyle=grey(92); c.fillRect(0,0,N,N);
  foliage(c,r,2100,['rgb(150,150,140)','rgb(196,198,176)','rgb(228,230,196)','rgb(118,120,108)','rgb(250,250,214)'],4.6);
});
tile('bark',1,2,(c,r)=>{
  c.fillStyle=grey(206); c.fillRect(0,0,N,N);
  for (let i=0;i<360;i++) { c.fillStyle=r()<.5?'rgba(56,44,34,.26)':'rgba(255,246,230,.2)'; c.fillRect(r()*N,r()*N,1.5+r()*5,12+r()*66); }
});

// ---------- see-through layers. Alpha is cover, not glow ----------
// A spray of leaves on twigs: the tree crowns are built from these.
function spray(c,r,n,reach,leaf,colours,long=1.9) {
  c.lineCap='round';
  for (let i=0;i<n;i++) {
    const a=r()*PI*2, d=Math.sqrt(r())*reach, x=N/2+Math.cos(a)*d, y=N/2+Math.sin(a)*d*.92;
    if (i%16===0) { c.strokeStyle='rgb(112,100,84)'; c.lineWidth=2.2; c.beginPath(); c.moveTo(N/2,N/2); c.lineTo(x,y); c.stroke(); }
    c.save(); c.translate(x,y); c.rotate(a+(r()-.5)*2.2);
    c.fillStyle=colours[r()*colours.length|0];
    c.beginPath(); c.ellipse(0,0,leaf*long*(.7+r()*.6),leaf*(.6+r()*.5),0,0,2*PI); c.fill(); c.restore();
  }
}
tile('leaves',1,1,(c,r)=>spray(c,r,520,112,6.4,['rgb(168,176,140)','rgb(206,214,166)','rgb(236,240,196)','rgb(138,148,116)','rgb(250,250,212)']),true);
tile('gumleaf',1,1,(c,r)=>spray(c,r,460,114,3.5,['rgb(176,182,160)','rgb(214,218,190)','rgb(238,240,214)','rgb(142,150,128)'],3.6),true);
tile('needles',1,1,(c,r)=>{
  for (let i=0;i<900;i++) { const x=N/2+(r()-.5)*N*.9,y=r()*N*.86; c.strokeStyle=['rgb(150,160,140)','rgb(198,206,178)','rgb(122,132,116)'][r()*3|0]; c.lineWidth=2.2; c.beginPath(); c.moveTo(x,y); c.lineTo(x+(r()-.5)*16,y+14+r()*24); c.stroke(); }
},true);
tile('palm',1,1,c=>{
  c.strokeStyle='rgb(196,190,142)'; c.lineWidth=6; c.beginPath(); c.moveTo(0,N/2); c.quadraticCurveTo(N*.6,N*.32,N,N*.62); c.stroke();
  for (let i=0;i<64;i++) { const t=i/64,x=t*N,y=N/2+(-.72*t*(1-t)+.12*t*t)*N*.62,s=78*Math.sin(PI*Math.min(1,t*1.04+.08)); c.strokeStyle=i%2?'rgb(212,218,168)':'rgb(160,170,126)'; c.lineWidth=4.4;
    for (const k of [-1,1]) { c.beginPath(); c.moveTo(x,y); c.lineTo(x+22,y+k*s*.72+18); c.stroke(); } }
},true);
tile('tuft',1,1,(c,r)=>{
  for (let i=0;i<150;i++) { const x=N*(.1+r()*.8),h=N*(.25+r()*.7); c.strokeStyle=['rgb(236,222,170)','rgb(206,196,140)','rgb(168,170,112)','rgb(248,238,196)'][r()*4|0]; c.lineWidth=2.4+r()*2; c.beginPath(); c.moveTo(x,N); c.quadraticCurveTo(x,N-h*.6,x+(r()-.5)*90,N-h); c.stroke(); }
},true);
tile('blooms',1,1,(c,r)=>{
  spray(c,r,300,112,6,['rgb(120,142,92)','rgb(150,170,110)','rgb(96,118,76)']);
  for (let i=0;i<120;i++) { const a=r()*PI*2,d=Math.sqrt(r())*108; c.fillStyle='rgb(255,255,255)'; c.beginPath(); c.arc(N/2+Math.cos(a)*d,N/2+Math.sin(a)*d*.9,4+r()*4.4,0,2*PI); c.fill(); }
},true);
tile('picket',1.52,1.15,c=>{
  c.fillStyle=grey(206); c.fillRect(0,56,N,24); c.fillRect(0,184,N,24);
  for (let i=0;i<8;i++) { const x=i*32+5; c.fillStyle=grey(244); c.beginPath(); c.moveTo(x,N); c.lineTo(x,22); c.lineTo(x+10.5,3); c.lineTo(x+21,22); c.lineTo(x+21,N); c.fill(); c.fillStyle='rgba(60,50,40,.22)'; c.fillRect(x+17,22,4,N); }
},true);
tile('wire',1.3,1.1,c=>{                            // woven wire house fence with a pipe rail
  c.strokeStyle=grey(206); c.lineWidth=3.4;
  for (let i=0;i<=8;i++) { c.beginPath(); c.moveTo(i*32,0); c.lineTo(i*32,N); c.stroke(); }
  for (let j=1;j<7;j++) { c.beginPath(); c.moveTo(0,j*40); c.lineTo(N,j*40); c.stroke(); }
  c.fillStyle=grey(236); c.fillRect(0,0,N,13); c.fillRect(0,N-7,N,7);
},true);
tile('chain',.6,.6,c=>{                               // school and depot chain wire
  c.strokeStyle=grey(222); c.lineWidth=3;
  for (let i=-4;i<9;i++) for (const s of [-1,1]) { c.beginPath(); c.moveTo(i*64+(s<0?N:0),0); c.lineTo(i*64+(s<0?0:N),N); c.stroke(); }
},true);
tile('lattice',.8,.8,c=>{
  c.strokeStyle=grey(240); c.lineWidth=15;
  for (let i=-3;i<8;i++) for (const s of [-1,1]) { c.beginPath(); c.moveTo(i*51.2+(s<0?N:0),0); c.lineTo(i*51.2+(s<0?0:N),N); c.stroke(); }
},true);
tile('rail',1.6,1,c=>{                              // tubular handrail with balusters
  c.fillStyle=grey(240); c.fillRect(0,0,N,14); c.fillRect(0,N-30,N,9);
  for (let i=0;i<13;i++) c.fillRect(i*N/13+4,10,6,N-34);
},true);
// Braces and struts of the lattice tower, one bay per repeat.
tile('truss',1,1,c=>{
  c.strokeStyle=grey(240); c.lineWidth=9;
  c.beginPath(); c.moveTo(0,4); c.lineTo(N,4); c.moveTo(0,0); c.lineTo(N,N); c.moveTo(N,0); c.lineTo(0,N); c.stroke();
  c.lineWidth=5; c.beginPath(); c.moveTo(N/4,N/4); c.lineTo(N/2,0); c.lineTo(N*.75,N/4); c.moveTo(0,N/2); c.lineTo(N,N/2); c.stroke();
},true);

export function paintTiles(random) {
  const make=()=>{ const c=document.createElement('canvas'); c.width=c.height=N; return c.getContext('2d',{willReadFrequently:true}); };
  const c=make(), m=make(), bytes=N*N*4, data=new Uint8Array(bytes*list.length);
  const speckle=Float32Array.from({length:N*N},()=>(random()-.5)*9);
  list.forEach(({draw,cut},k)=>{
    for (const g of [c,m]) { g.setTransform(1,0,0,1,0,0); g.globalAlpha=1; g.clearRect(0,0,N,N); g.fillStyle='#fff'; }
    draw(c,random,m);
    const px=c.getImageData(0,0,N,N).data, lit=draw.length>2?m.getImageData(0,0,N,N).data:null;
    if (cut) {
      // Give the holes the mean colour of the rest, so edges don't go dark.
      let n=1,r=0,g=0,b=0;
      for (let i=0;i<bytes;i+=4) if (px[i+3]>128) { n++; r+=px[i]; g+=px[i+1]; b+=px[i+2]; }
      for (let i=0;i<bytes;i+=4) if (px[i+3]<90) { px[i]=r/n; px[i+1]=g/n; px[i+2]=b/n; }
    } else for (let i=0,j=k*9973;i<bytes;i+=4,j++) {
      const s=speckle[j%(N*N)];
      px[i]+=s; px[i+1]+=s; px[i+2]+=s; px[i+3]=lit?255-(lit[i+3]*.8|0):255;
    }
    data.set(px,k*bytes);
  });
  const map=new THREE.DataArrayTexture(data,N,N,list.length);
  map.colorSpace=THREE.SRGBColorSpace;
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.magFilter=THREE.LinearFilter; map.minFilter=THREE.LinearMipmapLinearFilter;
  map.generateMipmaps=true; map.anisotropy=8; map.needsUpdate=true;
  return map;
}

// Lambert lighting with the sheet in place of a colour map. Vertex colours are
// plain sRGB bytes. Their fourth byte is how brightly a pane can glow at night,
// or, on the instanced props, how much of the instance colour to take.
export function townMaterials(map) {
  const shared={tiles:{value:map},night:{value:0},wet:{value:0}};
  function make(kind,options={}) {
    const m=new THREE.MeshLambertMaterial({vertexColors:true,...options});
    m.onBeforeCompile=s=>{
      Object.assign(s.uniforms,shared);
      s.vertexShader=s.vertexShader
        .replace('#include <common>','#include <common>\nattribute vec3 tile;\nvarying vec3 vTile;')
        .replace('#include <color_vertex>',`vTile=tile;
          vColor=vec4(pow(color.rgb,vec3(2.2)),color.a);
          #ifdef USE_INSTANCING_COLOR
            vColor.rgb*=mix(vec3(1.),instanceColor,color.a); vColor.a=0.;
          #endif`);
      s.fragmentShader=s.fragmentShader
        .replace('#include <common>','#include <common>\nuniform sampler2DArray tiles;\nuniform float night,wet;\nvarying vec3 vTile;')
        .replace('#include <map_fragment>',`vec4 texel=texture(tiles,vTile);
          diffuseColor.rgb*=texel.rgb${kind==='ground'?'*(1.-.34*wet)':''};
          ${kind==='leaf'?'diffuseColor.a*=texel.a;':''}`)
        .replace('#include <color_fragment>','diffuseColor.rgb*=vColor.rgb;')
        .replace('#include <normal_fragment_begin>',kind==='leaf'?'float faceDirection=1.; vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;':'#include <normal_fragment_begin>')
        .replace('#include <emissivemap_fragment>',kind==='wall'?'totalEmissiveRadiance+=vec3(1.,.66,.33)*(night*(1.-texel.a)*vColor.a);':'');
    };
    m.customProgramCacheKey=()=>'warren-'+kind;
    return m;
  }
  return {
    wall:make('wall'),
    ground:make('ground',{polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2}),
    leaf:make('leaf',{side:THREE.DoubleSide,alphaTest:.42}),
    light(day,wet) { shared.night.value=1-day; shared.wet.value=wet; }
  };
}
