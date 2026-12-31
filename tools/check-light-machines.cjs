// Serve the checkout on port 3000. The machines' light versions (machine-lod.mjs)
// have to look like the real ones: standing still, worked hard, dented, burnt out
// and fixed. Add --mobile for a phone, --high for the shadows, or name some machines.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');

const args=process.argv.slice(2), mobile=args.includes('--mobile'), high=args.includes('--high'), only=args.filter(a=>!a.startsWith('--'));

function install() {
  const wait=ms=>new Promise(r=>setTimeout(r,ms)), gl=renderer.getContext(), AT=[150,110], STEP=3;
  const grab=()=>{const W=gl.drawingBufferWidth,H=gl.drawingBufferHeight,b=new Uint8Array(W*H*4); gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,b); return b;};
  // little squares, so it's how things look that counts and not which side of an edge a dot falls
  const small=b=>{const W=gl.drawingBufferWidth,H=gl.drawingBufferHeight,w=W/STEP|0,h=H/STEP|0,o=new Float32Array(w*h*3); for(let y=0;y<h*STEP;y++)for(let x=0;x<w*STEP;x++){const i=(y*W+x)*4,j=((y/STEP|0)*w+(x/STEP|0))*3; o[j]+=b[i];o[j+1]+=b[i+1];o[j+2]+=b[i+2];} for(let i=0;i<o.length;i++)o[i]/=STEP*STEP; return o;};
  window.light={
    run(code) { return eval(code); },
    // (nobody else out for a drive, or there'd be more than one machine changing in the picture)
    step(n=1) { for (;n>0;n--) { for (const q of NPC.list) q.vehT=99; updateWorld(1/60,1/60); } },
    // (the light version's made a bit at a time while the game's drawn: get it over with)
    async made(name,tries=1500) {
      const M=MLOD.get(name), p=camera.position.clone(); camera.position.copy(M.root.position).y+=60; camera.updateMatrixWorld();
      for (let i=0;i<tries && !(M.light?.ready && !M.stale && MLOD.same(M)) && !M.fail && !MLOD.failed;i++) { M.wait=0; M.tries=0; MLOD.step(.001,1); await wait(8); }
      camera.position.copy(p); camera.updateMatrixWorld(); return M.fail || MLOD.failed || (M.light && !M.stale ? 'made' : 'never made');
    },
    look(name,far=1,yaw=35) {
      camera.fov=55; camera.updateProjectionMatrix(); const M=MLOD.get(name), b=M.light.box, d=MLOD.errs[0]*slodF()*1.1*far+.3, a=M.root.rotation.y+yaw*Math.PI/180, x=Math.sin(yaw*Math.PI/180), z=Math.cos(yaw*Math.PI/180), p=M.root.position;
      let D=0; const gap=()=>Math.hypot(Math.max(b[0]-x*D,0,x*D-b[3]),Math.max(b[2]-z*D,0,z*D-b[5])); while (gap()<d) D+=.05;      // (that far from the outside of it)
      camera.position.set(p.x+Math.sin(a)*D,p.y+1.4+D*.16,p.z+Math.cos(a)*D); camera.lookAt(p.x,p.y+(b[1]+b[4])/2,p.z); camera.updateMatrixWorld(); if (HIGH) ddShadowStep(1);
      for (const dt of [9,.01]) { DTL.fov=0; dtlStep(dt); }      // (bits too small to see from here)
    },
    // the same spot three times: the real one, the light one, and nothing there. How much of it's plainly different?
    async pair(name) {
      const M=MLOD.get(name), I=renderer.info.render, draw=()=>{renderer.setRenderTarget(null); renderer.shadowMap.needsUpdate=true; renderer.render(scene,camera); return [I.calls,I.triangles];};
      renderer.info.autoReset=true; scene.fog.far=1e5; scene.fog.near=9e4;
      draw(); draw(); await light.made(name); wxStep(1/60); const r=draw(), A=small(grab());      // (tracks and steering wheels are only put where they go as they're drawn)
       MLOD.step(slodF(),0); MLOD.step(slodF(),0); MLOD.begin(); const l=draw(), B=small(grab()), on=M.use; MLOD.end();
      M.root.visible=false; draw(); const N=small(grab()); M.root.visible=true; updateFogForHeight(); let all=0,off=0,sum=0;
      for (let i=0;i<A.length;i+=3) { let a=0,b=0,c=0; for (let k=0;k<3;k++) { a=Math.max(a,Math.abs(A[i+k]-N[i+k])); b=Math.max(b,Math.abs(B[i+k]-N[i+k])); c=Math.max(c,Math.abs(A[i+k]-B[i+k])); } if (Math.max(a,b)<10) continue; all++; sum+=c; if (c>45) off++; }
      return {on,off:+(100*off/Math.max(1,all)).toFixed(1),tone:+(sum/Math.max(1,all)).toFixed(1),cells:all,draws:[r[0],l[0]],tris:[r[1],l[1]]};
    },
    // everything that could be left hidden or out of the picture
    state(name) { const L=[]; MLOD.get(name).root.traverse(o=>{if (!o.userData.light) L.push((o.visible?1:0)+':'+o.layers.mask);}); return L.join(' '); },
    put(name) { const v=VEH[name]; if (v.state) syCar(name,...AT,.6); else { const p=v.model.root.position; v.st?.pos?.set(AT[0],padHeight(...AT),AT[1]); p.set(AT[0],padHeight(...AT),AT[1]); v.model.root.rotation.set(0,.6,0); } v.model.root.updateMatrixWorld(true); },
    home(name) { const h=HOME[name], v=VEH[name]; if (h && v.state) syCar(name,h.x,h.z,h.yaw); else if (!v.state) rebuildAircraft(v); },      // (or it's stood behind the next one, and gets counted as part of it)
    // get in, press everything and thrash it about
    work(name) {
      let seed=7; const rnd=()=>{seed=seed+0x6D2B79F5|0; let t=Math.imul(seed^seed>>>15,1|seed); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296;};
      const get=()=>{light.settle(); enterVehicle(name,true); light.step(30); return activeName===name;}; if (!get()) return 'could not get in';
      for (let k=0;k<30;k++) { const b=[...document.querySelectorAll('#act button')].filter(b=>!/^(Out|Get out|Reset|Exit)/i.test(b.textContent)); if (k%2 && b.length) { const B=b[(k>>1)%b.length]; B.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true})); B.click(); }
        const a=rnd()*2-1,g=rnd()<.7?1:-1,x=rnd()*2-1,y=rnd()*2-1; for (let i=0;i<16;i++) { Object.assign(input,{x:a,y:g,gas:g>0,brake:g<0,rx:x,ry:y}); light.step(); }
        for (const B of document.querySelectorAll('#act button')) B.dispatchEvent(new PointerEvent('pointerup',{bubbles:true})); if (activeName!==name && !get()) return 'could not get back in'; }
      Object.assign(input,{x:0,y:0,rx:0,ry:0,gas:false,brake:false}); return 'worked';
    },
    settle() { for (let i=0;i<900 && (seqBusy() || activeName==='foot' && F.mode!=='walk');i++) light.step(); },
    out() { if (activeName!=='foot') setActive('foot'); Object.assign(input,{x:0,y:0,rx:0,ry:0,gas:false,brake:false}); S.pos.set(189,groundAt(189,45,9,0),45); S.car=null; light.step(40); light.settle(); }
  };
}

(async () => {
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader']}), errors=[], bad=[], rows=[];
  try {
    const viewport=mobile ? {width:844,height:390} : {width:960,height:540}, page=await browser.newPage({viewport,screen:viewport,isMobile:mobile,hasTouch:mobile});
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(g=>{(localStorage.setItem('wfy.sound','0'),localStorage.setItem('wfy.adult','1')); localStorage.setItem('wfy.gfx',g); localStorage.setItem('wfy.fun','{"met":true}');},high?'high':'normal');
    const url='http://127.0.0.1:3000/?solo=1&welcome=0';
    await page.route(url,async route=>{const response=await route.fetch(); await route.fulfill({response,body:(await response.text()).replace('renderer.setAnimationLoop(frame);','('+install.toString()+')();')});});
    await page.goto(url,{waitUntil:'domcontentloaded',timeout:120000});
    await page.waitForFunction(()=>window.__game?.ready && __game.VEH.bmw.doors && Object.values(__game.VEH).every(v=>v.model.ready!==false && v.model.root.userData.ready!==false) && ['deereA','evion'].every(n=>__game.VEH[n].model.root.userData.ready),undefined,{timeout:180000});
    const ev=(fn,...a)=>page.evaluate(([code,a])=>light.run('('+code+')')(...a),[String(fn),a]);
    const sky=mode=>ev(mode=>{document.querySelector('#wxModes [data-mode="'+mode+'"]').click(); WX.cycle=false; for (let i=0;i<3000;i++) wxStep(1/30); updateFogForHeight(); return +WX.wet.toFixed(1);},mode); await sky('clear');      // (or it'd come over to rain half way down the list)
    const names=await ev(()=>{light.out(); return [...MLOD.list].map(M=>M.name).filter(n=>!['scooter','bike','buggy','gyro','racer','para','monster','bomb','patrol'].includes(n));});
    assert.equal(await ev(()=>HIGH),high);
    const score=(what,r,off,tone,tiny=tone)=>{if (r.cells<250) tone=tiny; rows.push(what+' '+r.off+'% '+r.tone); if (!r.on) bad.push(what+': still the real one'); else if (r.off>off || r.tone>tone) bad.push(what+': '+r.off+'% of it looks different, by '+r.tone);};

    for (const name of names) await ev(n=>light.made(n),name);      // (they're all made in the first half a minute, one after another)
    for (const name of only.length ? only : names) {
      // Standing there, close enough that it's only just gone over to the light one, and a good way further off.
      await ev(n=>light.put(n),name); const made=await ev(n=>light.made(n),name); if (made!=='made') { bad.push(name+': '+made); continue; }
      const near=await ev(async n=>{light.look(n); const s=light.state(n), r=await light.pair(n); r.left=s===light.state(n); return r;},name); score(name,near,6,9);
      if (!near.left) bad.push(name+': something was left hidden'); if (near.draws[1]>=near.draws[0]) bad.push(name+': not lighter, '+near.draws);
      score(name+' far',await ev(async n=>{light.look(n,4,-60); return light.pair(n);},name),9,12,14);
      // Doors open, boom up, wheels turned: whatever state it's in after being worked hard, with you still in it.
      const worked=await ev(n=>light.work(n),name); if (worked==='worked') {
        const m=await ev(async n=>{const M=MLOD.get(n), made=await light.made(n); light.look(n,1,130); const r=await light.pair(n); r.made=made; r.moves=M.light?.parts.length; return r;},name);
        if (m.made!=='made') bad.push(name+' worked: '+m.made); score(name+' worked',m,7,10,14);      // (the drone's only a couple of dozen dots from here, so where its blades happen to be moves the average: 9.7 to 10.9 on the same code)
       
      } else bad.push(name+': '+worked);
      await ev(n=>{light.out(); light.home(n);},name);
    }

    // Bashed, shot, burnt out and fixed: the real one straight away, then a light one that shows it.
    for (const name of only.length ? only.filter(n=>['bmw','tele','rx','ute','picker','tractor','suv'].includes(n)) : ['bmw','tele','rx']) {
      const hurt=async (what,fn,off=7,tone=10)=>{
        const r=await ev(async (n,code)=>{const M=MLOD.get(n); await light.made(n); light.look(n); await light.pair(n); const was=M.use; eval('('+code+')')(n,M); MLOD.step(slodF(),1/60); let k=0; while (M.use && k<12) { MLOD.step(slodF(),1/60); k++; } const real=!M.use, made=await light.made(n); light.look(n); return {was,real,late:k,made,...await light.pair(n)};},name,String(fn));
        if (!r.was) bad.push(name+' '+what+': no light one to start with'); if (!r.real || r.late) bad.push(name+' '+what+': the light one was still there '+r.late+' pictures later'); if (r.made!=='made') bad.push(name+' '+what+': '+r.made); score(name+' '+what,r,off,tone); return r;
      };
      await ev(n=>light.put(n),name);
      await hurt('dented',(n,M)=>{const v=VEH[n], o=vehicleOBB(v), f=new THREE.Vector3(Math.sin(v.state.yaw),0,Math.cos(v.state.yaw)); dmgDent(n,new THREE.Vector3(o.cx,(o.y0??v.state.pos.y)+1,o.cz).addScaledVector(f,o.hl),f.clone().negate(),180);});
      await hurt('burnt out',n=>wpnWreck(VEH[n]));
      await hurt('fixed',n=>{const v=VEH[n]; v.wrecked=true; vehFix(v,v.state.pos.x,v.state.pos.z,v.state.yaw,true);});
      const kept=await ev(n=>{const D=DMG.v[n], v=VEH[n]; return [!!D?.meshes?.some(m=>m.userData.dmg),!!v.wrecked];},name); assert.deepEqual(kept,[false,false],name+' was not mended');
      await ev(n=>light.home(n),name);
    }

    // In the rain only the paint goes dark, on either of them.
    assert.equal(await sky('rain'),1); for (const name of only.length ? only : ['ute','picker','bmw','tractor']) { await ev(n=>light.put(n),name); score(name+' wet',await ev(async n=>{await light.made(n); light.look(n); return light.pair(n);},name),6,9); await ev(n=>light.home(n),name); } await sky('clear');

    // Whoever's in it is still in it, and a bullet hole's still there.
    const riding=await ev(async ()=>{const n='tele', M=MLOD.get(n); light.put(n); enterVehicle(n,true); light.step(40); await light.made(n); light.look(n,1,60); await light.pair(n); MLOD.step(slodF(),1/60); const seen=o=>{for (let q=o;q;q=q.parent) if (!q.visible || !q.layers.test(camera.layers) && q===o) return false; return true;};
      const on=M.use, me=[]; DAZZA.root.traverse(o=>{if (o.isSkinnedMesh) me.push(o);}); const p0=M.root.getWorldPosition(new THREE.Vector3()); MLOD.begin(); const there=me.some(seen), real=[...M.baked].filter(seen).length; MLOD.end();
      const hole=new THREE.Mesh(new THREE.PlaneGeometry(.2,.2),new THREE.MeshBasicMaterial()); hole.userData.noWreck=true; M.body.add(hole); MLOD.step(slodF(),1/60); MLOD.begin(); const shown=seen(hole), still=M.use; MLOD.end(); hole.removeFromParent(); light.out(); light.home(n); return {on,there,real,shown,still};});
    assert.deepEqual(riding,{on:true,there:true,real:0,shown:true,still:true});

    // Launch Day's six of them, all in the picture at once.
    const six=await ev(async ()=>{const L=['tractor','tele','truck','dozer','rx','picker']; for (const n of L) { light.home(n); await light.made(n); } camera.position.set(100,40,-60); camera.fov=60; camera.updateProjectionMatrix(); camera.lookAt(0,0,15); camera.updateMatrixWorld(); for (let i=0;i<30;i++) MLOD.step(slodF(),1/60);
      const I=renderer.info.render, draw=()=>{renderer.setRenderTarget(null); renderer.render(scene,camera); return [I.calls,I.triangles];}, on=L.filter(n=>MLOD.get(n).use).length, a=draw(); MLOD.begin(); const b=draw(); MLOD.end(); return {on,a,b};});
    assert.equal(six.on,6); assert.ok(six.a[0]-six.b[0]>600,'only '+(six.a[0]-six.b[0])+' fewer draws'); assert.ok(six.a[1]-six.b[1]>150000,'only '+(six.a[1]-six.b[1])+' fewer triangles');

    if (process.env.ROWS) console.log(rows.join('\n'));
    assert.deepEqual(bad,[]); assert.deepEqual(errors,[]);
    console.log(JSON.stringify({machines:(only.length ? only : names).length,draws:[six.a[0],six.b[0]],triangles:[six.a[1],six.b[1]]}));
    console.log('Light machines passed: the same standing still, far off, worked hard, dented, burnt out, fixed and in the rain, with the people and bullet holes still on them.');
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
