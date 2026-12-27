// Run against the game on port 3000, with --mobile for touch controls.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const mobile=process.argv.includes('--mobile');

function install() {
  const tick=()=>advanceWorld(1/30);
  const expect=(ok,msg)=>{if (!ok) throw new Error(msg);};
  function checkGear(deployed) {
    expect(MT.launchGear.visible===deployed,'launch gear visibility');
    expect(MT.launchParts.length===3 && MT.launchParts.every(p=>p.alive===deployed),'launch colliders');
    const [x,z]=mtW(...MT_PAD);
    const hit=structRay(new THREE.Vector3(x,MT.padY+1,z),new THREE.Vector3(0,-1,0),1.1);
    expect((hit?.struct.group.id==='mtPad')===deployed,'pad collision in truck yard');
  }
  window.shedTest={
    clearance() {
      checkGear(false);
      const shed=STRUCTS.groups.find(g=>g.id==='shedA');
      const dir=new THREE.Vector3(Math.sin(mtYaw(0,-1)),0,Math.cos(mtYaw(0,-1)));
      for (const offset of [-1.99,-1,0,1,1.99]) {
        const [x,z]=mtW(-6.26+offset,21);
        for (const height of [.45,1.6,2.3]) {
          const start=new THREE.Vector3(x,mtFloor(x,z)+height,z);
          for (const p of [...MT.group.parts,...shed.parts]) {
            if (p.alive && p.inv) expect(!rayBox(start,dir,28,p),'obstructed service lane at '+[offset,height,p.kind]);
          }
        }
      }
    },
    truck() {
      __game.enterNow('truck');
      const start=S.pos.clone();
      keys.add('w');
      for (let i=0;i<420 && S.pos.distanceTo(start)<25;i++) tick();
      keys.delete('w');
      expect(S.pos.distanceTo(start)>=25 && !DMG.v.truck?.E,'truck exit from the machinery shed');
      __game.reset();
    },
    drive(name,offset) {
      for (let i=0;i<6;i++) tick();
      expect(MT.n && MT.ws && MT.jig && MT.arm && MT.benchParts,'workshop and mission props');
      __game.enterNow(name);
      const [x,z]=mtW(MT_BAY.u+offset,21);
      S.pos.set(x,mtFloor(x,z),z);
      S.yaw=mtYaw(0,-1);
      S.v=S.vx=S.vz=S.r=0;
      keys.add('w');
      let frames=0;
      while (mtUV(S.pos.x,S.pos.z)[1]>MT_BAY.v && frames++<240) tick();
      keys.delete('w');
      const [u,v]=mtUV(S.pos.x,S.pos.z);
      expect(Math.abs(u-MT_BAY.u-offset)<.3 && Math.abs(v-MT_BAY.v)<.8,'blocked approach '+[u,v,S.v]);
      expect(!DMG.v[name]?.E,'impact in clear lane');
      S.v=S.vx=S.vz=S.r=0;
      exitVehicle();
      for (let i=0;i<65;i++) tick();
      expect(F.mode==='walk' && activeName==='foot','exit near posts');
      const result=[u,v,...mtUV(F.pos.x,F.pos.z)];
      if (offset) __game.reset();
      return result;
    },
    prepare() {
      const car=VEH.bmw;
      MT.stage=1;
      expect(!mtBayTarget(),'healthy car');
      dmgPop('bmw',0);
      const [name,door]=vehDoorList(car)[0];
      doorKnock(car,name,door,null,true);
      expect(door.off && DMG.v.bmw.nPop===1,'damage applied');
      MT.stage=0;
      mtAct('mt:service');
      expect(!mtBayTarget() && door.off,'parts run gate');
      MT.stage=1;
      car.mp='other-player';
      expect(!mtBayTarget(),'another driver');
      car.mp=null; car.npc=MT.n;
      expect(!mtBayTarget(),'NPC at the wheel');
      car.npc=null; car.state.vx=2;
      expect(!mtBayTarget(),'still moving');
      car.state.vx=0;
      expect(mtBayTarget()===car,'BMW in bay');
      const pos=car.state.pos.clone();
      car.state.pos.x+=8;
      mtAct('mt:service');
      expect(!mtBayTarget() && door.off,'moved before repair');
      car.state.pos.copy(pos);
      updateActions();
    },
    launch() {
      MT.stage=2; MT.welded=true; MT.weldQ=1; MT.sinceParts=0;
      mtStart(); tick();
      expect(MT.q?.kind==='launch','start launch');
      checkGear(true);
      // Step Matt and the mission at normal speed without simulating the rest of the farm.
      const dt=1/30;
      for (let i=0;i<1600 && MT.q?.ph!=='pad';i++) {
        mtThink(MT.n,dt); npcSolid(MT.n); mtStep(dt);
      }
      expect(MT.q?.ph==='pad' && MT.R.ph==='pad','trolley to pad');
      const [x,z]=mtW(...MT_BOX);
      F.pos.set(x,mtGround(x,z),z);
      tick(); mtAct('mt:launch');
      expect(MT.q?.ph==='count','launch button');
      for (let i=0;i<1800 && MT.q;i++) mtStep(dt);
      expect(!MT.q && MT.R.ph==='landed' && MT.launches===1,'successful flight and landing');
      checkGear(false);
      expect(!MT.rk.tr.visible,'empty trolley in yard');
    },
    check() {
      const car=VEH.bmw;
      expect(!mtBayTarget() && !DMG.v.bmw && !car.door.off && car.door.obj.visible,'repair failed');
      expect(!DOFF.bits.some(b=>b.v==='bmw'),'loose door left behind');
      vd('bmw').hp=20; mtAct('mt:service');
      expect(!WPN.VD.bmw,'health not restored');
      const p=MT.n.pos.clone();
      MT.n.pos.copy(car.state.pos);
      const parked=VEH.suv.state.pos.clone();
      VEH.suv.state.pos.copy(car.state.pos).x+=7;
      vd('suv').hp=30;
      expect(mtFixLocal()==='suv' && !WPN.VD.suv,'regular repair away from bay');
      VEH.suv.state.pos.copy(parked);
      MT.n.pos.copy(p);
      // No new obstacles through the rocket trolley route.
      for (const offset of [-.65,0,.65]) {
        const [x,z]=mtW(offset,-6);
        const dir=new THREE.Vector3(Math.sin(mtYaw(0,1)),0,Math.cos(mtYaw(0,1)));
        for (const part of MT.group.parts) {
          expect(!rayBox(new THREE.Vector3(x,mtFloor(x,z)+.75,z),dir,22,part),'blocked rocket route');
        }
      }
      const workshop=MT.ws, count=MT.group.parts.length;
      MT.stage=2; MT.welded=true; mtStart(); tick();
      checkGear(true);
      STRUCTS.dirty=true;
      __game.reset(); tick();
      checkGear(false);
      expect(MT.ws===workshop && MT.group.parts.length===count,'workshop duplicated');
      expect(STRUCTS.groups.find(g=>g.id==='shedA').floor.mesh.material===SMAT.workshop,'lost slab');
      updateActions();
    }
  };
}

async function run() {
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader'],
    proxy:process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY,bypass:'127.0.0.1'}:undefined});
  try {
    const viewport=mobile ? {width:844,height:390} : {width:1120,height:700};
    const p=await browser.newPage({viewport,screen:viewport,isMobile:mobile,hasTouch:mobile});
    const errors=[];
    p.on('pageerror',e=>{console.error(e.message);errors.push(String(e.stack||e).slice(0,280));});
    const url='http://127.0.0.1:3000/?solo=1&mp=local';
    await p.addInitScript(()=>{
      (localStorage.setItem('wfy.sound','0'),localStorage.setItem('wfy.adult','1'));
    });
    await p.route(url,async route=>{
      const response=await route.fetch();
      const body=(await response.text()).replace('renderer.setAnimationLoop(frame);','('+install.toString()+')();');
      await route.fulfill({response,body});
    });
    await p.goto(url,{waitUntil:'domcontentloaded',timeout:120000});
    await p.waitForFunction(()=>window.__game?.ready && __game.VEH.bmw.doors,null,{timeout:180000});
    await p.evaluate(()=>shedTest.clearance());
    await p.evaluate(()=>shedTest.truck());
    for (const [name,offset] of [['suv',-.7],['bmw',.7],['bmw',0]]) {
      console.log(name,offset,await p.evaluate(args=>shedTest.drive(...args),[name,offset]));
    }
    await p.evaluate(()=>shedTest.prepare());
    const repair='#act [data-id="mt:service"]';
    if (mobile) await p.tap(repair,{timeout:4000});
    else await p.click(repair,{timeout:4000});
    await p.evaluate(()=>shedTest.check());
    assert.ok(!await p.isVisible(repair));
    await p.evaluate(()=>shedTest.launch());
    assert.deepEqual(errors,[]);
    console.log(mobile?'Touch':'Desktop','passed truck exit, off-centre parking, service, ownership, reset and launch through landing');
  } finally { await browser.close(); }
}
run().catch(e=>{ console.error(e); process.exitCode=1; });
