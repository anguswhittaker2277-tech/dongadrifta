// Serve the game on localhost:3000. Set the clock, rain, starting positions
// and a full-load fixture. Exercise real UI buttons and driving input, including touch.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const mobile=process.argv.includes('--mobile');
function install() {
  const wait=seconds=>{ for(let i=Math.round(seconds*30);i-->0;) updateWorld(1/30); };
  window.farm={
    wait,
    ready(){return HV.ready && HV.mother?.M.root.userData.ready && VEHICLES.deereA.root.userData.ready && VEHICLES.evion.root.userData.ready && VEHICLES.tractor.root.userData.ready;},
    start(){resetAll();enterVehicle('evion',true);wait(.4);},
    home(){
      funPut(combineHome.x,combineHome.z,combineHome.yaw);wait(.45);
    },
    full(){HARV.state.mother=motherCapacity;},
    vintage(){enterVehicle('deereA',true);wait(.4);},
    afterRain(){
      WX.mode='rain';wxAdvance(30,true);
      WX.mode='clear';wxAdvance(180,true);
      const I=implOn(activeName),angle=Math.atan2(11,25);
      funPut(77.15,109,angle);
      I.hitch.copy(drawbarPos(S,activeName)); I.yaw=angle; I.last=null;
      wait(.3);
    },
    receiver(){
      const I=HV.mother;
      funPut(I.hitch.x-14.02+spout.z,I.hitch.z-spout.x,-Math.PI/2);wait(.5);
    },
    hitch(id='finch',name='tractor'){
      enterVehicle(name,true);
      const I=IMPL.list.find(i=>i.D.id===id),d=drawbarBack(name);
      funPut(I.hitch.x+Math.sin(I.yaw)*d,I.hitch.z+Math.cos(I.yaw)*d,I.yaw);wait(.4);
      return implNear()?.D.id;
    },
    report(){
      const h=HARV.state, I=HV.cart;
      const point=new THREE.Vector3();
      VEHICLES.evion.root.updateWorldMatrix(true,true);
      const reel=VEHICLES.evion.root.getObjectByName('reel');
      reel.getWorldPosition(point);
      const piles=PILES.filter(p=>p.grain);
      const model=VEHICLES.deereA;
      const spindle=model.root.worldToLocal(model.steerPivots[0].getWorldPosition(new THREE.Vector3()));
      return {...h,yaw:S.yaw,front:spindle.y-.356,pitch:model.body.rotation.x,tool:implOn(activeName)?.D.id,graded:ROADWORK.area,lowered:implOn(activeName)?.lowered,cut:HV.total-h.left,hitched:implOn('tractor')===I,door:!!VEH.evion.door,
        reel:point.y-S.pos.y,spin:reel.rotation.x,grain:piles.reduce((v,p)=>v+p.vol*1000,0),
        pileVol:yardPiles().filter(p=>p[4]===2).length,cart:I.hitch.toArray(),pos:S.pos.toArray(),
        speed:S.v*3.6,hud:document.getElementById('cultchip').innerText,
        buttons:Array.from(document.querySelectorAll('#act [data-id]'),b=>b.dataset.id)};
    },
    reset(){resetAll();wait(.2);}
  };
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader']});
  const viewport=mobile?{width:844,height:390}:{width:1200,height:720};
  const page=await browser.newPage({viewport,screen:viewport,isMobile:mobile,hasTouch:mobile});
  const url='http://127.0.0.1:'+(process.env.PORT||3000)+'/?solo=1', errors=[];
  page.on('pageerror',e=>{console.error(e.message);errors.push(String(e.stack||e).slice(0,350))});
  try {
    await page.addInitScript(()=>{ (localStorage.setItem('wfy.sound','0'),localStorage.setItem('wfy.adult','1')); localStorage.setItem('wfy.gfx','low'); });
    await page.route(url,async route=>{
      const response=await route.fetch();
      const body=(await response.text()).replace('renderer.setAnimationLoop(frame);','('+install.toString()+')();');
      await route.fulfill({response,body});
    });
    await page.goto(url,{waitUntil:'domcontentloaded',timeout:120000});
    await page.waitForFunction(()=>window.__game?.ready,null,{timeout:150000});
    const wait=t=>page.evaluate(t=>farm.wait(t),t);
    for(let i=0;i<650 && !await page.evaluate(()=>farm.ready());i++) { await wait(.1); await page.waitForTimeout(60); }
    assert.ok(await page.evaluate(()=>farm.ready()));
    const report=()=>page.evaluate(()=>farm.report());
    async function drive(seconds) {
      if (!mobile) {
        await page.keyboard.down('w');await wait(seconds);await page.keyboard.up('w');
        return;
      }
      const touch=await page.context().newCDPSession(page);
      const b=await page.locator('#stick').boundingBox();
      await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:b.x+b.width/2,y:b.y+b.height*.06,id:1}]});
      await wait(seconds);
      await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      await touch.detach();
    }
    const act=async(id,t=.15)=>{
      const button=key=>page.locator('#act [data-id="'+key+'"]');
      const press=key=>button(key)[mobile?'tap':'click']({timeout:5000});
      if(!await button(id).isVisible()){await press('more');await wait(.1);}
      await press(id);
      await wait(t);
    };
    await page.evaluate(()=>farm.start());
    const parked=await report();
    console.log('Parked',parked.pos,parked.cart,parked.buttons);
    assert.ok(parked.door && parked.reel>1.5);
    assert.match(parked.hud,/EVION 450/);
    await act('wh:on');await act('wh:down',1.5);
    const cutting=await report();
    assert.ok(cutting.reel<parked.reel-.42 && cutting.spin!==parked.spin);
    assert.equal(cutting.cut,0);
    await drive(16);const moving=await report();await wait(1);
    const load=await report();
    console.log('Cut',load.cut,load.litres,'litres',moving.speed,'km/h');
    assert.ok(moving.speed>6 && moving.speed<10.7);
    assert.ok(load.cut>15 && load.litres===load.cut*3);
    await act('wh:down');await act('wh:on');
    await act('wh:extended',6.3);await act('wh:feeding',.3);
    const miss=await report();
    assert.ok(miss.lost>0 && miss.flow===2 && miss.pileVol>0);
    assert.ok(Math.abs(miss.lost-miss.grain)<1e-6);
    assert.match(miss.hud,/Spilling/i);
    await act('wh:feeding');
    await page.evaluate(()=>farm.receiver());
    assert.match((await report()).hud,/Walkabout lined up/);
    await act('wh:feeding',.2);
    const into=await report();
    assert.ok(into.mother>0 && into.flow===3);
    await act('wh:feeding');
    await page.evaluate(()=>farm.home());
    assert.match((await report()).hud,/lined up/i);
    await act('wh:feeding',4);
    const caught=await report();
    assert.equal(caught.litres,0);assert.ok(caught.bin>0);
    assert.equal(caught.mother+caught.bin+caught.lost,load.litres);
    await act('wh:extended');
    assert.equal(await page.evaluate(()=>farm.hitch()),'finch');
    await act('hook');assert.ok((await report()).hitched);
    await act('wh:binExtended',2.8);
    assert.match((await report()).hud,/lined up/i);
    await act('wh:binFeeding',.1);
    assert.ok((await report()).stored>0);
    await act('wh:binFeeding');
    await drive(5);await wait(1);
    assert.match((await report()).hud,/will spill/i);
    await act('wh:binFeeding',2);
    const end=await report();
    console.log('Delivered',end.stored,'litres, spilled',end.lost,'litres');
    assert.ok(end.lost>caught.lost && !end.bin && !end.binFeeding);
    assert.equal(end.mother+end.stored+end.lost,load.litres);
    assert.ok(Math.abs(end.lost-end.grain)<1e-6);
    await page.keyboard.down('Space');await wait(2.5);await page.keyboard.up('Space');
    await act('unhook');
    assert.equal((await report()).tool,undefined);
    assert.equal(await page.evaluate(()=>farm.hitch('walkabout')),'walkabout');
    await act('hook');
    assert.equal((await report()).tool,'walkabout');
    await act('wh:covered');
    assert.ok((await report()).covered);
    await act('wh:covered');
    await act('wh:motherExtended',6.2);
    assert.ok(!(await report()).covered && (await report()).boom===1);
    await act('wh:motherFeeding',.3);
    const empty=await report();
    assert.ok(!empty.mother && !empty.motherFeeding);
    assert.equal(empty.lost+empty.stored,load.litres);
    await drive(2);
    assert.ok((await report()).speed>1);
    await page.evaluate(()=>farm.reset());
    await page.evaluate(()=>farm.vintage());
    await drive(2);
    const a=await report();
    console.log('Walkabout caught',into.mother,'litres. Model A reached',a.speed,'km/h');
    assert.ok(a.speed>2 && a.speed<21.5);
    assert.equal(await page.evaluate(()=>farm.hitch('finch','deereA')),undefined);
    assert.equal(await page.evaluate(()=>farm.hitch('walkabout','deereA')),'walkabout');
    await act('hook');
    await drive(.75);
    await page.keyboard.down('d');
    const up=await report();
    await drive(1.5);
    const pulling=await report();
    assert.equal(up.tool,'walkabout');
    assert.ok(up.front>.32 && pulling.front>.12 && pulling.speed>1);
    assert.match(pulling.hud,/Ease off to steer/i);
    assert.ok(Math.abs(up.yaw-pulling.yaw)<.012,'no grip while the front wheels are in the air');
    await wait(1.15);
    const rolling=await report();
    await page.keyboard.up('d');
    console.log('Front axle rose',up.front,'m. Turn after lifting off',Math.abs(rolling.yaw-pulling.yaw),'rad');
    assert.ok(rolling.front<.05 && Math.abs(rolling.yaw-pulling.yaw)>.03);
    await page.evaluate(()=>farm.reset());
    assert.equal(await page.evaluate(()=>farm.hitch('walkabout','deereA')),'walkabout');
    await act('hook');
    await page.evaluate(()=>farm.full());
    await drive(2.25);
    const full=await report();
    console.log('Full bin vs empty',full.speed,pulling.speed,'km/h',full.front,pulling.front,'m');
    assert.ok(full.speed>0 && full.speed<pulling.speed && full.front>pulling.front);
    await page.keyboard.down('Space');await wait(1.2);await page.keyboard.up('Space');
    assert.ok((await report()).front<.05);
    await act('unhook');
    assert.equal((await report()).tool,undefined);
    await page.evaluate(()=>farm.reset());
    assert.equal(await page.evaluate(()=>farm.hitch('dragbucket','deereA')),'dragbucket');
    await act('hook');
    await page.evaluate(()=>farm.afterRain());
    await act('lower',1.4);
    const blade=await report();
    assert.equal(blade.tool,'dragbucket');
    assert.ok(blade.lowered);
    await drive(5);
    assert.ok((await report()).graded>0);
    await page.evaluate(()=>farm.reset());
    const clear=await report();
    assert.equal(clear.grain+clear.stored+clear.lost+clear.cut,0);
    assert.deepEqual(errors,[]);
    console.log(mobile?'Touch harvest passed':'Desktop harvest passed');
  }catch(err){
    console.error(await page.evaluate(()=>window.farm?.report()).catch(()=>null));
    throw err;
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
