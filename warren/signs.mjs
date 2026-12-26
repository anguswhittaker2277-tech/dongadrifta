import { TOWN, bridges, approachRise } from '../warren-road.mjs?v=3';
import { frame } from './kit.mjs?v=3';
import { GIVEWAY, CROSSING, speed } from './scenery.mjs?v=3';

const PI=Math.PI, STEEL=0xa3a8a7, xy=(u,v)=>[.6*u-.8*v,.8*u+.6*v];
const GUIDE={ink:'#ffffff',board:'#15593d',rim:'#e8eee9',size:.6}, PLATE={ink:'#f6f7f2',board:'#1c5138',size:.74};
const short=name=>name.toUpperCase().replace(/ STREET$/,' ST').replace(/ AVENUE$/,' AVE').replace(/ ROAD$/,' RD').replace(/ PARADE$/,' PDE').replace(/ CRESCENT$/,' CRES').replace(/ DRIVE$/,' DR').replace(/ PLACE$/,' PL').replace(/ HIGHWAY$/,' HWY').replace(/ LANE$/,' LN').replace(/ CLOSE$/,' CL').replace(/ PARKWAY$/,' PKWY');

// Signs, seats and bins. `nodes` are the places where two streets meet.
export function makeSigns({cellOf,street,board,solid,nodes,clear}) {
  const E=PI/2,W=-PI/2,N=PI,S=0;
  // Town centre, in street metres. The last value is the way the sign faces.
  for (const [u,v,a] of [[15.7,3.4,E],[17.5,10.4,E],[-3.2,14.4,S],[-10.3,15.2,S],[-14.3,-4,W],[-16.6,-10.8,W],[3.6,-15,N],[10.5,-14.5,N],[-17.2,-141.4,W],[11.4,-124.4,E]]) board(street(u,v,a),0,2.25,.86,.78,'give way',GIVEWAY);
  for (const [u,v,a] of [[29.6,7.1,E],[34.9,-6.4,W],[-29.3,-6.2,W],[-33.6,6.9,E],[-6.9,-28.9,N],[6.8,-33.8,S],[7.6,34,N],[-6.3,29,S],[4.9,-153.6,S],[-5.6,-158.8,N]]) { const f=street(u,v,a); board(f,0,2.35,.72,.72,'crossing',CROSSING,{double:true}); for (let i=0;i<6;i++) f.box(-.05,.05,i*.32,i*.32+.32,-.055,.045,'plain',i%2?v<-100?0xc2352c:0x23262a:0xf3f1ea,'flrb'); }
  for (const [u,v,a,words] of [[-10.6,-47,S,'↑  WINGFIELD'],[11.8,-114,N,'↑  WARREN']]) board(street(u,v,a),0,2.75,3.3,.8,words,GUIDE,{posts:2});
  { const f=street(-10.4,-38.5,S); board(f,0,3.1,1.5,.42,'SCHOOL ZONE',{ink:'#1c1d1f',board:'#efe04a',size:.62}); board(f,0,2.35,.86,.86,'40',speed('40')); }

  // A name plate for each street at every corner of the residential blocks.
  const plate=(x,z,names)=>{
    const [cx,cz]=[x,z], f=frame(cellOf(cx,cz),cx,cz,0,.2+approachRise(TOWN.x+cx,TOWN.z+cz));
    f.box(-.035,.035,0,2.98,-.035,.035,'plain',STEEL,'flrb');
    names.forEach(([name,dx,dz],i)=>{ const g=f.sub(0,0,Math.atan2(-dz,dx)), words=short(name), w=Math.min(2.1,.34+words.length*.125), y=2.86-i*.27; for (const s of [0,PI]) { const h=g.sub(0,0,s); h.text(words,0,y,w,.23,.03,PLATE); } g.box(-w/2,w/2,y-.115,y+.115,-.02,.02,'plain',0x1c5138,'tlru'); });
  };
  for (const [u,v,a,b] of [[9.9,-13.3,'Burton Street','Dubbo Street'],[13.2,13.6,'Burton Street','Dubbo Street'],[-12.9,13.2,'Burton Street','Dubbo Street'],[-11.2,-13.8,'Burton Street','Dubbo Street']]) plate(...xy(u,v),[[a,...xy(0,1)],[b,...xy(1,0)]]);
  const named=[];
  for (const {x,z,a,b,da,db} of nodes) {
    if (!a.name || !b.name || a.name===b.name || Math.hypot(x,z)>1500 || Math.hypot(x,z)<30 || a.kind===2 || b.kind===2 || named.some(([u,v])=>Math.hypot(x-u,z-v)<34)) continue;
    const ha=Math.max(...a.half.slice(0,2)), hb=Math.max(...b.half.slice(0,2)), cross=da[0]*db[1]-da[1]*db[0];
    // Just behind the kerb on whichever corner is free.
    for (const [p,q] of [[1,1],[-1,-1],[1,-1],[-1,1]]) {
      const s=p*(hb+3.4)/cross,t=q*(ha+3.4)/cross, X=x+s*da[0]+t*db[0],Z=z+s*da[1]+t*db[1];
      if (!clear(X,Z,.6)) continue;
      plate(X,Z,[[a.name,...da],[b.name,...db]]); named.push([x,z]); break;
    }
  }

  // Approaches from the highway and over the river.
  for (const [x,z,a,words] of [[389,-330,PI-.12,'WARREN  →'],[326.3,-255,-.76,'←  WINGFIELD']]) board(frame(cellOf(x,z),x,z,a),0,2.55,3.6,.95,words,GUIDE,{posts:2});
  { const [x,z]=[471,-517]; board(frame(cellOf(x,z),x,z,2.47),0,2.4,.95,.95,'50',speed('50')); }
  // White board with the town's name, population and height, on both highways in.
  for (const [x,z,yaw] of [[687,-790,2.455],[-1064.2,1078.5,-.92]]) {
    const f=frame(cellOf(x,z),x,z,yaw), ink={ink:'#23282b'};
    for (const a of [-.75,.75]) f.box(a-.05,a+.05,0,3.9,-.05,.05,'plain',STEEL,'flrb');
    f.box(-1.45,1.45,1.45,2.85,.05,.1,'plain',0xf4f4ee,'flrbtu'); f.text('WARREN',0,2.53,2.5,.5,.11,{...ink,size:.95}); f.text('POP 2200',0,2.05,1.5,.3,.11,ink); f.text('ELEV 197m',0,1.72,1.6,.3,.11,ink);
    f.box(-.65,.65,2.95,4.2,.05,.1,'plain',0x1d4f9c,'flrbtu'); f.text('RV',0,3.78,1,.66,.11,{ink:'#f2c81e',size:.95}); f.text('FRIENDLY TOWN',0,3.22,1.1,.2,.11,{ink:'#ffffff'}); solid(x,1.5,z,2.6,3,.2,yaw);
  }
  const b=bridges.find(b=>b.name==='Burton Street'), bx=b.x-TOWN.x,bz=b.z-TOWN.z;
  for (const s of [-1,1]) { const l=s*(b.len/2+9),o=s*-7.6, x=bx+b.dx*l-b.dz*o,z=bz+b.dz*l+b.dx*o; board(frame(cellOf(x,z),x,z,Math.atan2(s*b.dx,s*b.dz),.2+approachRise(TOWN.x+x,TOWN.z+z)),0,2.2,3.5,1.15,'MACQUARIE RIVER\nCHARLES STURT BRIDGE',{ink:'#1f2b33',board:'#f4f4ee',rim:'#1f2b33',size:.6},{posts:2}); }

  // Blue sign for the camp ground, on the left just before the bridge.
  {
    const [x,z]=xy(-16.6,-309), f=frame(cellOf(x,z),x,z,TOWN.yaw,.2+approachRise(TOWN.x+x,TOWN.z+z));
    board(f,0,2.35,1.9,1.55,'200 m\nON LEFT',{board:'#1b4f9b',ink:'#ffffff',px:92,draw:(g,w,h)=>{
      g.fillStyle='#1b4f9b'; g.fillRect(0,0,w,h); g.strokeStyle=g.fillStyle='#ffffff'; g.lineWidth=h*.02; g.strokeRect(w*.02,h*.025,w*.96,h*.95);
      g.beginPath(); g.moveTo(w*.14,h*.46); g.lineTo(w*.28,h*.13); g.lineTo(w*.42,h*.46); g.lineTo(w*.32,h*.46); g.lineTo(w*.28,h*.32); g.lineTo(w*.24,h*.46); g.fill();
      g.fillRect(w*.55,h*.17,w*.33,h*.23); g.beginPath(); g.arc(w*.7,h*.42,h*.05,0,2*PI); g.fill(); g.fillRect(w*.47,h*.38,w*.09,h*.025); g.fillStyle='#1b4f9b'; g.fillRect(w*.6,h*.22,w*.09,h*.08); g.fillRect(w*.76,h*.22,w*.07,h*.18);
      g.fillStyle='#ffffff'; g.textAlign='center'; g.textBaseline='middle'; g.font=`bold ${h*.2|0}px Arial, sans-serif`; g.fillText('200 m',w/2,h*.62); g.fillText('ON LEFT',w/2,h*.83); }},{posts:2});
  }

  // Slatted seats and black bin surrounds on the main street, and a seat under the police station's window.
  const seat=(u,v,a)=>{ const f=street(u,v,a), wood=0x9a6a45, iron=0x25292b; for (const s of [-.75,.75]) { f.box(s-.04,s+.04,0,.42,-.22,.22,'plain',iron,'flrb'); f.box(s-.04,s+.04,.42,.86,-.26,-.2,'plain',iron,'flrb'); } for (let i=0;i<3;i++) f.box(-.9,.9,.42,.47,-.2+i*.15,-.09+i*.15,'plain',wood,'fbtu'); for (const y of [.58,.74]) f.box(-.9,.9,y,y+.11,-.2,-.16,'plain',wood,'fbtu'); const [x,z]=xy(u,v); solid(x,.55,z,1.8,.7,.5,TOWN.yaw+a); };
  const bin=(u,v,a)=>{ const f=street(u,v,a); f.box(-.34,.34,0,1.18,-.36,.36,'plain',0x1f2224,'flrb'); f.box(-.42,.42,1.18,1.26,-.44,.44,'plain',0x2b2f31,'flrbtu'); f.front(-.2,.2,.86,1.06,.37,'plain',0x050606); f.front(-.26,.26,.16,.74,.37,'plain',0x3f6b4f); const [x,z]=xy(u,v); solid(x,.8,z,.7,1.2,.75,TOWN.yaw+a); };
  for (const [u,s] of [[33.5,-1],[62,-1],[95.5,-1],[131,-1],[168,-1],[205,-1],[-62,-1],[-100,-1],[-150,-1],[-184,-1],[30.5,1],[67,1],[104,1],[141,1],[196,1],[-42,1],[-76,1],[-122,1],[-172,1]]) { const v=s<0?-12.4:11.6, a=s<0?N:S; seat(u,v,s<0?S:N); bin(u+2.3,v-s*.2,a+PI); }
  seat(273.5,-27.78,S);
}
