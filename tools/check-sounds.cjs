// Sounds that go on and on (engines, the leaf blower, the crickets) stop when whatever makes them does: when the scene with the plane in it or
// the one with the leaf blower's over, when you skip it half way through, when you quit, and by themselves if nobody's looking after them. And
// it's quiet by the spray pad while they're talking.
// Serve the checkout on port 3000.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');

function install() {
  // every sound that's been started, and where it's plugged in
  const all=[], start=AudioBufferSourceNode.prototype.start, plug=AudioNode.prototype.connect; AudioNode.prototype.connect=function(n,...a) { (this.to_||=[]).push(n); return plug.call(this,n,...a); };
  AudioBufferSourceNode.prototype.start=function(...a) { if (this.loop) { all.push(this); this.addEventListener('ended',()=>{ this.over_=true; }); } return start.apply(this,a); };
  window.ears=all;
}
function game() {
  const name=b=>{ for (const k of ['real','buf','rl']) for (const q in AU[k]||{}) { const v=AU[k][q]; if (v===b || Array.isArray(v) && v.includes(b)) return q; } return 'noise'; };
  window.hear={
    run(code) { return eval(code); }, step(s) { for (let i=Math.round(s*60);i-->0;) updateWorld(1/60,1/60); },
    // what's going round and round that you can hear, and how loud
    now() { const out={}; for (const s of ears) { if (s.over_) continue; let g=1, n=s; for (let d=0;n && d<9;d++) { n=n.to_?.[0]; if (n instanceof GainNode && n!==AU.master) g*=n.gain.value; } if (g>.03) { const k=name(s.buffer); out[k]=Math.max(out[k]||0,+g.toFixed(2)); } } return out; },
    // as fast as it'll go till that's true, then at the speed it really goes (sounds fade in real time)
    until(code,secs) { for (let t=0;t<secs;t+=1/30) { if (eval(code)) return +t.toFixed(1); updateWorld(1/30,1/30); STRUCTS.slowT=0; syWaits(); if (SY.pickN) document.querySelector('#syPick button')?.click(); } return -1; },
    async live(ms) { for (const t=performance.now();performance.now()-t<ms;) { updateWorld(1/30,1/30); STRUCTS.slowT=0; syWaits(); await new Promise(r=>setTimeout(r,30)); } return this.now(); },
  };
}

(async()=>{
  const browser=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']}), errors=[], p=await (await browser.newContext({viewport:{width:480,height:222},isMobile:true,hasTouch:true})).newPage(), url='http://127.0.0.1:'+(process.env.PORT||3000)+'/?solo=1'; p.on('pageerror',e=>errors.push(String(e.stack||e).slice(0,500)));
  await p.addInitScript(()=>{ for (const [k,v] of [['sound','1'],['adult','1'],['gfx','"low"'],['owner','"1"'],['mpname','"Tester"'],['fun','{"met":true,"hush":{"tip":1,"board":1}}']]) localStorage.setItem('wfy.'+k,v); }); await p.addInitScript(install);
  await p.route(url,async r=>{ const q=await r.fetch(); await r.fulfill({response:q,body:(await q.text()).replace('renderer.setAnimationLoop(frame);','('+game.toString()+')();')}); });
  await p.goto(url,{waitUntil:'domcontentloaded',timeout:120000}); await p.waitForFunction(()=>window.__game?.ready && __game.VEH.bmw.doors,null,{timeout:150000}); await p.evaluate(()=>hear.run('audioInit(); SY.book.open=()=>true; void 0'));
  await p.evaluate(async()=>{ const all='!AU.busy && !!AU.real && GS.ready && HV.ready && CF.ready && MT.ready && MM.ready && AG.ready && DM.ready && !!M8.model && !!GOLF.place'; for (let i=0;i<900 && !hear.run(all);i++) { hear.step(1/60); await new Promise(r=>setTimeout(r,25)); } });
  const begin=(id,part)=>p.evaluate(async([id,part])=>{ hear.run(`syStart("${id}",${part}); void 0`); for (let i=0;i<700 && !hear.run('!!SY.run && !!AU.real?.sy_blower');i++) { hear.step(.05); await new Promise(r=>setTimeout(r,20)); } },[id,part]), until=(code,secs)=>p.evaluate(([c,s])=>hear.until(c,s),[code,secs]), live=ms=>p.evaluate(ms=>hear.live(ms),ms), run=code=>p.evaluate(c=>hear.run(c),code);
  const quiet=(s,what,may=[])=>assert.deepEqual(Object.entries(s).filter(([k])=>!may.includes(k)),[],what);

  // the leaf blower: there while he's got it in his hands, gone when the tree's down, and gone when you skip it
  const blows='SY.hums?.some(h=>h.age<.05)'; await begin('brew',4); let t=await until(blows,80); assert.ok(t>0,'he gets the leaf blower out'); let s=await live(1200); assert.ok(s.sy_blower>.1,'and you can hear it: '+JSON.stringify(s));
  t=await until(`/Timber/.test(SY.line?.text||'')`,40); assert.ok(t>=0,'down comes the tree'); quiet(await live(2400),'and that’s the end of the blower');
  await run('syStop(); void 0'); await live(300); await begin('brew',4); await until(blows,80); await live(700); await run('syCut(); void 0'); quiet(await live(1800),'skip it with the blower going, and it stops');
  await run('syStop(); void 0'); await live(300); await begin('brew',4); await until(blows,80); await live(700); await run('syStop(); void 0'); quiet(await live(1800),'and so it does if you quit');

  // the plane that puts the fire out: over it comes, and off it goes. (The crickets go on all night)
  await begin('night',4); const plane=`(()=>{ const a=VEH.duster.st?.pos; return SY.scene && a && a.distanceTo(camera.position)<90 && VEH.duster.sy; })()`; t=await until(plane,60); assert.ok(t>=0,'over comes the plane'); s=await live(900); assert.ok(Math.max(s.rl_duster||0,s.duster||0)>.2,'and you can hear it: '+JSON.stringify(s)); await run('syCut(); void 0'); s=await live(3200); quiet(s,'skip it, and the plane’s gone',['sy_crickets']); await run('syStop(); void 0'); quiet(await live(1500),'and the crickets with it, when it’s over');

  // by the spray pad, where they stand about talking next to the plane with the engine off
  await begin('eye',2); await until('SY.scene && !(SY.black>0) && !!SY.line',20); for (let i=0;i<3;i++) { quiet(await live(700),'nothing going round and round while they’re talking by the plane'); await until('false',5); }
  await run('syStop(); void 0'); quiet(await live(1500),'quiet when it’s over');

  // anything nobody looks after any more goes quiet by itself
  await begin('piece',0); await run(`window.lost_=SY.G.hum('blower',200); lost_.at(F.pos,.8); void 0`); await p.waitForTimeout(250); s=await p.evaluate(()=>hear.now()); assert.ok(s.sy_blower>.2,'a noise somebody’s making: '+JSON.stringify(s)); s=await live(1100); assert.ok(!s.sy_blower,'goes quiet when they stop: '+JSON.stringify(s)); await run('syStop(); void 0');
  assert.deepEqual(errors,[]); await browser.close(); console.log('The leaf blower, the plane and the crickets all stop when they should: at the end, when you skip and when you quit. And it’s quiet by the spray pad.');
})().catch(e=>{ console.error(e); process.exit(1); });
