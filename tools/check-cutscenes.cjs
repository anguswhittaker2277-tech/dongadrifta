// The cutscenes, watched from the first frame to the last on a controlled clock with nobody touching anything: how the picture moves, where
// everybody is, whether you can see who's talking (with their mouth going), and what you're supposed to be seeing in a few of them. The
// first scene of a part of the story, for twenty-four parts of it.
// Serve the checkout on port 3000. Name missions to do only those. (The missions themselves: check-story.cjs)
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const only = process.argv.slice(2).filter(a=>!a.startsWith('-')), SCENES = [['piece',0],['cake',0],['night',0],['night',1],['night',4],['night',2],['night',3],['eye',0],['eye',1],['eye',2],['eye',3],['eye',4],['eye',5],['royal',0],['royal',3],['brew',0],['brew',4],['brew',4,'f'],['valet',0],['valet',4],['launch',0],['launch',3],['launch',5],['launch',6]];

function install() {
  let seed=11; Math.random=()=>{ seed=seed+0x6D2B79F5|0; let t=Math.imul(seed^seed>>>15,1|seed); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; };
  const dt=1/60, V=()=>new THREE.Vector3(), at=o=>o.getWorldPosition(V()), deg=57.2958;
  // Everybody as a few sausages, to see who's inside who: how far in, at worst
  const limbs=(P,s)=>{ const q=s/.9, h=at(P.hipL).add(at(P.hipR)).multiplyScalar(.5), foot=k=>P[k].localToWorld(V().set(0,-.4,0)), hd=P.head.localToWorld(V().set(0,.1,.01)); return [['body',h,at(P.head),.125*q],['head',hd,hd,.1*q*P.head.scale.x],...['L','R'].flatMap(k=>[['arm',at(P['sh'+k]),at(P['el'+k]),.042*q],['forearm',at(P['el'+k]),at(P['ha'+k]),.036*q],['thigh',at(P['hip'+k]),at(P['knee'+k]),.065*q],['shin',at(P['knee'+k]),foot('knee'+k),.05*q]])]; };
  const lim=v=>Math.max(0,Math.min(1,v)), apart=(p,a,q,b)=>{ const u=a.clone().sub(p), v=b.clone().sub(q), r=p.clone().sub(q), A=u.dot(u), E=v.dot(v), F=v.dot(r); let s=0,t=0; if (A<1e-9) t=E<1e-9?0:lim(F/E); else { const c=u.dot(r); if (E<1e-9) s=lim(-c/A); else { const B=u.dot(v), D=A*E-B*B; s=D>1e-9?lim((B*F-c*E)/D):0; t=(B*s+F)/E; if (t<0) { t=0; s=lim(-c/A); } else if (t>1) { t=1; s=lim((B-c)/A); } } } return p.clone().addScaledVector(u,s).distanceTo(q.clone().addScaledVector(v,t)); };
  // Stood in a car, a machine, a post or a wall, or off the ground with nothing under them: how far. (Not if they're sat in it, going through a door, or lying where they fell. Out at sea's 150 m up, and Crispin gets hung out to drip)
  const stuck=now=>{
    const L=[...SY.ppl].filter(([,n])=>n.root.visible && n.root.parent===scene_ && !n.sy.low && !n.sy.out1 && !(n.sy.thru && n.sy.path) && !SY_DOWN.includes(n.st)).map(([k,n])=>[k,n.P,n.root]); if (DAZZA.root.visible && DAZZA.root.parent===scene_ && !SY.me?.low) L.push(['dazza',DAZZA,DAZZA.root]);
    for (const [k,P,root] of L) { const h=at(P.hipL).add(at(P.hipR)).multiplyScalar(.5), y=root.getWorldPosition(V()).y; if (Math.hypot(h.x-camera.position.x,h.z-camera.position.z)<60 && !insideYard(h.x,h.z) && !SY.tray?.has?.(k)) { const up=Math.min(at(P.hipL).y-(h.y-y<.6?.45:.86)*root.scale.x/.9,y)-padHeight(h.x,h.z); const aboard=Object.values(VEH).some(v=>{ const o=solidOBB(v); return o && Math.hypot(h.x-o.cx,h.z-o.cz)<o.hl && y<o.top+.3; }); if (up>.3 && up<99 && !aboard && !['drip','help'].includes(SY.ppl.get(k)?.sy.pose)) { const q=now.stuck[k+' off the ground']||={n:0,m:0}; q.n++; if (up>q.m) Object.assign(q,{m:+up.toFixed(2),t:+now.t.toFixed(1),at:[+h.x.toFixed(1),+h.z.toFixed(1)],pose:SY.ppl.get(k)?.sy.pose,said:SY.line?.text||''}); } } if (h.y-y<.6 || y-padHeight(h.x,h.z)>.7 || Math.hypot(h.x-camera.position.x,h.z-camera.position.z)>60) continue; const n={pos:V().set(h.x,y+.1,h.z)}; let what=twWalls(n,-.02)?'the town':''; if (!what) { for (const v of Object.values(VEH)) { const o=solidOBB(v); if (!o || v.name==='drone' || y+.1>o.top+.2 || y+1.9<o.bottom) continue; const a=h.x-o.cx, b=h.z-o.cz, f=o.hl-Math.abs(a*o.fx+b*o.fz), l=o.hw-Math.abs(a*o.lx+b*o.lz); if (f>.02 && l>.02) { what='the '+v.name; n.pos.x=h.x+Math.min(f,l); } } } if (what) { const q=now.stuck[k+' in '+what]||={n:0,m:0}; q.n++; const m=Math.hypot(n.pos.x-h.x,n.pos.z-h.z); if (m>q.m) Object.assign(q,{m:+m.toFixed(2),t:+now.t.toFixed(1),at:[+h.x.toFixed(1),+h.z.toFixed(1)],said:SY.line?.text||''}); } }
  };
  const crowd=now=>{
    const L=[...SY.ppl].filter(([,n])=>n.root.visible && n.root.parent).map(([k,n])=>[k,n.P,n.root]); if (DAZZA.root.visible) L.unshift(['dazza',DAZZA,DAZZA.root]); const S=L.map(([k,P,root])=>{ root.updateMatrixWorld(true); return [k,limbs(P,root.scale.x)]; });
    for (let i=0;i<S.length;i++) for (let j=i+1;j<S.length;j++) { const [a,A]=S[i], [b,B]=S[j]; if (A[0][1].distanceTo(B[0][1])>3) continue; let m=0,what=''; for (const x of A) for (const y of B) { const d=x[3]+y[3]-apart(x[1],x[2],y[1],y[2]); if (d>m) { m=d; what=x[0]+' in '+y[0]; } } if (m>.08) { const k=a+' and '+b, q=now.inside[k]||={n:0,m:0}; q.n++; if (m>q.m) Object.assign(q,{m,what,t:now.t,said:SY.line?.text||''}); } }
  };
  // Somebody's face: is it in the picture, big enough to make out, with nothing in front of it? (and how far off they are)
  const face=key=>{ const P=key==='dazza'?DAZZA:SY.ppl.get(key)?.P; if (!P) return null; for (let p=P.root;p;p=p.parent) if (!p.visible || !p.parent && p!==scene_) return {P,d:999}; const h=P.head.localToWorld(V().set(0,.1,0)), d=h.distanceTo(camera.position), q=h.clone().project(camera), tall=.29*P.root.scale.x/(2*d*Math.tan(camera.fov/114.59)); return {P,d,ok:q.z<1 && Math.abs(q.x)<1 && Math.abs(q.y)<1 && tall>.03 && !castHit(camera.position,h.clone().sub(camera.position).normalize(),d-.35)}; };
  const mouths=()=>Math.max(DAZZA.ppl?.u.uMou.value.x||0,...[...SY.ppl.values()].map(n=>n.P?.ppl?.u.uMou.value.x||0)), ride=()=>{ const C=SY.cam; return C?.kind==='car'?syState(VEH[C.a[0]]).pos.clone():V(); };
  window.reel={
    run(code) { return eval(code); }, step(s) { for (let i=Math.round(s*60);i-->0;) updateWorld(dt,dt); }, stop() { syStop(); this.step(.2); },
    // From the start of it to a moment after. Every step's a frame, as the game would have drawn it
    watch() {
      const now={t:0,inside:{},stuck:{},odd:[],shots:0,held:0,lines:[],said:[],shut:0,sips:{dazza:0,madman:0},seen:{}}, eye=V(), way=new THREE.Quaternion(), up={}, hands=new Map(), last={}; let rode=V(), row=null, hush=0, C=null, fresh=true, k=0, L=null, over=0, after=null; const odd=s=>{ if (now.odd.length<12) now.odd.push(now.t.toFixed(2)+'s '+s); };
      for (;now.t<240 && over<30;now.t+=dt) {
        updateWorld(dt,dt); const scene=SY.scene, G=SY.G; if (SY.pickN) document.querySelector('#syPick button')?.click(); if (SY.line!==L && (L=SY.line)) { now.lines.push(L.text); const f=face(L.key); if (scene) now.said.push(row={key:L.key,text:L.text,how:L.o.phone||L.o.radio||L.o.tin?'a phone':L.o.from||'',body:!!f?.P.ppl,n:0,looks:0,ok:0,open:0,since:now.t-(last[L.key]??-99),d:999}); else row=null; } if (!scene && now.shots) over++; else over=0; if (SY.line) hush=0; else if ((hush+=dt)>.5) { const o=mouths(); if (o>now.shut) { now.shut=o; now.whose=[...SY.ppl].filter(([,n])=>(n.P?.ppl?.u.uMou.value.x||0)>.04).map(([k,n])=>k+' '+(n.bub?.time>0?n.bub.bx.textContent:'')).join()+' at '+now.t.toFixed(1)+' '+(now.lines.at(-1)||''); } }
        const held=syWaits(); if (held) { now.held++; fresh=true; continue; } camera.updateMatrixWorld();
        // (it doesn't matter where anything is while it's dark)
        if (SY.black>.9) { fresh=true; C=SY.cam; hands.clear(); continue; } if (scene && SY.cam && !SY.cam.set) odd('drawn with the last shot’s camera');
        const on=ride(), cut=scene?SY.cam!==C:over===1, moved=eye.clone().add(on).sub(rode).distanceTo(camera.position), turned=way.angleTo(camera.quaternion)*deg; if (cut) { now.shots+=scene?1:0; C=SY.cam; } else if (!fresh && scene && (moved>.6 || turned>7)) odd('the camera jumps '+moved.toFixed(1)+' m and '+turned.toFixed(0)+'° in the middle of a shot ('+(C?.kind||'none')+')');
        if (over) { const e=[camera.fov,camera.quaternion.clone(),camera.position.clone()]; if (!after) after=e; else if (over===20) now.after=[Math.abs(e[0]-after[0]),after[1].angleTo(e[1])*deg,after[2].distanceTo(e[2])]; } eye.copy(camera.position); way.copy(camera.quaternion); rode=on; fresh=false;
        if (!scene) continue; if (++k%8===0) { crowd(now); stuck(now); } if (k%12===0) for (const w of ['dazza',...SY.ppl.keys()]) if (face(w)?.ok) last[w]=now.t;
        // who's talking: their face, and their mouth
        if (L && row && SY.line===L) { row.n++; if (row.body) row.open=Math.max(row.open,(L.key==='dazza'?DAZZA:SY.ppl.get(L.key).P).ppl.u.uMou.value.x); if (row.n%5===1) { const f=face(L.key); row.looks++; if (f?.ok) row.ok++; if (f) row.d=Math.min(row.d,f.d); } }
        // arms go from one thing to the next, they don't just turn up there. (Unless the picture's only just cut to them, or they've been knocked over)
        for (const [w,P,root,n] of [['dazza',DAZZA,DAZZA.root],...[...SY.ppl].map(([w,n])=>[w,n.P,n.root,n])]) { if (!root.visible || !root.parent || n && (SY_DOWN.includes(n.st) || n.sy.fight)) { hands.delete(w); continue; } root.updateMatrixWorld(true); const h=['haL','haR','head'].map(q=>root.worldToLocal(at(P[q]))), was=hands.get(w); if (was && !cut && SY.cam?.t>.05) h.forEach((p,i)=>{ const d=p.distanceTo(was[i]); if (d>.25) odd(w+'’s '+['left hand','right hand','head'][i]+' jumps '+d.toFixed(2)+' m ('+(SY.line?.text||'')+')'); }); hands.set(w,h); }
        // the soup: how many times it gets to their mouths
        if (SY.M.id==='brew' && SY.run.i===0) for (const [w,P] of [['dazza',DAZZA],['madman',SY.ppl.get('madman')?.P]]) { if (!P) continue; const d=at(P.haR).distanceTo(P.head.localToWorld(V().set(0,.077,.164))); if (d<.2 && !up[w]) { up[w]=true; now.sips[w]++; } else if (d>.32) up[w]=false; }
        // the morning after: who's got anything on, and what's across them
        if (SY.M.id==='brew' && SY.run.i===4 && k%30===0) { FX?.look?.(dt,camera); const u=P=>P.ppl.u, bare=P=>['uSh','uPa','uShoe'].every(q=>u(P)[q].value.equals(u(P).uSkin.value)), mm=SY.ppl.get('madman').P, blur=[], gnomes=[]; scene_.traverse(o=>{ if (o.isMesh && o.visible && o.geometry.type==='PlaneGeometry' && o.material.map?.isDataTexture && o.material.alphaTest===.5) blur.push(o.geometry.parameters.width*o.scale.x); if (o.isInstancedMesh && o.count===14 && o.visible) gnomes.push([...o.instanceMatrix.array].reduce((a,b)=>a+Math.abs(b),0)); }); (now.seen.morning||=[]).push({t:now.t,h:WX.hour,bare:[bare(DAZZA),bare(mm)],shirt:DAZZA.ppl.u.uSt.value.y,blur,gnomes,gut:mm.torso.children.filter(o=>o.isMesh && !o.geometry.attributes.color && !o.material.map).map(o=>o.material.color.getHexString()),cap:mm.ppl.u.uSkin.value.getHexString()}); }
        // the fire, and what goes on it
        if (SY.M.id==='night' && SY.run.i===4 && k%15===0) { const B=G.night?.blaze; if (B) (now.seen.fire||=[]).push([now.t,B.fire.alight.length+B.pools.length*6,SY.muck?.size||0,L?.text||'']); }
      }
      return JSON.stringify({...now,oops:window.__storyErr?String(window.__storyErr.stack).slice(0,400):'',ended:!SY.scene,dima:DM.n.P.head.scale.x});
    },
  }; var scene_=scene;
}

(async()=>{
  const browser=await chromium.launch(), errors=[], p=await (await browser.newContext({viewport:{width:844,height:390},isMobile:true,hasTouch:true})).newPage(), url='http://127.0.0.1:'+(process.env.PORT||3000)+'/?solo=1'; p.on('pageerror',e=>errors.push(String(e.stack||e).slice(0,500)));
  await p.addInitScript(()=>{ for (const [k,v] of [['sound','0'],['adult','1'],['gfx','"low"'],['owner','"1"'],['mpname','"Tester"'],['fun','{"met":true,"hush":{"tip":1,"board":1}}']]) localStorage.setItem('wfy.'+k,v); });
  await p.route(url,async r=>{ const q=await r.fetch(); await r.fulfill({response:q,body:(await q.text()).replace('renderer.setAnimationLoop(frame);','('+install.toString()+')();')}); });
  await p.goto(url,{waitUntil:'domcontentloaded',timeout:120000}); await p.waitForFunction(()=>window.__game?.ready && __game.VEH.bmw.doors,null,{timeout:150000});
  await p.evaluate(async()=>{ const all='GS.ready && HV.ready && CF.ready && MT.ready && MM.ready && AG.ready && DM.ready && !!M8.model && !!GOLF.place'; for (let i=0;i<900 && !reel.run(all);i++) { reel.step(1/60); await new Promise(r=>setTimeout(r,25)); } reel.step(1); }); await p.evaluate(()=>reel.run('SY.book.open=()=>true; void 0'));
  let n=0, failed=0; for (const [id,part,who] of SCENES) {
    if (only.length && !only.includes(id)) continue; const name=`${id} ${part}${who==='f'?' (as Shazza)':''}`, T0=Date.now(); try {
      const was=await p.evaluate(who=>{ reel.run(who==='f'?'lookSet({g:"f",hair:"long"},false); void 0':'lookSet({g:"m",hair:"short"},false); void 0'); return reel.run('["uSh","uPa","uShoe"].map(k=>DAZZA.ppl.u[k].value.getHexString()).join()'); },who);
      await p.evaluate(([id,part])=>{ reel.run(`syStart("${id}",${part}); void 0`); },[id,part]); let on=false; for (let i=0;i<500 && !on;i++) { on=await p.evaluate(()=>{ if (!reel.run('!!SY.run')) reel.step(.05); return reel.run('!!SY.run'); }); if (!on) await p.waitForTimeout(30); } assert.ok(on,'it starts');
      const s=JSON.parse(await p.evaluate(()=>reel.watch()));
      assert.equal(s.oops,'','no errors'); assert.ok(s.ended && s.shots>0 && s.held>=s.shots-2,'a scene, with a held frame at every cut: '+JSON.stringify([s.t,s.shots,s.held])); assert.deepEqual(s.odd,[],'the camera');
      if (s.after) assert.ok(s.after[0]<.5 && s.after[1]<4,'straight back to the game’s own view, not sliding round to it: '+s.after.map(v=>v.toFixed(1)));
      // (somebody you've only just been looking at can have their say from beside the camera. Nobody else can, unless it says how you're hearing them. Things that talk haven't got a face)
      const lost=s.said.filter(r=>r.body && !r.how && r.looks && r.ok<r.looks*.25 && !(r.since<5 && r.d<12 || r.since<9 && r.d<2.5 && r.key!=='nguyen')).map(r=>`${r.key}: ${r.text} (${r.ok} of ${r.looks}, ${r.d.toFixed(0)} m off, last seen ${r.since.toFixed(0)} s before)`); assert.deepEqual(lost,[],'you can see who’s talking');
      const dumb=s.said.filter(r=>r.body && r.n>24 && /\p{L}/u.test(r.text) && r.open<.15).map(r=>r.key+': '+r.text); assert.deepEqual(dumb,[],'with their mouth going'); assert.ok(s.shut<.05,'and everybody’s shuts afterwards: '+s.shut+' '+s.whose);
      const in_=Object.entries(s.inside).filter(([k,q])=>q.n>1 && !(id==='brew' && k==='dazza and madman' && /rides a man/.test(q.said))); assert.deepEqual(in_,[],'nobody inside anybody');      // (sat on his back, that's as it should be)
      assert.deepEqual(Object.entries(s.stuck).filter(([,q])=>q.n>2 && q.m>.06),[],'nobody stood in a car, a machine or a wall');
      if (id==='brew' && !part) { assert.ok(s.sips.dazza>=2 && s.sips.madman>=3,'they have some of the soup: '+JSON.stringify(s.sips)); assert.equal(s.dima,1,'and Dima’s head’s its own size again'); }
      if (id==='brew' && part===4) {
        const M=s.seen.morning, day=M.filter(m=>m.h>6 && m.h<9), night=M.filter(m=>m.h>18), last=night.at(-1), dressed=night[0]; assert.ok(day.length>8 && day.every(m=>m.bare[0] && m.bare[1] && m.shirt===0),'not a stitch on either of them in the morning'); assert.ok(day.every(m=>m.gut.every(c=>c!=='1f3a8a')),'gut and all');
        assert.ok(day.every(m=>m.blur.length>=2 && m.blur.length<=3 && m.blur.every(w=>w<.4)),'and a small bit of blur each: '+JSON.stringify(day[0].blur)); assert.equal(day.some(m=>m.blur.length===3),who==='f'); const g=day.slice(1,9).map(m=>m.gnomes[0].toFixed(2)); assert.ok(g[0]>0 && g.every(v=>v===g[0]),'the gnomes stay where they fell: '+g);
        assert.ok(!dressed.bare[0] && !dressed.bare[1] && !dressed.blur.length,'dressed, earlier on'); assert.ok(last.bare[0] && last.bare[1],'and by eleven they aren’t, either of them'); await p.evaluate(()=>reel.stop());
        assert.equal(await p.evaluate(()=>reel.run('["uSh","uPa","uShoe"].map(k=>DAZZA.ppl.u[k].value.getHexString()).join()')),was,'and everything’s back on when it’s over'); assert.equal(await p.evaluate(()=>reel.run('DM.n.P.head.scale.x')),1);
      }
      if (id==='night' && part===4) { const F=s.seen.fire, call=F.findIndex(f=>/dump the lot/.test(f[3])), out=F.findIndex((f,i)=>i>call && !f[1]), told=F.findIndex(f=>/It’s out!/.test(f[3])); assert.ok(call>=0 && F[call][1]>60,'plenty of fire when they ring for the plane: '+F[call]); assert.ok(out>call && out<=told,'none of it left by the time they say it’s out'); assert.ok(F[told][2]===2 && F[call][2]===0,'and they’re covered in it'); }
      n++; console.log(`ok   ${name}: ${s.shots} shots, ${s.t.toFixed(0)} s of it in ${((Date.now()-T0)/1000).toFixed(1)}`);
    } catch (e) { failed++; console.log(`FAIL ${name}: ${String(e.message).slice(0,900)}`); } await p.evaluate(()=>reel.stop());
  }
  assert.deepEqual(errors,[]); await browser.close(); assert.equal(failed,0,failed+' scenes went wrong'); console.log(`${n} scenes, right through: every cut clean, whoever’s talking there to be seen, nobody inside anybody, and the soup gets eaten.`);
})().catch(e=>{ console.error(e); process.exit(1); });
