// Serve the checkout on port 3000. Ringing Simon for a vehicle: the list on little phones, him bringing all sorts of things
// to all sorts of places, and what happens when it doesn't go to plan. An emulated phone on a controlled clock, no sound.
// It's two halves that don't need each other: node tools/check-delivery.cjs [places|awkward], or both without.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');

function install() {
  window.simon = {
    run(code) { return eval(code); },      // (the game's a module: this reaches inside it)
    // (no pigs having you off your feet, and no backpackers out in the machines, getting in his way)
    step() { for (const a of FA.pigs) a.chargeCD=a.ambT=99; for (const n of NPC.list) if (n.vehT) n.vehT=99; updateWorld(1/60,1/60); },
    tick(seconds) { for (let i=0;i<seconds*60;i++) this.step(); },
    until(done,seconds) { let t=0; for (;t<seconds && !done();t+=1/60) this.step(); return t; },
    stand(x,z,yaw=0) { if (activeName!=='foot') exitVehicle(); standFarmerAt({x,y:funH(x,z),z},yaw); camYawF=yaw; camInit=false; this.tick(.5); },
    box(v) { return vehicleOBB(v) || dvBox(v); },
    gap(name) { const o=this.box(VEH[name]), q=plList()[0].pos; return Math.hypot(Math.max(0,Math.abs((q.x-o.cx)*o.fx+(q.z-o.cz)*o.fz)-o.hl),Math.max(0,Math.abs((q.x-o.cx)*o.lx+(q.z-o.cz)*o.lz)-o.hw)); },
    // how far one's inside another
    deep(p,q) {
      if (!p || !q || p.bottom>q.top || q.bottom>p.top) return 0;
      let least=1e9; const dx=q.cx-p.cx, dz=q.cz-p.cz;
      for (const [ax,az] of [[p.fx,p.fz],[p.lx,p.lz],[q.fx,q.fz],[q.lx,q.lz]]) {
        const reach=o=>o.hl*Math.abs(o.fx*ax+o.fz*az)+o.hw*Math.abs(o.lx*ax+o.lz*az), over=reach(p)+reach(q)-Math.abs(dx*ax+dz*az); if (over<=0) return 0; least=Math.min(least,over);
      }
      return least;
    },
    // Is any of it on the screen, with nothing in between? Worked out from the camera, not from what the game thinks you can see.
    seen(x,y,z,high,wide,skip) {
      const o=camera.position, V=new THREE.Vector3(); camera.updateMatrixWorld();
      return [[0,.5,0],[0,.95,0],[wide,.5,0],[-wide,.5,0],[0,.5,wide],[0,.5,-wide]].some(([dx,h,dz])=>{
        V.set(x+dx,y+high*h,z+dz); const d=V.clone().sub(o), far=d.length(); V.project(camera); if (V.z>1 || Math.abs(V.x)>1 || Math.abs(V.y)>1 || far>300) return false;
        if (castHit(o.clone(),d.divideScalar(far),far-.4)) return false;
        return !Object.values(VEH).some(v=>{ if (v.name===skip || !v.model.root.visible) return false; const b=solidOBB(v); if (!b) return false; for (let k=.04;k<.96;k+=.02) { const px=o.x+d.x*far*k, py=o.y+d.y*far*k, pz=o.z+d.z*far*k, ex=px-b.cx, ez=pz-b.cz; if (py>b.bottom && py<b.top && Math.abs(ex*b.fx+ez*b.fz)<b.hl && Math.abs(ex*b.lx+ez*b.lz)<b.hw) return true; } return false; });
      });
    },
    // One order, from ringing him to him being gone again. Anything that jumps about in plain sight, or ends up inside something else, goes on the list.
    order(name) {
      const v=VEH[name], out={name,odd:[],from:[dvPos(v).x,dvPos(v).z]}, spot=()=>{const p=dvPos(v); return {x:p.x,y:p.y,z:p.z,yaw:dvYaw(v)};}; let was=spot(), him=null, t=0, over=0, done=0;
      dvAsk(name); out.planned=null;
      for (;t<260;t+=1/60) {
        this.step(); if (DV.st && DV.st!=='plan' && DV.way) out.planned=DV.way.gap??2;      // (how close he reckons he'll get: somebody might have parked in the way since)
        const now=spot(), fast=v.kind==='air' ? v.st.vel.length() : Math.hypot(v.state.vx||0,v.state.vz||0), jump=Math.hypot(now.x-was.x,now.y-was.y,now.z-was.z);
        if (jump>Math.max(.45,(fast+4)/60*2.5) && (this.seen(now.x,now.y,now.z,v.top||1,1.2,name) || this.seen(was.x,was.y,was.z,v.top||1,1.2,name))) out.odd.push(name+' jumped '+jump.toFixed(1)+' m at '+t.toFixed(1)+' s'); was=now;
        const n=DV.p, up=!!n && NPC.list.includes(n) && n.root.visible && n.root.parent===scene, at=n && {x:n.pos.x,y:n.pos.y,z:n.pos.z,up,st:n.st};
        if (at && him && (up!==him.up || Math.hypot(at.x-him.x,at.z-him.z)>.6) && !/drive|tumble/.test(him.st+at.st) && ((up && this.seen(at.x,at.y,at.z,1.6,.2)) || (him.up && this.seen(him.x,him.y,him.z,1.6,.2)))) out.odd.push('he '+(up===him.up?'jumped':up?'popped up':'vanished')+' at '+t.toFixed(1)+' s ('+him.st+' to '+at.st+')'); him=at;
        if (v.npc?.brings || DV.st==='fly') for (const q of Object.values(VEH)) if (q!==v && q.model.root.visible) { const d=this.deep(this.box(v),vehicleOBB(q)); if (d>.2) { over++; if (over===1) out.odd.push(name+' is '+d.toFixed(2)+' m inside the '+q.name+' at '+t.toFixed(1)+' s ('+DV.st+', at '+now.x.toFixed(1)+','+now.z.toFixed(1)+', and that was '+(q.npc ? 'being driven by '+q.npc.name : q.coast ? 'rolling' : 'parked')+')'); } }
        if (!DV.st && !done) { done=t||.01; out.gap=this.gap(name); out.took=t; out.said=DV.last; out.empty=!v.npc; if (!n || !NPC.list.includes(n)) break; }
        if (done && (!NPC.list.includes(DV.p) || t>done+70)) break;
      }
      const n=DV.p; out.left=done ? t-done : null; out.at=n ? n.st+' at '+n.pos.x.toFixed(1)+','+n.pos.z.toFixed(1) : ''; return out;
    },
    home(name) { const v=VEH[name]; if (DV.st) dvDrop(); if (v.kind==='air') return void rebuildAircraft(v); const h=HOME[name], [x,z]=vehRoom(v,h.x,h.z,h.yaw); vehFix(v,x,z,h.yaw,true); funTow(v); },
    // The awkward ones. Each says what went wrong, or nothing.
    awkward() {
      const bad=[], ask=(ok,what)=>{ if (!ok) bad.push(what); }, gone=()=>!NPC.list.includes(DV.p) || DV.p.st==='dvGone', again=()=>{ if (activeName!=='foot') exitVehicle(); resetAll(); this.tick(1); this.stand(188,45,3); };
      again(); dvAsk('tractor'); this.until(()=>DV.st==='drive' && !dvHidV(VEH.tractor) && this.gap('tractor')<60,60); const far=this.gap('tractor'); dvAsk('off'); this.until(()=>!DV.st,14); this.tick(.2);
      ask(!DV.st && !VEH.tractor.npc && Math.hypot(VEH.tractor.state.vx,VEH.tractor.state.vz)<.6 && this.gap('tractor')>far-22,'called off in front of you: it was '+far.toFixed(0)+' m away and ended up '+this.gap('tractor').toFixed(0)); this.tick(40); ask(gone(),'called off, and he never went');
      again(); dvAsk('bmw'); this.until(()=>DV.st==='drive' && this.gap('bmw')<30,60); npcEject(DV.p,'kick'); this.tick(1); ask(!DV.st && !VEH.bmw.npc && DV.p.root.parent===scene,'kicked out of it, and it was still going'); this.tick(50); ask(gone(),'kicked out, and he never went');
      again(); camYawF=-1.6; dvAsk('bmw'); this.until(()=>DV.st==='walk',20); enterVehicle('bmw',true); this.tick(1.5); ask(!DV.st && activeName==='bmw' && !VEH.bmw.npc,'you got in it first, and he still wanted it');
      again(); dvAsk('ute'); this.until(()=>DV.st==='drive' && this.gap('ute')<45,60); wpnVehDamage(VEH.ute,9999,new THREE.Vector3(0,-1,0),'crash'); this.tick(1); ask(!DV.st && dvBroke(VEH.ute),'blown up on the way, and still coming'); this.tick(60); dvAsk('ute'); let plan=2; this.until(()=>{ if (DV.way) plan=DV.way.gap??2; return !DV.st; },90); ask(!dvBroke(VEH.ute) && this.gap('ute')<Math.max(6,plan+4),'the blown up one didn’t come back fixed: '+(dvBroke(VEH.ute)?'still a wreck':this.gap('ute').toFixed(0)+' m off'));
      again(); dvAsk('tractor'); this.tick(3); const n=DV.n; dvAsk('bmw'); ask(DV.n===n && DV.v===VEH.tractor && DL.LINES.busy.includes(DV.last),'two at once'); this.until(()=>DV.st==='drive',20); this.tick(3); resetAll(); this.tick(1); ask(!DV.st && !VEH.tractor.npc && !NPC.list.includes(DV.p),'the yard was put back, and he was still in it');
      // Hemmed in by its mates in the car park, there's a way out round the north side. It isn't straight through the dongas.
      again(); syCar('bmw',171.1,48.1,-1.83); syCar('ute',165.6,49.7,-1.57); this.tick(.5); dvAsk('buggy'); this.until(()=>DV.st!=='plan',20); const W=DV.way; ask(!!W,'no way out of the car park'); if (W) { let through=0; for (const p of W.pts.slice(4,W.last-3)) if (dgWalk(...p)===false && !drvOkXZ(...p)) through++; ask(through<2,'the way out of the car park goes through the dongas'); } dvAsk('off'); this.tick(2);
      // The 9RX with the tiller spread out behind it: it's up and folded before he sets off, and it comes too. Sent home, the tiller goes back to the lot, and nothing's put down on top of it.
      again(); const till=IMPL.list.find(I=>I.D.id==='tiller'), rx=VEH.rx; vehFix(rx,49,21.5,-1.287,true); setImpl('rx',till); till.fold=till.foldT=0; funTow(rx); till.lowered=true; till.low=1; implPlace(till); this.stand(90,30,-1.6); let down=0;
      dvAsk('rx'); this.until(()=>{ if (DV.st==='drive' && Math.hypot(rx.state.vx,rx.state.vz)>.6 && (till.low>0 || till.fold<1)) down++; return !DV.st; },150); ask(!down,'drove off with the tiller still down'); ask(implOwner(till)==='rx' && till.fold===1 && this.gap('rx')<18,'the 9RX and the tiller: '+implOwner(till)+', '+this.gap('rx').toFixed(0)+' m from you');
      vehHome(rx); ask(!implOwner(till) && Math.hypot(till.hitch.x-till.D.hitch[0],till.hitch.z-till.D.hitch[1])<.1,'the tiller never went back to the lot'); const o=toolSpan(till), [x,z]=vehRoom(VEH.suv,o.cx,o.cz,till.yaw); ask(!vehicleContact(vehSpan(VEH.suv,x,z,till.yaw),o),'a car was put down on top of the tiller');
      return bad;
    }
  };
}

const root=path.join(__dirname,'..'), half=process.argv[2], places=half!=='awkward', awkward=half!=='places';
(async()=>{
  // Everything he can say has been recorded.
  const D=await import(path.join(root,'delivery.mjs')), b=fs.readFileSync(path.join(root,'voices-simon.bin')), clips=JSON.parse(b.subarray(4,4+b.readUInt32LE(0)));
  assert.deepEqual(Object.values(D.LINES).flat().filter(line=>!(clips.simon?.[line]?.[2]>.3)),[],'these need recording: see tools/voices/README.md');

  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader']}), errors=[];
  try {
    const viewport={width:844,height:390}, page=await browser.newPage({viewport,screen:viewport,isMobile:true,hasTouch:true});
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>{(localStorage.setItem('wfy.sound','0'),localStorage.setItem('wfy.adult','1')); localStorage.setItem('wfy.fun','{"met":true,"hush":{"tip":1,"board":1}}');});
    const url='http://127.0.0.1:3000/?solo=1&welcome=0';
    await page.route(url,async route=>{const response=await route.fetch(); await route.fulfill({response,body:(await response.text()).replace('renderer.setAnimationLoop(frame);','('+install.toString()+')();')});});
    await page.goto(url,{waitUntil:'domcontentloaded',timeout:120000});
    await page.waitForFunction(()=>window.__game?.ready && __game.VEH.bmw.doors,undefined,{timeout:180000});
    const ev=(fn,...args)=>page.evaluate(([code,args])=>simon.run('('+code+')')(...args),[String(fn),args]);
    await page.waitForFunction(()=>simon.run("simon.step(); !!GOLF.place && !!VEH.ute.model.root.userData.ready && MM.ready"),undefined,{timeout:60000,polling:20});

    if (awkward) {
    // The list, by tapping the phone up the top. Everything on it can be hit with a thumb, on the littlest phones too.
    await ev(()=>simon.stand(188,45,3));
    for (const [width,height] of [[844,390],[667,375],[568,320],[1024,768]]) {
      await page.setViewportSize({width,height}); await ev(()=>{simon.tick(.3); dvUi(1);}); await page.tap('#callBtn'); await page.waitForSelector('#dvSheet.show');
      const L=await page.evaluate(()=>{ const s=document.querySelector('#dvSheet .yardCard'), r=s.getBoundingClientRect(), rows=[...s.querySelectorAll('button')].map(e=>e.getBoundingClientRect()); return {rows:rows.length,small:rows.filter(e=>e.width<40||e.height<40).length,wide:s.scrollWidth-s.clientWidth,off:r.left<0||r.top<0||r.right>innerWidth||r.bottom>innerHeight}; });
      assert.ok(L.rows>=20,'only '+L.rows+' things on the list'); assert.deepEqual([L.small,L.wide>1,L.off],[0,false,false],'the list at '+width+'x'+height+': '+JSON.stringify(L));
      await page.keyboard.press('Escape'); await page.waitForSelector('#dvSheet:not(.show)',{state:'attached'});
    }
    await page.setViewportSize(viewport); await page.tap('#callBtn'); await page.waitForSelector('#dvSheet.show'); await page.locator('#dvSheet [data-dv=tractor]').tap();
    assert.deepEqual(await ev(()=>{ const on=[document.getElementById('dvSheet').classList.contains('show'),!!DV.st,DV.v?.name]; simon.until(()=>DV.st==='drive',20); dvUi(1); on.push(document.getElementById('callBtn').classList.contains('on')); dvAsk('off'); simon.until(()=>!DV.st,14); simon.home('tractor'); return on; }),[false,true,'tractor',true],'picking the tractor');
    }

    // Big, little, slow, towing a trailer, on tracks, on two wheels, and by air. Near you, and not in or through anything.
    const runs=[];
    if (places) for (const [where,x,z,yaw,names,near] of [
      ['the dongas',188,45,3,['suv','tractor','dirtbike','dozer','flyer','para'],4],['in front of the shed',0,-8,0,['picker','truck'],5],
      ['a paddock',140,5,1,['monster','spray'],5],['the main street',-515,5023.8,0,['bmw','scooter'],5],['Dustwater Springs',412.9,1292.3,0,['suv','tele'],6],['the farm road',354.1,1270.8,0,['bike'],5]]) {
      await ev((x,z,yaw)=>{simon.stand(x,z,yaw); simon.tick(2);},x,z,yaw);
      for (const name of names) {
        await ev((x,z,yaw)=>simon.stand(x,z,yaw),x,z,yaw); const r=await ev(name=>simon.order(name),name); await ev(name=>simon.home(name),name);
        assert.ok(r.gap!==undefined,'the '+name+' never got to '+where); assert.ok(r.planned!==null,'the '+name+' to '+where+': '+r.said); assert.ok(r.empty,'he never got out of the '+name);
        assert.ok(r.gap<(name==='para'?16:near)+Math.max(0,r.planned-2.5),'the '+name+' pulled up '+r.gap.toFixed(1)+' m from you at '+where+' (he was going for '+r.planned.toFixed(1)+')'); assert.deepEqual(r.odd,[],'the '+name+' to '+where); assert.ok(r.left<69,'he hung about for '+r.left.toFixed(0)+' s after bringing the '+name+' to '+where+': '+r.at); runs.push(r.gap);
      }
    }
    if (places) assert.ok(await ev(()=>!!BOOK.m.did.ring),'it never got ticked off the list of things to try');

    if (awkward) {
    assert.deepEqual(await ev(()=>simon.awkward()),[]);

    // And a mission starting while he's on his way.
    await ev(()=>{ resetAll(); simon.stand(188,45,3); dvAsk('tractor'); simon.until(()=>DV.st==='drive',20); simon.tick(2); SY.book.open=()=>true; syStart('valet'); });
    await page.waitForFunction(()=>simon.run('!!SY.run'),undefined,{timeout:30000}); assert.deepEqual(await ev(()=>{simon.tick(1); return [DV.st,!!VEH.tractor.npc,NPC.list.includes(DV.p)];}),['',false,false],'he was still about once the mission had started');
    }
    assert.deepEqual(errors,[]);
    console.log('Delivery passed: voices'+(places ? ', '+runs.length+' brought and handed over, '+Math.max(...runs).toFixed(1)+' m off at the most' : '')+(awkward ? ', the list on four screens, called off, kicked out, beaten to it, blown up, one at a time, hemmed in, towing the tiller, a reset and a mission' : '')+'.');
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
