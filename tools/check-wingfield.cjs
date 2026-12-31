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
    cottonPass(id){
      const [x,z]=farmFields[id-1].at;
      if(activeName!=='foot')setActive('foot');
      standFarmerAt({x,y:groundAt(x,z,5,0),z},AG_ROW,false);
      wait(.3);
      const before=CF.left;
      if(!hpPick())return false;
      wait(1.4);
      return before-CF.left===1;
    },
    pickerPass(){
      enterVehicle('picker',true);
      const [x,z]=farmFields[3].at;
      funPut(x+25,z,AG_ROW);wait(.5);
      const before=CF.left;
      doAction('cp:on');doAction('cp:hdr');wait(4.5);
      keys.add('w');wait(5);keys.delete('w');
      return {cut:before-CF.left,load:CP.acc+CP.ch};
    },
    chatMode(on){MP.on=on;CHAT.box.classList.toggle('mp',on);},
    water(t=0){
      for(let i=0;i<t*10;i++)waterStep(.1);
      if(CHAT.open)drawMinimap(CHAT.map,CHAT.R);
      const r=WATER.runFor(6);
      return {gate:r.gate,level:r.level,count:r.count,through:r.through,flowing:r.running,source:WATER.sources[0],
        wet:r.wet[0],saved:JSON.parse(localStorage.getItem('wfy.irrigation')||'null')?.[3+r.key]?.[0]};
    },
    walk(row){
      const r=WATER.runFor(6),[x,z]=row<0?r.gateAt:r.rows[row];
      if(activeName!=='foot')setActive('foot');
      standFarmerAt({x,y:groundAt(x,z-1.6,5,0),z:z-1.6},0,false);
      F.speedH=0;
      WX.hour=9;WX.fog=0;wxLighting();camInit=false;
      updateActions();
    },
    gate(value){waterCommand(['gate',WATER.runFor(6).key,value]);},
    firstPerson(on){fpSet(on);},
    advance(t){
      wait(t);
      const r=WATER.runFor(6),P=DAZZA;
      const gap=side=>{
        const g=P.arm.bar,hold=priming.pipe.grips[side][1];
        const actual=P['ha'+side].localToWorld(new THREE.Vector3(side==='L'?g.x:-g.x,g.y,g.z));
        return actual.distanceTo(hold.on.localToWorld(new THREE.Vector3(...hold.at)));
      };
      return {active:!!priming,fp:F.fp,lift:priming?.lift,
        gaps:priming?.lift?['L','R'].map(gap):[],row:r.on[100],wet:r.wet[100],count:r.count,
        can:P.can.visible,visible:P.root.visible};
    },
    shot(){
      camera.updateProjectionMatrix();camera.updateMatrixWorld();blobStep();drawFrame(1/30);
      return renderer.domElement.toDataURL('image/jpeg',.94).split(',')[1];
    },
    hitch(){
      enterVehicle('tractor',true);wait(.2);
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
        if(irrigationAt(x,z,'water',WATER))wet++;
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
      if(view==='wheat'){
        camera.position.set(-142,5.6,545);camera.lookAt(-155,1,519);
      }
      if(view==='cotton'){
        camera.position.set(-368,3.6,34);camera.lookAt(-362,.55,17);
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
    if(process.env.SHOTS){
      await page.evaluate(()=>checkFarm.shot());
      await page.screenshot({path:process.env.SHOTS+'/Minimap-'+(mobile?'phone':'desktop')+'.png'});
    }
    await page.locator('#minimap')[click]({timeout:8000});
    const localMap=await page.locator('#mapSheet canvas').boundingBox();
    assert.ok(Math.abs(localMap.width/localMap.height-1.5)<.015,'expanded map is 3:2');
    const zoom=page.locator('#mapSheet [data-z="-1"]');
    for(let i=0;i<4;i++)await zoom[click]();
    await capture(mobile?'Open-map-phone':'Open-map-desktop');
    assert.ok(await page.locator('#mapSheet canvas').evaluate(cv=>{
      const c=cv.getContext('2d');
      return [[1,1],[cv.width-2,1],[1,cv.height-2],[cv.width-2,cv.height-2]].every(
        p=>c.getImageData(...p,1,1).data[3]===255);
    }),'expanded map fills its corners');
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
    assert.match(await pick(-238,467),/Field 2\s+Wheat/);
    assert.match(await pick(-342,14),/Field 6\s+Cotton/);
    assert.match(await pick(-660,-926),/Field 13\b/);
    assert.match(await pick(-850,175),/850 ML/);
    assert.match(await pick(-804,569),/Field 1\b/);
    await page.getByRole('button',{name:'Previous field'})[click]();
    assert.match(await page.locator('.fieldDetail').innerText(),/Field 14\b/);
    await capture(mobile?'Wingfield-phone-selected':'Wingfield-selected');
    await pick(-342,14);
    await page.locator('.waterOpen')[click]();
    const op=key=>page.locator('[data-water="'+key+'"]')[click]({timeout:5000});
    const water=t=>page.evaluate(t=>checkFarm.water(t),t);
    const gate=n=>page.locator('.waterGate button').nth(n)[click]();
    await op('setOn');
    assert.equal((await water(2)).flowing,false);
    await gate(1);
    let w=await water(7);
    assert.ok(w.level>.5 && w.flowing && w.count===12 && w.saved===1);
    await op('row2');await op('row7');
    assert.equal((await water()).count,10);
    await capture(mobile?'Irrigation-phone':'Irrigation');
    await op('next');await op('setOn');await op('prev');
    assert.equal((await water()).count,22);
    await op('source');await op('feed0');
    w=await water(4);
    assert.equal(w.source,0);assert.equal(w.level,0);
    await op('feed0');await op('back');
    const after=await page.locator('#mapSheet canvas').boundingBox();
    assert.equal(after.width,rect.width);
    await pick(-342,14);
    await page.locator('.waterOpen')[click]();
    await gate(2);await op('allOn');
    w=await water(30);
    assert.equal(w.through,451);
    await capture(mobile?'Irrigation-phone-full':'Irrigation-full');
    await op('allOff');
    assert.equal((await water()).count,0);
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
    const quick=()=>page.locator('[data-id=waterQuick]')[click]({timeout:5000});
    await page.evaluate(()=>checkFarm.walk(-1));
    await quick();
    assert.equal((await water()).gate,0);
    const advance=t=>page.evaluate(t=>checkFarm.advance(t),t);
    const shot=async label=>{
      if(!process.env.SHOTS)return;
      const frame=await page.evaluate(()=>checkFarm.shot());
      require('fs').writeFileSync(process.env.SHOTS+'/Siphon-'+(mobile?'phone-':'')+label+'.jpg',Buffer.from(frame,'base64'));
    };
    await page.evaluate(()=>checkFarm.walk(100));
    await quick();
    assert.equal((await advance(.1)).active,false,'closed gate');
    await page.evaluate(()=>checkFarm.walk(-1));
    await quick();
    await page.evaluate(()=>checkFarm.walk(100));
    await quick();
    const checkGrips=pose=>{
      assert.equal(pose.gaps.length,2);
      assert.ok(pose.gaps.every(gap=>gap<.025),'hands on both sides of the pipe');
    };
    let pose=await advance(1.3);
    checkGrips(pose);
    assert.ok(pose.active && pose.lift>.06 && !pose.can && !pose.count && pose.visible);
    await shot('lift');
    await quick();
    pose=await advance(.4);
    assert.ok(!pose.active && pose.can && !pose.count,'cancelled without opening a row');
    await quick();
    assert.ok((await advance(1)).lift>.1);
    await page.evaluate(()=>checkFarm.gate(0));
    pose=await advance(.2);
    assert.ok(!pose.active && !pose.count && pose.can,'loss of supply breaks the prime');
    await page.evaluate(()=>checkFarm.gate(2));
    await quick();
    assert.ok((await advance(1)).active);
    await page.keyboard.down('w');
    pose=await advance(.2);
    await page.keyboard.up('w');
    assert.ok(!pose.active && !pose.count && pose.can,'walking away cancels');
    await page.evaluate(()=>{checkFarm.walk(100);checkFarm.firstPerson(true);});
    assert.ok((await advance(.4)).fp);
    await quick();
    // Let the farmer take a short step to the selected pipe before gripping.
    await advance(.24);
    pose=await advance(1.3);
    checkGrips(pose);
    assert.ok(!pose.fp && pose.visible);
    await shot('dip');
    pose=await advance(.34);
    checkGrips(pose);
    await shot('pump');
    pose=await advance(.7);
    assert.ok(pose.active && pose.count===0);
    pose=await advance(.18);
    await shot('release');
    assert.ok(pose.row && pose.count===1);
    pose=await advance(1.2);
    assert.ok(!pose.active && pose.fp && pose.can && pose.row && pose.wet>0);
    await page.evaluate(()=>checkFarm.firstPerson(false));
    await quick();
    assert.equal((await water()).count,0,'stopping the running siphon');
    console.log('Hand start, grip, dry gate, cancellation, camera return and stop passed');
    await page.locator('[data-id=waterMap]')[click]({timeout:5000});
    await op('setOn');await water(4);
    assert.equal((await water()).count,12);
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
    for(const id of [4,6,8]){
      assert.ok(await page.evaluate(id=>checkFarm.cottonPass(id),id),'pick cotton in field '+id);
    }
    if(!mobile){
      for(const view of process.env.SHOTS?['cotton','wheat','siphons','channel','aerial','ground']:['siphons']){
        const frame=await page.evaluate(v=>checkFarm.render(v),view);
        if(process.env.SHOTS)require('fs').writeFileSync(process.env.SHOTS+'/Wingfield-'+view+'.jpg',Buffer.from(frame,'base64'));
      }
    }
    const picker=await page.evaluate(()=>checkFarm.pickerPass());
    console.log('Field 4 picker',picker);
    assert.ok(picker.cut>=12 && picker.load>0);
    assert.deepEqual(errors,[]);
    console.log('Wingfield checks passed',mobile?'touch':'desktop');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
