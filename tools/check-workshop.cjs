// Run against the game on port 3000, with --mobile for touch controls.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const mobile=process.argv.includes('--mobile');

function install() {
  const tick=()=>advanceWorld(1/30);
  const expect=(ok,msg)=>{if (!ok) throw new Error(msg);};
  window.shedTest={
    drive() {
      for (let i=0;i<6;i++) tick();
      expect(MT.n && MT.ws && MT.jig && MT.arm && MT.benchParts,'workshop and mission props');
      __game.enterNow('bmw');
      const [x,z]=mtW(MT_BAY.u,18);
      S.pos.set(x,mtFloor(x,z),z);
      S.yaw=mtYaw(0,-1);
      S.v=S.vx=S.vz=S.r=0;
      keys.add('w');
      let frames=0;
      while (mtUV(S.pos.x,S.pos.z)[1]>MT_BAY.v && frames++<190) tick();
      keys.delete('w');
      const [u,v]=mtUV(S.pos.x,S.pos.z);
      expect(Math.abs(u-MT_BAY.u)<.3 && Math.abs(v-MT_BAY.v)<.8,'blocked approach '+[u,v,S.v]);
      expect(!DMG.v.bmw?.E,'impact in clear lane');
      S.v=S.vx=S.vz=S.r=0;
      exitVehicle();
      for (let i=0;i<65;i++) tick();
      expect(F.mode==='walk' && activeName==='foot','exit near posts');
      return [u,v,...mtUV(F.pos.x,F.pos.z)];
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
    check() {
      const car=VEH.bmw;
      expect(!mtBayTarget() && !DMG.v.bmw && !car.door.off && car.door.obj.visible,'repair failed');
      expect(!DOFF.bits.some(b=>b.v==='bmw'),'loose door left behind');
      vd('bmw').hp=20; mtAct('mt:service');
      expect(!WPN.VD.bmw,'health not restored');
      const p=MT.n.pos.clone();
      MT.n.pos.copy(VEH.suv.state.pos);
      vd('suv').hp=30;
      expect(mtFixLocal()==='suv' && !WPN.VD.suv,'regular repair away from bay');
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
      STRUCTS.dirty=true;
      __game.reset(); tick();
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
      localStorage.setItem('wfy.sound','0');
    });
    await p.route(url,async route=>{
      const response=await route.fetch();
      const body=(await response.text()).replace('renderer.setAnimationLoop(frame);','('+install.toString()+')();');
      await route.fulfill({response,body});
    });
    await p.goto(url,{waitUntil:'domcontentloaded',timeout:120000});
    await p.waitForFunction(()=>window.__game?.ready && __game.VEH.bmw.doors,null,{timeout:180000});
    const parked=await p.evaluate(()=>shedTest.drive());
    console.log('BMW and driver',parked);
    await p.evaluate(()=>shedTest.prepare());
    const repair='#act [data-id="mt:service"]';
    if (mobile) await p.tap(repair,{timeout:4000});
    else await p.click(repair,{timeout:4000});
    await p.evaluate(()=>shedTest.check());
    assert.ok(!await p.isVisible(repair));
    assert.deepEqual(errors,[]);
    console.log(mobile?'Touch':'Desktop','passed parking, service, ownership, rocket clearance and reset');
  } finally { await browser.close(); }
}
run().catch(e=>{ console.error(e); process.exitCode=1; });
