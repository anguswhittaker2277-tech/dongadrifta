// The story, played right through by robots in the real yard on a controlled clock: off the board, off the card for the one before, and
// from its letter in the world. A moment of each part of a mission, failed, then that part again from scratch and on to the end; what's
// kept; and everything put back where it was. Then doing nothing, giving up, the phone, an error, and mates about.
// Serve the checkout on port 3000. --mobile has a look at every part of it on an emulated phone, at five sizes of screen, with taps.
// Name missions (or idle, mates, music, dialogue) to do only those. (What's said, what's kept and how a mission runs: check-story.mjs)
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const mobile = process.argv.includes('--mobile'), only = process.argv.slice(2).filter(a=>!a.startsWith('-')), sizes = mobile?[[844,390],[390,844],[667,375],[320,568],[568,320]]:[[1280,720],[960,540]];

function install() {
  // the same rolls of the dice every time (but not the same as whoever else is in the yard), and nothing on the screen half way through fading in
  let seed=7+location.search.length; Math.random=()=>{ seed=seed+0x6D2B79F5|0; let t=Math.imul(seed^seed>>>15,1|seed); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; };
  document.head.appendChild(document.createElement('style')).textContent='*,*::before,*::after{transition:none!important;animation-duration:.001s!important;animation-iteration-count:1!important}';
  const id=s=>document.getElementById(s), lim=v=>Math.max(-1,Math.min(1,v)), dist=(x,z,p=S.pos)=>Math.hypot(x-p.x,z-p.z), wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)), turn=(x,z)=>wrap(Math.atan2(x-S.pos.x,z-S.pos.z)-S.yaw);
  const tapKey=k=>{ for (const t of ['keydown','keyup']) document.body.dispatchEvent(new KeyboardEvent(t,{key:k,code:k.length===1?'Key'+k.toUpperCase():k,bubbles:true,cancelable:true})); }, still=()=>Object.assign(input,{x:0,y:0,rx:0,ry:0,kx:0,ky:0,gas:false,brake:false,hb:false,gasAmt:0,jump:false});
  const posOf=v=>(v.st||v.state).pos, up=t=>SY.btns.some(b=>syUp(b) && t.test(b.label)), dt=1/60, used=new Set(); let B={};      // B: what the robot's got in its head, wiped for each go. used: the cars it's had

  // On foot: run there, and round anything it's stuck on
  const run=(x,z)=>{
    let a=Math.atan2(x-F.pos.x,z-F.pos.z); if ((B.n=(B.n||0)+1)>60) { B.n=0; if (B.at && F.mode==='walk' && dist(...B.at,F.pos)<.6) { B.round=84; B.side=-(B.side||-1); } B.at=[F.pos.x,F.pos.z]; } if ((B.round=(B.round||0)-1)>0) a+=1.5*B.side;
    camYawF=a; input.y=1; return dist(x,z,F.pos);
  };
  // E: whatever there is to press, not more than twice a second
  const press=()=>{ if (B.now-(B.pressed??-9)<.45) return false; B.pressed=B.now; tapKey('e'); return true; };
  // Down the blue line, slower for the bends and on the dirt
  const line=(cap,dirt)=>{
    const W=GD.way; if (!W || activeName==='foot') return; const at=W.find(S.pos.x,S.pos.z,GD.at).at, [tx,tz]=W.spot(at+6+Math.max(0,S.v)*.6); let v=cap;
    for (let d=4;d<110;d+=6) { const p=W.spot(at+d), q=W.spot(at+d+12), t=Math.abs(Math.atan2(p[2]*q[3]-p[3]*q[2],p[2]*q[2]+p[3]*q[3])); if (t>.03) v=Math.min(v,Math.sqrt(36/t+6*Math.max(0,d-8))); }
    v=Math.min(v,Math.sqrt(4.2*Math.max(0,W.len-at-2.5))+.4,S.pos.z<1650 && S.pos.z>300?dirt:99); const e=v-S.v; Object.assign(input,{gas:e>0,gasAmt:Math.max(.12,Math.min(1,e/5)),brake:e<-1.2,x:aimCar({name:activeName,state:S},tx,tz,null,0).str}); return at;
  };
  // After the thieves: at them once they're close, else along the way they went
  const chase=()=>{
    const v=VEH.bomb.state, near=dist(v.pos.x,v.pos.z)<24; let L=B.out||=drvPath(S.pos.x,S.pos.z,101,160)||[[101,160]]; B.road||=[...THF_ROUTE.slice(6),...farmRoad.map(p=>[p.x,p.z])]; B.i??=0;
    if (S.pos.z>150) { L=B.road; let best=1e9; L.forEach((p,i)=>{ const e=dist(...p); if (e<best) { best=e; B.i=i; } }); B.i=Math.min(L.length-1,B.i+1); } else while (B.i<L.length-1 && dist(...L[B.i])<7) B.i++;
    const [tx,tz]=near?[v.pos.x,v.pos.z]:L[B.i], a=aimCar({name:activeName,state:S},tx,tz,near?null:L,B.i), cap=near?Math.hypot(v.vx,v.vz)+9:Math.min(36,a.fast); B.stuck=Math.abs(S.v)<.6?(B.stuck||0)+dt:Math.max(0,(B.stuck||0)-dt); if (B.stuck>1.2) { B.back=1.1; B.stuck=0; }
    if (B.back>0) { B.back-=dt; input.brake=true; input.x=-a.str; } else Object.assign(input,{gas:S.v<cap,gasAmt:1,brake:S.v>cap+3,x:a.str});
  };
  // The monster truck: over there, not through Madman's ute, and back a bit if its nose is in something
  const truck=(x,z,cap,stop=0)=>{
    let dx=x-S.pos.x, dz=z-S.pos.z; const g=Math.hypot(dx,dz)||1, o=vehicleOBB(VEH.ute), ux=o.cx-S.pos.x, uz=o.cz-S.pos.z, on=(ux*dx+uz*dz)/g, off=(uz*dx-ux*dz)/g; if (Math.hypot(ux,uz)<15 && on>-2 && on<g+5 && Math.abs(off)<6.5) { const k=(off>0?1:-1)*(6.5-Math.abs(off))/6.5*1.6, nx=dx+dz*k, nz=dz-dx*k; dx=nx; dz=nz; }
    const e=wrap(Math.atan2(dx,dz)-S.yaw); if (B.back>0) { B.back-=dt; input.brake=true; input.x=Math.sign(e); return g; } B.stuck=Math.abs(S.v)<.7?(B.stuck||0)+dt:0; if (B.stuck>1.6) { B.stuck=0; B.back=1.1; }
    input.x=lim(-e*1.8); const v=cap*(1-Math.min(.7,Math.abs(e)*.5)); if (g<stop) input.brake=S.v>.6; else if (S.v<v) { input.gas=true; input.gasAmt=Math.min(1,.35+(v-S.v)*.2); } else input.brake=S.v>v+3; return g;
  };
  // The rocket launcher: whoever's closest to what they're after, a turn of the wrist at a time, and FIRE once it's got them. on foot (chase): after him, too
  const shoot=chase=>{
    WPN.fire=false; const A=SY.arm; if (!A || SY.hold || SY.want) return; if (up(/roof/i)) return press(); if ((B.rest=(B.rest||0)-dt)>0) return; const to=chase?F.pos:DN, V=new THREE.Vector3(), p=camera.position, c=chase && SY.ppl.get('crispin')?.veh?.state.pos; if (c && F.mode==='walk' && dist(c.x,c.z,F.pos)>18) {
      // after him, round whatever's in the way, whichever way it's looking
      if (!(B.go>B.now)) { if (B.was && dist(...B.was,F.pos)<1) { B.side=-(B.side||1); B.round=B.now+1.3; } B.was=[F.pos.x,F.pos.z]; B.go=B.now+1; }
      const r=Math.atan2(c.x-F.pos.x,c.z-F.pos.z)-camYawF+(B.round>B.now?B.side*1.3:0); input.y=Math.cos(r); input.x=-Math.sin(r);
    }
    if (B.T && !B.T.on()) { B.T=null; B.rest=.35; return; } if ((B.look=(B.look||0)-dt)<0) { B.look=.5; let least=1e9; const old=B.T; B.T=null; for (const T of A.targets()) { if (!T.on() || T.only) continue; T.at(V); const d=dist(V.x,V.z,to)/Math.max(2.5,Math.hypot(T.st?.vx||0,T.st?.vz||0))-(T===old?1.5:0); const far=V.distanceTo(p); if (far<(A.far||190) && d<least && !castHit(p,V.clone().sub(p).normalize(),far-T.r-.6)) { least=d; B.T=T; } } }
    if (!B.T) { if (c) camYawF+=lim(wrap(Math.atan2(c.x-F.pos.x,c.z-F.pos.z)-camYawF))*3*dt; return; } B.T.at(V); const f=camera.getWorldDirection(new THREE.Vector3()), m=2.6*dt, lim2=v=>Math.max(-m,Math.min(m,v)), ey=wrap(Math.atan2(V.x-p.x,V.z-p.z)-Math.atan2(f.x,f.z)), ep=-Math.atan2(V.y-p.y,Math.hypot(V.x-p.x,V.z-p.z))+Math.asin(f.y);
    camYawF+=lim2(ey*9*dt); camPitchF=Math.max(-.75,Math.min(1.15,camPitchF+lim2(ep*9*dt))); lookIdleT=0; WPN.fire=!!A.lock || Math.abs(ey)<.06 && Math.abs(ep)<.08;
  };
  // The minigun: whoever's closest (but anything on its way down on you first), hold it down, and never stand still
  const gun=()=>{
    const A=SY.arm; if (!A || SY.hold || SY.want) return; const V=new THREE.Vector3(), p=camera.position; let T=null, least=1e9; for (const q of A.targets()) if (q.on()) { const d=q.at(V).distanceTo(p)-(q.hot() && q.r>2?60:0); if (d<least) { least=d; T=q; } } input.x=Math.floor(B.now/1.5)%2?.9:-.9; input.y=-.15;
    for (const m of SY.G.gear?.marks||[]) { const dx=F.pos.x-m.x, dz=F.pos.z-m.z, d=Math.hypot(dx,dz)||1, s=Math.sin(camYawF), c=Math.cos(camYawF); if (m.t>0 && d<m.r+1.5) { input.y=(dx*s+dz*c)/d; input.x=(dz*s-dx*c)/d; } }      // (out of the ring)
    if (!T) return;
    T.at(V); camYawF+=wrap(Math.atan2(V.x-p.x,V.z-p.z)-camYawF)*.16; camPitchF+=(Math.max(-1.1,Math.min(.8,.02-Math.atan2(V.y-p.y,Math.hypot(V.x-p.x,V.z-p.z))))-camPitchF)*.16; lookIdleT=0; WPN.fire=true;
  };
  // Whatever's in your hands: whichever Steve's closest and can be seen, from not too close, and round the gear if he can't; out of the fire, and guns, ammo and pies off the ground; and for the big one, round the back of him, or wait till somebody's got him looking the other way
  const hunt=()=>{
    const A=SY.arm, N=SY.G?.night, me=F.pos; if (!A || !N || SY.hold || SY.want) return; if (up(/Sign|Knock/)) press(); const V=new THREE.Vector3(), p=camera.position, L=A.targets().filter(q=>q.on() && q.b && q.b.st!=='scoot'), boss=L.find(q=>q.last), back=boss && Math.abs(wrap(Math.atan2(me.x-boss.b.n.pos.x,me.z-boss.b.n.pos.z)-boss.b.n.yaw))>1.75; let T=null, near=1e9, go=null, mx=0, my=0;
    for (const q of L) { if (q.b.K.boss && (q!==boss || !back && L.some(o=>!o.b.K.boss))) continue; q.at(V); const d=dist(V.x,V.z,me)+(q.b.alert===false && L.some(o=>o.b.alert!==false)?30:0)-(q===boss && back?99:0); if (d<near) { near=d; T=q; } }
    const s=Math.sin(camYawF), c=Math.cos(camYawF), bad=(x,y)=>{ const X=me.x+(s*y-c*x)*2.2, Z=me.z+(c*y+s*x)*2.2; return N.blaze.near(X,Z,1.1) || !!N.crew.about.in(X,Z,.4); }, gun=WPN.cur, W=WEAPONS[gun], get=N.crew.loot.filter(q=>q.i==='pie'?F.hp<70:SY.G.ammo<W.mag*2 || q.gun && !A.guns.includes(q.i)).map(q=>[dist(q.x,q.z,me),q]).sort((a,b)=>a[0]-b[0])[0]; if (get && get[0]<26) go=get[1];
    if (T) {
      T.at(V); near=dist(V.x,V.z,me); const e=wrap(Math.atan2(V.x-me.x,V.z-me.z)-camYawF), see=!castHit(p,V.clone().sub(p).normalize(),V.distanceTo(p)-.5), want=T===boss?back?6:12:11; camYawF+=e*.1+(Math.random()-.5)*.03; camPitchF+=(Math.atan2(p.y-V.y,Math.hypot(V.x-p.x,V.z-p.z))-camPitchF)*.1; lookIdleT=0;
      my=near>want?1:near<want-(T===boss?1.5:5) || F.hp<45 && T!==boss?-1:0; if (!see) { const w=N.crew.about.path(me.x,me.z,V.x,V.z)[0]; go ||= {x:w[0],z:w[1]}; } if (T===boss && !back) mx=Math.sin(B.now*.4)>0?1:-1; input.run=near>40; if (near<want+8 && Math.abs(e)<.1 && see && (T!==boss || back) && WPN.mag[gun]>0 && !(WPN.reloadT>0) && WPN.cd<=0) WPN.fire=B.now%.5<.2;
    }
    if (go) { const a=Math.atan2(go.x-me.x,go.z-me.z)-camYawF; my=Math.cos(a); mx=-Math.sin(a); } if ((mx || my) && bad(mx,my) || N.blaze.near(me.x,me.z,.9)) for (const [x,y] of [[mx+1,my],[mx-1,my],[1,0],[-1,0],[0,-1],[0,1],[.7,.7],[-.7,.7]]) if ((x || y) && !bad(x,y)) { mx=x; my=y; break; }
    const l=Math.hypot(mx,my)||1; input.x=mx/l; input.y=my/l; input.jump=(mx || my) && F.hp<60 && B.now%1.6<.03; if ((!WPN.mag[gun] || WPN.mag[gun]<W.mag*.5 && near>20) && WPN.ammo[gun]>0 && !(WPN.reloadT>0)) wpnReload();
  };
  // Off the back of the ute: whichever pig's closest and out of the wheat, pointed a bit in front of where he is
  const pigs=()=>{
    WPN.fire=false; const H=SY.G?.night?.pigs, p=camera.position; if (!SY.arm || !H || SY.hold || SY.want) return; let T=null, near=34; for (const a of H.list) if (a.up && (a.big || !a.hid)) { const d=a.pos.distanceTo(p)-(a.big?8:0); if (d<near) { near=d; T=a; } } if (!T) return;
    const V=new THREE.Vector3(T.pos.x+Math.sin(T.yaw)*T.sp*near/90,T.gy+.46*T.s,T.pos.z+Math.cos(T.yaw)*T.sp*near/90), e=wrap(Math.atan2(V.x-p.x,V.z-p.z)-camYawF); camYawF+=e*.11; camPitchF+=(Math.atan2(p.y-V.y,Math.hypot(V.x-p.x,V.z-p.z))-camPitchF)*.11; lookIdleT=0; if (Math.abs(e)<.07 && WPN.mag.shotgun>0 && !(WPN.reloadT>0) && WPN.cd<=0) WPN.fire=B.now%.4<.2;
  };
  const at=(a,b)=>PL.spot(a,b), move=(name,x,z,yaw,v)=>{ syCar(name,x,z,yaw); S.v=v; S.vx=Math.sin(yaw)*v; S.vz=Math.cos(yaw)*v; camInit=false; };

  // Who does what in each part of each mission. (No robot: it's only a scene.)
  // Bird's Eye: the drone to wherever the goal says, and the crop duster down the line of whatever's being served next
  const bird=()=>{
    const E=SY.G?.feast, say=SY.goal?(typeof SY.goal.text==='function'?SY.goal.text():SY.goal.text):''; if (SY.pour) SY.pour.held=false; if (!E || SY.want) return; const bend=v=>Math.sign(v)*Math.abs(v)**.7;
    if (activeName==='drone') {
      const A=VEH.drone.st; if (A.landed && !B.up) { input.y=1; return; } B.up=true; const c=SY.ppl.get('crispin').pos, [ca,cb]=PL.local(c.x,c.z), q=/Madman/.test(say)?null:/lunch on/.test(say)?[ca,cb,9,ca,cb]:/plans/.test(say)?[47,-39.3,4.6,48,-29.7]:/hear|listen/.test(say)?[ca-8,cb+4,7,ca,cb]:[36,-20,9,48,-37];
      const [gx,gz]=q?at(q[0],q[1]):[A.home.pos.x,A.home.pos.z], [lx,lz]=q?at(q[3],q[4]):[gx,gz], dx=gx-A.pos.x, dz=gz-A.pos.z, d=Math.hypot(dx,dz), k=Math.min(1,d/14)/(d||1), s=Math.sin(A.yaw), c2=Math.cos(A.yaw);
      input.ry=lim(dx*k*s+dz*k*c2); input.rx=lim(-dx*k*c2+dz*k*s); input.y=lim((funH(A.pos.x,A.pos.z)+(q?(d>45?16:q[2]):14)-A.pos.y)*.5); input.x=q || d>6?lim(-wrap(Math.atan2(lx-A.pos.x,lz-A.pos.z)-A.yaw)*1.3):0;
      if ((up(/photo/) || up(/Drop/) && E.sight.material.color.getHex()===0xff4a32) && (B.hover=(B.hover||0)+dt)>.3 && press()) B.hover=0;
    } else if (activeName==='duster' && E.F && !E.F.dead) {
      const P=E.F, A=P.st, T=P.aim?.(); if (!T) return; const d=dist(T.x,T.z,A.pos), e=wrap(Math.atan2(T.x-A.pos.x,T.z-A.pos.z)-A.yaw); if (Math.abs(e)<.8 && d>22 && d<(T.way?120:200)) input.x=bend(lim(-e*4)); input.y=-bend(lim((funH(T.x,T.z)+12-A.pos.y)*.25)); SY.pour.held=!!P.good?.(...P.land) && P.pow>.5;
    }
  };
  const robots={
    piece:[()=>{ const p=VEH.bmw.state.pos; if (activeName!=='foot' || seqBusy()) return; if (dist(p.x,p.z+2,F.pos)<1) press(); else run(p.x,p.z+2); }, chase],      // (between it and the ute)
    cake:[null, ()=>{      // (the whole five kilometres of it takes four minutes: just the start, on to the dirt, and through the gate)
      const W=B.W||=SY.G.road({x:S.pos.x,z:S.pos.z},at(...PL.AT.drop)), go=d=>{ const [x,z,a,b]=W.spot(d); move('ute',x,z,Math.atan2(a,b),12); }; B.d=W.find(S.pos.x,S.pos.z,B.d??null).at; if (!B.hop && B.d>240) { B.hop=1; go(B.d=4170); } else if (B.hop===1 && B.d>4360) { B.hop=2; go(B.d=4560); } line(22,13);
    }],
    night:[pigs,hunt,hunt,hunt],
    eye:[null,bird,null,bird,bird],
    royal:[null, ()=>{
      if (F.mode!=='walk') return; let best=null, near=1e9; for (const [k,n] of SY.ppl) if (/^steve/.test(k) && !n.ko && npcAlive(n)) { const d=dist(n.pos.x,n.pos.z,F.pos)+(n.sy.fight?0:4); if (d<near) { near=d; best=n; } } if (!best) return;
      const d=dist(best.pos.x,best.pos.z,F.pos); camYawF=Math.atan2(best.pos.x-F.pos.x,best.pos.z-F.pos.z); if (d>1.15) input.y=1; if (d<1.55 && (B.swing=(B.swing||0)-dt)<=0) { F.yaw=camYawF; melStart('punch'); B.swing=.34; }
    }, ()=>{ if (F.mode!=='walk') return; if (up(/pie/)) return press(); const L=SY.ppl.get('lilsteve').pos, [x,z]=SY.btns.some(b=>/Give/.test(b.label))?[L.x,L.z]:townPoint(82.4,10.2); if (dist(x,z,F.pos)>.5) run(x,z); }],
    brew:[null, ()=>{      // (on the pig: round what's coming, over what there's no way round, and through the pies)
      const C=SY.G.peek||=[], v=Math.max(6,C.v||14), me=C.l||0; let want=0, least=1e9; for (let u=-5;u<=5;u+=.5) { let c=Math.abs(u)*.02+Math.abs(u-me)*.05; for (const [k,d,x] of C) { const g=Math.abs(u-x); if (d<-1.5 || d>42) continue; if (k==='ball' && g<2.1) c+=60/(1+d); if (k==='hat' && g<1.5) c+=30/(1+d); if (k==='pie' && d>0 && g<1.2) c-=6/(4+d); } if (c<least) { least=c; want=u; } }
      input.x=lim((me-want)*.9); input.jump=C.some(([k,d,x])=>d>0 && (k==='stub' && d<v*.42 || k==='hat' && d<v*.32 && Math.abs(x-me)<1.3));
    }, gun, gun],
    valet:[null, ()=>{ const R=B.R||=[...farmRoad.filter(p=>p.distance>430 && p.distance<880).map(p=>[p.x,p.z]),at(-1,-14),at(6,-2),at(20,0)]; B.i??=0; while (B.i<R.length-1 && dist(...R[B.i])<(B.i>R.length-5?7:14)) B.i++; truck(...R[B.i],24); },
      ()=>{ const row=[[19.5,-4],[18.5,-11.5],[46,-11.5],[48,-3],[30,-2]]; B.r??=0; if (GOLF.cars.some(w=>!w.flat)) { if (truck(...at(...row[B.r]),B.r===2?7:6)<4) B.r=(B.r+1)%row.length; } else { if (PL.local(S.pos.x,S.pos.z)[0]>58) B.in=true; truck(...at(...(B.in?[84,1]:[60,9])),12); } },
      ()=>{
        const live=GOLF.bugs.filter(w=>!w.out), o=vehicleOBB(VEH.ute); if (/Get to/.test(SY.goal?.text) && !live.length) { truck(...at(60,8),6,3); return; } let best=null, least=1e9;
        for (const w of live) { const p=w.st.pos, k=dist(p.x,p.z)+(Math.hypot(p.x-o.cx,p.z-o.cz)<8?40:0)+Math.abs(turn(p.x,p.z))*9; if (k<least) { least=k; best=w; } } if (best) { const p=best.st.pos, v=best.st.v*.35; truck(p.x+Math.sin(best.st.yaw)*v,p.z+Math.cos(best.st.yaw)*v,13); }
      }],
    launch:[null, ()=>shoot(), ()=>shoot(), ()=>{ if (up(/button/)) press(); else run(-14.4,-38.5); }, ()=>{
      if (!SY.view || !SY.goal) return; const R=MT.R, v=R.vel.clone().normalize(), d=GOLF.place.ball.getWorldPosition(new THREE.Vector3()).sub(R.pos); input.x=lim(-wrap(Math.atan2(d.x,d.z)-Math.atan2(v.x,v.z))*3); input.y=lim((Math.atan2(d.y,Math.hypot(d.x,d.z))-Math.asin(v.y))*3);
    }, ()=>shoot(true)],
  };

  const gear=()=>JSON.stringify([...IMPL.list.map(I=>I.hitch),VEH.evion.state.pos].map(p=>[Math.round(p.x),Math.round(p.z)]));      // (where the things that get towed are, and the header)
  const crop=()=>{ let n=0; for (const v of cropTexture.image.data) n+=v; return n; };      // (how the cotton and the wheat look, all of it)
  const worn=()=>{ const u=DAZZA.ppl?.u; return JSON.stringify([DAZZA.hat.visible,Math.round(DAZZA.hipL.rotation.z*100)/100+0,u && [u.uSt.value.toArray(),...['uSh','uSh2','uPa','uShoe'].map(k=>u[k].value.getHex())]]); };      // (what Dazza's got on)
  window.yard={
    run(code) { return eval(code); },      // (the game's a module: this reaches inside it)
    step(seconds) { for (let i=Math.round(seconds*60);i-->0;) updateWorld(dt,dt); },
    now() { return {id:SY.M?.id,part:SY.run?SY.run.i:-1,of:SY.run?.stages.length,scene:SY.scene,end:SY.end?.ph||'',why:SY.end?.why||'',on:activeName,mode:F.mode,goal:SY.goal?id('twChip').innerText.replace(/\s+/g,' '):'',card:!!SY.ui?.sheet.classList.contains('show'),x:SY.x,t:SY.t,said:SY.line?.text||'',oops:window.__storyErr?String(window.__storyErr.stack).slice(0,500):''}; },
    // Get on with this part of it till it's over, or the mission is, or it's been that long. idle: just stand there. watch: don't skip the scenes
    play(max,{idle=false,watch=false}={}) {
      const R=SY.run, i=R?.i, said=[], shots=new Set(); let t=0, L=null, C=null, G=''; B={now:0}; STB.on=false; if (!R) return this.now();
      while (t<max && SY.run===R && R.i===i && !SY.end) { still(); if (SY.scene) { if (!watch) tapKey('Escape'); } else if (!idle) robots[SY.M.id][i]?.(); updateWorld(dt,dt); WPN.fire=false; B.now=t+=dt; for (const k of SY.cars) used.add(k); const g=SY.goal?id('twChip').innerText.replace(/\s+/g,' '):''; if (g.replace(/[\d: ]+/g,'')!==G) { G=g.replace(/[\d: ]+/g,''); said.push(t.toFixed(1)+'s ['+g+'] '+activeName+' '+[plRealPos().x,plRealPos().z].map(Math.round)); } if (SY.line!==L && (L=SY.line)) said.push(L.who+': '+L.text); if (SY.cam!==C && (C=SY.cam)) shots.add(C); }
      still(); STB.on=true; return {...this.now(),took:t,lines:said,shots:shots.size};
    },
    // Till the picture's black and back again: that's a mission starting, or a card coming up
    settle(what,max=9) { let t=0; while (t<max && !eval(what)) { updateWorld(dt,dt); t+=dt; } return !!eval(what); },
    // The same part again: R, twice, or failing it and the button on the card
    again(how) { if (how==='r') { tapKey('r'); updateWorld(dt,dt); const said=id('toast').textContent; tapKey('r'); return said; } SY.run.fail('Only a test'); this.settle('SY.ui.sheet.classList.contains("show")'); return id('sySheet').innerText; },
    // Where everything is: to hold up against how it was before
    look() { used.clear(); return {hour:WX.hour,mode:WX.mode,on:worn(),crop:crop(),gear:gear()}; },
    left(was) {
      const out=[], me=plRealPos(); if (/\bsy|twjob/.test(document.documentElement.className)) out.push('the screen’s still in it: '+document.documentElement.className); for (const k of ['run','end','scene','hold','goal','cam','view','G','line']) if (SY[k]) out.push('SY.'+k); if (SY.ppl.size+SY.props.length+SY.btns.length+SY.tags.length) out.push('people, props or buttons');
      if (TW.target || TW.ui.mark?.visible) out.push('its marker'); if (SY.arm || SY.guns || WPN.cur || WPN.owned.rpg || WPN.proj.length) out.push('the rocket launcher'); if (WPN.burns.length || new THREE.Vector3(0,1,0).applyQuaternion(DN.root.quaternion).y<.999) out.push('a fire, or the dunny on a lean'); if (FX || worn()!==was.on) out.push('the look of it, or what you’ve got on '+worn()+was.on); for (const n of NPC.list) if (!n.veh && Math.abs(n.root.scale.x-n.s)>1e-3 || n.s<.8 || n.s>1.3) out.push(n.name+' is '+n.root.scale.x+' of a person'); if (SY.crew || SY.nodogs || GOLF.bugs.some(w=>w.root.visible)) out.push('crew, dogs or buggies'); if (!VEH.ute.model.box.visible) out.push('no toolbox on the ute');
      for (const k of used) { const v=VEH[k], p=posOf(v), h=k==='bomb' || k==='patrol'?null:HOME[k]; if (v.wrecked || WPN.VD[k]?.wrecked || h && Math.hypot(p.x-h.x,p.z-h.z)>1.5 && Math.hypot(p.x-me.x,p.z-me.z)>50 && !(v.npc && !v.npc.sy)) out.push('the '+k+' at '+Math.round(p.x)+','+Math.round(p.z)); }      // (home, or left where you can get back in it)
      for (const n of NPC.list) if (n.sy) out.push(n.name+' is still in it'); else if (n.pos.y-groundAt(n.pos.x,n.pos.z,n.pos.y+1,n.pos.y)>1.2) out.push(n.name+' is up in the air'); for (const n of ['Madman','Dima','Matt','Angus']) { const q=NPC.list.find(m=>m.name===n); if (!q || q.ko || !insideYard(q.pos.x,q.pos.z)) out.push(n+' isn’t home'); }
      if (crop()!==was.crop || SOLIDS.length || workLight.userData.off || F.rollT>0) out.push('burnt or flattened crop, something to hide behind or the torch'); if (gear()!==was.gear) out.push('the harvest gear: '+gear()+' not '+was.gear); if (SY.tray || SY.spot || F.low) out.push('the back of the ute, or bent over');
      if (Math.abs(WX.hour-was.hour)>.4 || WX.mode!==was.mode) out.push('it’s '+WX.hour+' '+WX.mode); if (F.hp<100 || F.dead || !DAZZA.root.visible && activeName==='foot' && !F.fp || !['walk','seated'].includes(F.mode)) out.push('you’re '+F.mode+' '+F.hp); return out;
    },
    // A gun shoots where it's pointed and nobody helps: three goes a good bit wide of a Steve who's standing still, then three right at him
    straight() {
      const C=SY.G.night.crew, b=C.list.find(q=>q.up && !q.K.sign), n=b.n, V=new THREE.Vector3(), put=a=>{ const x=F.pos.x+Math.sin(a)*9, z=F.pos.z+Math.cos(a)*9; n.pos.set(x,funH(x,z),z); };
      let at=0; for (let a=0;a<6.2;a+=.3) { put(a); b.T.at(V); const o=new THREE.Vector3(F.pos.x,F.pos.y+1.6,F.pos.z); if (!castHit(o,V.clone().sub(o).normalize(),9.5)) { at=a; break; } }
      const go=off=>{ for (let i=0;i<40;i++) { put(at); still(); b.T.at(V); const p=camera.position; camYawF=Math.atan2(V.x-p.x,V.z-p.z)+off; camPitchF=Math.atan2(p.y-V.y,Math.hypot(V.x-p.x,V.z-p.z)); lookIdleT=0; updateWorld(dt,dt); } b.hurt=0; for (let i=0;i<3;i++) wpnShoot(WEAPONS.shotgun); const h=b.hurt; b.hurt=0; return h; };
      C.hold=true; const out=[go(.17),go(0),SY.arm.lock]; C.hold=false; return out;
    },
    // What they drop is yours: one of each of them goes down in front of you, and then another lot the same. Nobody else does anything. [what you've got after the first lot, what's in your hands after each one, bullets after the first lot and after the second]
    loot() {
      const N=SY.G.night, C=N.crew, kinds=['pistol','nailer','revolver','sawn','smg','rifle'], put=k=>{ C.lay(k,F.pos.x+Math.sin(F.yaw),F.pos.z+Math.cos(F.yaw),0,40); for (let i=0;i<4;i++) { still(); updateWorld(dt,dt); } return WPN.cur; };
      C.hold=true; C.clear(); N.blaze.fire.rate=0; WPN.cd=WPN.reloadT=0; F.hp=100; const hands=kinds.map(put), has=[...SY.arm.guns], first=SY.G.rounds; WPN.cd=WPN.reloadT=0; kinds.forEach(put); return {hands,has,first,second:SY.G.rounds,still:[...SY.arm.guns]};
    },
    // The one in your hands runs out, and then all of them do. [what you end up holding, whether there's a couple of boxes on their way, what you've got a bit later]
    dry() {
      const N=SY.G.night, C=N.crew, was=WPN.cur, go=s=>{ for (let i=0;i<s*60;i++) { still(); updateWorld(dt,dt); } }; C.hold=false; WPN.mag[was]=WPN.ammo[was]=0; go(.7); const then=WPN.cur; for (const k of SY.arm.guns) WPN.mag[k]=WPN.ammo[k]=0; go(2.4); const boxes=C.loot.filter(q=>q.i==='ammo'), b=boxes[0], n=boxes.length; go(1); if (b) { F.pos.x=b.x; F.pos.z=b.z; go(.3); } return {was,then,boxes:n,rounds:SY.G.rounds};
    },
    // The holes on the way with the cake, and how many of them there's nothing lying over but their own pink ring
    holes() {
      const hats=SY.props.find(o=>o.isInstancedMesh && o.count>9), M=new THREE.Matrix4(), at=Array.from({length:hats.count},(_,i)=>{ hats.getMatrixAt(i,M); return [M.elements[12],M.elements[14]]; });
      return {holes:at.length,off:Math.max(...at.map(([x,z])=>GD.way.find(x,z).gap)),line:GD.way.pts.length};
    },
    // Anything that's on the screen but doesn't fit on it, or has something else on top of it
    fits(sel) { const out=[]; for (const e of document.querySelectorAll(sel)) { const r=e.getBoundingClientRect(); if (!r.width) continue; if (r.left<-1 || r.top<-1 || r.right>innerWidth+1 || r.bottom>innerHeight+1) out.push((e.id||e.textContent)+' is off the screen'); else if (e.tagName==='BUTTON') { const q=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2); if (q && !e.contains(q)) out.push((e.id||e.textContent)+' is under '+(q.id||q.className)); } } return out; },
    // What the story puts up while you're playing, against itself and everything else you need to see or touch
    clash() {
      const see=e=>{ const r=e.getBoundingClientRect(), s=getComputedStyle(e); return r.width>1 && r.height>1 && s.visibility!=='hidden' && +s.opacity>.1; }, all=[...document.querySelectorAll('#twChip,#syBar,#sySub,#toast,#sySkip,#minimap,#conditions,#topright,#speedo,#machineName,#stick,#stickR,#gas,#brake,#hbrake,#jump,#hpbar,#mPunch,#mKick,#wFire,#wPill,#sySnap,#sprayBig,#thr,#rudL,#rudR,#act button')].filter(see), out=[];
      const name=e=>e.id||e.textContent; for (const a of all.filter(e=>/^(twChip|syBar|sySub|toast|sySkip)$/.test(e.id))) { const r=a.getBoundingClientRect(); if (r.left<-1 || r.top<-1 || r.right>innerWidth+1 || r.bottom>innerHeight+1) out.push(a.id+' is off the screen'); for (const b of all) { const q=b.getBoundingClientRect(); if (a!==b && !a.contains(b) && !b.contains(a) && r.left<q.right-1 && r.right>q.left+1 && r.top<q.bottom-1 && r.bottom>q.top+1) out.push(name(a)+' over '+name(b)); } } return [...new Set(out)];
    },
  };
}

const wait = ms=>new Promise(r=>setTimeout(r,ms));
async function open(browser,errors,query='?solo=1',viewport=mobile?{width:844,height:390}:{width:960,height:540}) {
  const context=query.context||await browser.newContext({viewport,screen:viewport,isMobile:mobile,hasTouch:mobile}), p=await context.newPage(), url='http://127.0.0.1:'+(process.env.PORT||3000)+'/'+(query.q||query);
  p.on('pageerror',e=>errors.push(String(e.stack||e).slice(0,500))); p.on('console',m=>{ if (m.type()==='error' && !/ERR_|net::|only a test/i.test(m.text())) errors.push(m.text().slice(0,500)); });
  await p.addInitScript(()=>{ (localStorage.setItem('wfy.sound','0'),localStorage.setItem('wfy.adult','1')); localStorage.setItem('wfy.gfx','"low"'); localStorage.setItem('wfy.owner','"1"'); localStorage.setItem('wfy.mpname','"Tester"'); if (!localStorage.getItem('wfy.fun')) localStorage.setItem('wfy.fun','{"met":true,"hush":{"tip":1,"board":1}}'); });
  await p.route(url,async route=>{ const response=await route.fetch(), body=(await response.text()).replace('renderer.setAnimationLoop(frame);','('+install.toString()+')(); window.oneFrame=frame;'); await route.fulfill({response,body}); });
  await p.goto(url,{waitUntil:'domcontentloaded',timeout:120000}); await p.waitForFunction(()=>window.__game?.ready && __game.VEH.bmw.doors,null,{timeout:150000});
  await p.evaluate(async()=>{ await document.fonts.ready; const all='GS.ready && HV.ready && CF.ready && MT.ready && MM.ready && AG.ready && DM.ready && !!M8.model && !!GOLF.place'; for (const t0=performance.now(); performance.now()-t0<9e4 && !yard.run(all);) { yard.step(1/60); await new Promise(r=>setTimeout(r,25)); } if (!yard.run(all)) throw Error('the yard never finished loading'); yard.step(1.5); }); return p;
}
const tools = (p,tap=sel=>mobile?p.tap(sel,{timeout:20000}):p.click(sel,{timeout:20000}))=>({
  tap, run:code=>p.evaluate(c=>yard.run(c),code), now:()=>p.evaluate(()=>yard.now()), step:s=>p.evaluate(s=>yard.step(s),s), play:(max,o)=>p.evaluate(([m,o])=>yard.play(m,o),[max,o]), settle:(what,max)=>p.evaluate(([w,m])=>yard.settle(w,m),[what,max]),
  // It's started: that waits for the voices and the title, which are in real time
  async begun() { for (let i=0;i<400;i++) { const s=await p.evaluate(()=>{ yard.step(.05); return yard.run('SY.run?1:SY.busy?0:-1'); }); if (s) { assert.equal(s,1,'it started'); return; } await wait(40); } assert.fail('it never started'); },
  // Giving up: a row in the menu that says what you'd be giving up, and makes sure
  async quit() {
    await tap('#menubtn'); assert.match(await p.innerText('#outbtn'),/^Give up: \w/); const i=await p.evaluate(()=>yard.now().part); await tap('#outbtn'); assert.match(await p.innerText('#outbtn'),/sure/i); assert.equal(await p.evaluate(()=>yard.now().part),i,'once is a slip'); await tap('#outbtn');
    assert.ok(await p.evaluate(()=>yard.settle('!SY.run && !SY.end')),'given up'); assert.ok(!await p.isVisible('#menuPanel') && !await p.isVisible('#outbtn'));
  },
  // every size of screen
  async each(what) { const was=p.viewportSize(); for (const [width,height] of sizes) { await p.setViewportSize({width,height}); await p.evaluate(()=>yard.step(.5)); await what(width+'x'+height); } await p.setViewportSize(was); },
});

// One mission from the first scene to the card at the end. start: how to set it going
async function mission(p,id,start,out) {
  const {tap,run,now,play,settle,begun}=tools(p), was=await p.evaluate(()=>yard.look()), t0=Date.now(), owed=await run('SY.book.m.owe'), had=await run('SY.book.stars("'+id+'")'); await start(); await begun(); let s=await now(); assert.equal(s.id,id); const parts=s.of, goes=[];
  for (let i=0;i<parts;i++) {
    s=await now(); assert.equal(s.part,i,id+' is up to part '+(i+1)+' '+JSON.stringify(s)); const last=i===parts-1;
    if (i && !last && !(id==='eye' && i===2)) {      // a couple of seconds of it, the way you'd get there, then the same part again (but for the one that's all talk)
      s=await play(3,{idle:true}); assert.ok(s.part===i && !s.end && !s.oops,id+' part '+(i+1)+' gets going '+JSON.stringify(s)); if (i%2) { if (id==='night') await run('WPN.mag[WPN.cur]=WEAPONS[WPN.cur].mag; for (const q of SY.G.night.crew.loot) q.x+=400; void 0'); assert.match(await p.evaluate(()=>yard.again('r')),/R again/); }      // (R's for reloading, unless it's full. And nothing to walk over just then)
       else { const card=await p.evaluate(()=>yard.again('fail')); assert.match(card,/Mission failed[\s\S]*Only a test/i); await tap('#sySheet [data-sy=again]'); }
      assert.ok(await settle('SY.run && !SY.end && SY.t<1'),id+' part '+(i+1)+' starts again'); assert.equal((await now()).part,i);
      if (id==='cake' && i===1) { await settle('!!GD.way',6); const a=await p.evaluate(()=>yard.holes()); assert.ok(a.holes>20 && a.off<6 && a.line>100,'the potholes are on the way there '+JSON.stringify(a)); assert.equal(await run('VEH.ute.model.box.visible'),false,'the toolbox stays home'); }
    }
    let go=1; for (;;go++) {
      s=await play(last?90:240,{watch:id==='piece' && !i}); assert.equal(s.oops,'',id); if (id==='piece' && !i) assert.ok(s.lines.length>12 && s.shots>5,'the first scene, watched '+JSON.stringify(s)); if (s.end!=='fail') break;
      assert.ok(go<3,id+' part '+(i+1)+', three goes at it: '+s.why+'\n'+s.lines.join('\n')); await settle('SY.ui.sheet.classList.contains("show")'); await tap('#sySheet [data-sy=again]'); assert.ok(await settle('SY.run && !SY.end')); }
    assert.ok(s.part>i || s.end==='pass',id+' part '+(i+1)+' gets finished '+JSON.stringify(s)); goes.push(Math.round(s.took)+(go>1?'s ('+go+' goes)':'s'));
  }
  assert.ok(await settle('!SY.end && SY.ui.sheet.classList.contains("show")'),id+' has a card at the end'); const card=await p.innerText('#sySheet'); assert.match(card,last(id)?/end of chapter 1/i:/mission passed/i); assert.ok(!/undefined|NaN/.test(card),card); assert.deepEqual(await p.evaluate(()=>yard.fits('#sySheet .yardCard,#sySheet .btns button')),[]);
  const kept=await run('STORE.get("wfy.story")'), stars=await run('SY.book.stars("'+id+'")'); assert.ok(kept.done[id] && stars>=1 && stars>=had && kept.owe>=owed,'it’s kept'); assert.equal((card.match(/★/g)||[]).length || stars,stars); assert.deepEqual(await p.evaluate(w=>yard.left(w),was),[],id+' puts everything back');
  out.push(id+' '+stars+'★ '+goes.join(', ')+' in '+Math.round((Date.now()-t0)/1000)+'s'); return card;
}
const ALL = ['piece','cake','night','eye','royal','brew','valet','launch'], last = id=>id===ALL.at(-1), wanted = id=>!only.length || only.includes(id);
const done = (p,id)=>p.evaluate(L=>{ yard.run('SY.ui?.sheet.classList.remove("show"); void 0'); for (const m of L) yard.run('SY.book.stars("'+m+'") || SY.book.pass("'+m+'",[false,false],0); void 0'); },ALL.slice(0,ALL.indexOf(id)));

// Off the board, off the card of the one before, and off its letter in the world
const starts = {
  board:(p,id)=>async()=>{ const {tap}=tools(p); await tap('#funBtn'); await tap('#challengeNav [data-section=story]'); await tap('#story [data-sy=go][data-id='+id+']'); },
  next:(p,id)=>async()=>{ const {tap}=tools(p); await tap('#sySheet [data-sy=go][data-id='+id+']'); },
  letter:(p,id)=>async()=>{ const {tap,run,step,settle}=tools(p); await settle('SY.black<=0'); await run('if (activeName!=="foot") setActive("foot"); { const [x,z]=syAtOf(ST.MISSION.'+id+'); standFarmerAt({x,y:funH(x,z),z},0); } TW.wakeT=0; void 0'); for (let i=0;i<60 && !await p.locator('#act [data-id="sy:go"]').count();i++) { await step(.2); await wait(50); } assert.ok(await settle('SY.mark?.userData.want && SY.mark.userData.id==="'+id+'"',3),'there’s a letter for '+id+' '+await run('JSON.stringify([SY.book.next?.id,activeName,plRealPos(),SY.mark?.position,SY.busy,!!SY.run,!!SY.end,syAway()])')); await tap('#act [data-id="sy:go"]'); },
};
async function some(browser,errors,list,first,out) {
  const L=list.filter(wanted); if (!L.length) return; const p=await open(browser,errors); let was=null; for (const id of L) { const how=id===list[0]?first:was===ALL[ALL.indexOf(id)-1] && id!=='royal'?'next':'letter'; if (how!=='next') await done(p,id); await mission(p,id,starts[how](p,id),out); was=id; } await p.context().close();
}

// Their guns: pick them up, swap them, run out of bullets, and get some more. swap: how you get to the next one (tapping its name, or G). On a phone with more than two it's a list, and everything slows down
async function guns(p,swap) {
  const run=c=>p.evaluate(c=>yard.run(c),c), cur=()=>run('WPN.cur'), one=await run('SY.arm.guns.length'), g=await p.evaluate(()=>yard.loot()); assert.equal(one,1,'just the one to start with'); assert.deepEqual(g.hands,['pistol','nailer','revolver','sawn','smg','rifle'],'the first of each of them goes in your hands'); assert.deepEqual([...g.has].sort(),['nailer','pistol','revolver','rifle','sawn','shotgun','smg'],'and you keep the lot'); assert.equal(g.second-g.first,240,'more of the same is more bullets '+JSON.stringify(g)); assert.equal(g.still.length,7);
  const was=await cur(); await run('WPN.reloadT=0; WPN.cd=0; void 0'); await swap(); await p.evaluate(()=>yard.step(.2));
  if (mobile) { assert.ok(await run('SY.wheel && STRUCTS.slowT>0'),'the list’s up, and everything’s slowed down'); assert.equal(await p.locator('#wChoices [data-w]:visible').count(),7); assert.deepEqual(await p.evaluate(()=>yard.fits('#wChoices button')),[]); await p.tap('#wChoices [data-w=revolver]'); await p.evaluate(async()=>{ for (let i=0;i<12;i++) { oneFrame(); await new Promise(r=>setTimeout(r,30)); } }); assert.deepEqual(await run('[!!SY.wheel,STRUCTS.slowT>0,WPN.cur]'),[false,false,'revolver'],'that one, and back to normal'); } else assert.notEqual(await cur(),was,'the next one along');
  const d=await p.evaluate(()=>yard.dry()); assert.ok(d.then!==d.was && d.then,'it’s empty, so it’s on to another one '+JSON.stringify(d)); assert.ok(d.boxes===2 && d.rounds>5,'and when they all are, somebody chucks you a couple of boxes '+JSON.stringify(d)); return 'seven guns: picked up, swapped, run dry and filled up again';
}

// Doing nothing, giving up, the phone ringing, and a bug in it
async function idle(browser,errors,out) {
  const p=await open(browser,errors), {tap,run,now,step,play,settle,begun,quit}=tools(p), was=await p.evaluate(()=>yard.look()), begin=(id,i)=>run('SY.book.open=()=>true; syStart("'+id+'",'+i+'); void 0').then(begun);
  for (const [id,i,why,max] of [['piece',1,/got away/i,90],['launch',1,/dunny|toilet/i,90],['launch',5,/got away|golf buggy/i,90],['royal',1,/./,150],['eye',1,/pranged/i,20],['eye',4,/They got/i,150],['brew',1,/fell off the pig/i,90],['brew',2,/shot by a pig/i,90],['brew',3,/golf ball/i,120],['night',1,/wheat.s gone/i,20],['night',2,/shot by a bloke called Steve/i,150],['night',3,/edged by Steve from Grounds/i,150]]) {
    await begin(id,i); let s=id==='eye'?await (async()=>{ await play(2); await run('VEH.drone.st.pos.y=40; VEH.drone.st.landed=false; wpnVehDamage(VEH.drone,999,new THREE.Vector3(0,-1,0),"shot"); void 0'); return play(max,{idle:true}); })():id==='night' && i===1?await (async()=>{ for (let k=0;k<60 && !(await now()).goal;k++) await play(1); await run('{ const F=SY.G.night.blaze.fire; for (const [x,z] of [[-30,350],[10,345],[40,365],[-25,390],[15,395],[45,410],[-30,430],[10,440],[45,445]]) F.gone(x,z,34); } void 0'); return play(max,{idle:true}); })():id==='night' && i===2?await (async()=>{ for (let k=0;k<60 && !await run('!!SY.arm && !SY.scene && !SY.want && SY.G.night.crew.up.length>0');k++) await play(1,{idle:true}); const [wide,on,lock]=await p.evaluate(()=>yard.straight()); assert.ok(wide===0 && on>0 && lock===null,'no aiming for you with a gun '+[wide,on,lock]); out.push(await guns(p,()=>p.keyboard.press('g'))); await run('syQuit(); void 0'); await settle('!SY.run && !SY.end'); await begin(id,i); return play(max,{idle:true}); })():await play(max,{idle:true}); assert.ok(s.end==='fail' && why.test(s.why),id+', doing nothing: '+JSON.stringify(s)); out.push('nothing done in '+id+': “'+s.why+'” after '+Math.round(s.took)+'s');
    await settle('SY.ui.sheet.classList.contains("show")'); assert.match(await p.innerText('#sySheet'),why); await tap('#sySheet [data-sy=quit]'); assert.ok(await settle('!SY.run && !SY.end')); await step(.4); assert.deepEqual(await p.evaluate(w=>yard.left(w),was),[],'given up '+id); assert.ok((await now()).on==='foot');
  }
  await begin('night',0); for (let k=0;k<60 && !await run('!!SY.tray && !!SY.arm && !SY.scene && !SY.want');k++) await play(1,{idle:true}); await play(9,{idle:true}); const ride=await run('[VEH.ute.state.v,F.pos.y-funH(F.pos.x,F.pos.z),Math.hypot(F.pos.x-VEH.ute.state.pos.x,F.pos.z-VEH.ute.state.pos.z),SY.G.night.pigs.list.filter(a=>a.there).length]'); assert.ok(ride[0]>3 && ride[1]>.8 && ride[2]<2 && ride[3]>0,'you’re on the back of it, it’s going, and there’s pigs '+ride);
  await quit(); await step(.6); assert.deepEqual(await p.evaluate(w=>yard.left(w),was),[],'given up on the back of the ute'); assert.ok(await run('Math.abs(F.pos.y-groundAt(F.pos.x,F.pos.z,F.pos.y+1,F.pos.y))<.2'),'and you’re stood on something');
  await begin('valet',2); await play(3); await quit(); assert.ok(await settle('!SY.black'),'and it’s light again'); await tap('#menubtn'); assert.ok(!await p.isVisible('#outbtn'),'and there’s nothing to give up on now'); await tap('#menuClose'); assert.deepEqual(await p.evaluate(w=>yard.left(w),was),[],'given up half way');
  await run('delete SY.book.open; SY.test=true; SY.book.m.rung=""; SY.ringT=0; void 0'); assert.ok(await settle('!!SY.ring',60),'the phone rings'); await tap('#syCall [data-sy=answer]'); await step(.1); assert.match(await p.innerText('#syCall'),/The Boss[\s\S]*Later[\s\S]*Go now/i); await tap('#syCall [data-sy=go]'); await begun(); assert.deepEqual([(await now()).id,(await now()).part],['piece',0]);
  await run('SY.run.also((function*(){ yield; throw Error("Only a test"); })()); void 0'); await step(.2); assert.match(await p.innerText('#toast'),/tripped/); assert.ok(await run('/Only a test/.test(window.__storyErr)')); await run('window.__storyErr=null; void 0'); await step(.4); assert.deepEqual(await p.evaluate(w=>yard.left(w),was),[],'after a bug');
  await run('resetAll(); void 0'); await begin('piece',1); await play(1); await run('resetAll(); void 0'); await step(.5); assert.deepEqual(await p.evaluate(w=>yard.left(w),was),[],'the yard reset in the middle of it'); await p.context().close();
}

// Somebody else in the yard: it's for one. And out of the public yard for it, and back in after
async function mates(browser,errors,out) {
  const c=await browser.newContext({viewport:{width:640,height:360}}), live=p=>p.evaluate(()=>{ yard.run('drawFrame=()=>{}; void 0'); setInterval(()=>oneFrame(),30); }), until=async (p,code,what,ms=40000)=>{ for (const t=Date.now();Date.now()-t<ms;await wait(100)) if (await p.evaluate(c=>!!yard.run(c),code)) return; assert.fail(what+' '+await p.evaluate(()=>yard.run('JSON.stringify({me:MP.me,name:MP.name,status:MP.status,booted:PUB.booted,ask:document.getElementById("nameAsk")?.className,on:MP.on,pub:MP.pub,host:MP.host,peers:MP.peers.size,busy:SY.busy,run:SY.run?.i,end:SY.end?.ph,want:PUB.wanted,retry:PUB.retryT})'))); };
  const a=await open(browser,errors,{context:c,q:'?mp=local&public=1&pubrole=host'}); await live(a); await until(a,'MP.on && MP.pub && MP.host','the public yard opens'); const b=await open(browser,errors,{context:c,q:'?mp=local&public=1'}); await live(b);      // (one after the other: there's nobody to say hello to till it's open)
  await until(b,'MP.on && MP.pub && MP.peers.size','and somebody turns up'); await until(a,'MP.peers.size','the host sees them');
  await b.evaluate(()=>yard.run('syStart("piece"); void 0')); await until(b,'SY.run && !MP.on','out of the yard for the story'); await until(a,'!MP.peers.size','and gone from everybody else’s'); await wait(1200); await b.evaluate(()=>yard.run('syQuit(); void 0')); await until(b,'!SY.run && !SY.end && MP.on && MP.pub && MP.peers.size','back in after'); await b.evaluate(()=>yard.run('mpLeave(); void 0')); await a.evaluate(()=>yard.run('PUB.wanted=false; mpLeave(true); void 0')); await wait(600);
  await a.evaluate(()=>yard.run('mpStart(true,"TEST",true); void 0')); await wait(600); await b.evaluate(()=>yard.run('PUB.wanted=false; mpStart(false,"TEST",true); void 0')); await until(b,'MP.on && !MP.pub && MP.peers.size','a mate’s yard'); await until(a,'MP.peers.size','with both in it');
  for (const p of [a,b]) { await p.evaluate(()=>yard.run('toastT=0; syStart("piece"); void 0')); await wait(200); assert.match(await p.evaluate(()=>document.getElementById('toast').textContent),/one-player/); assert.ok(await p.evaluate(()=>yard.run('!SY.run && !SY.busy && !sySpot(9999) && !SY.mark?.visible')),'no letters about'); }
  await c.close(); out.push('mates: out of the public yard and back, and not in a mate’s');
}

// On a phone: every part of every mission with a line, a message and the buttons up at once, at every size, then the cards and the phone
async function phone(browser,errors,list,out) {
  const p=await open(browser,errors), {tap,run,now,step,play,settle,begun,each,quit}=tools(p); let taps=0; await run('SY.book.open=()=>true; void 0');
  for (const id of list) for (let i=0,n=1;i<n;i++) {
    await run('syStart("'+id+'",'+i+'); void 0'); await begun(); n=await run('SY.run.stages.length'); if (id==='brew' && !i) { for (let k=0;k<200 && !await run('!!SY.pickN');k++) { await step(.2); if (await run('!SY.pickN && !!SY.line && SY.line.t>.45')) await p.touchscreen.tap(200,150); } await each(async size=>assert.deepEqual(await p.evaluate(()=>yard.fits('#syPick,#syPick button,#sySkip')),[],'what to say, '+size)); assert.equal(await p.locator('#syPick button:visible').count(),3); await tap('#syPick button:nth-of-type(3)'); assert.ok(await settle('!SY.pickN && SY.line?.text==="Mate."',4),'and that’s what he says'); } if (await settle('SY.scene',2)) { await settle('SY.line && SY.black<=0',12); await each(async size=>{ assert.deepEqual(await p.evaluate(()=>[...yard.fits('#sySkip,#sySub'),...yard.clash()]),[],id+' '+(i+1)+', the scene, '+size); }); await settle('SY.line && SY.line.t>.6 || !SY.scene',12); if (await run('SY.scene && !!SY.line')) { const said=(await now()).said; await p.touchscreen.tap(200,150); await step(.05); assert.notEqual((await now()).said,said,'a tap goes on to the next line'); taps++; } if (await run('SY.scene')) await tap('#sySkip'); }
    if (i===n-1) { await play(90); assert.ok(await settle('!SY.end && SY.ui.sheet.classList.contains("show")'),id+' gets to its card'); await cards(id+'’s card'); await tap('#sySheet [data-sy=x]'); break; }
    if (!i) { await p.evaluate(()=>yard.settle('!SY.scene && !!SY.goal && SY.black<.01 || SY.run?.i>0',20)); } await settle('!SY.scene && !SY.hold && !!SY.goal && SY.black<.01 || SY.view && !!SY.goal',25); if (!(await now()).goal) { await run('syStop(); void 0'); continue; }
    await step(.5); await run('toast("Dented: front left",60); syLine("madman","Eleven years I’ve had that ute. Never washed it once. That’s how you look after a ute."); void 0'); await each(async size=>{ assert.deepEqual(await p.evaluate(()=>[...yard.clash(),...yard.fits('#act button')]),[],id+' '+(i+1)+', playing it, '+size); }); await run('toastT=0; document.getElementById("toast").classList.remove("show"); void 0');
    if (id==='night' && i===2) { assert.equal(await run('document.documentElement.classList.contains("syguns")'),false,'nothing to swap to yet'); out.push(await guns(p,()=>tap('#wPill'))); }
    if (id==='eye' && i===1) for (const big of [false,true]) { await each(async size=>{ await run('SY.G.snap(Object.assign(document.createElement("canvas"),{width:480,height:360}),"Whose FARM?",'+big+'); void 0'); assert.deepEqual(await p.evaluate(big=>[...(big?[]:yard.clash()),...yard.fits('#sySnap')],big),[],'the '+(big?'big ':'')+'photo, '+size); }); await run('SY.G.snap(null); void 0'); }      // (the big one's for scenes, when there's nothing else up)
    if (i%2) await quit(); else { await run('SY.run.fail("You parked on Madman’s ute"); void 0'); await settle('SY.ui.sheet.classList.contains("show")'); await cards('failing '+id); await tap('#sySheet [data-sy=quit]'); assert.ok(await settle('!SY.run && !SY.end')); }
  }
  async function cards(what) { await each(async size=>{ assert.deepEqual(await p.evaluate(()=>{ const c=document.querySelector('#sySheet .yardCard').getBoundingClientRect(); return [...yard.fits('#sySheet .yardCard,#sySheet .btns button'),...[...document.querySelectorAll('#sySheet .yardCard *')].filter(e=>e.getBoundingClientRect().right>c.right+1).map(e=>e.textContent+' sticks out')]; }),[],what+' '+size); }); }
  if (list.includes('piece')) {
    await run('delete SY.book.open; SY.test=true; SY.book.m.rung=""; SY.ringT=0; void 0'); assert.ok(await settle('!!SY.ring',60),'the phone rings'); await each(async size=>assert.deepEqual(await p.evaluate(()=>yard.fits('#syCall,#syCall button')),[],'ringing '+size)); await tap('#syCall [data-sy=answer]'); await step(.1); await each(async size=>assert.deepEqual(await p.evaluate(()=>yard.fits('#syCall,#syCall button')),[],'on the phone '+size)); await tap('#syCall [data-sy=x]');
    await tap('#funBtn'); await tap('#challengeNav [data-section=story]'); await each(async size=>{ const r=await p.evaluate(()=>{ const b=document.getElementById('chalBody'), c=document.getElementById('chalCard').getBoundingClientRect(); return {n:document.querySelectorAll('#story .fn-job').length,wide:b.scrollWidth>b.clientWidth+1,off:c.left<0||c.right>innerWidth||c.top<0||c.bottom>innerHeight,bad:/undefined|NaN|null/.test(document.getElementById('story').innerText)}; }); assert.deepEqual(r,{n:8,wide:false,off:false,bad:false},'the story page '+size); });
  }
  assert.ok(taps>=list.length,'lines you can tap past'); out.push('phone: '+list.join(', ')); await p.context().close();
}

// Unlike the accelerated mission runs, let the audio clock run in real time.
async function dialogue(browser,errors,out) {
  const p=await open(browser,errors), {run,step,begun,play}=tools(p);
  await run('setSound(true); VOX.on=true; voxLoad()');
  await p.waitForFunction(()=>yard.run('!!VOX.head'));
  const spoken=await run(`(async()=>{
    const results=[];
    for (const [who,n,lines,phrase,speak,quick] of [
      ['ag',AG.n,AG_L,'Does that make sense?',()=>agSay('wrongDrone',4,true),()=>agSay('refill',4,true)],
      ['mt',MT.n,MATT_L,'Aww man…',()=>mtSay('fixNone'),()=>mtSayMine('pickWreck',4)]
    ]) {
      const clips=VOX.head[who], key=voxNorm(phrase), take=clips[key];
      const missing=Object.values(lines).flat().filter(text=>!clips[voxNorm(FARM_TAKES.get(text)?.base || text)]);
      F.pos.copy(n.pos); SPK.floor=null; n.asideUntil=0;
      delete clips[key]; speak();
      const full=n.bub.bx.textContent, info=FARM_TAKES.get(full);
      const [base]=await Promise.all([voxBuf(clips[voxNorm(info.base)])]);
      const fallback=VOX.cur[who].length===1 && VOX.cur[who][0].buffer===base;
      quick();
      const cooled=!n.bub.bx.textContent.includes(phrase);
      if (!take) throw Error('Missing recorded line for '+who+': '+phrase);
      clips[key]=take;
      n.asideUntil=NPC.t; speak();
      const buffers=await Promise.all(info.parts.map(t=>voxBuf(clips[voxNorm(t)])));
      const ordered=VOX.cur[who].length===2 && buffers.every((b,i)=>b && VOX.cur[who][i].buffer===b);
      voxStop(who);
      // The same recording plays on its own in Chapter 1.
      syLine(who==='ag'?'angus':'matt',phrase);
      const audio=await voxBuf(take);
      const story=audio?.duration>.3 && SY.src?.buffer===audio;
      syHush();
      results.push({who,full,fallback,cooled,ordered,story,missing});
    }
    return results;
  })()`);
  assert.match(spoken[0].full,/ Does that make sense\?$/);
  assert.match(spoken[1].full,/^Aww man… /);
  for (const {who,fallback,cooled,ordered,story,missing} of spoken) {
    assert.deepEqual(missing,[],who+' original recordings');
    assert.ok(fallback && cooled && ordered && story,JSON.stringify(spoken));
  }
  await run('setSound(false); SY.book.open=()=>true; void 0');
  for (const [mission,part,line] of [['eye',0,'angus: Loaded and ready. Go get it.'],['valet',0,'matt: Aww man…'],['launch',3,'matt: Aww man…']]) {
    await run('syStart("'+mission+'",'+part+'); void 0'); await begun();
    const scene=await play(75,{watch:true,idle:true});
    assert.equal(scene.lines.filter(t=>t===line).length,1,mission+' '+scene.lines.join('\n'));
    await run('syStop()'); await step(.6);
  }
  await p.close();
  out.push('Angus and Matt in three scenes, extra takes in order, cooldown and original audio fallback');
}

async function music(browser,errors,out) {
  const p=await open(browser,errors), {run,step,begun}=tools(p);
  await run('setSound(true); VOX.on=false; SY.book.open=()=>true; void 0');
  const until = expr=>p.waitForFunction(code=>yard.run(code),expr,{timeout:15000});
  const cues=[['piece',1,'diesel'],['brew',1,'pig'],['brew',2,'giants'],['brew',3,'crispin'],
    ['valet',3,'buggies'],['night',0,'pig'],['night',2,'convoy'],['night',3,'pursuit'],['launch',1,'convoy'],['launch',5,'pursuit']];
  for (const [mission,part,cue] of cues) {
    await run('syStart("'+mission+'",'+part+'); void 0');
    await begun();
    for (let i=0;i<50 && !await run('!!SY.tune');i++) { if (mission==='night') await run('if (SY.scene) syCut(); void 0'); await step(.2); }
    assert.equal(await run('SY.tune'),cue,mission+' stage '+part);
    await step(.05);
    await until('syTune(); !!SY.score?.source');
    const [name,start,end,duration,rate,level]=await run('(()=>{const s=SY.score.source;return [SY.score.name,s.loopStart,s.loopEnd,s.buffer.duration,s.playbackRate.value,SY.score.level]})()');
    assert.equal(name,cue);
    assert.ok(start>0 && end<duration && end-start>=40 && rate===1 && level>0);
    if (cue==='diesel') {
      assert.ok(await run('VOX.on=true; syLine("dazza","Testing"); syTune(); SY.score.level')<level);
      assert.equal(await run('syHush(); VOX.on=false; syTune(); SY.score.level'),level);
      assert.equal(await run('SY.scene=true; syTune(); SY.score.level'),0);
      await run('SY.scene=false; syTune()');
    }
    await run('syStop()');
    await step(.6);
    assert.ok(await run('!SY.score && !SY.tune'));
  }
  await run('__game.enterNow("bmw"); radioCycle()');
  assert.equal(await run('activeName'),'bmw');
  const tracks=await run('RADIO_TRACKS');
  for (const [i,title] of tracks.entries()) {
    await until('RAD.index==='+i+' && !RAD.player.paused && RAD.player.currentTime>.08').catch(async e=>{
      console.error(title,await run('[RAD.index,RAD.st,activeName,RAD.player.currentTime,RAD.player.paused,AU.ctx.state,RAD.player.error?.message]'));
      throw e;
    });
    assert.ok(await run('RAD.player.duration>80 && !RAD.player.loop'),title);
    if (!i) {
      await run('setSound(false); radioTick()');
      assert.ok(await run('RAD.player.paused'));
      await run('setSound(true); radioTick()');
      await until('!RAD.player.paused');
    }
    // A simple file server may not support seeking by byte range.
    if (i<tracks.length-1) await run('RAD.player.dispatchEvent(new Event("ended"))');
  }
  await run('radioCycle(); radioCycle()');
  await until('RAD.index===0 && RAD.player.currentTime>.05');
  await run('setActive("foot"); radioTick()');
  assert.ok(await run('!RAD.st && RAD.player.paused'));
  await p.close();
  out.push('Nine music cues, voice ducking, cutscene, exit, radio rotation and mute');
}

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader'],proxy:process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY,bypass:'127.0.0.1'}:undefined}), errors=[], out=[];
  try {
    if (wanted('dialogue')) await dialogue(browser,errors,out);
    if (wanted('music')) await music(browser,errors,out);
    if (mobile) { const L=ALL.filter(wanted); await Promise.all([0,1,2].map(k=>L.filter((m,i)=>i%3===k)).filter(l=>l.length).map(l=>phone(browser,errors,l,out))); }
    else await Promise.all([some(browser,errors,['piece','cake','brew'],'board',out),some(browser,errors,['night','eye','royal'],'letter',out),some(browser,errors,['valet','launch'],'board',out),(async()=>{ if (wanted('idle')) await idle(browser,errors,out); if (wanted('mates')) await mates(browser,errors,out); })()]);
    assert.deepEqual(errors,[]); console.log((mobile?'Phone':'Desktop')+' passed the story'+(only.length?': '+only.join(', '):'')); for (const l of out) console.log('  '+l);
  } finally { if (errors.length) console.error(errors.slice(0,4)); if (process.exitCode || errors.length) for (const l of out) console.error('  '+l); await browser.close(); }
})().catch(e=>{ console.error(e); process.exitCode=1; });
