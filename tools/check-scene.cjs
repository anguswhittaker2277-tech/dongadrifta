// Run with Playwright against the game at localhost:3000. Compares the same
// scene with normal and forced matrix updates. No GPU frame-rate assumptions.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

function install() {
  window.testScene = () => {
    const names=['rx','picker','tele','mack','cx','exc','dirtbike'];
    const roots=names.map(n=>VEH[n].model.root);
    const step=n=>{for(let i=0;i<n;i++){advanceWorld(1/60); scene.updateMatrixWorld();}};
    step(60);
    // Measure the transform pass separately from physics and rendering.
    function measure(force) {
      scene.updateMatrixWorld(force);
      const times=[];
      for(let i=0;i<90;i++) {
        const start=performance.now();
        scene.updateMatrixWorld(force);
        times.push(performance.now()-start);
      }
      let products=0;
      const proto=THREE.Matrix4.prototype, multiply=proto.multiplyMatrices;
      proto.multiplyMatrices=function(a,b){products++;return multiply.call(this,a,b);};
      try {scene.updateMatrixWorld(force);} finally {proto.multiplyMatrices=multiply;}
      return {medianMs:+times.sort((a,b)=>a-b)[45].toFixed(3),products};
    }
    const full=measure(true), cached=measure(false);
    let checked=0;
    function compare(label) {
      scene.updateMatrixWorld();
      const saved=[];
      for(const root of roots) root.traverse(o=>saved.push([o,o.matrixWorld.clone()]));
      scene.updateMatrixWorld(true);
      for(const [o,matrix] of saved) {
        checked++;
        if(!matrix.equals(o.matrixWorld)) throw Error('Stale matrix: '+label+' '+o.name+' #'+o.id);
      }
      scene.updateMatrixWorld();
    }
    compare('parked');
    for(const name of names) {
      const v=VEH[name];
      for(const [,d] of vehDoorList(v)) doorTo(v,true,d);
    }
    step(14); compare('moving doors');
    step(32); compare('open doors');
    const test=new THREE.Group(), child=new THREE.Group();
    roots[0].add(test); test.add(child);
    compare('child added');
    test.position.z+=.5; child.rotation.x+=.2; compare('nested movement');
    child.matrixAutoUpdate=false;child.matrix.makeTranslation(1,2,3);compare('manual matrix');
    child.matrix.makeTranslation(2,3,4);compare('manual matrix changed');
    roots[1].add(child);compare('reparenting');
    test.removeFromParent();child.removeFromParent();
    for(const name of names) {
      __game.enterNow(name);
      keys.add('w');keys.add('arrowup');step(6);keys.clear();
      compare('driving '+name);
    }
    resetAll();step(5);compare('reset');
    return {checked,full,cached};
  };
}

async function check() {
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader'],
    proxy:process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY,bypass:'127.0.0.1'}:undefined});
  try {
    const page=await browser.newPage({viewport:{width:960,height:540}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>{(localStorage.setItem('wfy.sound','0'),localStorage.setItem('wfy.adult','1'));localStorage.setItem('wfy.gfx','normal');});
    const url='http://127.0.0.1:3000/?solo=1';
    await page.route(url,async route=>{
      const response=await route.fetch();
      const body=(await response.text()).replace('renderer.setAnimationLoop(frame);','('+install.toString()+')();');
      await route.fulfill({response,body});
    });
    await page.goto(url,{waitUntil:'domcontentloaded',timeout:120000});
    await page.waitForFunction(()=>window.__game?.ready && __game.VEH.bmw.doors && __game.VEH.tele.doors,null,{timeout:180000});
    const result=await page.evaluate(()=>testScene());
    console.log('Matrix comparisons and update work',result);
    assert.ok(result.checked>10000);
    assert.ok(result.cached.products<result.full.products*.8,'at least 20% fewer matrix products');
    assert.deepEqual(errors,[]);
  } finally {await browser.close();}
}
check().catch(e=>{console.error(e);process.exitCode=1;});
