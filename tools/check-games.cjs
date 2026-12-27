// Every game on the THINGS TO DO board, played by robots in the real yard on a controlled clock: tapped on the board, played, scored,
// played again and stopped. Then somebody new's first minute, starting from awkward spots, and two mates comparing scores.
// Serve the checkout on port 3000. --mobile does it on an emulated phone, with taps. (The rules themselves: check-fun.mjs)
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const mobile = process.argv.includes('--mobile');

function install() {
  // the same rolls of the dice every time
  let seed=11; Math.random=()=>{ seed=seed+0x6D2B79F5|0; let t=Math.imul(seed^seed>>>15,1|seed); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; };
  const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)), lim=v=>Math.max(-1,Math.min(1,v)), to=(x,z)=>wrap(Math.atan2(x-S.pos.x,z-S.pos.z)-S.yaw), id=s=>document.getElementById(s);
  const press=(el,up,x=innerWidth/2,y=innerHeight/2)=>el.dispatchEvent(new PointerEvent(up?'pointerup':'pointerdown',{bubbles:true,cancelable:true,pointerId:7,pointerType:'touch',button:0,clientX:x,clientY:y}));
  const ramp=()=>{ input.gas=true; input.gasAmt=1; input.brake=false; input.x=S.air?0:lim(-(S.pos.z-78)*.12+(S.yaw-Math.PI/2)*2); };
  const pad=()=>id('funPad'), M={};
  const robots={
    skid(G) { const [x,z]=SKID_RINGS[G.i], d=to(x,z), v=Math.hypot(S.vx,S.vz); input.gas=v<14; input.gasAmt=1; input.brake=false; input.x=lim(-d*2.2); input.hb=Math.abs(d)>.5 && v>7; M.still=v<1.2 && FUN.t>3?(M.still||0)+1:input.brake?M.still:0; if (M.still>60) { input.gas=false; input.brake=true; if (M.still>150) M.still=0; } },
    send(G) { ramp(); if (!G.boost && S.pos.x>SEND.strip) { press(id('funHit')); press(id('funHit'),true); } },
    fmx() { ramp(); if (S.air && S.airT>.3 && !M.tricked) { M.tricked=true; fmxTap('back'); } },
    land() { const A=VEH.para.st, x=DROP[0]-A.pos.x, z=DROP[1]-A.pos.z, up=A.pos.y-funH(A.pos.x,A.pos.z), far=Math.hypot(x,z), need=far/Math.max(1,up); input.x=need<4 && far<60 && up>12?1:lim(-2*wrap(Math.atan2(x,z)-A.yaw)); input.y=need>9?.3:need<6.5?-Math.min(1,(6.5-need)*.3):0; },
    crush() {
      const L=FUNP.wrecks.filter(w=>w.ph==='sit'), far=w=>Math.hypot(w.root.position.x-S.pos.x,w.root.position.z-S.pos.z); if (!M.w || M.w.ph!=='sit') M.w=L.sort((a,b)=>far(a)-far(b))[0]; if (!M.w) return;
      const d=to(M.w.root.position.x,M.w.root.position.z); if ((M.back=Math.max(0,(M.back||0)-1))===0 && far(M.w)<7 && Math.abs(d)>1.2) M.back=50; input.brake=M.back>0; input.gas=!M.back && (Math.abs(S.v)<9 || far(M.w)<5); input.gasAmt=1; input.x=M.back?(d>0?1:-1):lim(-d*2);
    },
    cans(G) { if ((M.wait=(M.wait||0)-1/60)>0) return; const i=G.C.cans.findIndex((c,i)=>c.st==='up' && !c.stub && funTins.shown[i]>.5), c=G.C.cans[i]; if (!c) return; M.wait=.5; const p=funPx(funTins.root.localToWorld(new THREE.Vector3(-c.side,c.up+.117,c.out))); M.off=M.off||p[0]<0||p[0]>innerWidth||p[1]<0||p[1]>innerHeight; press(pad(),false,...p); press(pad(),true,...p); },
    // eight good ones, then it's left alone and the next straight one bowls you
    cricket(G) { const C=G.C; if (C.st!=='fly' || C.shot!==null || C.balls>8 || C.t<C.D.at-PITCH.swing) return; const b=pad().querySelector('[data-id="'+C.D.line+'"]'); press(b); press(b,true); },
    fish(G) { const A=G.A, hold=A.st==='aim'?A.out<.8:A.st==='fight'?A.line<.62 && !(A.runs && A.pull>.5):A.st==='ready' || (A.st==='bite' && A.t>.35) || (A.st==='lost' && A.t>1); if (hold!==!!M.held) { M.held=hold; press(pad(),!hold); } },
  };
  window.yard={
    run(code) { return eval(code); },      // (the game's a module: this reaches inside it)
    step(seconds) { for (let i=Math.round(seconds*60);i-->0;) updateWorld(1/60,1/60); },
    let() { Object.assign(input,{gas:false,brake:false,hb:false,x:0,y:0,gasAmt:0}); },
    // Play it till it's over. quick: how much of the clock's left once it's got going
    play(name,quick) {
      for (const k in M) delete M[k]; STB.on=false; let t=0, most=0, chip='', how='';
      while (FUN.g && FUN.ph!=='over' && t<130) { robots[name](FUN.g); this.step(1/60); t+=1/60; if (quick && t>3 && FUN.g) { const C=FUN.g.C||FUN.g; C.left=Math.min(C.left,quick); quick=0; } most=Math.max(most,camera.fov); if (t>1 && !chip) { chip=id('twChip')?.innerText.replace(/\s+/g,' '); how=id('toast').classList.contains('show')?id('toast').textContent:''; } }
      this.let(); const said=FUN.res; this.step(2.2); STB.on=true; return {t,chip,most,how:how===FN.ACT[name].how,off:!!M.off,ph:FUN.ph,big:said?.big,stars:said?.stars,rows:said?.rows.length,next:said?.next,card:id('funSheet').classList.contains('show')};
    },
    // Laps don't need driving to check the clock, the stars and the ghost: be at one marker after the next.
    lap(course,pace) {
      const C=COURSES[course], v=activeVeh(), A=v.kind==='air'?v.st:null, at=(p,q)=>{ const yaw=Math.atan2(q.x-p.x,q.z-p.z); if (A) { A.pos.set(p.x,p.y,p.z); A.vel.set(0,0,0); } else funPut(p.x,p.z,yaw); }, P=[...C.P,C.P[0]]; let seen=0, split='';
      STB.on=false; for (let i=0;i<P.length;i++) { at(P[i],P[i+1]||P[1]); for (let k=0;k<pace*60;k++) { this.step(1/60); if (GHO.mesh?.visible) seen++; } const said=id('funSay')?.textContent; if (/^[−+]/.test(said)) split=said; }
      this.step(2); STB.on=true; return {ph:FUN.ph,big:FUN.res?.big,stars:FUN.res?.stars,tag:FUN.res?.tag,next:FUN.res?.next,seen,split,card:id('funSheet').classList.contains('show')};
    },
    // Nothing solid where a game's played. (The grain shed and some of the machinery turn up a second or two after the rest does.)
    clear() {
      syncWalls(); const walls=[...WALLS.boxes.values()].filter(b=>b.on), cars=Object.keys(VEH).map(k=>[k,vehSt(VEH[k])?.pos]).filter(q=>q[1]), out=[];
      const near=(b,x,z)=>{ const m=b.inv, y=b.lo+.1, a=m[0]*x+m[4]*y+m[8]*z+m[12], c=m[2]*x+m[6]*y+m[10]*z+m[14]; return Math.hypot(Math.max(0,Math.abs(a)-b.h[0]),Math.max(0,Math.abs(c)-b.h[2])); };
      const look=(what,x,z,r)=>{ const y=funH(x,z); for (const b of walls) if (b.hi>y+.35 && b.lo<y+3 && near(b,x,z)<r) out.push(what+' has a '+b.part.kind+' in the way'); for (const [k,p] of cars) if (Math.hypot(p.x-x,p.z-z)-2<r) out.push(what+' has the '+k+' in the way'); };
      for (let x=SEND.x;x<60;x+=3) look('the big ramp',x,SEND.z,4); for (const [x,z] of SKID_RINGS) look('a skid ring',x,z,8); look('the X',...DROP,16); for (const [x,z] of CRUSH.slots) look('a wreck',x,z,6); look('the slug gun',RANGE.x,RANGE.z,5); return [...new Set(out)];
    },
    state() { return {game:FUN.id,ph:FUN.ph,on:activeName,mode:F.mode,html:document.documentElement.className,card:id('funSheet')?.classList.contains('show'),target:!!TW.target,body:DAZZA.root.visible,acts:[...id('act').children].map(b=>b.dataset.id),drift:DRIFTM}; },
    // Anything that's on the screen but doesn't fit on it, or has something else on top of it.
    fits(sel) { const out=[]; for (const e of document.querySelectorAll(sel)) { const r=e.getBoundingClientRect(); if (!r.width) continue; if (r.left<-1 || r.top<-1 || r.right>innerWidth+1 || r.bottom>innerHeight+1) out.push((e.id||e.className)+' is off the screen'); else if (e.tagName==='BUTTON') { const q=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2); if (q && !e.contains(q)) out.push((e.id||e.textContent)+' is under '+(q.id||q.className)); } } return out; },
    signs() { const out=[]; for (const s of SIGNS) { const x=s.x+Math.sin(s.yaw)*1.8, z=s.z+Math.cos(s.yaw)*1.8; standFarmerAt({x,y:funH(x,z),z},s.yaw+Math.PI); this.step(.3); const want=s.id==='board'?'fun:board':'fun:play:'+s.id; if (!this.state().acts.includes(want)) out.push(s.id+': '+this.state().acts); if (Math.hypot(F.pos.x-x,F.pos.z-z)>1.2) out.push(s.id+' has something in front of it'); } return out; },
    showMe() {
      const none=[], slow=[]; standFarmerAt({x:184,y:1,z:33},0); this.step(.2);
      for (const t of FN.LIST) if (t.go) { const t0=performance.now(); BOOK.m.did={}; funWay(t.id); this.step(.1); const ms=performance.now()-t0; if (!FUN.go && Math.hypot(...funSpot(t.go).map((v,i)=>v-[F.pos.x,F.pos.z][i]))>6) none.push(t.id); else if (FUN.go && !(GD.way?.pts.length>1)) none.push(t.id+' has no line'); if (ms>700) slow.push(t.id+' '+Math.round(ms)+' ms'); funWayOff(); }
      return {none,slow};
    },
    // Machines left right where it's about to be played go home, with their trailer, and tractors' tools go back to the lot. Then another car for the same go: it isn't
    // put down on top of the last one, and it drives off. And with Madman's ute shoved across the buggy's spot, the buggy goes out in front
    // of it. Everything starts at home, and the backpackers keep out of the cars: on a joyride they knock the parked ones about.
    inTheWay() {
      const pinch=npcPickVehicle; npcPickVehicle=()=>null; resetAll();
      const st=n=>VEH[n].kind==='air'?VEH[n].st:n===activeName?S:VEH[n].state, off=n=>Math.hypot(st(n).pos.x-HOME[n].x,st(n).pos.z-HOME[n].z), I=IMPL.list[0], left=IMPL.list[1], bay=q=>Math.hypot(q.hitch.x-q.D.hitch[0],q.hitch.z-q.D.hitch[1])+(implOwner(q)?99:0); if (activeName!=='foot') setActive('foot'); standFarmerAt({x:150,y:funH(150,40),z:40},0);
      IMPL.hooked=I; vehFix(VEH.buggy,SEND.x+3,SEND.z,1,true); vehFix(VEH.tractor,20,SEND.z,1,true); vehFix(VEH.truck,36,SEND.z,1,true); funTow(VEH.truck); left.hitch.set(SEND.x-1,homeY(SEND.x-1,SEND.z+8.5),SEND.z+8.5); left.yaw=0; implPlace(left); const A=VEH.gyro.st; A.pos.set(52,funH(52,SEND.z),SEND.z); A.landed=true; placeAircraft(VEH.gyro); this.step(.8); const before=['buggy','tractor','truck','gyro'].map(off).every(d=>d>9) && bay(I)>99 && bay(left)>9;
      FUN.upAt=0; funPlay('send',{car:'bmw'}); this.step(.3); const home=['buggy','tractor','truck','gyro'].map(off), bays=[I,left].map(bay), h0=m8TruckHitch('truck'), tow=Math.hypot(TIP.hitch.x-h0[0],TIP.hitch.z-h0[1])+Math.abs(wrap(TIP.yaw-h0[2]));
      funAct('fun:car'); this.step(.3); const car=FUN.car, last=off('bmw'), x=S.pos.x; STB.on=false; input.gas=true; input.gasAmt=1; this.step(1.5); this.let(); STB.on=true; const went=S.pos.x-x; funEnd(); S.v=0; setActive('foot'); resetImplements(); this.step(.3);
      const h=HOME.buggy; vehFix(VEH.ute,h.x+.6,h.z-.9,h.yaw-.35,true); vehFix(VEH.buggy,SEND.x+3,SEND.z,1,true); FUN.upAt=0; funPlay('send',{car:'bmw'}); this.step(.1); const p=st('buggy').pos, out=[p.x-h.x,p.z-h.z].map(v=>Math.round(v*10)/10+0), a=vehicleOBB(VEH.buggy), b=vehicleOBB(VEH.ute);
      const over=[[a,b],[b,a]].some(([p,q])=>[-1,-.5,0,.5,1].some(i=>[-1,0,1].some(j=>{ const x=p.cx+p.fx*p.hl*i+p.lx*p.hw*j-q.cx, z=p.cz+p.fz*p.hl*i+p.lz*p.hw*j-q.cz; return Math.abs(x*q.fx+z*q.fz)<q.hl && Math.abs(x*q.lx+z*q.lz)<q.hw; })));
      funEnd(); S.v=0; setActive('foot'); mmParkHome(); npcPickVehicle=pinch; this.step(.3); return {before,home:Math.max(...home),bays:Math.max(...bays),tow,car,last,went,out,over};
    },
    // A big skid that ends in a spin: it's worth nothing, it isn't your best one, and the card says what you lost.
    lostSkid() {
      FUN.upAt=0; funPlay('skid'); const G=FUN.g; STB.on=false; input.gas=true; input.gasAmt=1; this.step(.4); const go=(chain,rings,hit)=>{ G.rings=rings; drift.chain=chain; drift.since=0; this.step(1/60); if (hit) scoreDrift(1/60,10,0,5); else { drift.since=2.1; scoreDrift(1/60,10,0,0); } this.step(1/60); };
      go(400,1); go(4000,4,true); const lost=G.lost, top=G.top; G.left=.01; this.step(.2); this.let(); STB.on=true; const said=FUN.res, row=said.rows.find(r=>r[0]==='Best skid')[1]; this.step(2); const text=id('funSheet').innerText; funEnd(); this.step(.3); setActive('foot'); return {lost,top,big:said.big,row,told:/You lost a [12]\d,\d\d\d skid/.test(text)};
    },
    // Start one from somewhere you wouldn't expect. It either starts or says why not, and nothing's left behind.
    awkward() {
      const out={}, go=(name,set,game,car)=>{ if (activeName!=='foot') setActive('foot'); F.dead=0; F.hp=100; standFarmerAt({x:150,y:funH(150,40),z:40},0); this.step(.2); set(); id('toast').textContent=''; FUN.upAt=0; funPlay(game,{car}); const at=FUN.id; this.step(1); const why=id('toast').textContent; funEnd(); this.step(.6); out[name]=[at,at?activeName:why]; };
      go('dead',()=>{ F.dead=3; F.hp=0; },'cans'); F.dead=0; F.hp=100;
      go('flying',()=>{ enterVehicle('para',true); input.y=1; this.step(8); input.y=0; },'skid');
      go('drone up',()=>{ enterVehicle('drone',true); input.y=1; this.step(4); input.y=0; },'cricket');
      go('in the tub',()=>{ standFarmerAt({x:SA.tub.x+1.6,y:funH(SA.tub.x+1.6,SA.tub.z),z:SA.tub.z},0); saTubIn(); this.step(.6); },'fish'); if (saSitting()) saStandUp();
      go('dancing',()=>{ startEmote(EMOTES.find(e=>e.bpm).id); this.step(.5); },'send');
      go('towing',()=>{ enterVehicle('tractor',true); const I=IMPL.list[0]; S.pos.set(I.hitch.x,I.hitch.y,I.hitch.z); implHook(I); this.step(1); },'loop','tractor'); if (IMPL.hooked) { S.v=0; setActive('foot'); resetImplements(); }
      go('on a silo',()=>{ const b=ladBase(ladSilos().find(siloOk)); standFarmerAt({x:b.x,y:funH(b.x,b.z),z:b.z+.5},Math.PI); this.step(.3); ladAct('lad:up'); this.step(1); },'cans'); if (F.mode==='climb') ladAct('lad:off'); this.step(3); F.dead=0; F.hp=100;
      go('armed',()=>{ wpnTake('pistol'); wpnSelect('pistol'); this.step(.3); },'cricket');
      go('mid-lap',()=>{ enterVehicle('bmw',true); const p=COURSES.ground.P[0]; S.pos.set(p.x,funH(p.x,p.z),p.z); this.step(.5); },'crush');
      go('mid-game',()=>{ funPlay('cricket'); this.step(2); },'send');
      go('in a wreck',()=>{ enterVehicle('bmw',true); wpnVehDamage(VEH.bmw,9999,new THREE.Vector3(0,-1,0),'crash'); this.step(.5); },'skid','bmw');
      go('nonsense',()=>{},'nope'); funPlay('fish'); this.step(1); resetAll(); this.step(1); out.reset=this.state(); return out;
    },
  };
}

const wait = ms=>new Promise(r=>setTimeout(r,ms));
async function open(context,errors,query) {
  const p=await context.newPage(), url='http://127.0.0.1:3000/'+query;
  p.on('pageerror',e=>errors.push(String(e.stack||e).slice(0,400))); p.on('console',m=>{ if (m.type()==='error' && !/ERR_|net::/.test(m.text())) errors.push(m.text().slice(0,300)); });
  await p.addInitScript(()=>{ (localStorage.setItem('wfy.sound','0'),localStorage.setItem('wfy.adult','1')); localStorage.setItem('wfy.gfx','low'); });
  await p.route(url,async route=>{ const response=await route.fetch(), body=(await response.text()).replace('renderer.setAnimationLoop(frame);','('+install.toString()+')(); window.oneFrame=frame;'); await route.fulfill({response,body}); });
  await p.goto(url,{waitUntil:'domcontentloaded',timeout:120000}); await p.waitForFunction(()=>window.__game?.ready && __game.VEH.bmw.doors,null,{timeout:150000}); await p.evaluate(async()=>{ await document.fonts.ready; const all='GS.ready && HV.ready && CF.ready && MT.ready && MM.ready && AG.ready && DM.ready && !!M8.model'; for (let i=0;i<600 && !yard.run(all);i++) { yard.step(1/60); await new Promise(r=>setTimeout(r,25)); } if (!yard.run(all)) throw Error('the yard never finished loading'); }); return p;
}
const tools = p=>({
  tap:sel=>mobile?p.tap(sel,{timeout:4000}):p.click(sel,{timeout:4000}),
  // stopping's in the menu, out of the way of the buttons you play with
  async stop(what) { const buttons=await p.$$eval('#act button',L=>L.map(b=>b.dataset.id)); assert.ok(!buttons.some(id=>/quit|nolap/.test(id)),what+': nothing to stop it by accident '+buttons); await this.tap('#menubtn'); assert.match(await p.innerText('#outbtn'),/^\s*Stop/,what); await this.tap('#outbtn'); assert.ok(!await p.isVisible('#menuPanel'),what+': and the menu’s shut again'); }, run:code=>p.evaluate(c=>yard.run(c),code), fits:sel=>p.evaluate(s=>yard.fits(s),sel), state:()=>p.evaluate(()=>yard.state()), see:sel=>p.isVisible(sel),
});

// Each one off the board, through to another go and out again.
async function games(p,list) {
  const T=tools(p), {tap,run,fits,state}=T, out=[]; let boots=0;
  for (const [name,quick,least] of list) {
    await tap('#funBtn'); await tap('#games [data-play="'+name+'"]'); assert.equal((await state()).game,name); assert.ok(!await p.isVisible('#chalSheet'));
    let r=await p.evaluate(([n,q])=>yard.play(n,q),[name,quick]); for (let i=0;i<4 && name==='fish' && r.card && !/\d/.test(r.big);i++) { boots++; await wait(380); await tap('#funSheet [data-a=again]'); r={...await p.evaluate(()=>yard.play('fish',0)),how:r.how}; }      // (a boot's worth nothing: throw it back)
    assert.ok(r.ph==='over' && r.card,name+' '+JSON.stringify(r)); assert.match(r.big,/\d/,name+' '+r.big); assert.ok(r.chip && r.how && r.rows>0,name+': its line, how to play it, and what you did '+JSON.stringify(r)); assert.ok(!r.off,name+': everything to hit is on the screen');
    assert.ok(await run('BOOK.m.best["'+name+'"]')*(name==='land'?-1:1)>=least,name+' scored '+r.big); assert.deepEqual(await fits('#funSheet .yardCard,#funSheet button'),[],name); assert.ok(!/undefined|NaN/.test(await p.innerText('#funSheet')));
    await wait(380); await tap('#funSheet [data-a=again]'); const s=await state(); assert.ok(s.game===name && s.ph!=='over' && !s.card,name+' goes again '+JSON.stringify(s)); await p.evaluate(()=>yard.step(.5));
    await T.stop(name); await p.evaluate(()=>yard.step(.6)); const e=await state(); assert.equal(e.game,''); assert.ok(e.body && !e.target && !/funpad|funhit/.test(e.html) && (e.on!=='foot' || e.mode==='walk') && !e.drift,name+' leaves nothing behind '+JSON.stringify(e)); out.push(name+' '+r.big+(name==='fish' && boots?' and '+boots+' boot'+(boots>1?'s':''):''));
  }
  return out;
}
async function laps(p) {
  const T=tools(p), {tap,run,fits}=T, out=[]; for (const [name,course,car] of [['loop','ground','buggy'],['shed','air','drone']]) {
    await tap('#funBtn'); await tap('#challengeNav [data-section=trials]'); await tap('#trials [data-play='+name+'][data-car='+car+']');
    const a=await p.evaluate(([c])=>yard.lap(c,.8),[course]); assert.ok(a.ph==='over' && a.card && /^0:\d\d\.\d\d$/.test(a.big) && a.seen===0 && a.stars===3,name+' '+JSON.stringify(a)); assert.ok(await run('STORE.get("wfy.ghost.'+course+'_'+car+'","").length')>100,'the lap’s kept');
    await wait(380); await tap('#funSheet [data-a=again]'); const b=await p.evaluate(([c])=>yard.lap(c,.7),[course]); assert.ok(b.seen>60 && /^−/.test(b.split) && /New best/.test(b.tag),name+': a quicker one, with the ghost of the last '+JSON.stringify(b)); assert.deepEqual(await fits('#funSheet .yardCard,#funSheet button'),[],name);
    await wait(380); await tap('#funSheet [data-a=x]'); await p.evaluate(()=>yard.step(.6)); assert.equal(await run('FUN.id+(GHO.mesh.visible?" ghost":"")+(TR.c?" lap":"")'),''); await run('setActive("foot"); standFarmerAt({x:150,y:funH(150,40),z:40},0); yard.step(.3); void 0'); out.push(name+' '+a.big+' then '+b.big);
  }
  // one you've only driven into, not picked off the board
  await run('enterVehicle("bmw",true); { const g=COURSES.ground.P[0], n=COURSES.ground.P[1], d=Math.hypot(n.x-g.x,n.z-g.z); TR.armed.ground=true; S.pos.set(g.x,funH(g.x,g.z),g.z); S.yaw=Math.atan2(n.x-g.x,n.z-g.z); S.car=null; } yard.step(.2); void 0');
  assert.equal(await run('TR.c && TR.c.key'),'ground','driving through the start starts a lap'); await T.stop('lap'); assert.equal(await run('TR.c'),null,'and it’s off'); await run('S.v=0; setActive("foot"); yard.step(.3); void 0'); await tap('#menubtn'); assert.ok(!await p.isVisible('#outbtn'),'nothing left to stop'); await tap('#menuClose'); out.push('lap stopped from the menu');
  return out;
}
// The board on every size of screen, then the darts, which have a dialog of their own.
async function board(p) {
  const {tap,run}=tools(p), size=p.viewportSize(); await tap('#funBtn');
  for (const [width,height] of mobile?[[844,390],[390,844],[320,568],[568,320]]:[[1280,720],[960,540]]) {
    await p.setViewportSize({width,height}); for (const [tab,rows] of [['story','.fn-job'],['games','.fn-card'],['missions','.fn-job'],['tryout','.fn-try'],['trials','.fn-lap']]) {
      await tap('#challengeNav [data-section='+tab+']'); const r=await p.evaluate(([t,q])=>{ const b=document.getElementById('chalBody'), c=document.getElementById('chalCard').getBoundingClientRect(), L=[...document.querySelectorAll('#'+t+' '+q)]; return {n:L.length,wide:b.scrollWidth>b.clientWidth+1,off:c.left<0||c.right>innerWidth||c.top<0||c.bottom>innerHeight,poke:L.some(e=>[...e.querySelectorAll('*')].some(q=>q.getBoundingClientRect().right>c.right+1)),bad:/undefined|NaN|null/.test(document.getElementById(t).innerText)}; },[tab,rows]);
      assert.ok(r.n>=(tab==='games'?12:tab==='story'?6:8) && !r.wide && !r.off && !r.poke && !r.bad,tab+' '+width+'x'+height+' '+JSON.stringify(r));
    }
  }
  await p.setViewportSize(size); await tap('#challengeNav [data-section=games]'); await tap('#games [data-play=darts]'); assert.ok(await run('recGame.playing')); await run('recGame.close(); funDarts(214); void 0'); assert.equal(await run('funStars("darts")'),2);
}
async function somebodyNew(p) {
  const {tap,run,fits,see}=tools(p), step=s=>p.evaluate(s=>yard.step(s),s), size=p.viewportSize(); await step(1.6); assert.ok(await see('#funHiSheet .yardCard'),'the welcome');
  for (const [width,height] of mobile?[[844,390],[390,844],[320,568],[568,320]]:[[1280,720]]) { await p.setViewportSize({width,height}); assert.deepEqual(await fits('#funHiSheet .yardCard,#funHiSheet .btns button'),[],'welcome '+width+'x'+height); } await p.setViewportSize(size);
  assert.equal(await p.locator('#funHiSheet .fn-card').count(),7); assert.match(await p.innerText('#funHiSheet .fn-card >> nth=0'),/play the story/i,'the story’s first'); await tap('#funHiSheet .btns [data-a=x]'); await step(.4); assert.match(await p.innerText('#funTip'),/1 of 6[\s\S]*BMW/); for (let i=0;i<9;i++) { await step(.25); assert.ok(await see('#funTip'),'the tip stays put'); } assert.ok(await see('#funBub'),'where it all is');
  await tap('#funTip [data-a=wheels]'); await step(.3); const [x,z,n]=await run('[...FUN.go.to,GD.way.pts.length]'); assert.ok(n>1 && Math.hypot(x-166,z-47)<6,'the line goes to the BMW');
  await run('standFarmerAt({x:'+x+'-3,y:1,z:'+z+'},0); void 0'); await step(.6); assert.equal(await run('FUN.go'),null); await run('enterVehicle("bmw",true); STB.on=false; for (let i=0;i<90;i++) { input.gas=true; input.gasAmt=1; yard.step(1/60); } yard.let(); STB.on=true; void 0');
  assert.ok(await run('!!BOOK.m.did.wheels')); await step(5); assert.match(await p.innerText('#funTip'),/2 of 6/); await tap('#funTip .x'); assert.ok(!await see('#funTip')); assert.ok(await run('STORE.get("wfy.fun").met && STORE.get("wfy.fun").hush.tip===1'),'and it stays shut');
  await run('setActive("foot"); void 0'); assert.deepEqual(await p.evaluate(()=>yard.clear()),[]); assert.deepEqual(await p.evaluate(()=>yard.signs()),[]); const r=await p.evaluate(()=>yard.showMe()); assert.deepEqual(r,{none:[],slow:[]});
}
async function awkward(p) {
  const r=await p.evaluate(()=>yard.awkward()), {reset,...R}=r; assert.equal(R.dead[0],''); assert.match(R.dead[1],/dead/i); assert.deepEqual([R.nonsense[0],reset.game,reset.on,reset.mode],['','','foot','walk']);
  for (const [k,car] of [['flying','bmw'],['dancing','bmw'],['mid-lap','monster'],['mid-game','bmw'],['in a wreck','bmw'],['towing','tractor']]) assert.equal(R[k][1],car,k+' '+R[k]); for (const k of ['drone up','armed']) assert.equal(R[k][0],'cricket',k+' '+R[k]); for (const k of ['in the tub','on a silo']) assert.ok(R[k][0] || R[k][1],k+' says why not'); return R;
}
async function inTheWay(p) { const r=await p.evaluate(()=>yard.inTheWay()); assert.ok(r.before && r.home<.1 && r.bays<.1 && r.tow<.1 && r.car!=='bmw' && r.last<.1 && r.went>5,'cars left in the way '+JSON.stringify(r)); const by=Math.hypot(...r.out); assert.ok(by>.5 && by<7 && !r.over,'and as near as there’s room if its spot’s taken '+JSON.stringify(r)); }
async function lostSkid(p) { const r=await p.evaluate(()=>yard.lostSkid()); assert.ok(r.lost>19000 && r.top>=800 && r.top<1500 && r.told && +r.row.replace(/,/g,'')<2500 && +r.big.replace(/,/g,'')<2500,'a skid that’s lost '+JSON.stringify(r)); }
async function mates(browser,errors) {
  const c=await browser.newContext({viewport:{width:640,height:360}}), [a,b]=await Promise.all([0,1].map(()=>open(c,errors,'?solo=1&mp=local'))), on=(p,code)=>p.evaluate(c=>yard.run(c),code), until=async (p,code,what)=>{ for (let i=0;i<150;i++) { if (await on(p,code)) return; await wait(80); } assert.fail(what); };
  await on(a,'BOOK.m.best={skid:9100,cricket:44}; TR.best={ground_bmw:33.21}; void 0'); await on(b,'BOOK.m.best={skid:4000}; TR.best={}; void 0');
  for (const [p,me,host] of [[a,'Alpha',true],[b,'Bravo',false]]) await on(p,'(async()=>{ MP.me="'+me.toLowerCase()+'"; MP.name="'+me+'"; if (!await mpStart('+host+',"FUNN",true,false)) throw Error(MP.status); })()');
  for (const p of [a,b]) await p.evaluate(()=>{ yard.run('drawFrame=()=>{}; void 0'); setInterval(()=>oneFrame(),30); });
  await until(b,'FUN.mates.get("alpha")?.best.skid===9100','the guest hears what the host’s done'); await until(a,'FUN.mates.get("bravo")?.best.skid===4000','and the other way round');
  assert.match(await on(b,'renderChallenges(); document.getElementById("games").innerText'),/Alpha has 9,100/i); assert.match(await on(b,'document.getElementById("trials").textContent'),/Yard record 0:33\.21, Alpha/);
  await on(a,'funPlay("skid"); void 0'); await until(b,'[...MP.peers.values()][0].veh==="bmw"','seen in the car'); await on(b,'funPlay("skid"); void 0'); assert.equal(await on(b,'FUN.car'),'buggy','not the one your mate’s in');
  await on(b,'funEnd(); FUN.notes.length=0; void 0'); await on(a,'funOver(12345,{wait:0}); void 0'); await until(b,'/Alpha got 12,345/.test(document.getElementById("funNote")?.textContent)','everybody hears about a best');
  await on(a,'{ const I=IMPL.list[1]; I.hitch.set(5,homeY(5,SEND.z),SEND.z); I.yaw=1; implPlace(I); } void 0'); await until(b,'Math.abs(IMPL.list[1].hitch.z-SEND.z)<.1','your mate’s plough, where they dropped it');
  for (const p of [a,b]) await on(p,'vehFix(VEH.trophy,-30,SEND.z,1,true); VEH.gyro.st.pos.set(45,funH(45,SEND.z),SEND.z); placeAircraft(VEH.gyro); void 0'); await on(b,'FUN.upAt=0; funPlay("send"); void 0'); assert.equal(await on(b,'FUN.id'),'send');
  for (const p of [b,a]) for (const n of ['trophy','gyro']) await until(p,'(()=>{ const q=(VEH.'+n+'.state||VEH.'+n+'.st).pos; return Math.hypot(q.x-HOME.'+n+'.x,q.z-HOME.'+n+'.z)<.1; })()','a '+n+' left in the way goes home for everybody'); for (const p of [b,a,b]) await until(p,'(()=>{ const I=IMPL.list[1]; return Math.hypot(I.hitch.x-I.D.hitch[0],I.hitch.z-I.D.hitch[1])<.1; })()','and so does the plough'); assert.doesNotMatch(await on(a,'document.getElementById("toast").textContent'),/fixed/); await on(b,'funEnd(); void 0');
  await on(b,'for (const m of [{id:"constructor",v:5},{id:"skid",v:"x"},{id:"skid",v:1e99},{all:{best:{toString:4,skid:-1},lap:{ground_bmw:0,"x y":9}}},{id:"loop",v:20,car:"__proto__"}]) funHeard({k:"fun",f:"alpha",...m}); void 0'); assert.deepEqual(await on(b,'JSON.parse(JSON.stringify(FUN.mates.get("alpha")))'),{best:{skid:12345,cricket:44},lap:{ground_bmw:33.21}},'rubbish is ignored');
  await on(a,'mpLeave(); void 0'); await until(b,'FUN.mates.size===0','gone when they’ve gone'); await c.close();
}

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader'],proxy:process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY,bypass:'127.0.0.1'}:undefined}), errors=[], viewport=mobile?{width:844,height:390}:{width:1120,height:630};
  const page=async query=>open(await browser.newContext({viewport,screen:viewport,isMobile:mobile,hasTouch:mobile}),errors,query);
  try {
    const all=await Promise.all([
      (async()=>{ const p=await page('?solo=1'), a=await games(p,[['skid',22,100],['send',0,70],['fmx',0,300],['crush',25,1]]), b=await laps(p); return [...a,...b]; })(),
      (async()=>{ const p=await page('?solo=1'), a=await games(p,[['cans',14,900],['cricket',0,1],['fish',0,.01],['land',0,-40]]); await board(p); return a; })(),
      (async()=>{ const p=await page('?solo=1&welcome=1'); await somebodyNew(p); await inTheWay(p); await lostSkid(p); const r=await awkward(p); return Object.entries(r).map(([k,v])=>k+': '+(v[0]||v[1])); })(),
    ]);
    if (!mobile) await mates(browser,errors);
    assert.deepEqual(errors,[]); console.log((mobile?'Phone':'Desktop')+' passed every game, another go at each, laps with a ghost, the board, the welcome, the signs, awkward starts'+(mobile?'.':' and mates’ scores.')); for (const L of all) console.log('  '+L.join(' | '));
  } finally { if (errors.length) console.error(errors.slice(0,4)); await browser.close(); }
})().catch(e=>{ console.error(e); process.exitCode=1; });
