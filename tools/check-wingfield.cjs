// Serve the game locally on PORT. Use --mobile to test touch and a narrow display.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const mobile=process.argv.includes('--mobile');

function install(){
  const wait=s=>{for(let i=0;i<Math.round(s*30);i++)updateWorld(1/30);};
  window.checkFarm={
    start(){
      resetAll();enterVehicle('tractor',true);wait(.5);
      return {
        access:farmFields.every(f=>f.poly.every(([x,z])=>insidePoly(x,z))),
        jobs:Object.values(AG_BLOCKS).flat().map(agCellsOf).filter(agInCotton).length,
        signs:!!scene.getObjectByName('Wingfield field signs'),
        water:!!scene.getObjectByName('Wingfield water storages'),
        gates:!!scene.getObjectByName('Irrigation slide gates'),
        siphons:farmFields.filter(f=>scene.getObjectByName('Cotton siphons · Field '+f.id)).map(f=>f.id)
      };
    },
    chatMode(on){MP.on=on;CHAT.box.classList.toggle('mp',on);},
    hitch(){
      const i=IMPL.list.find(q=>q.D.id==='disc'),d=drawbarBack('tractor');
      funPut(i.hitch.x+Math.sin(i.yaw)*d,i.hitch.z+Math.cos(i.yaw)*d,i.yaw);
      wait(.4);doAction('hook');wait(.35);
      return implOn('tractor')===i;
    },
    drive(n){
      const i=implOn('tractor'),[x,z]=farmFields[n-1].at;
      const before=IMPL.ground.area[i.D.tex];
      funPut(x,z,0);i.hitch.copy(drawbarPos(S,'tractor'));i.yaw=0;i.last=null;
      wait(.3);
      if(!i.lowered)doAction('lower');
      wait(1.5);keys.add('w');wait(6);keys.delete('w');
      return {n,pass:S.pos.z-z,worked:IMPL.ground.area[i.D.tex]-before};
    },
    crossing(){
      const i=implOn('tractor');
      if(i.lowered)doAction('lower');
      funPut(-460,138,0);i.hitch.copy(drawbarPos(S,'tractor'));i.yaw=0;i.last=null;
      wait(1.25);
      let rise=0,wet=0;
      keys.add('w');
      for(let frame=0;frame<240;frame++){
        updateWorld(1/30);
        const {x,z}=S.pos;
        rise=Math.max(rise,groundAt(x,z,5,0)-padHeight(x,z));
        if(irrigationAt(x,z,'water'))wet++;
      }
      keys.delete('w');
      return {rise,wet,z:S.pos.z};
    },
    render(view){
      WX.hour=9;WX.fog=0;wxLighting();camera.position.set(-570,64,-158);
      camera.lookAt(-583,0,-270);camera.fov=57;
      if(view==='siphons'){
        camera.position.set(-462.9,2.32,144.4);camera.lookAt(-458.8,.62,147.05);
      }
      if(view==='channel'){
        camera.position.set(-549,4.5,407.5);camera.lookAt(-539,.71,412);
      }
      if(view==='aerial'){
        camera.position.set(-544,42,213);camera.lookAt(-514,0,144);
      }
      camera.updateProjectionMatrix();camera.updateMatrixWorld();blobStep();drawFrame(1/30);
      return renderer.domElement.toDataURL('image/jpeg',.94).split(',')[1];
    }
  };
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader']});
  const viewport=mobile?{width:844,height:390}:{width:1366,height:840};
  const page=await browser.newPage({viewport,screen:viewport,isMobile:mobile,hasTouch:mobile});
  const url='http://127.0.0.1:'+(process.env.PORT||3000)+'/?solo=1',errors=[];
  const click=mobile?'tap':'click';
  const capture=async name=>{
    if(process.env.SHOTS)await page.locator('#mapSheet .mapC').screenshot({path:process.env.SHOTS+'/'+name+'.png'});
  };
  page.on('pageerror',e=>{console.error(e.message);errors.push(e.message);});
  page.on('console',m=>{if(m.type()==='error' && /shader|webgl/i.test(m.text()))errors.push(m.text().slice(0,1000));});
  try{
    await page.addInitScript(()=>{
      localStorage.setItem('wfy.sound','0');localStorage.setItem('wfy.adult','1');localStorage.setItem('wfy.gfx','low');
    });
    await page.route(url,async route=>{
      const response=await route.fetch();
      await route.fulfill({response,body:(await response.text()).replace('renderer.setAnimationLoop(frame);','('+install.toString()+')();')});
    });
    await page.goto(url,{waitUntil:'domcontentloaded',timeout:120000});
    await page.waitForFunction(()=>window.__game?.ready,null,{timeout:160000});
    const survey=await page.evaluate(()=>checkFarm.start());
    console.log(survey);
    assert.deepEqual(survey,{access:true,jobs:9,signs:true,water:true,gates:true,siphons:[4,6,8]});
    await page.locator('#minimap')[click]({timeout:8000});
    const toggle=page.locator('.fieldToggle');
    await toggle[click]({timeout:8000});
    await capture(mobile?'Wingfield-phone':'Wingfield');
    const canvas=page.locator('#mapSheet.fields canvas');
    const rect=await canvas.boundingBox();
    const pick=async (x,z)=>{
      const s=Math.min(rect.width/1320,rect.height/2130);
      const position={x:rect.width/2+(x+410)*s,y:rect.height/2+(z+288)*s};
      await canvas[click]({position,timeout:5000});
      return page.locator('.fieldDetail').innerText();
    };
    assert.match(await pick(-660,-926),/Field 13\b/);
    assert.match(await pick(-850,175),/850 ML/);
    assert.match(await pick(-804,569),/Field 1\b/);
    await page.getByRole('button',{name:'Previous field'})[click]();
    assert.match(await page.locator('.fieldDetail').innerText(),/Field 14\b/);
    await capture(mobile?'Wingfield-phone-selected':'Wingfield-selected');
    await toggle[click]();
    assert.ok(await page.locator('#mapSheet .zm').isVisible());
    // The chat normally opens beside the radar. It must not squeeze the
    // field plan off the screen, and must come back with the local map.
    await page.evaluate(()=>checkFarm.chatMode(true));
    await toggle[click]();
    assert.equal(await page.locator('#mapSheet .chat').isVisible(),false);
    await toggle[click]();
    assert.equal(await page.locator('#mapSheet .chat').isVisible(),true);
    await page.evaluate(()=>checkFarm.chatMode(false));
    await page.locator('#mapSheet .x')[click]();
    assert.ok(await page.evaluate(()=>checkFarm.hitch()));
    for(const id of [13,1]){
      const data=await page.evaluate(id=>checkFarm.drive(id),id);
      console.log(data);
      assert.ok(data.pass>4 && data.worked>10);
    }
    const crossing=await page.evaluate(()=>checkFarm.crossing());
    console.log('Field 6 crossing',crossing);
    assert.ok(crossing.rise>.6 && crossing.wet>0 && crossing.z>152);
    if(!mobile){
      for(const view of process.env.SHOTS?['siphons','channel','aerial','ground']:['siphons']){
        const frame=await page.evaluate(v=>checkFarm.render(v),view);
        if(process.env.SHOTS)require('fs').writeFileSync(process.env.SHOTS+'/Wingfield-'+view+'.jpg',Buffer.from(frame,'base64'));
      }
    }
    assert.deepEqual(errors,[]);
    console.log('Wingfield checks passed',mobile?'touch':'desktop');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
