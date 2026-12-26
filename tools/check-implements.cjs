// Serve the game on localhost:3000. Use --mobile for taps instead of clicks.
// Only the starting poses and clock are controlled. Coupling, hydraulics,
// ground coverage, crop state and towing run through the real game.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const mobile=process.argv.includes('--mobile');
function install() {
  const wait=seconds=>{ for(let i=Math.round(seconds*30);i-->0;) updateWorld(1/30); };
  window.farm={
    wait,
    ready() { return CF.ready && VEHICLES.rx.ready; },
    position([name,index]) {
      resetAll();
      enterVehicle(name,true);
      const I=IMPL.list[index], d=drawbarBack(name)+1.1;
      funPut(I.hitch.x+Math.sin(I.yaw)*d,I.hitch.z+Math.cos(I.yaw)*d,I.yaw);
      wait(.4);
      return implNear()?.D.id;
    },
    line() {
      const I=implOn(activeName);
      funPut(-149,-117,0);
      I.hitch.copy(drawbarPos(S,activeName)); I.yaw=0; I.last=null;
      wait(.3);
    },
    harvest() {
      for (let i=0;i<6;i++) for(let j=0;j<25;j++) cfPick(j*CF.rows+i);
    },
    stop() { S.v=S.vx=S.vz=0; wait(.2); },
    report() {
      const I=implOn(activeName);
      const k=cfCellAt(-149,-121), [,b,n]=CF.where[k], m=new THREE.Matrix4();
      b.getMatrixAt(n,m);
      return {id:I?.D.id,low:I?.low,fold:I?.fold,lower:I?.lowered,area:IMPL.ground.area,
        crop:CF.total-CF.left,cleared:m.elements[0]===0,strip:CULT.used,speed:Math.hypot(S.vx,S.vz)*3.6,
        hud:document.getElementById('cultchip').innerText,heights:Array.from(CULT.mesh.geometry.attributes.position.array.slice(0,75)).filter((_,j)=>j%3===1)};
    }
  };
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader']});
  const viewport=mobile?{width:844,height:390}:{width:1200,height:720};
  const page=await browser.newPage({viewport,screen:viewport,isMobile:mobile,hasTouch:mobile});
  const url='http://127.0.0.1:3000/?solo=1', errors=[];
  page.on('pageerror',e=>errors.push(String(e.stack||e).slice(0,350)));
  try {
    await page.addInitScript(()=>{ localStorage.setItem('wfy.sound','0'); localStorage.setItem('wfy.gfx','low'); });
    await page.route(url,async route=>{
      const response=await route.fetch();
      const body=(await response.text()).replace('renderer.setAnimationLoop(frame);','('+install.toString()+')();');
      await route.fulfill({response,body});
    });
    await page.goto(url,{waitUntil:'domcontentloaded',timeout:120000});
    await page.waitForFunction(()=>window.__game?.ready,null,{timeout:150000});
    const wait=t=>page.evaluate(t=>farm.wait(t),t);
    for(let i=0;i<300 && !await page.evaluate(()=>farm.ready());i++) { await wait(.1); await page.waitForTimeout(60); }
    assert.ok(await page.evaluate(()=>farm.ready()));
    const report=()=>page.evaluate(()=>farm.report());
    const touch=mobile && await page.context().newCDPSession(page);
    async function drive(name,seconds,back=false) {
      if (!mobile) {
        const key=back?'s':'w';
        await page.keyboard.down(key);
        await wait(seconds);
        await page.keyboard.up(key);
        return;
      }
      // The 9RX uses pedals. The wheeled tractor reverses on the same stick it drives with.
      const control=name==='rx' ? (back?'#brake':'#gas') : '#stick';
      const b=await page.locator(control).boundingBox();
      const y=b.y+b.height*(name==='rx' ? .4 : back ? .93 : .07);
      await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:b.x+b.width/2,y,id:1}]});
      await wait(seconds);
      await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    }
    const act=async(id,t=.15)=>{
      const b=page.locator('#act [data-id="'+id+'"]');
      await b[mobile?'tap':'click']({timeout:5000});
      await wait(t);
    };
    for(const [name,i,id,speed] of [['rx',2,'ripper',7],['tractor',3,'former',10],['rx',0,'tiller',14],['tractor',1,'disc',9]]) {
      assert.equal(await page.evaluate(a=>farm.position(a),[name,i]),id);
      await act('hook');
      assert.equal((await report()).id,id);
      if (i!==1) {
        assert.equal(await page.locator('#act [data-id=lower]').count(),0);
        await act('fold',6.3);
        assert.equal((await report()).fold,0);
      }
      await page.evaluate(()=>farm.line());
      if(i>=2) {
        await act('lower',1.5);
        const r=await report();
        assert.ok(!r.lower && !r.crop && !r.strip,'standing crop protected');
      }
      await page.evaluate(()=>farm.harvest());
      await act('lower',1.4);
      await drive(name,7);
      const r=await report();
      assert.equal(r.crop,150,'no extra cotton picked');
      assert.ok(r.strip>4 && r.area[i]>25 && r.low===1,JSON.stringify(r));
      assert.ok(Math.abs(r.speed-speed)<.8,JSON.stringify(r));
      assert.ok(await page.locator('#cultchip').isVisible() && r.hud.includes('m²'));
      if (i>=2) assert.ok(r.cleared,'no stalks left behind the tool');
      if (i===3) assert.equal(r.heights.filter((h,j)=>j%4===2 && h-r.heights[j-2]>.1).length,6);
      await page.evaluate(()=>farm.stop());
      await drive(name,1.8,true);
      assert.equal((await report()).lower,false,'reverse lifts the implement');
      await page.evaluate(()=>farm.stop());
      if(!await page.locator('#act [data-id=unhook]').isVisible()) await act('more');
      await act('unhook');
      assert.equal((await report()).id,undefined);
      console.log(name,id,r.speed.toFixed(1)+' km/h',r.area[i]+' m²');
    }
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
