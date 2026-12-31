// Local server on port 3000. No external asset requests are allowed.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
function install() {
  window.bootCheck=()=>[!!COMP.c,PHONE,!!collider,SLOD.failed];
  window.saveCheck=()=>{
    const c=SPRAYFX.cov, k=c.mask.findIndex(Boolean), A=VEH.spray.st;
    A.landed=false; A.tank=10; A.spraying=true;
    A.pos.x=c.x0+12*(k%c.nx);
    A.pos.z=c.z0+12*Math.floor(k/c.nx)+4.5;
    const start=c.done;
    sprayStep(VEH.spray,.03,2);
    A.pos.x+=5;
    sprayStep(VEH.spray,.03,2);
    dispatchEvent(new PageTransitionEvent('pagehide'));
    const restored=coverage(c.mask,c.nx,c.x0,c.z0,STORE.get('wfy.sprayed',null));
    return c.done>start && c.done===restored.done && covSaveT===null;
  };
}

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader']});
  try {
    const mobile=process.argv.includes('--mobile');
    const p=await browser.newPage({isMobile:mobile,hasTouch:mobile,viewport:mobile?{width:812,height:375}:{width:1100,height:700}});
    const errors=[],requests=[],outside=[],pics=[];
    p.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
    p.on('console',m=>{if(m.type()==='error') console.error(m.text().slice(0,130));});
    await p.addInitScript(gfx=>{(localStorage.setItem('wfy.sound','0'),localStorage.setItem('wfy.adult','1'));localStorage.setItem('wfy.gfx',gfx);},mobile?'normal':'high');
    const root='http://127.0.0.1:3000/', url=root+'?solo=1&mp=local';
    let failing=mobile;
    await p.route('**/*',async r=>{
      const u=r.request().url();
      if (!u.startsWith(root)) { outside.push(u); return r.abort(); }
      if (u===url) {
        const res=await r.fetch();
        return r.fulfill({response:res,body:(await res.text()).replace('renderer.setAnimationLoop(frame);',
          '('+install.toString()+')();')});
      }
      if (u.includes('/loading/')) pics.push(u);
      if (u.includes('/scan-') && u.endsWith('.bin')) {
        requests.push(u);
        if (failing || (u.endsWith('-1.bin') && requests.filter(x=>x===u).length===1))
          return r.fulfill({status:200,body:Buffer.alloc(300)});
      }
      return r.continue();
    });
    await p.goto(url,{waitUntil:'domcontentloaded',timeout:120000});
    if (mobile) {
      await p.waitForSelector('#retryLoad:visible',{timeout:45000});
      assert.equal(requests.length,3);
      failing=false;
      await Promise.all([p.waitForEvent('domcontentloaded',{timeout:45000}),p.click('#retryLoad')]);
    }
    await p.waitForFunction(()=>window.__game?.ready && __game.VEH.bmw.doors,null,{timeout:150000});
    // the loading screen's pictures came up, and they're gone now the yard's there
    assert.ok(pics.length>=2,'pictures while it loads');
    await p.waitForFunction(()=>document.getElementById('loader').classList.contains('done') && !document.getElementById('ldpics').childNodes.length,null,{timeout:20000});
    const shown=pics.length;
    await p.waitForTimeout(1500);
    assert.equal(pics.length,shown,'no more of them once it has loaded');
    assert.deepEqual(await p.evaluate(()=>bootCheck()),[!mobile,mobile,true,'']);
    assert.ok(await p.evaluate(()=>saveCheck()),'a short spray pass persists on pagehide');
    assert.equal(requests.length,4);
    assert.equal(new Set(requests).size,mobile?1:3);
    assert.deepEqual(outside,[]);
    assert.deepEqual(errors,[]);
    console.log(mobile?'Mobile':'Desktop','local engine and interrupted scan recovery passed.');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
