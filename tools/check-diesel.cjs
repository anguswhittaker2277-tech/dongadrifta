// Serve the checkout on port 3000. The scene runs on a controlled clock.
// No public room, notifications, real-time microphone or audio output.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');

function install() {
  window.raid = {
    tick(n=1) { for (let i=0;i<n;i++) advanceWorld(1/30); },
    approach() {
      // Disable the car while both suspects are still walking to it.
      thfHitCar( .72,.5,0);
      thfHitCar(-.72,.5,0);
      this.tick(10);
      return THF.ph;
    },
    catchBoth() {
      for (const n of THF.n) {
        n.st = 'thGiveUp';
        thfTie(n.name);
      }
      this.tick(8);
      return THF.ph;
    },
    async audioCheck() {
      // Render a pass across the listener at two distances, then park.
      // The siren is a recording, so load it the way the game does.
      const sr=44100, ctx=new OfflineAudioContext(2,sr*4,sr), was=AU.ctx;
      AU.ctx=ctx;
      const s=patrolSiren(ctx,ctx.destination,await twSounds());
      AU.ctx=was;
      s.update(200,0,15,0);
      s.update(10,-1,0,1);
      s.update(10,1,-15,2);
      s.stop(3);
      const audio=await ctx.startRendering();
      const rms=(channel,end)=>{
        const samples=audio.getChannelData(channel).subarray((end-.5)*sr,end*sr);
        return Math.sqrt(samples.reduce((a,b)=>a+b*b,0)/samples.length);
      };
      return {
        closer:rms(0,2)>rms(0,1)*2 && rms(0,1)>0,
        left:rms(0,2)>rms(1,2)*2,
        right:rms(1,3)>rms(0,3)*2,
        stopped:rms(0,4)===0 && rms(1,4)===0
      };
    },
    async buzz() {
      // The phone's buzz is a recording too. Anything made up would fail on this stand-in.
      const keep=[AU.ctx,AU.on,sfx], played=[];
      AU.ctx={currentTime:0}; AU.on=true; sfx=name=>played.push(name);
      const clip=(await twSounds()).buzz;
      thfBuzz(); await new Promise(done=>setTimeout(done,50));
      [AU.ctx,AU.on,sfx]=keep;
      return [played,clip.duration>.8 && clip.duration<1.2];
    },
    audioStart() {
      // Use the same Web Audio nodes without writing to the system speakers.
      AU.ctx = new OfflineAudioContext(2,44100,44100);
      AU.master = AU.ctx.createGain();
      AU.on = true;
      thfSirenStep();
      return !!THF.siren;
    },
    park() {
      // Exercise the actual police route and parking logic.
      for (let i=0;i<1800 && THF.copPh==='drive';i++) thfCopCarStep(1/30);
      AU.on=false;
      return [THF.copPh,!!THF.siren];
    },
    finish() {
      thfCopsSkip();
      this.tick(3);
      const result = THF.res;
      const queued = THF.finishTimer;
      thfEnd(false);
      return [result.caught,result.win,!!queued,THF.lens.material.color.getHex()];
    },
    oneSuspect() {
      thfStart();
      thfAlarm('seen');
      const [first,second]=THF.n;
      first.st='thTied';
      second.st='thGone';
      thfCopsGo();
      this.park();
      // Bring the escort to the door. The other officer must board too.
      THF.cops[0].st='cpLead';
      first.st='thLed';
      first.leader=THF.cops[0];
      this.tick(12);
      const result=[THF.res?.caught,THF.copPh,THF.cops.every(c=>c.st==='cpRide'&&!c.root.visible)];
      thfEnd(true);
      return result;
    },
    abortWithDialogue() {
      const n=THF.n[0];
      n.bub.el.style.display='block';
      n.bub.shown=true;
      SPK.q.push({n});
      thfEnd(true);
      return [n.bub.el.style.display, SPK.q.some(line=>line.n===n),THF.meOn];
    }
  };
}

function layout() {
  const ids=['thfchip','thfPhone','conditions','topright','minimap','speedo','machineName','stick','gas','brake','jump','hpbar','mPunch'];
  const nodes=[...document.querySelectorAll(ids.map(id=>'#'+id).join(',')+', #act button')];
  const boxes=nodes.map(n=>({name:n.id||n.dataset.id,r:n.getBoundingClientRect()})).filter(b=>b.r.width && b.r.height);
  const issues=[];
  for (const {name,r} of boxes.filter(b=>b.name.startsWith('thf'))) {
    if (r.left<0||r.top<0||r.right>innerWidth+1||r.bottom>innerHeight+1) issues.push(name+' offscreen');
    if (r.bottom>innerHeight*.45 && innerWidth>=560) issues.push(name+' obstructs centre');
    for (const {name:id,r:b} of boxes) {
      if (id!==name && r.left<b.right-1 && r.right>b.left+1 && r.top<b.bottom-1 && r.bottom>b.top+1)
        issues.push(name+' overlaps '+id);
    }
  }
  return issues;
}

async function run() {
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader'],
    proxy:process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY,bypass:'127.0.0.1'}:undefined});
  const errors=[];
  try {
    const viewport={width:844,height:390};
    const p=await browser.newPage({viewport,screen:viewport,isMobile:true,hasTouch:true});
    p.on('pageerror',e=>errors.push(e.message));
    await p.addInitScript(()=>(localStorage.setItem('wfy.sound','0'),localStorage.setItem('wfy.adult','1')));
    const url='http://127.0.0.1:3000/?solo=1&mp=local';
    await p.route(url,async route=>{
      const response=await route.fetch();
      await route.fulfill({response,body:(await response.text()).replace('renderer.setAnimationLoop(frame);','('+install.toString()+')();')});
    });
    await p.goto(url,{waitUntil:'domcontentloaded',timeout:120000});
    await p.waitForFunction(()=>window.__game?.ready && __game.VEH.bmw.doors,undefined,{timeout:180000});
    await p.evaluate(()=>document.fonts.ready);
    const sizes=[[844,390],[667,375],[568,320],[390,844],[320,640],[1024,768]];
    async function fit(state) {
      for (const [width,height] of sizes) {
        await p.setViewportSize({width,height});
        const issues=await p.evaluate(layout);
        errors.push(...issues.map(issue=>state+' '+width+'x'+height+' '+issue));
      }
      await p.setViewportSize(viewport);
    }
    const tap=s=>p.tap(s,{timeout:3500});
    await p.evaluate(()=>{raid.tick(4); __game.thfStart();});
    await fit('intro');
    await p.evaluate(()=>raid.tick(210));
    assert.ok(await p.isVisible('#thfPhone.show'));
    assert.ok(!await p.isVisible('#thfBrief'));
    assert.ok(!await p.isVisible('#act [data-id="thf:flood"]'));
    await fit('alert');
    await p.evaluate(()=>raid.tick(165));
    assert.ok(!await p.isVisible('#thfPhone'),'quick actions expire');
    assert.ok(await p.isVisible('#thfchip'),'objective stays visible');
    await tap('#thfchip');
    assert.match(await p.innerText('#thfBrief'),/Tank .* L/);
    await p.keyboard.press('Escape');
    assert.ok(!await p.isVisible('#thfPhone'));
    await p.keyboard.press('i');
    await tap('[data-a=call]');
    assert.ok(!await p.isVisible('#thfPhone'));
    await p.keyboard.press('i');
    await p.evaluate(()=>raid.tick(5));
    assert.ok(!await p.isVisible('[data-a=call]'));
    await tap('[data-a=flood]');
    await p.evaluate(()=>raid.tick(6));
    assert.ok(!await p.isVisible('#thfPhone'));
    assert.equal(await p.evaluate(()=>raid.approach()),'foot');
    assert.equal(await p.evaluate(()=>raid.catchBoth()),'cops');
    await fit('on foot');
    assert.deepEqual(await p.evaluate(()=>raid.audioCheck()),{closer:true,left:true,right:true,stopped:true});
    assert.deepEqual(await p.evaluate(()=>raid.buzz()),[['tw_buzz'],true]);
    assert.equal(await p.evaluate(()=>raid.audioStart()),true);
    assert.deepEqual(await p.evaluate(()=>raid.park()),['park',false]);
    assert.deepEqual(await p.evaluate(()=>raid.finish()),[2,true,true,0x404448]);
    await tap('#thfRes [data-a=again]');
    assert.equal(await p.evaluate(()=>__game.THF.ph),'intro');
    await p.evaluate(()=>{__game.enterNow('bmw');raid.tick(210);});
    await fit('driving alert');
    await p.evaluate(()=>{__game.thfAlarm('seen');raid.tick(20);});
    await fit('driving');
    assert.ok(!await p.isVisible('#thfPhone'));
    assert.deepEqual(await p.evaluate(()=>raid.abortWithDialogue()),['none',false,false]);
    assert.ok(!await p.isVisible('#thfchip'));
    assert.deepEqual(await p.evaluate(()=>raid.oneSuspect()),[1,'leave',true]);
    assert.deepEqual(errors,[]);
    console.log('Diesel thieves passed alert, foot pursuit, police arrival, arrest, replay, cleanup and six touch layouts.');
  } finally {await browser.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
