// Serve the repo on port 3000. Set CHROMIUM_PATH for system Chromium.
// Runs in a fresh solo game. Use --mobile to tap the camera button.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const installDoorChecks = require('./check-doors.cjs');
const mobile = process.argv.includes('--mobile');

async function check() {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: ['--enable-unsafe-swiftshader'],
    proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: '127.0.0.1' } : undefined,
  });
  try {
    const viewport = mobile ? {width:844, height:390} : {width:960, height:540};
    const page = await browser.newPage({ viewport, screen:viewport, isMobile:mobile, hasTouch:mobile });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.addInitScript(() => {
      (localStorage.setItem('wfy.sound','0'),localStorage.setItem('wfy.adult','1'));
      localStorage.setItem('wfy.gfx', 'normal');
    });
    const url = 'http://127.0.0.1:3000/?solo=1';
    await page.route(url, async route => {
      const response = await route.fetch();
      const body = (await response.text()).replace('renderer.setAnimationLoop(frame);', `
        (${installDoorChecks.toString()})();
        window.refreshActions=updateActions;
        window.checkCamera = (draw=false) => {
          advanceWorld(1/30);
          if (draw) drawFrame(1/30);
          const v = activeVeh();
          const inner = v.model.root.getObjectByName('Cab '+v.name);
          return [currentView(), !!inner?.visible, !!v.model.body?.visible, DAZZA.root.visible];
        };
        // The two chase cameras behind something, stood still and then going flat out down the open paddock: how far back they sit, whether
        // the close one can see over the roof, and whether the whole back of it fits on the screen (a phone held upright too).
        window.haveClose = () => Object.values(VEH).filter(v=>!v.npcOnly && viewList(v.name).includes('close')).map(v=>v.name);
        window.behind = (name, view, aspect) => {
          resetAll(); __game.enterNow(name); VIEW.sel[name]=view; VIEW.for=''; const was=camera.aspect; if (aspect) { camera.aspect=aspect; camera.updateProjectionMatrix(); }
          const v=activeVeh(), air=v.kind==='air', A=v.st, out={view:'',at:[]}, at=()=>air ? A.pos : name==='monster' ? mtkCamPos() : S.pos, x=-180, z=-110, y=padHeight(x,z);
          for (const sp of [0, air ? 20 : Math.min(30, V.top||30)]) {
            camInit=false; let near=1e9, far=0;
            for (let i=0;i<70;i++) {
              if (air) { A.pos.set(x+sp*i/30,y+60,z); A.vel.set(sp,0,0); A.spd=sp; A.yaw=Math.PI/2; A.landed=A.crashed=false; (v.P.plane ? planeCam : airCam)(1/30,v); }
              else { S.pos.set(x+sp*i/30,y,z); S.yaw=Math.PI/2; S.v=S.vx=sp; S.vz=S.r=0; if (name==='monster') { const p=MTK.sim.p; p[0]=S.pos.x+MGEO.com[2]; p[1]=y+MGEO.com[1]; p[2]=z; } updateCamera(1/30); }
              applyView(1/30); const d=Math.hypot(camera.position.x-at().x,camera.position.z-at().z); if (i>50) { near=Math.min(near,d); far=Math.max(far,d); }
            }
            out.at.push([near,far]);
          }
          out.view=VIEW.cur; out.over=camera.position.y-at().y-v.top; camera.updateMatrixWorld();
          if (!air) { const q=new THREE.Vector3(); out.wide=Math.max(...[-1,1].map(s=>Math.abs(q.set(at().x-V.rear,at().y+.8,at().z+s*V.halfW).project(camera).x))); out.tail=out.at[0][0]-V.rear; }
          camera.aspect=was; camera.updateProjectionMatrix(); return out;
        };
        window.wallTest = () => {
          resetAll();
          __game.enterNow('suv');
          const x=-130, z=-110, y=padHeight(x,z);
          S.pos.set(x,y,z);
          S.yaw=S.vx=S.r=0; S.v=S.vz=40;
          T.root.position.copy(S.pos);
          T.root.rotation.set(0,0,0);
          const ctr = new THREE.Vector3(x,y+1.5,z+V.front+1.15);
          const m = new THREE.Matrix4().setPosition(ctr);
          const wall = {alive:true,kind:'wall',fixed:true,m,inv:m.clone().invert(),h:[5,2,.05]};
          STRUCTS.groups.push({ctr,rad:6,parts:[wall]});
          // It's drawn one physics step behind, so give it another frame to show up at the wall.
          try { step(1/30); step(1/30); } finally { STRUCTS.groups.pop(); }
          const panels = dmgMeshes('suv').filter(m => m.userData.dmg?.sc.some(c => c<1));
          const result = {panels:panels.length, travel:S.pos.z-z, r:S.r, v:S.v};
          VIEW.sel.suv='cab'; VIEW.for='';
          advanceWorld(1/30);
          const fracture = T.root.getObjectByName('Windscreen fracture');
          result.cracked = !!fracture?.visible;
          resetAll();
          __game.enterNow('suv');
          advanceWorld(1/30);
          result.restored = !fracture?.visible && panels.every(m => !m.userData.dmg);
          return result;
        };
        window.driveInto = (name,other,speed,target,offset=0) => {
          resetAll();
          __game.enterNow(name);
          const x=-130, z=-110, y=padHeight(x,z);
          S.pos.set(x,y,z);
          S.yaw=S.vx=S.r=0; S.v=S.vz=speed;
          const a=VEH[name], b=VEH[other], t=b.state;
          t.pos.set(x+offset,y,z+V.front+.12+b.spec.rear);
          t.yaw=t.vx=t.r=0; t.v=t.vz=target;
          for (const v of [a,b]) {
            v.model.root.position.copy(vehSt(v).pos);
            v.model.root.rotation.set(0,0,0);
          }
          step(1/30);
          const result={v:S.v, r:S.r, other:t.v, E:dmgSt(name).E, otherE:dmgSt(other).E};
          for (let i=0;i<12;i++) {
            if (b.coast) coastStep(b,1/30);
            step(1/30); dmgStep(1/30);
          }
          result.finite = Number.isFinite(S.v+S.yaw+S.pos.z+b.state.v+b.state.yaw+b.state.pos.z);
          result.wrecked = !!a.wrecked;
          result.burn = vd(name).burn;
          return result;
        };
        // When it isn't you at the wheel. The dozer and the big excavator have their tracks on before anyone's driven them, and
        // they go round for a local and for a mate. The truck's trailer comes along behind whoever's driving. And the
        // paraglider's two handles are clipped up when there's nobody in it, and in his hands when there is.
        window.others = () => {
          resetAll(); const out={}, M=new THREE.Matrix4(), x=-180, z=-110, y=padHeight(x,z);
          const pads=v=>(v.name==='dozer' ? [v.model.plate] : v.model.tracks).flatMap(p=>Array.from({length:p.count},(_,i)=>{ p.getMatrixAt(i,M); return [M.elements[13],M.elements[14]]; }));
          const size=(a,k)=>Math.max(...a.map(p=>p[k]))-Math.min(...a.map(p=>p[k])), moved=(a,b)=>Math.max(...a.map((p,i)=>Math.hypot(p[0]-b[i][0],p[1]-b[i][1])));
          for (const name of ['dozer','cx']) {
            const v=VEH[name], a=pads(v); vehFix(v,x,z,0,true); for (let i=0;i<60;i++) npcDrive(v,1/60,1,0);
            const b=pads(v); mpDriveCopy(v,{p:[x,y,z],q:[0,0,0],v:[0,0,3],n:[0,0,0,0,0,0,0,0],flags:0},.02); out[name]=[size(a,0),size(a,1),moved(a,b),moved(b,pads(v))];
          }
          resetAll(); const t=VEH.truck; vehFix(t,x,z,0,true); funTow(t); const p0=t.state.pos.clone(); out.gap=0; out.bend=0;
          for (let i=0;i<420;i++) { npcDrive(t,1/60,.8,i>150?.5:0); const h=m8TruckHitch('truck'); out.gap=Math.max(out.gap,Math.hypot(TIP.hitch.x-h[0],TIP.hitch.z-h[1])); out.bend=Math.max(out.bend,Math.abs(mpTurn(TIP.yaw-t.state.yaw))); }
          out.went=t.state.pos.distanceTo(p0); resetAll();
          // (and on a mate's screen, when it's one of the host's locals at the wheel)
          let k=0; out.mate=0; const yard=YARD; YARD={world:{time:()=>0}}; MPW.vbuf.set('truck',{draw:()=>({p:[x+Math.sin(k*.02)*6,y,z+k*.15],q:[Math.sin(k*.02)*.3,0,0],v:[0,0,9],n:[0,0,0,0,0,0,0,0],flags:0})});
          for (;k<200;k++) { mpwCliVeh(1/60); const h=m8TruckHitch('truck'); out.mate=Math.max(out.mate,Math.hypot(TIP.hitch.x-h[0],TIP.hitch.z-h[1])); }
          MPW.vbuf.clear(); mpNpcOff(t); YARD=yard; resetAll();
          const w=VEH.para, q=new THREE.Vector3(), r=new THREE.Vector3(), clips=()=>{ w.model.root.updateMatrixWorld(true); return Math.max(...w.model.wing.brakes.map((h,i)=>h.getWorldPosition(q).distanceTo(w.model.tilt.localToWorld(r.set(i?-.22:.22,PARA_H,0))))); };
          advanceWorld(1/30); out.clipped=clips(); __game.enterNow('para'); for (let i=0;i<5;i++) advanceWorld(1/30);
          w.model.root.updateMatrixWorld(true); out.held=Math.max(...w.model.wing.brakes.map((h,i)=>h.getWorldPosition(q).distanceTo(DAZZA[i?'haR':'haL'].getWorldPosition(r)))); out.off=clips();
          setActive('foot'); advanceWorld(1/30); out.let=clips(); resetAll(); return out;
        };
        // One that's already on fire goes up when it hits something, here a pair of posts. If you're in it you're thrown
        // clear. If it's rolled off with nobody in it, that's nothing to do with you.
        window.fireball = aboard => {
          resetAll();
          __game.enterNow(aboard?'ute':'suv');
          const x=-130, z=-110, y=padHeight(x,z), ute=VEH.ute;
          const place=(st,x,v)=>{ st.pos.set(x,y,z); st.yaw=st.vx=st.r=0; st.v=st.vz=v; };
          if (aboard) place(S,x,20);
          else { place(S,x+40,0); place(ute.state,x,20); ute.coast=true; }
          Object.assign(vd('ute'),{hp:5,burn:1});
          const parts=[-.6,.6].map(side => {
            const m = new THREE.Matrix4().setPosition(x+side,y+1.5,z+ute.spec.front+1.5);
            return {alive:true,kind:'wall',fixed:true,m,inv:m.clone().invert(),h:[.1,2,.1]};
          });
          STRUCTS.groups.push({ctr:new THREE.Vector3(x,y+1.5,z+ute.spec.front+1.5),rad:3,parts,fixed:true});
          try { for (let i=0;i<20;i++) advanceWorld(1/30); } finally { STRUCTS.groups.pop(); }
          return {on:activeName, seated:F.mode==='seated', hp:F.hp, up:ute.wrecked && vd('ute').burn, finite:Number.isFinite(S.v+S.pos.x+F.pos.x+ute.state.pos.x)};
        };
        // Killed half way out of the car, or at the wheel and then going for the door, when you've never been knocked over
        // before. You're drawn where you fell, and once you're up again you can get in something else.
        window.killed = climbing => {
          resetAll(); __game.enterNow('ute'); advanceWorld(1/30); delete F._qDown;
          const at=new THREE.Vector3(); let off=0;
          if (climbing) { exitVehicle(); for (let i=0;i<8;i++) advanceWorld(1/30); }
          const mode=F.mode; wpnHurt(999,new THREE.Vector3(1,3,0),'test');
          for (let i=0;i<180;i++) {
            if (i===6) doAction('out');
            advanceWorld(1/30);
            if (F.mode==='seated') continue;
            DAZZA.root.updateWorldMatrix(true,false); off=Math.max(off,DAZZA.root.getWorldPosition(at).distanceTo(F.pos));
          }
          const result={mode, up:F.mode==='walk' && F.hp===100 && activeName==='foot', off:Math.round(off)}, p=VEH.suv.state.pos;
          standFarmerAt({x:p.x+2.6,y:groundAt(p.x+2.6,p.z,p.y+2,p.y),z:p.z},0); advanceWorld(1/30);
          doAction('in:suv'); for (let i=0;i<200;i++) advanceWorld(1/30);
          return {...result, drives:activeName};
        };`);
      await route.fulfill({response, body});
    });
    await page.goto(url, {waitUntil:'domcontentloaded', timeout:120000});
    await page.waitForFunction(() => window.__game?.ready, null, {timeout:240000});
    await page.waitForFunction(() => ['bmw','ute','buggy','tractor','mack','rx','cx','exc','picker','tele']
      .every(n=>__game.VEH[n].model.root.userData.ready), null, {timeout:180000});
    await page.evaluate(()=>checkOpenings());
    await page.evaluate(()=>checkRanger());
    console.log('Ranger steering, tyres, roof, glass and lights passed');
    await page.evaluate(()=>check8R());
    console.log('8R duals, cab steering, lights and ballast passed');
    const toggle = async () => {
      if (mobile) {
        if (!await page.locator('#act [data-id="doors"]').count()) {
          await page.tap('#act [data-id="more"]');
          // The test pauses the frame loop that normally redraws this menu.
          await page.evaluate(()=>refreshActions());
        }
        await page.tap('#act [data-id="doors"]');
      } else await page.keyboard.press('o');
    };
    for (const [key,x,z] of [['FR',-1.65,1.76],['RR',-1.65,.66],['FL',1.65,1.76],['RL',1.65,.66]]) {
      assert.match(await page.evaluate(([x,z])=>parkBMW(x,z),[x,z]),/Open/);
      await toggle();
      assert.deepEqual(await page.evaluate(()=>openBMW()),[key]);
      await toggle();
      assert.deepEqual(await page.evaluate(()=>openBMW()),[]);
    }
    console.log('31 openings, BMW selection and crash shading passed',await page.evaluate(()=>checkDamage()));
    const cycle = async draw => {
      // Software WebGL can still be drawing the first frame when the next tap is queued.
      if (mobile) await page.tap('#viewbtn', {timeout:120000});
      else await page.keyboard.press('q');
      return page.evaluate(draw => checkCamera(draw),draw);
    };
    for (const name of ['suv','ute','truck','trophy','buggy','bike','scooter','flyer']) {
      await page.evaluate(n => { __game.reset(); __game.enterNow(n); checkCamera(); }, name);
      assert.deepEqual(await cycle(), ['close',false,name!=='flyer',true], name);
      const [mode, inside, body, driver] = await cycle(name==='suv');
      assert.equal(mode, name==='flyer'?'cockpit':'cab', name);
      assert.equal(driver,false);
      if (!['bike','scooter','flyer'].includes(name)) {
        assert.ok(inside && !body, name);
        await toggle();
        assert.ok((await page.evaluate(()=>cabDoors())).every(a=>a===1),name+' open');
        await toggle();
        assert.ok((await page.evaluate(()=>cabDoors())).every(a=>a===0),name+' closed');
        assert.deepEqual((await cycle()).slice(0,3), ['cine',false,true]);
      } else assert.equal((await cycle())[0], 'cine');
      assert.equal((await cycle())[0], 'chase');
    }
    // The close chase camera: nearer than the usual one behind everything you can drive or fly, and it stays there however fast you go.
    const all = await page.evaluate(() => haveClose());
    assert.equal(all.length, 25, all.join());
    for (const name of all) {
      const [usual, near, upright] = await page.evaluate(n => [behind(n,'chase'), behind(n,'close'), behind(n,'close',390/844)], name), say = name+' '+JSON.stringify({usual,near,upright});
      assert.deepEqual([usual.view,near.view],['chase','close'],say);
      assert.ok(near.at[0][1]<usual.at[0][0]*.9 && near.at[1][1]<usual.at[1][0]*.75, 'closer: '+say);
      assert.ok(near.at[1][1]-near.at[0][0]<1.1 && near.at[1][1]-near.at[1][0]<.1, 'stays put: '+say);
      if (near.tail===undefined) continue;
      assert.ok(near.over>.3 && near.tail>1.5, 'sees over it: '+say);
      assert.ok(near.wide<.8 && upright.wide<1, 'fits: '+say);
    }
    const wall = await page.evaluate(() => wallTest());
    assert.ok(wall.panels && wall.cracked && wall.restored, JSON.stringify(wall));
    assert.ok(wall.travel>1 && wall.travel<1.11 && Math.abs(wall.r)<.01 && Math.abs(wall.v)<.01, JSON.stringify(wall));
    const drive = async (...args) => {
      const result = await page.evaluate(args => driveInto(...args), args);
      assert.ok(result.finite);
      return result;
    };
    const touch = await drive('suv','ute',20,18);
    assert.equal(touch.E+touch.otherE,0);
    const straight = await drive('suv','ute',16,0);
    assert.ok(straight.other>7 && straight.v>6 && straight.E>0 && straight.otherE>0);
    assert.ok(Math.abs(straight.r)<.01);
    const corner = await drive('suv','bmw',16,0,1.35);
    assert.ok(Math.abs(corner.r)>.1);
    const heavy = await drive('truck','buggy',16,0);
    assert.ok(heavy.v>14 && heavy.other>14 && heavy.E<heavy.otherE);
    const hard = await drive('suv','tractor',50,0);
    assert.ok(hard.wrecked && hard.burn===0);
    assert.deepEqual(await page.evaluate(() => { const {hp,...r}=fireball(true); return {...r,hurt:hp<100}; }),{on:'foot',seated:false,up:2,finite:true,hurt:true});
    assert.deepEqual(await page.evaluate(() => fireball(false)),{on:'suv',seated:true,hp:100,up:2,finite:true});
    const others = await page.evaluate(() => others()), say = JSON.stringify(others);
    for (const [tall,long,local,mate] of [others.dozer,others.cx]) assert.ok(tall>.7 && long>3 && local>.1 && mate>.03 && mate<.1, 'tracks: '+say);
    assert.ok(others.went>10 && others.gap<.05 && others.bend>.1 && others.bend<1.2 && others.mate<.05, 'the trailer: '+say);
    assert.ok(others.clipped<.2 && others.let<.2 && others.held<.14 && others.off>.3, 'the paraglider: '+say);
    for (const mode of ['seq','seated']) assert.deepEqual(await page.evaluate(climbing => killed(climbing),mode==='seq'),{mode,up:true,off:0,drives:'suv'});
    const fixed = await page.evaluate(() => { __game.reset(); return __game.VEH.suv.wrecked; });
    assert.ok(!fixed);
    assert.deepEqual(errors,[]);
    console.log('Cameras (the close one behind '+all.length+' things), shell restoration, ground collisions, cars on fire, being killed in one, repairs passed on, and what a machine does when it isn\'t you driving',mobile?'touch':'keyboard');
  } finally { await browser.close(); }
}
check().catch(e => { console.error(e); process.exitCode=1; });
