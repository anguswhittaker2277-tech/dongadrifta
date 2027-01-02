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
    soil() {
      // Read the actual pixels, without the tractor or standing plants in
      // front of them. Each centimetre gets one pixel across and along.
      const w=900,h=200, target=new THREE.WebGLRenderTarget(w,h,{colorSpace:THREE.SRGBColorSpace});
      const plot=new THREE.Scene(), cam=new THREE.OrthographicCamera(0,9,1,-1,.1,20);
      plot.background=new THREE.Color(0);
      plot.add(new THREE.Mesh(CULT.mesh.geometry,CULT.mesh.material));
      cam.position.set(-145,8,-100); cam.up.set(0,0,-1); cam.lookAt(-145,0,-100);
      const pixels=new Uint8Array(w*h*4);
      const mark=(id,clear=true)=>{
        if (clear) cultClear();
        const I=IMPL.list.find(i=>i.D.id===id);
        const point=(x,z)=>new THREE.Vector3(x,.2,z);
        const end=x=>point(x,-99), start=x=>point(x,-101), right=-145+I.D.width;
        cultAdd(I,start(-145),start(right),end(-145),end(right),0);
        plot.children[0].geometry=CULT.mesh.geometry;
        renderer.render(plot,cam);
        renderer.readRenderTargetPixels(target,0,0,w,h,pixels);
        const cols=Array(w).fill(0),rows=Array(h).fill(0);
        for (let y=0;y<h;y++) for (let x=0;x<w;x++) {
          const r=pixels[4*(y*w+x)];
          cols[x]+=r/h;
          if (x>=50 && x<250) rows[y]+=r/200;
        }
        return {cols,rows};
      };
      const old=renderer.getRenderTarget();
      try {
        renderer.setRenderTarget(target);
        // Put the first two passes on opposite sides of the ring boundary.
        CULT.i=CULT.used=CULT.N-1;
        const roller=mark('tiller',false), over=mark('gasRig',false);
        const gas=mark('gasRig'), plough=mark('disc'), ripper=mark('ripper'), seed=mark('planter');
        // The first listing pass upgrades the strip mesh. Check the older
        // strip still draws in the metre beyond the lister.
        const prior=mark('tiller'),listed=mark('lister',false);
        const list=mark('lister');
        const profile=()=>{
          const g=(x,z)=>groundAt(x,z,6,0)-padHeight(x,z);
          return Array.from({length:17},(_,i)=>g(-145+i*.5,-100));
        };
        const heights=profile();
        // Wet one furrow only and confirm it shows through the new surface.
        const tex=HS.flow.rows, data=tex.image.data;
        const offset=(768+Math.round(rowAcross(-141,-100)))*4;
        const saved=data.slice(offset,offset+4);
        data.set([-80,-120,1,1],offset);tex.needsUpdate=true;
        const wet=mark('lister');
        data.set(saved,offset);tex.needsUpdate=true;
        mark('gasRig',false);mark('planter',false);
        const planted=profile();
        mark('tiller',false);
        return {roller,over,gas,plough,ripper,seed,list,heights,planted,wet,flattened:profile(),prior:prior.cols[856],kept:listed.cols[856]};
      } finally {
        renderer.setRenderTarget(old); target.dispose(); cultClear();
      }
    },
    reset() {
      // Leave the last implement across the first bay while the tiller is away.
      const rig=IMPL.list.find(I=>I.D.id==='gasRig');
      const [x,z]=lotParking.tiller.hitch;
      rig.hitch.set(x,.13,z+1);
      rig.yaw=0;
      implSync(rig);
      resetAll();
    },
    ready() { return CF.ready && VEHICLES.rx.ready && VEHICLES.tractor.root.userData.ready; },
    olderSave(){
      const saved=toolLot();
      saved.rear.pop();
      saved.rear[1][1][0]+=4;
      const ok=toolRestore(saved,true) && Math.abs(IMPL.list[1].hitch.x-saved.rear[1][1][0])<.01 &&
        !implOwner(IMPL.list[8]) && IMPL.list[8].hitch.x===lotParking.lister.hitch[0];
      resetAll();
      return ok;
    },
    listerModel(){
      const {M}=IMPL.list.find(i=>i.D.id==='lister');
      // Each hill needs one wing on its left and one on its right, including
      // the two half bodies at the ends. Check the actual instance positions.
      const beds=[],matrix=new THREE.Matrix4();
      M.root.traverse(o=>{
        if(!o.isMesh)return;
        for(const a of Object.values(o.geometry.attributes)){
          if(!a.array.every(Number.isFinite))throw Error('Invalid lister geometry on '+o.name);
        }
        if(!/^Lister (left|right) wings$/.test(o.name))return;
        const side=o.name.includes('left')?1:-1;
        for(let j=0;j<o.count;j++){
          o.getMatrixAt(j,matrix);
          beds.push(matrix.elements[12]+side*.5);
        }
      });
      return beds.sort((a,b)=>a-b);
    },
    listerShot(view){
      const I=IMPL.list.find(i=>i.D.id==='lister'),p=I.hitch;
      WX.hour=9;WX.fog=0;wxLighting();
      const local=(x,y,z)=>new THREE.Vector3(x,y,z).applyAxisAngle(new THREE.Vector3(0,1,0),I.yaw).add(p);
      camera.fov=47;
      const [eye,target]={
        parked:[[-4.8,3.1,-6.95],[-.58,.57,-1.1]],
        furrowers:[[2.18,.64,.87],[1.08,.46,-1.15]],
        working:[[-5,3.7,-12.3],[0,.77,-3]]
      }[view];
      camera.position.copy(local(...eye));
      camera.lookAt(local(...target));
      camera.updateProjectionMatrix();camera.updateMatrixWorld();blobStep();drawFrame(1/30);
      return renderer.domElement.toDataURL('image/jpeg',.94).split(',')[1];
    },
    lot() {
      // Probe the permanent terrain under and between the moveable models.
      // Normal ground queries would pick up the parked tools themselves.
      const ray=new THREE.Raycaster();
      ray.firstHitOnly=true;
      const oldTools=[[50,6],[56,11],[60,18],[62,29],[64,35],[75,50],[75,55],
        [71,-3],[79,0],[88,6],[97,11],[106,17]];
      for (const [cx,cz] of oldTools) {
        for (let x=cx-1.5;x<=cx+1.5;x+=.5) for (let z=cz-1.5;z<=cz+1.5;z+=.5) {
          ray.set(new THREE.Vector3(x,6,z),DOWN);
          const y=ray.intersectObject(collider,false)[0]?.point.y;
          if (!(y>=-.06 && y<.3)) return {x,z,y};
        }
      }
      // The adjacent ripper must clear the tiller even as its discs swing out.
      const tiller=IMPL.list.find(i=>i.D.id==='tiller'), ripper=IMPL.list.find(i=>i.D.id==='ripper');
      const gap=ripper.hitch.clone().sub(tiller.hitch);
      const side=gap.x*Math.cos(tiller.yaw)-gap.z*Math.sin(tiller.yaw);
      const reach=Math.max(...[0,.2,.4,.6,.8,1].map(fold=>implWidth({D:tiller.D,fold})))/2;
      if (side<=reach+ripper.D.width/2 || gap.length()>9 || ripper.yaw!==tiller.yaw)
        return {side,reach,offset:gap.toArray()};
      // Now include the solid equipment and check the approach lanes.
      const tank=IMPL.tank;
      for (const {hitch,yaw} of [...IMPL.list,{hitch:tank.pos,yaw:tank.yaw+Math.PI}]) {
        if (!(hitch.y>-.06 && hitch.y<.3)) return hitch.toArray();
        for (let d=1.5;d<=8;d+=.5) for (let w=-1.8;w<=1.8;w+=.6) {
          const x=hitch.x+d*Math.sin(yaw)+w*Math.cos(yaw);
          const z=hitch.z+d*Math.cos(yaw)-w*Math.sin(yaw);
          const y=groundAt(x,z,6,-99);
          if (!(y>-.3 && y<.45)) return {x,z,y};
        }
      }
      return null;
    },
    position([name,index]) {
      resetAll();
      enterVehicle(name,true);
      const I=IMPL.list[index], d=drawbarBack(name)+1.1;
      funPut(I.hitch.x+Math.sin(I.yaw)*d,I.hitch.z+Math.cos(I.yaw)*d,I.yaw);
      wait(.4);
      return implNear()?.D.id;
    },
    nose() {
      const A=IMPL.tank, d=tankOffset+1.08;
      funPut(A.pos.x-Math.sin(A.yaw)*d,A.pos.z-Math.cos(A.yaw)*d,A.yaw);
      wait(.25);
      return {near:tankNear(),tank:A.pos.toArray(),nose:tankNose().toArray()};
    },
    line() {
      const I=implOn(activeName);
      funPut(rowX(-148,-117),rowZ(-148,-117),AG_ROW);
      I.hitch.copy(drawbarPos(S,activeName)); I.yaw=AG_ROW; I.last=null;
      wait(.3);
    },
    wetRoad() {
      WX.mode='rain'; wxAdvance(30,true);
      WX.mode='clear'; wxAdvance(180,true);
      const I=implOn(activeName), angle=Math.atan2(11,25);
      funPut(77.15,109,angle);
      I.hitch.copy(drawbarPos(S,activeName)); I.yaw=angle; I.last=null;
      wait(.3);
      return !!ROADWORK.storm && roadMesh.visible && WX.wet===0;
    },
    harvest(rows=10) {
      for (let i=0;i<rows;i++) for(let j=0;j<25;j++) cfPick(cotton.index((rows===10?-153:-152)+i,j-64));
    },
    stop() { S.v=S.vx=S.vz=0; wait(.2); },
    report() {
      const I=implOn(activeName);
      const tool=I?.M, wheel=tool?.root.getObjectByName('Dual compactor wheels') || tool?.root.getObjectByName('Transport wheels') || tool?.root.getObjectByName('Gauge wheels') ||
        tool?.root.getObjectByName('Planter gauge wheels') || tool?.root.getObjectByName('Lister gauge wheels');
      const units=tool?.root.getObjectByName('1705 row units');
      const seedRows=Array.from({length:units?.count||0},(_,i)=>units.instanceMatrix.array[i*16+12]);
      // The wheel bounding boxes rotate below ground. Measure from the hitch ground plane.
      const height=units && new THREE.Box3().setFromObject(tool.root).max.y-tool.root.position.y;
      const closing=tool?.root.getObjectByName('Closing wheels')?.rotation.x;
      const driveTyre=tool?.root.getObjectByName('Planter drive tyres')?.rotation.x;
      const stands=tool?.root.getObjectByName('Parking legs')?.visible;
      const discs=['Front discs','Rear discs'].map(name=>tool?.root.getObjectByName(name)?.rotation.x);
      const rollers=[], wings=[];
      const blades=[],sections=[];
      tool?.root.updateMatrixWorld(true);
      tool?.root.traverse(o=>{
        if (o.name==='Cage roller') rollers.push(o.rotation.x);
        if (o.name==='Speedtiller wing') wings.push(o.rotation.z);
        if (o.name==='Speedtiller blades') blades.push(o.count);
        if (o.name==='Speedtiller section') {
          const mid=tool.root.worldToLocal(o.getWorldPosition(new THREE.Vector3()));
          sections.push(Math.round(mid.x*100)/100 + 0); // normalise signed zero after rotating into the row
        }
      });
      // All coulters share one mesh. Group their vertices by row centre.
      const points=tool?.root.getObjectByName('Coulters')?.geometry.attributes.position;
      const rows=new Set();
      if (points) for (let j=0;j<points.count;j++) rows.add(Math.floor(points.getX(j))+.5);
      const tank=IMPL.tank, weights=VEHICLES.tractor.weights;
      const strip=CULT.mesh.geometry.attributes.position;
      // Inspect the middle of the actual angled swath, clear of its ends.
      const mid=Math.floor(CULT.used/2)*2*(CULT.seg+1)+Math.floor(CULT.seg/2);
      const k=cfCellAt(strip.getX(mid),strip.getZ(mid));
      const cleared=k>=0 && cropTexture.image.data[cotton.texel(k)]===0;
      const swath=CULT.used && Math.hypot(strip.getX(0)-strip.getX(CULT.seg),strip.getZ(0)-strip.getZ(CULT.seg));
      const end=(CULT.used*2-1)*(CULT.seg+1);
      const passLength=CULT.used && Math.hypot(strip.getX(end)-strip.getX(0),strip.getZ(end)-strip.getZ(0));
      const hillRow=Array.from({length:25},(_,i)=>strip.getY(mid-12+i));
      return {swath,passLength,hillRow,seedRows,height,closing,driveTyre,stands,rows:[...rows].sort((a,b)=>a-b),hitch:I?.hitch.toArray(),mounted:tank.on && tank.root.parent===VEHICLES.tractor.body && !tank.legs.visible && !weights.visible,
        parked:!tank.on && tank.root.parent===scene && tank.legs.visible && weights.visible,front:SPECS.tractor.front,
        tyres:tool?.root.getObjectByName('Rear gauge tyres')?.rotation.x,
        bowl:tool?.root.getObjectByName('Roadking bowl')?.parent.rotation.x,graded:ROADWORK.area,
        wheel:wheel?.rotation.x,discs,rollers,wings,blades,sections,span:I && implWidth(I),id:I?.D.id,low:I?.low,fold:I?.fold,lower:I?.lowered,area:IMPL.ground.area,
        crop:CF.total-CF.left,cleared,strip:CULT.used,speed:Math.hypot(S.vx,S.vz)*3.6,
        hud:document.getElementById('cultchip').innerText};
    }
  };
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader']});
  const viewport=mobile?{width:844,height:390}:{width:1200,height:720};
  const page=await browser.newPage({viewport,screen:viewport,isMobile:mobile,hasTouch:mobile});
  const url='http://127.0.0.1:'+(process.env.PORT||3000)+'/?solo=1', errors=[];
  page.on('pageerror',e=>{console.error(e.message);errors.push(String(e.stack||e).slice(0,350));});
  page.on('console',m=>{if(m.type()==='error' && /shader|webgl/i.test(m.text()))errors.push(m.text().slice(0,600));});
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
    for(let i=0;i<300 && !await page.evaluate(()=>farm.ready());i++) { await wait(.1); await page.waitForTimeout(60); }
    assert.ok(await page.evaluate(()=>farm.ready()));
    assert.equal(await page.evaluate(()=>farm.lot()),null,'equipment terrain and access lanes');
    const beds=await page.evaluate(()=>farm.listerModel());
    assert.deepEqual(beds,Array.from({length:16},(_,i)=>Math.floor(i/2)-3.5),'paired furrowers on eight one-metre centres');
    const shot=async view=>{
      if(!process.env.SHOTS || mobile)return;
      const data=await page.evaluate(p=>farm.listerShot(p),view);
      require('fs').writeFileSync(process.env.SHOTS+'/Lister-'+view+'.jpg',Buffer.from(data,'base64'));
    };
    await shot('parked');
    await shot('furrowers');
    assert.ok(await page.evaluate(()=>farm.olderSave()),'existing tools reload from pre-lister saves');
    const {roller,over,gas,plough,ripper,seed,list,heights,planted,wet,flattened,prior,kept}=await page.evaluate(()=>farm.soil());
    assert.ok(prior>0 && Math.abs(prior-kept)<1,'earlier work survives the first hilling pass');
    const changed=(start,end)=>wet.cols.slice(start,end).some((v,i)=>Math.abs(v-list.cols[start+i])>8);
    assert.ok(changed(310,490) && !changed(10,300) && !changed(500,790),'only the watered row changes colour');
    for(let j=0;j<17;j++){
      assert.ok(Math.abs(heights[j]-(j%2?.2:0))<.001,'physical cotton hill '+j);
      assert.equal(heights[j],planted[j]);
      assert.equal(flattened[j],0);
    }
    for(let j=0;j<8;j++)assert.ok(list.cols[j*100+50]>list.cols[j*100+5],'eight lit crowns');
    // Compare the centre of each row with its neighbours. No screenshot
    // hashes or exact colours that depend on the GPU or the time of day.
    for(let i=50;i<800;i+=100) {
      assert.ok(gas.cols[i]>0 && gas.cols[i+28]===0,'one narrow knife slot per metre');
      assert.equal(over.cols[i+28],roller.cols[i+28],'inter-row ground left intact');
      assert.equal(over.cols[i],gas.cols[i],'newest slot on top after wraparound');
      assert.ok(seed.cols[i]>seed.cols[i-6] && seed.cols[i]>seed.cols[i+6],'two press marks around each crown');
    }
    for(let i=25;i<450;i+=50)
      assert.ok(ripper.cols[i]<ripper.cols[i+12]*.75,'nine open shank cuts');
    // Periodicity of the long disc furrows and the transverse basket marks.
    const strength=(line,period)=>{
      let a=0,b=0,light=0;
      line.forEach((v,i)=>{const angle=2*Math.PI*i/period; a+=v*Math.cos(angle); b+=v*Math.sin(angle); light+=v;});
      return Math.hypot(a,b)/light;
    };
    assert.ok(strength(plough.cols.slice(0,420),420/17)>.025,'seventeen rear discs');
    assert.ok(strength(roller.rows,100*2*Math.PI*.29/10)>.02,'crosswise bars of the rolling basket');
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
    assert.equal(await page.evaluate(()=>farm.position(['rx',3])),undefined,'gas rig is for the little tractor');
    assert.equal(await page.evaluate(()=>farm.position(['rx',4])),undefined,'planter is for the little tractor');
    assert.equal(await page.evaluate(()=>farm.position(['rx',8])),undefined,'three-point lister fits the 8R');
    for(const name of ['tractor','rx']) {
      assert.equal(await page.evaluate(n=>farm.position([n,5]),name),'dragbucket');
      await act('hook');
      await act('lower',1.5);
      assert.equal((await report()).lower,false,'no grading before rain');
      await drive(name,2.5);
      await page.evaluate(()=>farm.stop());
      assert.ok((await report()).tyres>5,'tow out of the lot on the rear tyres');
      assert.ok(await page.evaluate(()=>farm.wetRoad()),'ruts remain after drying');
      const up=await report();
      assert.ok(up.bowl>.08 && !up.graded,'blade lifted for transport');
      await act('lower',1.5);
      await drive(name,6);
      const g=await report();
      assert.ok(g.graded>12 && !g.strip && !g.crop && g.low===1 && g.bowl===0 && g.tyres>up.tyres,JSON.stringify(g));
      assert.ok(/roadking/i.test(g.hud) && /graded/i.test(g.hud),g.hud);
      await page.evaluate(()=>farm.stop());
      await drive(name,1.8,true);
      assert.equal((await report()).lower,false,'reverse lifts blade');
      await page.evaluate(()=>farm.stop());
      if(!await page.locator('#act [data-id=unhook]').isVisible()) await act('more');
      await act('unhook');
      assert.equal((await report()).id,undefined);
      console.log(name,'dragbucket',g.speed.toFixed(1)+' km/h',g.graded+' m²');
    }
    for(const [name,i,id,speed] of [['tractor',8,'lister',8],['tractor',4,'planter',8],['tractor',3,'gasRig',10],['rx',2,'ripper',7],['tractor',1,'disc',9],['rx',0,'tiller',14],['tractor',2,'ripper',7],['rx',1,'disc',9],['tractor',0,'tiller',14]]) {
      assert.equal(await page.evaluate(a=>farm.position(a),[name,i]),id);
      await act('hook');
      const coupled=await report();
      assert.equal(coupled.id,id);
      await drive(name,2.5);
      await page.evaluate(()=>farm.stop());
      const {hitch}=await report();
      assert.ok(Math.hypot(hitch[0]-coupled.hitch[0],hitch[2]-coupled.hitch[2])>2,
        name+' tows '+id+' out of its bay');
      if (i===0) {
        assert.equal(await page.locator('#act [data-id=lower]').count(),0);
        const folded=await report();
        assert.deepEqual(folded.wings,[-Math.PI/2,Math.PI/2]);
        assert.ok(Math.abs(folded.span-5.11)<.01);
        assert.deepEqual(folded.sections.sort((a,b)=>a-b),[-1.6,0,1.6]);
        await act('fold',6.3);
        assert.equal((await report()).fold,0);
      } else assert.equal(await page.locator('#act [data-id=fold]').count(),0,'rigid frame');
      if (i===3) {
        await act('lower',1.4);
        assert.equal((await report()).low,0,'no application without tank');
        const front=await page.evaluate(()=>farm.nose());
        assert.ok(front.near,JSON.stringify(front));
        await act('fitTank');
        const mounted=await report();
        assert.ok(mounted.mounted && mounted.front>6 && mounted.id===id,'front and rear together');
      }
      await page.evaluate(()=>farm.line());
      await act('lower',1.5);
      const first=await report();
      assert.ok(!first.lower && !first.crop && !first.strip,'standing crop protected');
      if (i===4) {
        assert.equal(first.stands,false,'legs stowed when coupled');
        assert.equal(first.closing,coupled.closing,'closing wheels stop when raised');
        assert.ok(first.parked,'plants without the front tank');
      }
      if (i===3 || i===4 || id==='lister') {
        assert.doesNotMatch(coupled.hud,/GPS/,'no row guidance in the machinery lot');
        assert.match(first.hud,/GPS on line/i,'line up before lowering');
        await page.evaluate(()=>farm.harvest(7));
        await act('lower',1.4);
        assert.equal((await report()).lower,false,'the eighth row still has standing cotton');
      }
      const pickedRows=i===3 || i===4 || id==='lister' ? 8 : 10;
      await page.evaluate(n=>farm.harvest(n),pickedRows);
      await act('lower',1.4);
      await drive(name,7);
      const r=await report();
      assert.equal(r.crop,pickedRows*25,'no extra cotton picked');
      assert.ok(r.strip>4 && r.area[id==='lister'?5:i]>25 && r.low===1,JSON.stringify(r));
      assert.ok(Math.abs(r.speed-speed)<.8,JSON.stringify(r));
      assert.ok(await page.locator('#cultchip').isVisible() && r.hud.includes('m²'));
      if (i===3) {
        assert.equal(r.span,8);
        assert.ok(Math.abs(r.swath-8)<.01,'eight metres of worked ground');
        assert.deepEqual(r.rows,[-3.5,-2.5,-1.5,-.5,.5,1.5,2.5,3.5]);
        assert.ok(r.hud.includes('BIG N') && /8-row gas rig/i.test(r.hud) && /fertilised/i.test(r.hud),r.hud);
        assert.equal(r.cleared,false,'gas slots retain stalks');
      } else assert.ok(r.cleared,'no stalks left behind the tool');
      if (i===4) {
        assert.deepEqual(r.seedRows,[-3.5,-2.5,-1.5,-.5,.5,1.5,2.5,3.5]);
        assert.ok(r.height<1.85 && r.height>1.5,'low profile, no upright marker arms');
        assert.ok(r.span===8 && Math.abs(r.swath-8)<.01,'both the frame and planted strip span eight metres');
        assert.ok(Math.abs(r.area[i]-8*r.passLength)<=8,'eight metres wide on the angled rows');
        assert.ok(r.closing>r.wheel && r.driveTyre>5,'closing and ground drive wheels turn at different speeds');
        assert.ok(/JD 1705/i.test(r.hud) && /8 rows · planting · GPS on line/i.test(r.hud) && /planted/i.test(r.hud),r.hud);
      }
      if(id==='lister'){
        assert.match(r.hud,/8-row lister/i);
        assert.match(r.hud,/Hilling.*GPS on line/i);
        assert.match(r.hud,/Hilled/i);
        assert.ok(Math.abs(r.swath-8)<.01 && r.area[5]>50);
        for(let j=0;j<24;j+=3)assert.ok(r.hillRow[j+1]-r.hillRow[j]>.18,'raised geometry');
        await shot('working');
      }
      assert.ok(r.wheel>5,'support wheels rotate');
      if (i===0) {
        assert.equal(r.span,9);
        assert.ok(Math.abs(r.swath-9)<.01,'the soil strip reaches both wing tips');
        assert.deepEqual(r.blades,[24,24,24]);
        assert.deepEqual(r.sections.sort((a,b)=>a-b),[-3,0,3]);
        assert.ok(r.rollers.length===3 && r.rollers.every(a=>a>5),'all three baskets roll');
        assert.ok(r.wings.every(a=>a===0));
      }
      if (i===1) assert.ok(r.discs.every(a=>a>5),'both gangs roll');
      await page.evaluate(()=>farm.stop());
      await drive(name,1.8,true);
      assert.equal((await report()).lower,false,'reverse lifts the implement');
      await page.evaluate(()=>farm.stop());
      if (i===0) {
        const raised=await report();
        await act('fold',7.5);
        const transport=await report();
        assert.equal(transport.low,0);
        assert.equal(transport.fold,1);
        assert.deepEqual(transport.rollers,raised.rollers,'raised rollers stop');
      }
      if(!await page.locator('#act [data-id=unhook]').isVisible()) await act('more');
      await act('unhook');
      assert.equal((await report()).id,undefined);
      if (i===3) {
        assert.ok((await report()).mounted,'rear unhook leaves front tank');
        if (!await page.locator('#act [data-id=dropTank]').isVisible()) await act('more');
        await act('dropTank');
        const drop=await report();
        assert.ok(drop.parked && drop.front===5.05,'original nose restored');
        await act('fitTank');
        assert.ok((await report()).mounted,'can pick up the parked tank again');
      }
      console.log(name,id,r.speed.toFixed(1)+' km/h',r.area[id==='lister'?5:i]+' m²');
    }
    await page.evaluate(()=>farm.reset());
    assert.equal(await page.evaluate(()=>farm.lot()),null,'clear lot after reset');
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
