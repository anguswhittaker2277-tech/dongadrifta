// Run with the checkout served on localhost:3000. Use the real player,
// yard colliders and flight physics with a controlled simulation clock.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const mobile=process.argv.includes('--mobile');

function install() {
  window.yardTest={
    tick(n=1) { for (let i=0;i<n;i++) advanceWorld(1/30); },
    approach() {
      const room=DG_UNITS.find(u=>u.kind==='rec');
      const [x,z]=dgW(DG.du,2.45,room);
      standFarmerAt({x,y:DG.gy+DG.fl,z},0);
      camYawF=0;
      this.tick(8);
    },
    walk(dir) {
      keys.add(dir); this.tick(26);
      keys.delete(dir); this.tick(10);
      return [inRecRoom(),F.pos.toArray(),F.mode];
    },
    visible() { return REC_ROOM.fittings.visible && REC_ROOM.fittings.children.length>0; },
    state() {
      return [F.mode,!!F.dead,!!input.ky,!!input.kLR,Object.values(PINS).some(p=>p.visible)];
    },
    parked() {
      const a=VEH.para;
      scene.updateMatrixWorld(true);
      const wing=new THREE.Box3().setFromObject(a.model.root,true);
      return {spot:HOME.para,position:a.st.pos.toArray(),gravel:DG_PAD.z0,
        rear:wing.max.z, lanes:['suv','bmw','ute','buggy'].map(k=>HOME[k].z)};
    },
    fly() {
      const a=VEH.para.st;
      __game.enterNow('para');
      doAction('to');
      this.tick(190);
      return {active:activeName, landed:a.landed, crashed:!!a.crashed,
        distance:HOME.para.x-a.pos.x, altitude:a.pos.y-a.home.pos.y};
    },
    stereo() {
      radioTick();
      return RAD.st;
    }
  };
}

async function run() {
  const {scoreDart,sampleThrow,mark}=await import('../darts.mjs');
  for (const [x,y,points] of [[0,0,50],[0,-15,25],[0,-103,60],[0,165,6],[140,0,6],[-110,0,11],[0,171,0]]) {
    assert.equal(scoreDart(x,y).points,points);
  }
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader'],
    proxy:process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY,bypass:'127.0.0.1'}:undefined});
  try {
    const viewport=mobile ? {width:844,height:390} : {width:1120,height:700};
    const p=await browser.newPage({viewport,screen:viewport,isMobile:mobile,hasTouch:mobile});
    const errors=[];
    p.on('pageerror',e=>{console.error(e.message);errors.push(String(e.stack||e).slice(0,280));});
    const url='http://127.0.0.1:'+(process.env.PORT||3000)+'/?solo=1&mp=local';
    await p.addInitScript(()=>{
      (localStorage.setItem('wfy.sound','1'),localStorage.setItem('wfy.adult','1'));
      localStorage.setItem('wfy.darts.best','450');
    });
    await p.route(url,async route=>{
      const response=await route.fetch();
      const body=(await response.text()).replace('renderer.setAnimationLoop(frame);','('+install.toString()+')();');
      await route.fulfill({response,body});
    });
    await p.goto(url,{waitUntil:'domcontentloaded',timeout:120000});
    await p.waitForFunction(()=>window.__game?.ready && __game.VEH.bmw.doors,null,{timeout:180000});
    await p.evaluate(()=>{yardTest.tick(4);yardTest.approach();});
    const parked=await p.evaluate(()=>yardTest.parked());
    assert.ok(parked.spot.found && parked.rear<parked.gravel && parked.lanes.every(z=>z>parked.rear+3),JSON.stringify(parked));
    const play='#act [data-id=darts]', board='#darts .dartFace';
    const click=sel=>mobile?p.tap(sel,{timeout:4000}):p.click(sel,{timeout:4000});
    assert.ok(!await p.isVisible(play));
    const inside=await p.evaluate(()=>yardTest.walk('w'));
    assert.ok(inside[0],JSON.stringify(inside));
    assert.ok(await p.isVisible(play));
    assert.ok(await p.evaluate(()=>yardTest.visible()),'furniture visible inside');
    assert.deepEqual(await p.evaluate(()=>yardTest.state()),['walk',false,false,false,false]);
    await click('#act [data-id=radio]');
    assert.equal(await p.evaluate(()=>yardTest.stereo()),1);
    await p.waitForFunction(()=>__game.RAD.player.currentTime>.1);
    await p.evaluate(()=>yardTest.tick());
    assert.match(await p.innerText('#act [data-id=radio]'),/Pub Rock/);
    // Let a whole track end and advance on its own, even on a server without seeking.
    await p.evaluate(()=>{ __game.RAD.player.playbackRate=16; });
    await p.waitForFunction(()=>__game.RAD.index===1 && __game.RAD.player.currentTime>.1);
    await p.evaluate(()=>{ __game.RAD.player.playbackRate=1; });
    if (mobile) await click(play);
    else await p.keyboard.press('e');
    assert.ok(await p.isVisible(board));
    for (const [width,height] of (mobile?[[320,568],[390,844],[568,320],[844,390]]:[[1280,800],[1024,600]])) {
      await p.setViewportSize({width,height});
      const fits=await p.evaluate(()=>{
        const d=document.querySelector('#darts'),r=d.getBoundingClientRect();
        return d.scrollHeight<=d.clientHeight+1 && d.scrollWidth<=d.clientWidth+1 &&
          r.top>=0 && r.left>=0 && r.bottom<=innerHeight+1 && r.right<=innerWidth+1;
      });
      assert.ok(fits,'dartboard fits '+width+'×'+height);
    }
    await p.keyboard.press('w');
    await p.keyboard.press('ArrowRight');
    await p.keyboard.press('ArrowLeft');
    assert.deepEqual(await p.evaluate(()=>yardTest.state()),['walk',false,false,false,false]);
    // Freeze just the throw clock so software rendering speed doesn't
    // decide the result. Use browser mouse, touch and keyboard events.
    await p.evaluate(()=>{
      window.dartTime=10000;
      Object.defineProperty(performance,'now',{configurable:true,value:()=>window.dartTime});
    });
    const time=t=>p.evaluate(t=>window.dartTime=t,t);
    const r=await p.locator(board).boundingBox();
    const cdp=await p.context().newCDPSession(p);
    const touch=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
    async function down(dx=0,dy=0) {
      const x=r.x+r.width*(.5+dx/450), y=r.y+r.height*(.5+dy/450);
      if (mobile) await touch('touchStart',{x,y});
      else { await p.mouse.move(x,y); await p.mouse.down(); }
    }
    const up=()=>mobile?touch('touchEnd'):p.mouse.up();
    await down(); await up();
    assert.equal(await p.textContent('#darts output'),'Hold to throw');
    assert.equal(await p.textContent('.dartRounds b'),'–');
    await down();
    if (mobile) await touch('touchCancel');
    else { await p.mouse.move(1,1); await up(); }
    assert.equal(await p.textContent('.dartRounds b'),'–');
    // A string of identical centre throws used to guarantee the win.
    for (let i=0;i<9;i++) {
      await time(11000+i*1000);
      await down();
      await time(11210+i*1000);
      await up();
    }
    assert.match(await p.textContent('#darts output'),/Madman wins/);
    await click('.dartAgain');
    // Underpower, overpower, then seven accurate throws. Compensate
    // for the displayed sway and follow the faster meter each round.
    for (let i=0;i<9;i++) {
      const start=21000+i*1500, duration=[920,830,740][Math.floor(i/3)];
      const held=i===0 ? 175 : i===1 ? duration : duration*.65;
      const {dx,dy}=sampleThrow(start+held,i,held);
      const keyboard=!mobile && i===0;
      await time(start);
      if (keyboard) await p.keyboard.down('Space');
      else await down(-dx,-dy);
      await time(start+held);
      if (i>=2) await p.waitForSelector('.dartFace.sweet',{timeout:2000});
      if (keyboard) await p.keyboard.up('Space');
      else await up();
      if (i===0) assert.equal(await p.textContent('#darts output'),'Low · Miss');
      if (i===1) assert.match(await p.textContent('#darts output'),/^High · /);
      if (i>=2) {
        assert.equal(await p.locator('.dartRounds b').nth(i).textContent(),'50');
        assert.ok(await p.locator('.dartHits i').last().isVisible());
      }
    }
    await p.evaluate(()=>{delete performance.now;});
    const score=Number(await p.textContent('.dartScores b'));
    assert.ok(score>mark && mark>9*20);
    assert.match(await p.textContent('#darts output'),/beat Madman/);
    assert.equal(await p.evaluate(()=>Number(localStorage.getItem('wfy.darts.timedBest'))),score);
    assert.equal(await p.evaluate(()=>localStorage.getItem('wfy.darts.best')),'450');
    await click('.dartAgain');
    assert.equal(await p.textContent('.dartScores b'),'0');
    assert.equal(await p.textContent('.dartScores div:last-child b'),String(score));
    if (mobile) await click('.dartExit');
    else {
      await p.keyboard.down('Enter');
      await p.keyboard.press('Escape');
      await p.keyboard.up('Enter');
    }
    assert.ok(!await p.isVisible(board));
    const outside=await p.evaluate(()=>yardTest.walk('s'));
    assert.ok(!outside[0],JSON.stringify(outside));
    assert.equal(await p.evaluate(()=>yardTest.stereo()),0);
    assert.ok(!await p.isVisible(play));
    await p.evaluate(()=>yardTest.walk('w'));
    await click(play);
    await p.evaluate(()=>{__game.reset();yardTest.tick(4);});
    assert.ok(!await p.isVisible(board));
    const reset=await p.evaluate(()=>yardTest.parked());
    assert.ok(reset.position.every((v,i)=>Math.abs(v-parked.position[i])<1e-6),'same pad after reset');
    const flight=await p.evaluate(()=>yardTest.fly());
    assert.ok(flight.active==='para' && !flight.crashed && !flight.landed && flight.distance>40 && flight.altitude>4,JSON.stringify(flight));
    assert.deepEqual(errors,[]);
    console.log(mobile?'Touch':'Desktop','passed rec room, darts, stereo, replay, reset and takeoff',flight);
  } finally { await browser.close(); }
}
run().catch(e=>{ console.error(e); process.exitCode=1; });
