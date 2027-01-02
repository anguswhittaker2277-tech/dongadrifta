// With the game on localhost:3000, run two clients on the game's real
// BroadcastChannel transport. Neither client connects to a public yard.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

function install() {
  window.net = {
    async join(host, code) {
      MP.me=host?'alpha':'bravo';
      MP.name=MP.me;
      const joined=await mpStart(host,code,true,false);
      if (!joined) throw Error(MP.status);
      const tx=MP.tx, send=tx.send;
      this.sent={};
      tx.send=(m,q)=>{
        this.sent[m.k]=(this.sent[m.k]||0)+1;
        if (m.k==='s') this.latest=m;
        if (m.k==='crop' && this.dropCrop) { this.dropCrop=false; return; }
        if (m.wx) {
          if (this.dropWeather) { this.dropWeather=false; this.dropped=true; return; }
          this.lastWeather=m;
        }
        if (m.k==='ros' && this.dropRoster) { this.dropRoster=false; return; }
        if (m.k==='ros') this.roster=m;
        if (this.json) m=JSON.parse(JSON.stringify(m));
        if (m.rows && this.dropBaseline) { this.dropBaseline=false; return; }
        if (m.ack && this.dropAck) { this.dropAck=false; return; }
        if (this.unstable && q) {
          if (++this.frame%6===0) return;
          const copy=structuredClone(m);
          setTimeout(()=>{ if (MP.on && MP.tx===tx) send(copy,q); }, [40,125,35,45,70][this.frame%5]);
          return;
        }
        send(m,q);
      };
    },
    loaded() { return GS.ready && cpC()?.ready && CP.inner && M8.ready && STRUCTS.ready && !!IMPL.list.length; },
    wreckServo() { servoBlast(); },
    servoFires() { return WPN.fires.filter(f=>f.servo).length; },
    hitch(name,id) {
      __game.enterNow(name);
      const I=IMPL.list.find(q=>q.D.id===id), d=drawbarBack(name)+.6;
      funPut(I.hitch.x+Math.sin(I.yaw)*d,I.hitch.z+Math.cos(I.yaw)*d,I.yaw);
      doAction('hook');
      if (I.D.foldWidth) doAction('fold');
    },
    stop() { S.v=S.vx=S.vz=0; },
    lowerBlade() {
      const I=implOn('tractor'), yaw=Math.atan2(11,25);
      funPut(77.15,109,yaw);
      I.hitch.copy(drawbarPos(S,'tractor')); I.yaw=yaw; I.last=null;
      doAction('lower');
    },
    road() { return {area:ROADWORK.area,data:ROADWORK.snapshot()}; },
    wheat() {
      const {left,litres,bin,stored,lost,extended,on,down,mother,covered,motherExtended}=HARV.state;
      return {left,litres,bin,stored,lost,extended,on,down,mother,covered,motherExtended,piles:yardPiles().filter(p=>p[4]===2).length};
    },
    harvest(...actions) { for(const action of actions) doAction('wh:'+action); },
    parkRX(){ this.drop();funPut(-166,63,Math.PI); },
    modelAPitch(){ return VEHICLES.deereA.body.rotation.x; },
    tools() {
      return tractors.map(n=>implOn(n)?.D.id||null);
    },
    pass(name) {
      // Half-metre boundary whose centimetre representation falls on a row centre.
      const edge=(x,z)=>new THREE.Vector3(x,.2,z);
      const I=implOn(name), x=-200.504, end=x+I.D.width;
      const mid=-101.63;
      const phase=cultAdd(I,edge(x,-102),edge(end,-102),edge(x,mid),edge(end,mid),0);
      cultAdd(I,edge(x,mid),edge(end,mid),edge(x,-101),edge(end,-101),phase);
    },
    finishes() {
      const f=CULT.mesh.geometry.attributes.furrow, n=CULT.seg+1;
      return Array.from({length:CULT.used},(_,i)=>{
        const j=i*2*n;
        return [f.getZ(j),Math.round(f.getY(j)*100),Math.round(f.getY(j+n)*100)];
      });
    },
    coverage() { return IMPL.ground.area; },
    span() { return implWidth(IMPL.list[0]); },
    mount() {
      const A=IMPL.tank;
      funPut(A.pos.x-Math.sin(A.yaw)*(tankOffset+.7),A.pos.z-Math.cos(A.yaw)*(tankOffset+.7),A.yaw);
      doAction('fitTank');
    },
    tank() { return IMPL.tank.on && IMPL.tank.root.parent===VEHICLES.tractor.body; },
    dropTank() { S.v=S.vx=S.vz=0; doAction('dropTank'); },
    drop() { S.v=S.vx=S.vz=0; doAction('unhook'); },
    // Old movement samples must never reattach an implement.
    staleTool() {
      const i=IMPL.list.findIndex(q=>q.D.id==='disc'), a=[i,0,0,0];
      mpMachineCopy(VEH.tractor,a,a,0);
    },
    seed() {
      this.wreckServo();
      addToPile(50,30,6);
      dmgPop('suv',0);
      GS.want=1;
      doorTo(VEH.bmw,true,VEH.bmw.door);
      TIP.load=9; TIP.free=true;
      TB.ext=1.6; teleApply();
      CP.acc=780;
      const trailer=yardTrailer();
      trailer[5][0]=1;
      yardSetTrailer(trailer);
      yardPlaceModule(['sample',30,1,50,0,0,0,1,0,0,0,1,0]);
      const c=SPRAYFX.cov,k=c.mask.findIndex(Boolean),x=c.x0+12*(k%c.nx),z=c.z0+12*Math.floor(k/c.nx)+4.5;
      yardPaint([0,x,z,x+6,z,5],true);
      const corner=(x,z)=>new THREE.Vector3(x,0,z);
      cultAdd(IMPL.list[0],corner(-100,-100),corner(-96,-100),corner(-100,-98),corner(-96,-98),0);
      const wall=p=>p.kind==='wall' && !p.fixed && p.obj;
      const part=STRUCTS.groups.find(g=>g.D && !g.keep && g.parts.some(wall)).parts.find(wall);
      part.alive=false; part.obj.visible=false; STRUCTS.dirty=true;
      this.dropBaseline=true;
    },
    soloLoad() {
      CP.acc=210;
      yardPlaceModule(['solo',20,1,50,0,0,0,1,0,0,0,1,0]);
    },
    shared() {
      return {volume:PILES[0]?.vol||0,flat:DMG.v.suv?.nPop||0,grain:GS.want,door:VEH.bmw.door.tgt,
        tip:TIP.load,arm:TB.ext,acc:CP.acc,worked:CULT.used,modules:CP.mods.map(m=>m.netId),trailer:M8.slots.filter(Boolean).length,sprayed:SPRAYFX.cov.done,
        servo:warren.servo.ruined,broken:yardStructures().broken};
    },
    change() { gsToggle(); addToPile(50,30,2); },
    // a good hard knock, the way a loaded truck does it: over it goes
    fell(i) { const t=TREES[i], p=t.parts[0]; structImpact(p,t.base.clone().setY(t.base.y+1),new THREE.Vector3(1,0,0),19,9000); },
    down() { return TREES.flatMap((t,i)=>t.down||t.falling&&t.lean>.5?[i]:[]); },
    dent() {
      const v=VEH.bmw,root=v.model.root;
      const point=root.localToWorld(new THREE.Vector3(.4,.65,v.spec.front-.22));
      const dir=new THREE.Vector3(0,0,-1).transformDirection(root.matrixWorld);
      damageContact(v,S,point,dir,150,15,true);
    },
    damageState() { return [mpJ(WPN.VD.bmw?.hp),DMG.v.bmw?.contacts?.length||0,DMG.v.bmw?.dents||0]; },
    nearWildlife() {
      const [x,z]=WAL_HOMES[0];
      standFarmerAt({x:x+20,y:groundAt(x+20,z,30,0),z},0);
    },
    wildlife() {
      const seen=FA.wal.filter(w=>YARD.wild.has(w.netId));
      return Object.fromEntries(seen.map(w=>[w.netId,[w.pos.x,w.gy,w.pos.z]]));
    },
    dropReset() {
      const old=this.roster;
      this.dropRoster=true;
      resetAll();
      this.stale=()=>MP.tx.send(old);
    },
    restart() { resetAll(); },
    tick(n=1) {
      for (let i=0;i<n;i++) { advanceWorld(1/30); scene.updateMatrixWorld(); }
    },
    info() {
      const p=[...MP.peers.values()][0];
      return {on:MP.on, ready:!!YARD?.ready, told:$('toast')?.textContent||'', players:MP.roster.length, peers:MP.peers.size, vehicle:p?.veh, stamp:p?.latest?.t,
        owner:VEH.bmw.mp||null, driver:activeName, npc:MPW.buf.size, world:MPW.wt, parked:MPW.pvt,
        time:MP.clock, sent:this.sent, boom:TB.ext, bmw:VEH.bmw.model.root.position.toArray()};
    },
    pick(k) { return cfPick(k); },
    cropCentres(pick=false) {
      return [4,6,8].map(n=>{
        const k=cfCellAt(...farmFields[n-1].at);
        if(pick)cfPick(k);
        return CF.cut[k];
      });
    },
    handStart(){
      const [x,z]=WATER.runFor(6).rows[100];
      setActive('foot');
      standFarmerAt({x,y:groundAt(x,z-1.6,5,0),z:z-1.6},0,false);
      waterAction('waterQuick');
      return priming?.row;
    },
    water(gate,group){
      const r=WATER.runFor(6);
      if(gate!=null)waterCommand(['gate',r.key,gate]);
      if(group)waterCommand(['rows',6,...group]);
      return {gate:r.gate,count:r.count,peerRow:[...MP.peers.values()][0]?.prime?.row,manual:r.on[100],first:r.on[0],last:r.on[450],depth:r.level,wet:r.wet[0]};
    },
    cotton() { return [CF.total-CF.left,CF.cut[2],CF.cut[7],CF.cut[9]]; },
    park() { VEH.drone.st.pos.x+=7; return VEH.drone.st.pos.x; },
    fly() {
      __game.enterNow('spray');
      const A=VEH.spray.st;
      A.landed=A.autoTO=A.autoLand=false; A.pos.y+=20; A.tank=12;
    },
    air() {
      const A=VEH.spray.st;
      return [VEH.spray.mp || null,A.landed,A.autoLand,A.tank];
    },
    damage() {
      const st=VEH.bmw.state, [x,z]=mtW(MT_BAY.u,MT_BAY.v);
      MT.stage=1;
      st.pos.x=x; st.pos.z=z; st.v=st.vx=st.vz=0;
      F.pos.x=x+2; F.pos.z=z;
      vd('bmw').hp=20; dmgPop('bmw',0);
    },
    service() { mtAct('mt:service'); },
    fixed() { return !WPN.VD.bmw && !DMG.v.bmw; },
    timeout() {
      const hello={k:'hi',f:'lost',run:1,name:'Lost'};
      mpRecv(hello);
      MP.waiting.set('lost',MP.clock-9);
      this.tick();
      const counts=[MP.roster.length];
      const state={...mpState(),a:'foot',f:'lost',t:1,run:1};
      mpRecv(state);
      counts.push(MP.roster.length);
      MP.peers.get('lost').last=MP.clock-9;
      this.tick(); mpRecv(state);
      counts.push(MP.roster.length,MP.peers.size);
      mpRecv({...state,t:2});
      counts.push(MP.roster.length);
      mpRecv({...hello,k:'bye'});
      return counts;
    },
    storm() { this.setSky('storm',1260,true); WX.wet=.72; wxAdvance(0,true); },
    resetFront() { WX.next=0; wxReset(); this.tick(3); },
    weather() {
      const {mode,front,hour,cycle,grip,wet,wind,rain,flash,thunderT}=WX;
      return {mode,front,hour,cycle,grip,wet,wind,rain,flash,thunderT,
        drift:SKY.driftPhase.value,bolt:WX.strike?.bearing};
    },
    setSky(mode,minutes,cycle=false) {
      wxSet(mode); wxSetTime(minutes);
      const toggle=$('wxCycle');
      if (toggle.checked!==cycle) toggle.click();
    },
    late() {
      const p=[...MP.peers.values()][0], packet=p.latest, stamp=packet.t, world=MPW.wt;
      mpRecv({...packet,t:stamp-5000,a:'foot'});
      mpRecv({k:'w',f:p.id,t:world-5000,n:[],v:{},d:[]});
      return p.latest.t===stamp && MPW.wt===world;
    },
    launch() {
      MT.stage=2; MT.welded=true; MT.sinceParts=0;
      mtStart();
    },
    gear() { return [MT.launchGear.visible,...MT.launchParts.map(p=>p.alive)]; },
    // What would the locals pinch while they're busy with the mate? And is the host still where they were?
    pinch() {
      const n={pos:S.pos.clone(),grudgeT:1e9}, mate=plList().find(q=>!q.local), here=()=>[activeName,S.pos.x,S.v];
      const before=here(), picked=plWith(mate,()=>[mmPickRide(n)?.name,npcPickVehicle(n)?.name]);
      return {picked,before,after:here()};
    },
    leave() {mpLeave(true);},
  };
}

async function run() {
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader'],
    proxy:process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY,bypass:'127.0.0.1'}:undefined});
  try {
    const context=await browser.newContext({viewport:{width:844,height:390}});
    const url='http://127.0.0.1:'+(process.env.PORT||3000)+'/?mp=local&solo=1', errors=[];
    await context.addInitScript(()=>{(localStorage.setItem('wfy.sound','0'),localStorage.setItem('wfy.adult','1'));localStorage.setItem('wfy.gfx','normal');});
    await context.route(url,async route=>{
      const response=await route.fetch();
      const body=(await response.text()).replace('renderer.setAnimationLoop(frame);','('+install.toString()+')();');
      await route.fulfill({response,body});
    });
    const pages=await Promise.all([context.newPage(),context.newPage()]);
    const [host,guest]=pages;
    const mobile=process.argv.includes('--mobile');
    const cdp=mobile && await context.newCDPSession(guest);
    if (mobile) {
      await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
      await cdp.send('Emulation.setDeviceMetricsOverride',{width:844,height:390,deviceScaleFactor:2,mobile:true});
    }
    await Promise.all(pages.map(async page=>{
      page.on('pageerror',e=>errors.push(String(e.stack||e).slice(0,350)));
      await page.goto(url,{waitUntil:'domcontentloaded',timeout:120000});
      await page.waitForFunction(()=>window.__game?.ready && __game.VEH.bmw.doors && __game.VEH.tele.doors,null,{timeout:180000});
      await page.evaluate(()=>net.tick(3));
    }));
    const code=Math.random().toString(36).slice(2,6).toUpperCase();
    const info=page=>page.evaluate(()=>net.info());
    const step=async n=>{
      for (let i=0;i<n;i++) {
        await Promise.all(pages.map(p=>p.evaluate(()=>net.tick())));
        await new Promise(r=>setTimeout(r,26));
      }
    };
    // Let it run until it's so. On a busy computer the updates come unevenly, so everyone's drawn a bit further back.
    const until=async(page,key,value,message)=>{
      for (let i=0;i<12;i++) { await step(4); if ((await info(page))[key]===value) return; }
      assert.equal((await info(page))[key],value,message);
    };
    const weather=page=>page.evaluate(()=>net.weather());
    await guest.evaluate(()=>net.setSky('fog',375));
    await host.evaluate(()=>net.storm());
    const cotton=page=>page.evaluate(()=>net.cotton());
    const droneX=await host.evaluate(()=>net.park());
    await host.evaluate(()=>net.pick(7));
    await guest.evaluate(()=>net.pick(2));
    await host.evaluate(code=>net.join(true,code),code);
    await host.evaluate(()=>net.tick(10));
    assert.equal((await info(host)).sent.w,undefined,'host waits for guests');
    const join=async()=>{
      await guest.evaluate(code=>net.join(false,code),code);
      await host.waitForFunction(()=>net.info().players===2,null,{timeout:5000});
      await step(14);
      assert.equal((await info(guest)).players,2);
      assert.equal((await info(host)).peers,1);
      const state=await info(guest);
      assert.ok(state.npc && state.parked>=0 && state.world>=0,'initial full world');
    };
    if(process.argv.includes('--water')){
      const read=p=>p.evaluate(()=>net.water());
      await guest.evaluate(()=>net.water(1,[400,51,1]));
      await host.evaluate(()=>net.water(2,[0,12,1]));
      await join();
      let a=await read(guest);
      assert.equal(a.gate,2);
      assert.equal(a.count,12);
      // Until the whole farm's arrived, a guest's told "Waiting for the shared farm" and nothing they press counts.
      await until(guest,'ready',true,'the guest has the whole farm');
      await guest.evaluate(()=>net.water(null,[450,1,1]));
      await step(34);
      for(let i=0;i<12 && (await read(host)).count!==13;i++) await step(4);
      const b=await read(host), seen=await info(guest);
      assert.equal(b.count,13,'the row the guest opened gets to the host (ready: '+seen.ready+', told: '+seen.told+')');
      assert.equal(b.last,1);
      a=await read(guest);
      assert.equal(a.count,13);
      assert.ok(a.wet>0 && b.wet>0 && Math.abs(a.wet-b.wet)<.1);
      assert.equal(await guest.evaluate(()=>net.handStart()),100);
      await step(46);
      const working=await read(host);
      assert.equal(working.peerRow,100);
      assert.equal(working.manual,0);
      await step(74);
      for(const p of [host,guest]){
        const s=await read(p);
        assert.equal(s.peerRow,undefined);
        assert.equal(s.manual,1);
        assert.equal(s.count,14);
      }
      await guest.evaluate(()=>net.water(null,[100,1,0]));
      await guest.evaluate(()=>net.water(0,[0,12,0]));
      await step(20);
      for(const p of [host,guest]){
        const s=await read(p);
        assert.equal(s.gate,0);assert.equal(s.count,1);assert.equal(s.first,0);
      }
      await guest.evaluate(()=>net.leave());
      const solo=await read(guest);
      assert.equal(solo.count,51);assert.equal(solo.gate,1);
      assert.deepEqual(errors,[]);
      console.log('Shared gate, late join, guest row routing, animated hand start, wet fronts and solo restoration passed.');
      return;
    }
    if (process.argv.includes('--harvest')) {
      const wheat=p=>p.evaluate(()=>net.wheat());
      const solo=await wheat(guest);
      await host.evaluate(()=>net.hitch('tractor','finch'));
      await join();
      assert.deepEqual(await cotton(guest),[1,0,1,0]);
      await guest.evaluate(()=>{net.dropCrop=true;net.cropCentres(true);});
      await step(32);
      for(const p of pages)assert.deepEqual(await p.evaluate(()=>net.cropCentres()),[1,1,1]);
      await guest.evaluate(()=>__game.enterNow('evion'));
      await step(32);
      assert.equal((await info(host)).vehicle,'evion');
      await guest.evaluate(()=>net.harvest('on','down','extended'));
      await step(54);
      assert.ok((await wheat(host)).on && (await wheat(host)).down);
      await guest.keyboard.down('w');
      await step(338);
      await guest.keyboard.up('w');
      await step(40);
      const cut=await wheat(host);
      console.log('Guest cutting',cut);
      assert.ok(cut.litres>30);
      assert.deepEqual(await wheat(guest),cut);
      await guest.evaluate(()=>net.harvest('feeding'));
      await step(60);
      const spilled=await wheat(host);
      assert.ok(spilled.piles>0 && spilled.lost===cut.litres && !spilled.litres);
      assert.deepEqual(await wheat(guest),spilled);
      await guest.evaluate(()=>net.hitch('rx','walkabout'));
      await step(50);
      assert.deepEqual(await host.evaluate(()=>net.tools()),['finch','walkabout',null]);
      await guest.evaluate(()=>net.harvest('covered','motherExtended'));
      await step(60);
      assert.ok((await wheat(host)).covered && (await wheat(host)).motherExtended);
      assert.deepEqual(await wheat(guest),await wheat(host));
      await guest.evaluate(()=>net.parkRX());
      await step(28);
      await guest.evaluate(()=>net.hitch('deereA','walkabout'));
      await step(48);
      assert.equal((await info(host)).vehicle,'deereA');
      assert.equal((await host.evaluate(()=>net.tools()))[2],'walkabout');
      await guest.keyboard.down('w');
      await step(32);
      const lift=await host.evaluate(()=>net.modelAPitch());
      assert.ok(lift<-.08,'host sees the guest lift the front wheels');
      await guest.keyboard.up('w');
      await step(45);
      assert.ok(Math.abs(await host.evaluate(()=>net.modelAPitch()))<.03,'front wheels settle on both machines');
      console.log('Guest Model A towing the Walkabout, pitch on host',lift);
      await guest.evaluate(()=>net.leave());
      assert.deepEqual(await wheat(guest),solo);
      assert.deepEqual(await cotton(guest),[1,1,0,0]);
      assert.deepEqual(await guest.evaluate(()=>net.cropCentres()),[0,0,0]);
      assert.deepEqual(errors,[]);
      console.log('Guest EVION, host Finch, shared harvest, spills, and solo restoration passed.');
      return;
    }
    if (process.argv.includes('--implements')) {
      const tools=p=>p.evaluate(()=>net.tools());
      const road=p=>p.evaluate(()=>net.road());
      const soloRoad=await road(guest);
      await host.evaluate(()=>{net.hitch('rx','ripper');net.pass('rx');});
      await join();
      await step(12);
      assert.deepEqual(await tools(guest),[null,'ripper',null],'late join with the 9RX towing');
      assert.ok((await road(host)).data[0]>0,'storm has cut up roads');
      assert.deepEqual(await road(guest),await road(host),'late join with ruts');
      await guest.evaluate(()=>net.hitch('tractor','disc'));
      await step(32);
      for (const p of pages) assert.deepEqual(await tools(p),['disc','ripper',null],'simultaneous tractors');
      await guest.evaluate(()=>net.pass('tractor'));
      await step(18);
      for (const p of pages) assert.deepEqual(await p.evaluate(()=>net.coverage()),[0,5,5,0,0],'both tools on both screens');
      await guest.evaluate(()=>net.drop());
      await step(24);
      await host.evaluate(()=>net.staleTool());
      for (const p of pages) assert.deepEqual(await tools(p),[null,'ripper',null],'unhitch survives a stale movement sample');
      await host.evaluate(()=>__game.enterNow('bmw'));
      await step(18);
      assert.deepEqual(await tools(guest),[null,'ripper',null],'parked 9RX keeps its implement');
      await guest.evaluate(()=>net.hitch('tractor','tiller'));
      await step(35);
      for (const p of pages) {
        assert.deepEqual(await tools(p),['tiller','ripper',null],'swap to the Speedtiller');
        const w=await p.evaluate(()=>net.span());
        assert.ok(w>5.11 && w<9.4,'wings are unfolding on both clients');
      }
      await guest.evaluate(()=>net.tick(165));
      await step(25);
      await guest.evaluate(()=>net.pass('tractor'));
      await step(16);
      for (const p of pages) {
        assert.equal(await p.evaluate(()=>net.span()),9,'full working width');
        assert.deepEqual(await p.evaluate(()=>net.coverage()),[9,5,5,0,0],'three implements on both screens');
      }
      await guest.evaluate(()=>net.drop());
      await step(18);
      await guest.evaluate(()=>net.mount());
      await step(18);
      for (const p of pages) assert.ok(await p.evaluate(()=>net.tank()),'front mount without rear tool');
      await guest.evaluate(()=>net.hitch('tractor','gasRig'));
      await step(22);
      await guest.evaluate(()=>net.pass('tractor'));
      await step(16);
      for (const p of pages) {
        assert.deepEqual(await tools(p),['gasRig','ripper',null]);
        assert.ok(await p.evaluate(()=>net.tank()),'front and rear together');
        assert.deepEqual(await p.evaluate(()=>net.coverage()),[9,5,5,8,0],'eight gas rig rows on both screens');
      }
      await guest.evaluate(()=>net.dropTank());
      await step(20);
      for (const p of pages) {
        assert.ok(!await p.evaluate(()=>net.tank()),'front detached');
        assert.deepEqual(await tools(p),['gasRig','ripper',null],'rear stays attached');
      }
      await guest.evaluate(()=>net.drop());
      await step(18);
      await guest.evaluate(()=>net.hitch('tractor','planter'));
      await step(22);
      await guest.evaluate(()=>net.pass('tractor'));
      await step(16);
      for (const p of pages) {
        assert.deepEqual(await tools(p),['planter','ripper',null]);
        assert.deepEqual(await p.evaluate(()=>net.coverage()),[9,5,5,8,8],'eight planted rows on both screens');
        assert.deepEqual(await p.evaluate(()=>net.finishes()),[2,1,0,3,4].flatMap(i=>[[i,0,37],[i,37,100]]),
          'same tool order and continuous roller spacing on host and guest');
      }
      await guest.evaluate(()=>net.drop());
      await step(18);
      await guest.evaluate(()=>net.hitch('tractor','dragbucket'));
      await step(22);
      await guest.evaluate(()=>net.lowerBlade());
      await step(40);
      await guest.keyboard.down('w');
      await step(84);
      await guest.keyboard.up('w');
      await guest.evaluate(()=>net.stop());
      await step(25);
      for (const p of pages) assert.deepEqual(await tools(p),['dragbucket','ripper',null]);
      assert.ok((await road(host)).area>0,'guest graded a lane');
      assert.deepEqual(await road(guest),await road(host),'same repairs and area on both screens');
      await guest.evaluate(()=>net.leave());
      assert.deepEqual(await road(guest),soloRoad,'leaving restores solo road');
      assert.deepEqual(await tools(guest),[null,null,null],'leaving restores solo tools');
      assert.deepEqual(errors,[]);
      console.log('Two tractors, late join, unhook, stale motion, seat change, road grading and solo restoration passed.');
      return;
    }
    if (process.argv.includes('--loss')) {
      const shared=page=>page.evaluate(()=>net.shared());
      // (the gas shed and the module trailer go up as the game runs, once their models are there)
      for (const page of pages) await page.waitForFunction(()=>{ if (!net.loaded()) net.tick(); return !!net.loaded(); },null,{timeout:60000,polling:250});
      for (const page of pages) await page.evaluate(()=>{net.json=true;});
      await guest.evaluate(()=>{net.nearWildlife();net.soloLoad();});
      const solo=await shared(guest);
      await host.evaluate(()=>{net.seed();net.fell(4);});
      await join();
      await step(48);
      assert.deepEqual([await host.evaluate(()=>net.down()),await guest.evaluate(()=>net.down())],[[4],[4]],'a tree that was down before they got there');
      const first=await shared(host);
      assert.ok(first.servo && first.broken.length && first.sprayed && first.worked && first.modules.includes('sample') && first.trailer,JSON.stringify(first));
      assert.equal(await host.evaluate(()=>net.dropBaseline),false);
      assert.deepEqual(await shared(guest),first,'late join recovers the missing baseline');
      const [a,b]=await Promise.all(pages.map(p=>p.evaluate(()=>net.wildlife())));
      assert.ok(b[0],'missing nearby wallaby '+JSON.stringify({a,b,host:await info(host),guest:await info(guest),errors}));
      for (const [id,pos] of Object.entries(b)) {
        assert.ok(pos.every(Number.isFinite),'invalid wildlife pose '+id);
        if (id==='0') assert.ok(Math.hypot(pos[0]-a[id][0],pos[2]-a[id][2])<4,'nearby wallaby '+pos+' vs '+a[id]);
      }
      await Promise.all(pages.map(p=>p.evaluate(()=>{net.unstable=true;net.frame=0;})));
      await host.evaluate(()=>{net.dropAck=true;});
      await guest.evaluate(()=>{net.change();__game.enterNow('bmw');});
      await step(42);
      assert.equal(await host.evaluate(()=>net.dropAck),false);
      assert.equal((await shared(host)).volume,8,'retry did not duplicate dirt');
      assert.equal((await shared(guest)).grain,0);
      assert.equal((await info(host)).owner,'bravo');
      await guest.evaluate(()=>{net.dent();net.fell(9);});
      await step(15);
      const damage=await guest.evaluate(()=>net.damageState());
      assert.ok(Number.isFinite(damage[0]) && damage[1]===1 && damage[2]===1,'local impact '+damage);
      assert.deepEqual(await host.evaluate(()=>net.damageState()),damage,'driver damage reaches the host exactly once');
      await step(60);
      assert.deepEqual([await host.evaluate(()=>net.down()),await guest.evaluate(()=>net.down())],[[4,9],[4,9]],'and one the guest puts down');
      await guest.evaluate(()=>net.restart());
      await step(46);
      assert.equal((await info(host)).owner,null);
      assert.deepEqual(await shared(guest),await shared(host),'guest respawn keeps the yard intact');
      await guest.evaluate(()=>__game.enterNow('tele'));
      await step(14);
      await host.evaluate(()=>net.dropReset());
      await step(30);
      await host.evaluate(()=>net.stale());
      await step(25);
      assert.equal((await info(guest)).driver,'foot','reset reaches the guest even without the roster');
      assert.equal((await info(host)).vehicle,null,'stale driver was released');
      assert.equal((await shared(host)).volume,0);
      assert.equal((await shared(host)).servo,false,'world reset repairs the servo');
      assert.deepEqual(await shared(guest),await shared(host),'room reset discards delayed packets');
      await guest.evaluate(()=>net.wreckServo());
      await step(16);
      assert.equal((await shared(host)).servo,true,'guest blast reaches the host');
      await guest.evaluate(()=>net.leave());
      const restored=await shared(guest);
      assert.equal(await guest.evaluate(()=>net.servoFires()),0,'no lingering fire in solo');
      for (const k of ['servo','volume','worked','sprayed','acc','modules','trailer']) assert.deepEqual(restored[k],solo[k],k);
      assert.deepEqual(errors,[]);
      console.log('Shared yard passed delayed and dropped movement, missing baseline, trailer loads, wildlife, dents, lost acknowledgement, seat release, reset and solo restoration.');
      return;
    }
    await join();
    assert.ok(Math.abs((await guest.evaluate(()=>__game.VEH.drone.st.pos.x))-droneX)<.02,'parked aircraft on join');
    assert.deepEqual(await cotton(guest),[1,0,1,0],'host field replaces solo field');
    await guest.evaluate(()=>{net.dropCrop=true; net.pick(9);});
    await step(18);
    assert.ok((await info(guest)).sent.crop>=2,'resend lost harvest');
    for (const page of pages) assert.deepEqual(await cotton(page),[2,0,1,1]);
    await guest.evaluate(()=>net.fly());
    await step(12);
    assert.deepEqual(await host.evaluate(()=>net.air()),['bravo',false,false,12]);
    await guest.evaluate(()=>__game.exit());
    await step(12);
    assert.deepEqual(await host.evaluate(()=>net.air()),[null,false,true,12],'auto-land on release');
    await Promise.all(pages.map(p=>p.evaluate(()=>net.damage())));
    await guest.evaluate(()=>net.service());
    await step(5);
    for (const page of pages) assert.ok(await page.evaluate(()=>net.fixed()),'Matt repairs both copies');
    const original=await host.evaluate(()=>net.lastWeather);
    const matchesHost=async()=>{
      const [a,b]=await Promise.all(pages.map(weather));
      for (const k of ['mode','front','cycle']) assert.equal(b[k],a[k],k);
      for (const [k,tol] of Object.entries({wet:.01,grip:.005,hour:.006,rain:.08,wind:.55,drift:.01})) {
        assert.ok(Math.abs(a[k]-b[k])<tol,k+' '+a[k]+' vs '+b[k]);
      }
    };
    await matchesHost();
    assert.ok((await weather(guest)).grip<.8,'wet grip on late join');
    // Both pages must share a context for the local yard. Only emulate
    // a touch screen on the guest, leaving the host on mouse and keyboard.
    const press=async selector=>{
      if (!mobile) return guest.click(selector,{timeout:4000});
      const button=guest.locator(selector);
      await button.scrollIntoViewIfNeeded({timeout:4000});
      const r=await button.boundingBox();
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:r.x+r.width/2,y:r.y+r.height/2}]});
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    };
    await press('#conditions');
    await guest.waitForSelector('#wxSheet[open]',{timeout:4000});
    assert.match(await guest.textContent('#wxTitle'),/Host/);
    assert.ok(await guest.isDisabled('#wxTime') && await guest.isDisabled('#wxCycle'));
    assert.ok(await guest.isDisabled('#wxModes [data-mode=clear]'));
    assert.ok(!await guest.isDisabled('#wxFlash'));
    await press('#wxClose');
    await guest.waitForSelector('#wxSheet',{state:'hidden',timeout:4000});
    await guest.evaluate(()=>net.setSky('clear',780,false));
    assert.equal((await weather(guest)).mode,'storm','host controls weather');
    await guest.emulateMedia({reducedMotion:'reduce'});
    await host.evaluate(()=>{__game.WX.strikeT=0;});
    await step(6);
    const strike=await weather(guest);
    assert.ok((await weather(host)).flash>0 && strike.flash===0 && strike.thunderT>0,'local flash preference');
    assert.equal(strike.bolt,(await weather(host)).bolt,'same lightning bearing');
    await guest.emulateMedia({reducedMotion:'no-preference'});
    await host.evaluate(()=>{net.setSky('auto',780); __game.WX.next=0;});
    await step(8);
    await matchesHost();
    assert.equal((await weather(guest)).front,'cloudy','host rolls automatic front');
    await guest.evaluate(()=>net.resetFront());
    assert.equal((await weather(guest)).front,'cloudy','guest cannot reset or reroll');
    await guest.evaluate(o=>__game.mpRecv(o),original);
    assert.equal((await weather(guest)).mode,'auto','stale weather ignored');
    await host.evaluate(()=>{net.dropWeather=true; net.setSky('rain',1060);});
    await step(41);
    assert.ok(await host.evaluate(()=>net.dropped));
    await matchesHost();
    assert.equal((await weather(guest)).mode,'rain','lost change repaired by periodic refresh');
    assert.ok(await guest.evaluate(()=>__game.MP.peers.get('alpha').tl?.M.root.visible),'host’s Tilly visible');
    await host.keyboard.press('Shift+n');
    await step(12);
    assert.ok(await guest.evaluate(()=>__game.MP.peers.get('alpha').tl.ball.visible),'remote fetch');
    await host.evaluate(()=>__game.reset());
    // The monster truck has its own suspension and four-wheel steering.
    // Keep that packet intact alongside the machinery and position stream.
    await step(10);
    await guest.evaluate(()=>__game.enterNow('monster'));
    await guest.keyboard.down('a');
    await guest.keyboard.down('w');
    await step(24);
    await guest.keyboard.up('w');
    await guest.keyboard.up('a');
    const monster=await host.evaluate(()=>{
      const v=__game.VEH.monster, p=__game.MP.peers.get('bravo');
      return {owner:v.mp,packet:p.mx.at(-1)?.x,steer:v.model.pose.steer[0],
        position:v.model.root.position.toArray()};
    });
    assert.equal(monster.owner,'bravo');
    assert.ok(monster.packet?.length===8 && monster.packet.every(Number.isFinite),'monster suspension packet');
    assert.ok(Math.abs(monster.steer)>.01,'remote monster steering');
    const truck=await guest.evaluate(()=>__game.VEH.monster.model.root.position.toArray());
    assert.ok(Math.hypot(...monster.position.map((x,i)=>x-truck[i]))<5,'remote monster follows guest');
    await host.evaluate(()=>__game.reset());
    await step(12);
    await host.evaluate(()=>__game.enterNow('bmw'));
    await until(guest,'owner','alpha','guest sees driver');
    await host.keyboard.down('w');
    await step(24);
    await host.keyboard.up('w');
    const a=await info(host), b=await info(guest);
    assert.ok(Math.hypot(...a.bmw.map((v,i)=>v-b.bmw[i]))<5,'remote driving follows host');
    assert.ok(await guest.evaluate(()=>net.late()),'delayed messages cannot rewind the world');
    await host.evaluate(()=>__game.reset());
    await until(guest,'owner',null,'vehicle released');
    await Promise.all(pages.map(p=>p.evaluate(()=>__game.enterNow('bmw'))));
    await step(18);
    assert.equal((await info(host)).driver,'bmw');
    assert.equal((await info(host)).owner,null,'winning owner keeps control');
    assert.equal((await info(guest)).owner,'alpha');
    assert.equal((await info(guest)).driver,'foot','only one driver wins');
    const pinch=await host.evaluate(()=>net.pinch());
    assert.ok(pinch.picked.every(name=>name && name!=='bmw'),'the locals took the car the host’s in: '+pinch.picked);
    assert.deepEqual(pinch.after,pinch.before);
    await guest.evaluate(()=>__game.enterNow('tele'));
    await guest.keyboard.down('x');
    await step(19);
    await guest.keyboard.up('x');
    assert.equal((await info(host)).vehicle,'tele');
    assert.ok((await info(host)).boom>0,'remote boom extended');
    const stale=await guest.evaluate(()=>net.latest);
    await guest.evaluate(()=>net.leave());
    assert.deepEqual(await cotton(guest),[1,1,0,0],'solo cotton restored');
    const solo=await weather(guest);
    assert.deepEqual([solo.mode,solo.hour,solo.cycle,solo.wet],['fog',6.25,false,0],'solo settings restored');
    assert.ok(!await guest.isDisabled('#wxTime'));
    await host.waitForFunction(()=>net.info().peers===0,null,{timeout:3000});
    await host.evaluate(m=>__game.mpRecv(m),stale);
    assert.equal((await info(host)).peers,0,'late state after departure');
    assert.deepEqual(await host.evaluate(()=>net.timeout()),[1,2,1,0,2],'lost guests and stale packets');
    // Rejoin while Matt is setting up a launch. Both players need the
    // same yard geometry, including the pad, control box and TV collisions.
    const gear=page=>page.evaluate(()=>net.gear());
    assert.deepEqual(await gear(guest),[false,false,false,false]);
    await host.evaluate(()=>net.launch());
    await join();
    await matchesHost();
    assert.deepEqual(await cotton(guest),[0,0,0,0],'replanted field on rejoin');
    for (const page of pages) assert.deepEqual(await gear(page),[true,true,true,true]);
    await host.evaluate(m=>{
      __game.mpRecv({k:'bye',f:m.f,run:m.run});
      __game.mpRecv(m);
    },stale);
    assert.equal((await info(host)).vehicle,'tele','old disconnect cannot evict the new driver');
    assert.equal((await info(host)).players,2);

    // Start from the guest. The host runs the NPCs and sends the mission
    // alongside the normal world updates, including after a reconnect.
    await host.evaluate(()=>__game.reset());
    await step(8);
    for (const page of pages) assert.deepEqual(await gear(page),[false,false,false,false]);
    await guest.evaluate(()=>__game.reset());
    await step(8);
    await guest.evaluate(()=>__game.thfStart());
    await host.waitForFunction(()=>__game.THF.on,null,{timeout:3000});
    await host.evaluate(()=>{ __game.THF.t=3.4; });
    await step(10);
    await matchesHost();
    assert.equal((await weather(guest)).mode,'clear');
    assert.equal(await guest.evaluate(()=>__game.THF.ph),'raid');
    assert.equal(await guest.evaluate(()=>__game.THF.role),'gate');
    assert.ok(await guest.evaluate(()=>__game.VEH.bomb.model.root.visible));
    await host.evaluate(()=>{ __game.THF.clock=6.5; });
    await step(10);
    assert.ok(await guest.isVisible('#thfPhone.show'),'guest receives the fuel alert during the raid');
    assert.equal(await guest.textContent('#thfchip strong'),'Shut gate');
    assert.equal(await host.textContent('#thfchip strong'),'Fuel alert');
    await press('#thfPhone [data-a=flood]');
    await step(10);
    assert.ok(await host.evaluate(()=>__game.THF.flood),'guest operates floodlight');
    assert.ok(await guest.evaluate(()=>__game.THF.on && __game.THF.flood));
    for (const p of pages) assert.ok(!await p.isVisible('#thfPhone'),'alarm dismisses both alerts');
    await host.evaluate(()=>__game.thfCopsGo());
    await step(10);
    assert.ok(await guest.evaluate(()=>__game.THF.cop?.root.visible),'guest sees the police arrive');
    assert.equal(await guest.textContent('#thfchip strong'),'Police');
    await guest.evaluate(()=>net.leave());
    assert.ok(await guest.evaluate(()=>!__game.THF.meOn && !__game.VEH.bomb.model.root.visible),'mission cleanup on leave');
    assert.ok(!await guest.isVisible('#thfchip'));
    assert.equal((await weather(guest)).mode,'fog','leaving a mission restores solo sky');
    await host.evaluate(()=>net.leave());
    assert.deepEqual(errors,[]);
    console.log(mobile?'Touch':'Desktop','host and guest passed join, dropout, cotton, aircraft, repairs, shared sky, wet grip, host controls, lost weather, world sync, driving, late packets, driver conflict, monster truck, equipment, leave, rejoin, launch gear, Tilly and Diesel thieves.');
  } finally { await browser.close(); }
}
run().catch(e=>{console.error(e);process.exitCode=1;});
