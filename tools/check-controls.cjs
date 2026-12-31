// Serve the game on port 3000. Run with Playwright, optionally with --mobile.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const mobile = process.argv.includes('--mobile');

// Use the game's animation steps, inputs and command handlers with a controlled
// clock. No hooks are added to the shipped game.
function install() {
  window.controls = {
    enter(name) {
      if (name === 'foot') resetAll();
      else __game.enterNow(name);
      advanceWorld(1/30);
    },
    read() {
      readKeys();
      return {...input, left:STB.L, held:heldAction?.id, view:currentView(), name:activeName,
        reloading:WPN.reloadT>0, weapon:WPN.cur};
    },
    fall(mode) {
      cfPick(2);
      F.mode=mode; F.pos.y=-65; F.onGround=false;
      advanceWorld(1/30);
      return F.mode==='walk' && F.pos.y>-60 && !!CF.cut[2];
    },
    keptField() { return !!CF.cut[2]; },
    openPicker() { cpCfgOpen(); },
    openLocker() { wpnOpenLocker(); },
    openName() { void pubAskName(); },
    openConversation(who) {
      if (!document.getElementById(who+'Sheet')) ({mt:mtUI,ag:agUI,sa:saUI,mm:mmUI})[who]();
      document.getElementById(who+'Sheet').classList.add('show');
    },
    arm() {
      wpnTake('pistol'); wpnSelect('pistol');
      WPN.mag.pistol=0; WPN.ammo.pistol=20;
    },
    // Four seconds sideways without touching the aim: how far round the view's gone on its own. A gun's aim is yours; empty-handed it comes round behind you
    swing(gun) {
      const was=WPN.cur; wpnSelect(gun); standFarmerAt({x:40,y:funH(40,120),z:120},0); F.yaw=camYawF=0; lookIdleT=0;
      for (let i=0;i<120;i++) { input.x=-1; input.y=0; advanceWorld(1/30); } input.x=0; const round=Math.abs(camYawF); wpnSelect(was); return round;
    },
    // FIRE held down for three seconds: how far the kick's got the aim off where you had it (at worst, and a second after you let go)
    kick(gun) {
      const was=WPN.cur, off=()=>Math.abs(camPitchF-.3)+Math.abs(camYawF); wpnTake(gun); wpnSelect(gun); standFarmerAt({x:40,y:funH(40,120),z:120},0); camYawF=0; camPitchF=.3; WPN.rise=WPN.slew=0; let worst=0, shots=0;
      const kick=wpnKick; wpnKick=k=>{ shots++; kick(k); }; for (let i=0;i<180;i++) { WPN.mag[gun]=Math.max(2,WPN.mag[gun]||0); WPN.fire=true; advanceWorld(1/60); if (i>120) worst=Math.max(worst,off()); }
      wpnKick=kick; WPN.fire=false; for (let i=0;i<60;i++) advanceWorld(1/60); const left=off(); wpnSelect(was); return {gun,shots,worst,left};
    },
    aim() { return [camYawF,camPitchF,!!WPN.thumb]; },
    hold(gun) { wpnTake(gun); wpnSelect(gun); WPN.mag[gun]=WEAPONS[gun].mag; standFarmerAt({x:40,y:funH(40,120),z:120},0); camYawF=0; camPitchF=.1; WPN.rise=WPN.slew=0; advanceWorld(1/30); },
    step() { advanceWorld(1/30); },
    minimap() {
      drawMinimap();
      const cv=document.getElementById('minimap'),ctx=cv.getContext('2d');
      const {width:w,height:h}=cv,dpr=Math.min(2,devicePixelRatio);
      const opaque=(x,y)=>ctx.getImageData(x,y,1,1).data[3]===255;
      const [r,g,b]=ctx.getImageData(w/2,h/2,1,1).data;
      return {
        wide:cv.clientWidth>1.4*cv.clientHeight,
        scaled:w===Math.round(cv.clientWidth*dpr) && h===Math.round(cv.clientHeight*dpr),
        filled:opaque(0,0)&&opaque(w-1,0)&&opaque(0,h-1)&&opaque(w-1,h-1),
        centred:r>230 && g>170 && b<95
      };
    },
    // Which taps count, given what's in the column each time: [button, ms since the last tap, how far down it is]
    taps(list) {
      const did=[], act=doAction, box=document.getElementById('act'), were=[...box.childNodes];
      let t=performance.now()+1e4; performance.now=()=>t; doAction=id=>did.push(id);
      for (const [id,ms,at=0] of list) {
        t+=ms;
        box.replaceChildren(...Array.from({length:at+1},(_,i)=>{ const b=document.createElement('button'); b.dataset.id=i===at?id:'other'+i; return b; }));
        box.children[at].click();
      }
      delete performance.now; doAction=act; box.replaceChildren(...were);
      return did.join(' ');
    },
  };
}

function checkLayout() {
  const problems = [];
  const selectors = ['topright','conditions','speedo','minimap','fcard','stick','stickR',
    'jump','mPunch','mKick','mHead','trick','gas','brake','hbrake','stL','stR','exTr',
    'rudL','rudR','thr','sprayBig','machineName','bucketLoad','cpchip','mxchip','cultchip'];
  for (const name of ['foot',...Object.keys(__game.VEH)]) {
    if (__game.VEH[name]?.npcOnly) continue;
    controls.enter(name);
    const boxes = [];
    for (const node of document.querySelectorAll(selectors.map(id=>'#'+id).join(',')+', #act button')) {
      const id = node.id || node.dataset.id;
      const {left, right, top, bottom, width, height} = node.getBoundingClientRect();
      if (!width || !height || getComputedStyle(node).opacity === '0') continue;
      if (left < -1 || top < -1 || right > innerWidth+1 || bottom > innerHeight+1)
        problems.push([name,id,'out of bounds']);
      for (const b of boxes) {
        if (left < b.right-1 && top < b.bottom-1 && bottom > b.top+1 && right > b.left+1)
          problems.push([name,id,b.id]);
      }
      boxes.push({left,right,top,bottom,id});
    }
  }
  return problems;
}

// Test the actual menus, including those the simulation only creates on demand.
async function checkMenus(page,click,layouts) {
  const press=k=>page.keyboard.press(k);
  const visible=selector=>page.locator(selector).isVisible();
  const fits=selector=>page.locator(selector).evaluate(node=>{
    const r=node.getBoundingClientRect();
    return r.width>0 && r.height>0 && r.left>=0 && r.right<=innerWidth && r.top>=0 && r.bottom<=innerHeight
      && node.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
  });
  const open=async id=>{await click('#menubtn');await click('#'+id);};
  await open('lookbtn');
  for (const [width,height] of layouts) {
    await page.setViewportSize({width,height});
    assert.ok(await fits('#lookOk'),'character footer '+width+'x'+height);
    assert.ok(await fits('#lookX'),'character close '+width+'x'+height);
  }
  const rows=[];
  for (let i=1;i<=3;i++) {
    await click('#lookSheet .sectionNav button:nth-child('+i+')');
    rows.push(...await page.locator('#lookBody .lr:not([hidden])').evaluateAll(els=>els.map(e=>e.dataset.k)));
  }
  assert.equal(new Set(rows).size,await page.locator('#lookBody .lr').count());
  assert.equal(rows.length,new Set(rows).size);
  await click('#lookBody [data-k=sc] button:nth-child(2)');
  assert.equal(await page.getAttribute('#lookBody [data-k=sc] button:nth-child(2)','aria-pressed'),'true');
  await click('#lookRst');
  await click('#lookOk');
  await page.evaluate(()=>controls.openName());
  await page.focus('#nameIn');
  await press('Escape');
  assert.equal(await visible('#nameAsk'),false);
  await open('mpbtn');
  assert.equal(await visible('#mpPub'),false);
  await page.fill('#mpCode','WASD');
  await press('Escape');
  assert.equal(await visible('#mpSheet'),false);
  for (const who of ['ag','mm','mt','sa']) {
    await page.evaluate(who=>controls.openConversation(who),who);
    assert.ok(await visible('#'+who+'Grid .w-card:first-child'));
    await click('#'+who+'X');
    assert.equal(await visible('#'+who+'Sheet'),false);
  }
  await page.evaluate(()=>controls.openLocker());
  assert.ok(await visible('#wGrid [data-w=pistol]'));
  await click('#wAll');
  await click('#wPill');
  assert.ok(await visible('#wChoices [aria-pressed=true]'));
  await click('#wClose');
  assert.equal(await visible('#wWheel'),false);
  await click('#wPill');
  await click('#wChoices [data-w=""]');
  assert.equal(await visible('#wPill'),false);
  await page.evaluate(()=>controls.openPicker());
  for (const [width,height] of layouts) {
    await page.setViewportSize({width,height});
    assert.ok(await fits('#cpcfg .done'),'picker footer '+width+'x'+height);
  }
  await click('#cpcfg button[data-k=wrap]:first-child');
  assert.equal(await page.getAttribute('#cpcfg button[data-k=wrap]:first-child','aria-pressed'),'true');
  await press('Escape');
  assert.equal(await visible('#cpcfg'),false);
  await open('chal');
  assert.ok(await visible('#games'),'the board opens on the games');
  assert.ok(!(await page.innerText('#games')).includes('undefined'));
  await click('#challengeNav [data-section=tryout]');
  assert.ok(await visible('#tryout')); assert.equal(await visible('#games'),false);
  assert.match(await page.innerText('#tryout'),/0 of \d+ done/);
  await click('#challengeNav [data-section=trials]');
  assert.ok(await visible('#trials'));
  assert.ok(!(await page.innerText('#trials')).includes('undefined'));
  assert.match(await page.innerText('#trials'),/Telehandler/);
  await click('#challengeNav [data-section=missions]');
  assert.ok(await visible('#thfGo'));
  await press('Escape');
  await press('m');
  for (let i=0;i<2;i++) {
    assert.equal(await page.locator('#emwheel button svg path').count(),12);
    assert.equal(await page.locator('#emwheel [d=undefined]').count(),0);
    for (const [width,height] of layouts) {
      await page.setViewportSize({width,height});
      await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
      const outside=await page.locator('#emwheel button').evaluateAll(nodes=>nodes.filter(node=>{
        const r=node.getBoundingClientRect();
        return r.left<0 || r.right>innerWidth || r.top<0 || r.bottom>innerHeight;
      }).map(n=>n.innerText));
      assert.deepEqual(outside,[],'wheel '+width+'x'+height);
    }
    await click('#emwheel .emmid');
  }
  await press('Escape');
}

async function check() {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH, args:['--enable-unsafe-swiftshader'],
    proxy: process.env.HTTPS_PROXY ? {server: process.env.HTTPS_PROXY, bypass:'127.0.0.1'} : undefined,
  });
  try {
    const viewport = mobile ? {width:844,height:390} : {width:1200,height:684};
    const page = await browser.newPage({viewport,screen:viewport,hasTouch:mobile,isMobile:mobile});
    const errors = [];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if (m.type()==='error') errors.push(m.text());});
    await page.addInitScript(()=>(localStorage.setItem('wfy.sound','0'),localStorage.setItem('wfy.adult','1')));
    const url = 'http://127.0.0.1:'+(process.env.PORT||3000)+'/?solo=1';
    await page.route(url,async route=>{
      const response=await route.fetch();
      const body=(await response.text()).replace('renderer.setAnimationLoop(frame);','('+install.toString()+')();');
      await route.fulfill({response,body});
    });
    await page.goto(url,{waitUntil:'domcontentloaded',timeout:120000});
    await page.waitForFunction(()=>window.__game?.ready && __game.VEH.bmw.doors,undefined,{timeout:150000});
    await page.evaluate(()=>document.fonts.ready);
    const enter = n=>page.evaluate(n=>controls.enter(n),n);
    const read = ()=>page.evaluate(()=>controls.read());
    const visible = selector=>page.locator(selector).isVisible();
    const press = k=>page.keyboard.press(k);
    const tap = selector=>page.tap(selector,{timeout:3000});
    const layouts = mobile ? [[844,390],[390,844],[320,640],[568,320],[667,375],[1024,768]] : [[1200,684],[960,540]];
    const issues=[];
    for (const [width,height] of layouts) {
      await page.setViewportSize({width,height});
      const problems=await page.evaluate(checkLayout);
      const map=await page.evaluate(()=>controls.minimap());
      assert.deepEqual(map,{wide:true,scaled:true,filled:true,centred:true},'minimap '+width+'x'+height);
      if (problems.length) issues.push({width,height,problems});
    }
    if (issues.length) console.log(JSON.stringify(issues));
    await page.setViewportSize(viewport);
    await enter('foot');
    const click = selector=>mobile?tap(selector):page.click(selector,{timeout:4000});
    assert.deepEqual(await page.evaluate(()=>[__game.DTL.PX,__game.SLOD.PX]),mobile?[2,1]:[1,.5]);
    assert.equal(await page.evaluate(()=>{
      __game.enterNow('bomb');
      return __game.active();
    }),'foot','the mission car is reserved for NPCs');
    for (const mode of ['air','tumble']) {
      assert.ok(await page.evaluate(m=>controls.fall(m),mode),'recover '+mode+' without resetting cotton');
    }
    await click('#menubtn'); await click('#reset');
    await click('#recoverFoot');
    assert.equal(await visible('#resetBox'),false);
    assert.ok(await page.evaluate(()=>controls.keptField()),'manual recovery preserves the field');
    // Hammering a button when another turns up in its place: the new one's left alone till you've let up. Otherwise every tap counts, however quick.
    const taps=list=>page.evaluate(l=>controls.taps(l),list);
    assert.equal(await taps([['jack:suv',0],['jack:suv',150],['jack:suv',150],['out',150],['out',200],['out',600]]),'jack:suv jack:suv jack:suv out');
    assert.equal(await taps([['more',0,3],['doors',60,4],['doors',300,4],['lower',90],['fitTank',90],['fitTank',90],['lower',90,1]]),'more doors doors lower fitTank fitTank lower');
    await checkMenus(page,click,layouts);
    await page.setViewportSize(viewport);
    await press('n');
    assert.ok(await visible('#mapSheet'));
    assert.equal(await page.evaluate(()=>__game.TL.ball.st),'hand','map does not throw the ball');
    await press('n');
    if (mobile) { await tap('#emobtn'); await tap('#emwheel .emmid'); }
    else await press('y');
    await click('#emwheel [data-tl=sit]');
    assert.equal(await page.evaluate(()=>__game.TL.trick || __game.TL.queue),'sit');
    if (mobile) {
      await tap('#emobtn');
      await tap('#emwheel .emmid');
      await tap('#emwheel [data-tl=fetch]');
    } else await press('Shift+n');
    assert.equal(await visible('#mapSheet'),false);
    assert.equal(await page.evaluate(()=>__game.TL.ball.st),'fly');

    await enter('foot');
    const daylight=await page.textContent('#gameTime');
    await click('#menubtn');
    await click('#chal');
    await click('#challengeNav [data-section=missions]');
    await click('#thfGo');
    assert.ok(await visible('#thfchip'));
    assert.notEqual(await page.textContent('#gameTime'),daylight);
    await page.evaluate(()=>{ for(let i=0;i<210;i++) controls.step(); });
    assert.equal(await page.evaluate(()=>__game.THF.ph),'raid');
    for (const [width,height] of layouts) {
      await page.setViewportSize({width,height});
      const overlap=await page.evaluate(()=>{
        const c=document.querySelector('#thfchip').getBoundingClientRect();
        return [...document.querySelectorAll('#minimap,#conditions,#topright,#stick,#act button')].filter(el=>{
          const b=el.getBoundingClientRect();
          return b.width && c.left<b.right && c.right>b.left && c.top<b.bottom && c.bottom>b.top;
        }).map(el=>el.id||el.dataset.id);
      });
      assert.deepEqual(overlap,[], 'mission HUD '+width+'x'+height);
    }
    await page.setViewportSize(viewport);
    await click('#thfPhone.show [data-a=flood]');
    await page.evaluate(()=>controls.step());
    assert.equal(await page.evaluate(()=>__game.THF.ph),'escape');
    await page.keyboard.down('w');
    assert.equal((await read()).ky,1,'closed alert releases keyboard focus');
    await page.keyboard.up('w');
    await page.evaluate(()=>{ __game.thfEnd(true); controls.step(); });
    assert.equal(await visible('#thfchip'),false);
    assert.equal(await page.textContent('#gameTime'),daylight);
    await enter('bmw');
    if (mobile) {
      const cdp=await page.context().newCDPSession(page);
      const touch=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
      async function point(selector,id) {
        const b=await page.locator(selector).boundingBox();
        assert.ok(b,selector+' available');
        return {id,x:b.x+b.width/2,y:b.y+b.height/2};
      }
      const l=await point('#stL',1), g=await point('#gas',2);
      await touch('touchStart',l);
      await touch('touchStart',l,g);
      assert.ok((await read()).left && (await read()).gas,'steering and gas');
      await touch('touchEnd',g);
      assert.ok((await read()).left && !(await read()).gas,'release gas independently');
      await touch('touchCancel');
      // The CDP response can precede the corresponding pointercancel events.
      await page.waitForFunction(()=>!controls.read().left,undefined,{timeout:2500});
      await touch('touchStart',g);
      await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
      assert.equal((await read()).gas,false);
      await touch('touchEnd');
      await tap('#menubtn');
      await tap('[data-page=driving]');
      await tap('#steerRow button:last-child');
      await tap('#menuClose');
      await page.evaluate(()=>controls.step());
      assert.equal(await visible('#stL'),false);
      const stick=await point('#stick',1);
      await touch('touchStart',stick);
      await touch('touchMove',{...stick,x:stick.x+52,y:stick.y-20});
      await page.waitForFunction(()=>controls.read().x>.75 && controls.read().y===0,undefined,{timeout:2500});
      await touch('touchEnd');
      assert.equal((await read()).x,0);
      await tap('#guideBtn');
      assert.equal(await visible('#tips'),true);
      await tap('#guideDone');
      await tap('#menubtn');
      await tap('[data-page=settings]');
      await page.locator('#lookSpeed').focus();
      await press('ArrowRight');
      assert.equal(await page.textContent('#sensitivity'),'105%');
      assert.deepEqual(await page.evaluate(()=>['steering','lookSpeed'].map(k=>JSON.parse(localStorage.getItem('wfy.'+k)))),['stick',105]);
      await tap('#menuClose');
      await enter('tele');
      const left=await point('#stick',1), right=await point('#stickR',2);
      const pushed={...left,y:left.y-47};
      await touch('touchStart',pushed);
      await touch('touchStart',pushed,{...right,x:right.x+47});
      const {x,y,rx,ry}=await read();
      assert.ok(y>.8 && rx>.8 && Math.abs(x)<.02 && Math.abs(ry)<.02,'two independent sticks');
      await touch('touchCancel');
      await page.waitForFunction(()=>!controls.read().y && !controls.read().rx,undefined,{timeout:2000});
      await enter('foot');
      await touch('touchStart',await point('#jump',1));
      assert.equal((await read()).jump,true);
      await touch('touchEnd');
      assert.equal((await read()).jump,false);
      // FIRE has screen underneath it to drag down into, and when your thumb runs out of screen the aim keeps going
      await page.evaluate(()=>controls.hold('minigun'));
      const fire=await point('#wFire',1), high=page.viewportSize().height, aim=()=>page.evaluate(()=>controls.aim()), second=()=>page.evaluate(()=>{ for (let i=0;i<30;i++) controls.step(); });
      assert.ok(high-fire.y>=80,'room under FIRE: '+(high-fire.y));
      // (it's the big one, on the inside where your thumb lands. Jump, or the roll, is outside it at the edge, and nothing's touching anything)
      const [big,jump,scope]=await page.evaluate(()=>['wFire','jump','wAlt'].map(id=>{ const q=document.getElementById(id).getBoundingClientRect(); return {l:q.left,r:q.right,t:q.top,b:q.bottom,w:q.width}; })), clear=(a,b)=>Math.max(b.l-a.r,a.l-b.r,b.t-a.b,a.t-b.b);
      assert.ok(big.r<=jump.l && big.w>=jump.w*1.2,'FIRE’s inside the other one and bigger than it: '+JSON.stringify([big,jump])); assert.ok(clear(big,jump)>=4 && (!scope.w || clear(scope,jump)>=4 && clear(scope,big)>=4),'with room between them: '+JSON.stringify([big,jump,scope]));
      await touch('touchStart',fire); await second(); const [,rest,on]=await aim();
      assert.ok(on && Math.abs(rest-.1)<.03,'a second of the minigun, and it’s still pointing where you put it: '+rest);
      await touch('touchMove',{...fire,y:high-12}); await page.waitForFunction(()=>controls.aim()[1]>.3,undefined,{timeout:2500}); const [,low]=await aim(); await second(); const [,lower]=await aim();
      assert.ok(lower-low>.5,'and keeps coming down with your thumb at the bottom: '+[low,lower]);
      await touch('touchMove',fire); await page.waitForFunction(was=>controls.aim()[1]<was-.2,lower,{timeout:2500}); const [,back]=await aim(); await second(); assert.ok(Math.abs((await aim())[1]-back)<.03,'and stops when it’s back up');
      await touch('touchEnd'); assert.equal((await aim())[2],false);
    } else {
      assert.equal(await visible('#gas'),false);
      const view=(await read()).view;
      await press('q');
      assert.notEqual((await read()).view,view);
      await page.keyboard.down('w');
      assert.equal((await read()).ky,1);
      await press('p');
      assert.ok(await visible('#menuPanel'));
      assert.equal((await read()).ky,0);
      await page.keyboard.up('w');
      await press('r');
      assert.equal(await visible('#resetBox'),false);
      await press('Escape');
      await press('n');
      assert.ok(await visible('#mapSheet'));
      await press('n');
      assert.equal(await visible('#mapSheet'),false);
      await press('n');
      await press('Escape');
      assert.equal(await visible('#mapSheet'),false);
      await press('?');
      assert.ok(await visible('#keyList'));
      await press('Escape');
      await press('r');
      assert.ok(await visible('#resetBox'));
      await press('Escape');
      assert.equal((await read()).name,'bmw');
      for (const name of ['tele','exc','dozer','cx']) {
        await enter(name);
        await page.keyboard.down('ArrowUp');
        const {ky,kUD}=await read();
        assert.deepEqual([ky,kUD],[0,1],name);
        await page.keyboard.up('ArrowUp');
      }
      await enter('tele');
      await page.keyboard.down('2');
      assert.equal((await read()).held,'extOut');
      await page.keyboard.up('2');
      assert.equal((await read()).held,undefined);
      await enter('foot');
      await page.evaluate(()=>controls.arm());
      await press('r');
      assert.equal(await visible('#resetBox'),false);
      assert.equal((await read()).weapon,'pistol');
      assert.ok((await read()).reloading);
      assert.ok(await page.evaluate(()=>controls.swing('pistol'))<.001,'the view stays where the gun’s pointed'); assert.ok(await page.evaluate(()=>controls.swing(null))>.5,'and comes round behind you without one');
    }
    for (const gun of ['pistol','shotgun','rifle','sniper','minigun']) { const k=await page.evaluate(g=>controls.kick(g),gun); assert.ok(k.shots>1 && k.left<.002 && k.worst<(['rifle','minigun'].includes(gun) ? .03 : .08),'the kick settles: '+JSON.stringify(k)); }
    assert.deepEqual(errors,[]);
    assert.equal(issues.length,0,'HUD overlaps');
    console.log('Menus, controls, Tilly and Diesel thieves passed on '+(mobile?'touch':'desktop')+' at '+layouts.length+' viewport sizes');
  } finally {await browser.close();}
}
check().catch(e=>{console.error(e);process.exitCode=1;});
