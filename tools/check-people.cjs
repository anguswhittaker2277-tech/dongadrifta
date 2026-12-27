// Serve the checkout on port 3000. The people: hands on the wheel, Madman's tin in his hand, bottoms on seats, feet on the floor, in and
// out of the shops by the door, and nobody popping up in front of you. And the rings on the ground: none while you're setting Dazza up,
// none where you start. And with a mate online, they see everybody the way you do. An emulated phone on a controlled clock, no sound.
// It's three parts that don't need each other: node tools/check-people.cjs [yard|town|mates], or the lot without.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');

function install() {
  const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
  window.folk = {
    run(code) { return eval(code); },      // (the game's a module: this reaches inside it)
    step() { for (const a of FA.pigs) a.chargeCD=a.ambT=99; F.hp=100; advanceWorld(1/30); },
    tick(seconds) { for (let i=0;i<seconds*30;i++) this.step(); },
    out() { if (activeName!=='foot') setActive('foot'); this.clear(); for (let i=0;i<600 && (seqBusy() || F.mode!=='walk');i++) this.step(); },
    clear() { Object.assign(input,{x:0,y:0,rx:0,ry:0,gas:false,brake:false,gasAmt:0}); },
    stand(x,z,yaw=0) { this.out(); standFarmerAt({x,y:funH(x,z),z},yaw); camYawF=yaw; camInit=false; this.tick(.3); },
    name:n=>n.name || (n.mm ? 'Madman' : n.dima ? 'Dima' : n.matt ? 'Matt' : n.angus ? 'Angus' : n.st),

    /* ---------- where bits of somebody are ---------- */
    // a part of a hand, in the world: the middle of whatever it's gripping
    hand(P,K,part) { const a=P.arm[part]; return P['ha'+K].localToWorld(V(K==='L'?a.x:-a.x,a.y,a.z)); },
    // the lowest bit of each foot (heel, ball and toes)
    feet(P) { return [P.kneeL,P.kneeR].map(knee=>[-.05,.06,.17].map(z=>knee.localToWorld(V(0,-(P.shin||.557),z))).sort((a,b)=>a.y-b.y)[0]); },
    // what's really there under a spot: the nearest thing you can see, looking down. Not people, and nothing see-through.
    under(p,up,far) {
      if (!this.solids) { const people=new Set(); for (const n of [...NPC.list,...TW.n,...THF.n,...THF.cops]) n.root.traverse(o=>people.add(o)); DAZZA.root.traverse(o=>people.add(o)); this.solids=[]; scene.traverse(o=>{ if (o.isMesh && !people.has(o) && o.material && !Array.isArray(o.material) && !(o.material.transparent && o.material.opacity<.9) && o.material.depthWrite!==false && !o.userData.light) this.solids.push(o); }); }
      const R=new THREE.Raycaster(V(p.x,p.y+up,p.z),V(0,-1,0),0,up+far); R.camera=camera; R.layers.enableAll(); let top=null;
      for (const o of this.solids) { let seen=true; for (let q=o;q;q=q.parent) if (!q.visible) { seen=false; break; } if (!seen) continue; for (const h of R.intersectObject(o,false)) if (top===null || h.point.y>top) top=h.point.y; }
      return top;
    },
    // Is it in front of you, with nothing in the way?
    seen(x,y,z,far=60) { const o=camera.position, d=V(x-o.x,y+1.2-o.y,z-o.z), l=d.length(); if (l>far) return false; const s=V(x,y+1.2,z).project(camera); if (s.z>1 || Math.abs(s.x)>1.05 || Math.abs(s.y)>1.05) return false; return !castHit(o.clone(),d.divideScalar(l),l-.5); },

    /* ---------- hands on the controls ---------- */
    // Every machine you can get into, with the wheel hard over: how far each hand is from what it's meant to be holding (cm), and how shut it is.
    driving(name) {
      const v=VEH[name], S=v.seat || SEATS[name], out=[]; this.out(); if (v.kind==='ground') { const [x,z]=vehRoom(v,140,5,1); vehFix(v,x,z,1,true); } enterVehicle(name,true); this.tick(1); if (activeName!==name) return ['could not get in'];
      const sticks=!!S.sticks, P=DAZZA; if (S.wheel) { input.x=.7; this.tick(.8); } P.root.updateWorldMatrix(true,true);
      for (const [K,s] of [['L',1],['R',-1]]) {
        const p=P.root.parent.worldToLocal(this.hand(P,K,'bar')); let d=null;
        if (S.wheel) { const [x,y,z,r,tilt]=S.wheel, c=Math.cos(tilt*Math.PI/180), n=Math.sin(tilt*Math.PI/180), dy=p.y-y, dz=p.z-z; d=Math.hypot(Math.hypot(p.x-x,dy*c+dz*n)-r,dz*c-dy*n); }
        else if (S.bars) { const g=s>0?S.bars.l:S.bars.r; d=p.distanceTo(V(...g)); }
        else if (sticks) { const q=s>0?S.sticks.l:S.sticks.r; if (q) d=p.distanceTo(V(...q)); }
        const shut=P['gr'+K]; if (d!==null) { if (d>.03) out.push(name+': '+(s>0?'left':'right')+' hand is '+(d*100).toFixed(0)+' cm off '+(S.wheel?'the wheel':S.bars?'the bars':'the stick')); if (shut.x+shut.y<.7) out.push(name+': '+(s>0?'left':'right')+' hand is open'); }
      }
      // and what they're sat on (he's stood up under the paraglider, on the ground)
      if (S.hip && name!=='para') { const b=P.body.getWorldPosition(V()), k=P.root.getWorldScale(V()).y; const at=P.root.parent.worldToLocal(b.clone()), off=Math.hypot(at.x-S.x,at.y-S.hip-(S.rise&&P.up?S.rise[0]*P.up:0),at.z-S.z); if (off>.06) out.push(name+': '+(off*100).toFixed(0)+' cm off the seat'); }
      this.clear(); this.tick(.2); this.out(); return out;
    },

    /* ---------- Madman's tin ---------- */
    // Whatever he's up to: it's in his hand, the hand's round it, or it's put away.
    tin() {
      const n=MM.n, P=n.P, bad=[], was=[n.st,n.t,n.pos.clone(),n.yaw]; let had=0;
      const look=what=>{ P.root.updateWorldMatrix(true,true); let up=n.tin.visible; for (let q=n.tin;q;q=q.parent) if (!q.visible) up=false; if (!up) return; had++; const box=new THREE.Box3().setFromObject(n.tin), d=box.getCenter(V()).distanceTo(this.hand(P,'R','grip')), shut=P.grR.x+P.grR.y; if (d>.02) bad.push(what+': his tin’s '+(d*100).toFixed(0)+' cm from his hand'); if (shut<.6) bad.push(what+': his hand’s open and the tin’s still there'); };
      for (const st of ['lean','home','toUte','dgIn','dgVer','toDoor','yank','mmPeek','chase','brawl','idle','flee','stun']) for (const sp of [0,1.4,4]) { n.st=st; n.t=.2; n.sp=sp; n.tilt=0; n.far=false; for (let i=0;i<50;i++) { NPC.t+=1/30; try { npcPose(n,1/30); } catch (e) { bad.push(st+': '+e.message); break; } } look(st+(sp?' on the move':'')); }
      [n.st,n.t]=was; n.pos.copy(was[2]); n.yaw=was[3]; n.sp=0; for (let i=0;i<600;i++) { this.step(); if (i%6===0) look('going about his day ('+n.st+')'); }
      return {bad:[...new Set(bad)],had};
    },

    /* ---------- everybody, for a while ---------- */
    // Anybody floating, sunk, standing in something, or coming and going in plain sight. You're stood at x, z with a slow look round.
    life(seconds) {
      const E=new Map(), was=new Map(), home=F.pos.clone(), add=(n,what,more='')=>{ const k=this.name(n)+' '+what, e=E.get(k)||{n:0,st:n.st,at:n.pos.toArray().map(q=>q.toFixed(1)).join(','),more}; e.n++; E.set(k,e); };
      for (let i=0;i<seconds*30;i++) {
        F.pos.x=home.x; F.pos.z=home.z; camYawF+=.01; this.step();
        for (const n of NPC.list) {
          const up=n.root.visible, seat=!!n.veh || n.root.parent!==scene, p=seat ? n.root.getWorldPosition(V()) : n.root.position, o={x:p.x,y:p.y,z:p.z,up,seat,st:n.st}, q=was.get(n); was.set(n,o); if (!q) continue;
          if (up!==q.up && this.seen(p.x,p.y,p.z)) add(n,up?'popped up':'vanished','was '+q.st);
          if (up && q.up && !seat && !q.seat) { const j=Math.hypot(p.x-q.x,p.z-q.z); if ((j>.5 || Math.abs(p.y-q.y)>.45) && this.seen(p.x,p.y,p.z)) add(n,'jumped',j.toFixed(2)+' m along and '+(p.y-q.y).toFixed(2)+' up, was '+q.st); }
        }
        if (i%15===0) for (const n of NPC.list) {
          if (!n.root.visible || n.veh || n.root.parent!==scene || n.far || (n.sp||0)>.15 || n.st==='saSit' && n.t<2 || Math.hypot(n.pos.x-F.pos.x,n.pos.z-F.pos.z)>45) continue; n.P.root.updateMatrixWorld(true);
          const gap=Math.min(...this.feet(n.P).map(f=>f.y-(n.st==='saSit' ? SA.gy+SA.fl+.48 : groundAt(f.x,f.z,f.y+.5,f.y))));      // (in the sauna they're up on the top bench with their feet on the low one)
          if (gap>.07) add(n,'has their feet off the ground',(gap*100).toFixed(0)+' cm'); if (gap<-.1) add(n,'has their feet in the ground',(-gap*100).toFixed(0)+' cm');
          const c=V(n.pos.x,n.pos.y+1.05,n.pos.z); for (const d of [V(1,0,0),V(0,0,1)]) if (castHit(c.clone().addScaledVector(d,-.16),d,.32) && castHit(c.clone().addScaledVector(d,.16),d.clone().negate(),.32)) add(n,'is standing in something');
        }
      }
      return [...E].filter(([k,e])=>e.n>1 || !/feet|standing/.test(k)).map(([k,e])=>k+(e.more?' ('+e.more+')':'')+' ×'+e.n+', '+e.st+' at '+e.at);
    },

    /* ---------- in town ---------- */
    // Everybody that's sitting down: bottom on the seat, feet on the floor.
    sat() {
      const out=[], who=[];
      for (const n of TW.n.concat(THF.n)) {
        if (!n.root.visible || !twSits(n) || !(n.st==='twPost' || n.st==='twTalk')) continue; const P=n.P, s=P.root.scale.y; for (let i=0;i<90;i++) { NPC.t+=1/30; n.far=false; npcPose(n,1/30); } P.root.updateWorldMatrix(true,true); who.push(n.name);
        const b=P.body.localToWorld(V(0,0,-.03)); b.y-=.095*s; const spots=[-.09,0,.09].map(a=>this.under({x:b.x+Math.cos(n.yaw)*a,y:b.y,z:b.z-Math.sin(n.yaw)*a},.35,1.2)).filter(q=>q!==null), seat=spots.length ? Math.max(...spots) : null; if (seat===null) out.push(n.name+' has nothing under them'); else if (Math.abs(b.y-seat)>.045) out.push(n.name+' is '+((b.y-seat)*100).toFixed(0)+' cm off the seat');
        for (const f of this.feet(P)) { const g=Math.max(this.under(f,.12,1)??-9,padHeight(f.x,f.z)); if (Math.abs(f.y-g)>.05) out.push(n.name+': a foot is '+((f.y-g)*100).toFixed(0)+' cm off the floor'); }
      }
      return {out,who};
    },
    // Town life with a few of them scared off now and then: walls are only crossed through a door that's open, and nobody comes or goes out in the open.
    doors(seconds) {
      const E=[], uses={}, was=new Map(), D=warren.doors.spots; const [px,pz]=townPoint(100,-2); this.out(); F.pos.set(px,padHeight(px,pz),pz); camInit=false; this.tick(1);      // (from far off you don't see any of them)
      for (let i=0;i<seconds*30;i++) {
        if (i%300===150) { const w=TW.n.filter(n=>n.root.visible && ['twWalk','twPost'].includes(n.st)); if (w.length) w[i/300%w.length|0].hp-=6; }
        this.step(); for (const n of TW.n) {
          const [u,v]=TWN.toStreet(n.pos.x,n.pos.z), q=was.get(n), up=n.root.visible, o={u,v,up,st:n.st}; was.set(n,o); if (!q) continue;
          if (up && q.up && Math.hypot(u-q.u,v-q.v)>.45) E.push(n.name+' jumped '+Math.hypot(u-q.u,v-q.v).toFixed(1)+' m ('+q.st+' to '+n.st+')');
          if (up!==q.up) { const P=up?o:q, r=TWN.roomAt(P.u,P.v), k=r ? (P.v-r.v)*r.side : -9; if (!r || k<1.2) E.push(n.name+(up?' popped up':' vanished')+' out in the open ('+q.st+' to '+n.st+')'); else { uses[r.name]=(uses[r.name]||0)+1; if (Math.abs(D[r.id].k)>.05) E.push(n.name+(up?' popped up':' vanished')+' behind the '+r.name+' door with it open'); } }
          if (up && q.up) for (const d of TWN.DOORS) { const a=(q.v-d.v)*d.side, b=(v-d.v)*d.side; if (a*b>=0 || Math.sign(q.v)!==d.side || Math.abs(u-d.u)>14) continue; const near=TWN.DOORS.filter(e=>e.side===d.side).sort((x,y)=>Math.abs(x.u-u)-Math.abs(y.u-u))[0]; if (near!==d || !castHit(V(...(p=>[p[0],14,p[1]])(townPoint(u,d.v+d.side*.4))),V(0,-1,0),11.5)) continue; const open=Math.abs(D[d.id].k), spare=d.w/2-Math.abs(u-d.u); if (open<.7 || spare<.15) E.push(n.name+' went through '+(spare<.15?'the wall by the ':'the shut door of the ')+d.name); }
        }
      }
      return {odd:[...new Set(E)],uses};
    },

    // Every room behind a door is inside the building it's in.
    rooms() { const down=V(0,-1,0), out=[]; for (const {d,w} of warren.doors.spots) { const side=(w || d.w)/2+.95, [px,pz]=townPoint(d.u,d.v-d.side*3); this.stand(px,pz); syncWalls(px,pz); for (const e of [-1,1]) for (const back of [.4,1.8,3.2]) { const [x,z]=townPoint(d.u+d.over+e*(side-.03),d.v+d.side*back); if (!castHit(V(x,14,z),down,11.5)) { out.push(d.name+' sticks out of its building'); break; } } } return out; },

    /* ---------- what they're wearing ---------- */
    // How far each pack is from the back it's on, up by the shoulder blades, in centimetres (less than nothing: into their shirt).
    packs() { const p=V(), out=[]; for (const n of NPC.list) { if (!n.pack?.isMesh || !n.P.ppl) continue; const P=n.P, T=P.torso, m=P.ppl.mesh, own=m.geometry.attributes, g=n.pack.geometry.attributes.position; P.root.updateMatrixWorld(true); m.skeleton.update(); let back=9, front=-9;
      for (let i=0;i<own.position.count;i++) { if (own.skinIndex.getX(i)!==1 || own.skinWeight.getX(i)<.8) continue; m.getVertexPosition(i,p); T.worldToLocal(m.localToWorld(p)); if (Math.abs(p.x)<.1 && p.y>.32 && p.y<.4) back=Math.min(back,p.z); }
      for (let i=0;i<g.count;i++) { p.fromBufferAttribute(g,i); if (Math.abs(p.x)<.16 && p.y>.32 && p.y<.4 && p.z<0) front=Math.max(front,p.z); } out.push([n.name,+((back-front)*100).toFixed(1)]); } return out; },

    /* ---------- pushing things ---------- */
    // Where the hands are on something: how far from where they should be, at its worst. at: that spot, for this hand
    grip(n,part,at) { n.P.root.updateWorldMatrix(true,true); return Math.max(...[['L',1],['R',-1]].map(([J,s])=>{ const a=n.P.arm[part]; return n.P['ha'+J].localToWorld(V(a.x*s,a.y,a.z)).distanceTo(at(s)); })); },
    // Matt wheels the rocket out by the bar on its trolley
    trolley() { const n=MT.n, R=MT.R; MT.stage=3; MT.welded=true; MT.q=null; mtStart(); let far=0, on=0; for (let i=0;i<1800 && R.s<8;i++) { this.step(); if (n.st!=='mtPush' || R.s<2) continue; on++; const y=n.yaw; far=Math.max(far,this.grip(n,'bar',s=>V(s*.22*n.s,MT_BAR[0],MT_BAR[1]).applyAxisAngle(V(0,1,0),y).add(R.tr))); } return {on,far:+(far*100).toFixed(1)}; },
    // The pair on the road with a car full of the wrong thing: hands on the boot, and the car only ever goes forwards
    shove() { syCar(activeName,1036,2566,-.4); camInit=false; const c=VEH.bomb, who=()=>['jaxon','brayden'].map(k=>SY.ppl.get(k)), go=()=>{ S.vx=S.vz=S.v=0; this.step(); }; let i=0, least=9, far=0; while (i++<600 && !who()[0]?.sy.carry) go(); const {x,z}=c.state.pos.clone(); for (i=0;i<360;i++) { go(); least=Math.min(least,c.state.v); if (i>240) for (const n of who()) { const at=n.sy.carry?.L[1]; far=Math.max(far,at ? this.grip(n,'palm',s=>V(s*.2*n.s,0,0).applyAxisAngle(V(0,1,0),n.yaw).add(at)) : 9); } } return {least:+least.toFixed(2),went:+Math.hypot(c.state.pos.x-x,c.state.pos.z-z).toFixed(1),far:+(far*100).toFixed(1)}; },

    /* ---------- on a mate's phone ---------- */
    // Hands, feet, head and hips of everybody you can see from here.
    spots() { const out={}; for (const n of NPC.list) { if (!n.root.visible || n.far || n.veh) continue; const P=n.P, at=(o,y)=>o.localToWorld(V(0,y,0)).toArray(); P.root.updateWorldMatrix(true,true); out[this.name(n)]=[at(P.haL,-.08),at(P.haR,-.08),at(P.kneeL,-.5),at(P.kneeR,-.5),at(P.head,.1),at(P.body,0)]; } return out; },
    // Somebody pops into a shop, comes out of one, or gets put somewhere else, between one update and the next: they're in the first place till they're in the second, and never seen on the way.
    between() {
      const out=[], n=NPC.list.find(n=>n.root.visible && !n.veh && MPW.buf.get(n.name)), a=[...mpwSample(MPW.buf.get(n.name),mpwRt()).a.e], at=(e,[x,z],show)=>{ e=[...e]; e[2]=x; e[4]=z; e[12]=show ? e[12]|4 : e[12]&~4; return e; }, here=[camera.position.x,camera.position.z-6], there=[here[0]+50,here[1]], gone=[-2000,-2000], one=at(a,here,true);
      for (const [what,p,q,second] of [['went in',one,at(a,gone,false),null],['came out',at(a,gone,false),one,here],['moved',one,at(a,there,true),there]]) for (const k of [.02,.2,.45,.55,.8,.98]) { mpwApplyNpc(n,p,q,k,0,.1); const R=n.root, want=k>.5 ? second : p===one ? here : null, d=want ? Math.hypot(R.position.x-want[0],R.position.z-want[1]) : 0; if (R.visible!==!!want || d>.01) out.push(what+' '+k+': '+(R.visible ? 'seen '+d.toFixed(0)+' m off' : 'not there')); }
      return out;
    },

    /* ---------- rings and arrows ---------- */
    // Rings, glows and pins that are showing, and how far off they are.
    rings(far=1e9) { const mats=new Set(Object.values(TRM)), out=[], c=DAZZA.root.getWorldPosition(V()); scene.traverse(o=>{ if (!(o.isMesh && mats.has(o.material)) && o!==SY.mark && !(TR.arrow && o===TR.arrow) && !(TW.ui.arrow && o===TW.ui.arrow)) return; for (let q=o;q;q=q.parent) if (!q.visible) return; const d=Math.round(o.getWorldPosition(V()).distanceTo(c)); if (d<far) out.push(d+' m away'); }); return out; },
    // The same view with the way there on the map and without it: not a dot different.
    road() {
      const gl=renderer.getContext(), grab=()=>{ renderer.setRenderTarget(null); renderer.render(scene,camera); renderer.render(scene,camera); const b=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4); gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,b); return b; };
      twPies(); this.tick(.5); const W=GD.way, long=W ? W.len : 0, far=TW.target ? Math.hypot(TW.target[0]-S.pos.x,TW.target[1]-S.pos.z) : 0; const mark=TW.ui.mark.visible; TW.ui.mark.visible=false; const A=grab(); GD.way=null; guideStep(0); const B=grab(); let off=0; for (let i=0;i<A.length;i+=4) if (Math.max(Math.abs(A[i]-B[i]),Math.abs(A[i+1]-B[i+1]),Math.abs(A[i+2]-B[i+2]))>3) off++;
      TW.ui.mark.visible=mark; GD.way=W; twJobEnd(); this.tick(.1); return {long:Math.round(long),far:Math.round(far),off};
    }
  };
}

const part=process.argv[2], [yard,town,mates]=['yard','town','mates'].map(p=>!part || part===p);
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader']}), errors=[], viewport={width:844,height:390}, said=[];
  // (from: the browser it's opened in, if it's not one of its own. live: it runs by itself, like the real thing)
  const open=async (query,from=null,live=false)=>{
    const page=await (from || browser).newPage(from ? undefined : {viewport,screen:viewport,isMobile:true,hasTouch:true}); page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(met=>{ (localStorage.setItem('wfy.sound','0'),localStorage.setItem('wfy.adult','1')); localStorage.setItem('wfy.gfx','low'); if (met) localStorage.setItem('wfy.fun','{"met":true,"hush":{"tip":1,"board":1}}'); },!query.includes('creator'));
    const url='http://127.0.0.1:3000/?solo=1&'+query;
    await page.route(url,async route=>{const response=await route.fetch(); await route.fulfill({response,body:(await response.text()).replace('renderer.setAnimationLoop(frame);',(live?'renderer.setAnimationLoop(frame);':'')+'('+install.toString()+')();')});});
    await page.goto(url,{waitUntil:'domcontentloaded',timeout:120000}); await page.waitForFunction(()=>window.__game?.ready && __game.VEH.bmw.doors,undefined,{timeout:180000});
    if (!live) await page.waitForFunction(()=>folk.run("folk.step(); !!GOLF.place && !!VEH.ute.model.root.userData.ready && MM.ready && MT.ready && AG.ready && DM.ready"),undefined,{timeout:60000,polling:20});
    return [page,(fn,...args)=>page.evaluate(([code,args])=>folk.run('('+code+')')(...args),[String(fn),args])];
  };
  try {
    if (yard) {
      // Somebody new: Dazza's getting dressed, and there's nothing glowing anywhere round him. Then he's in the yard, and there's still nothing where he's standing.
      const [first,on]=await open('creator=1'); const dressing=await on(()=>{ folk.tick(1); return [CRE.on,folk.rings()]; }); assert.deepEqual(dressing,[true,[]],'rings while you’re setting Dazza up');
      const started=await on(()=>{ creatorDone(); folk.tick(2); FUN.hello=false; folk.tick(3); return [CRE.on,F.mode,folk.rings(30)]; }); assert.deepEqual(started,[false,'walk',[]],'rings where you start'); await first.close();

      const [,ev]=await open('welcome=0'); await ev(()=>folk.stand(188,45,3));
      const names=await ev(()=>Object.keys(VEH).filter(n=>SEATS[n] && !VEH[n].npcOnly)), hands=[]; assert.ok(names.length>=20,'only '+names.length+' machines to try');
      for (const name of names) hands.push(...await ev(n=>folk.driving(n),name)); assert.deepEqual(hands,[],'hands and seats'); said.push(names.length+' machines');
      await ev(()=>{ resetAll(); folk.tick(1); folk.stand(178,46,2); }); const tin=await ev(()=>folk.tin()); assert.deepEqual(tin.bad,[]); assert.ok(tin.had>5,'he never had a tin at all'); said.push('the tin');
      for (const [where,x,z,secs] of [['the dongas',178,46,60],['the sheds',-18,-20,40]]) { await ev((x,z)=>folk.stand(x,z),x,z); assert.deepEqual(await ev(s=>folk.life(s),secs),[],'at '+where); } said.push('the yard for a while');
      const packs=await ev(()=>folk.packs()); assert.equal(packs.length,3); assert.ok(packs.every(([,gap])=>gap<1.5 && gap>-3),'packs off their backs, in cm: '+JSON.stringify(packs)); said.push('packs on their backs');
      await ev(()=>{ const [x,z]=mtW(4,8); folk.stand(x,z); }); const cart=await ev(()=>folk.trolley()); assert.ok(cart.on>60 && cart.far<2,'Matt’s hands on the trolley '+JSON.stringify(cart)); said.push('Matt’s trolley');
    }
    if (town) {
      const [page,ev]=await open('welcome=0'); await ev(()=>{twGoThere('pies');}); await page.waitForFunction(()=>folk.run("folk.step(); activeName!=='foot' && Math.hypot(S.pos.x-TOWN.x,S.pos.z-TOWN.z)<400 && TW.n.length>0 && !!warren.doors"),undefined,{timeout:30000,polling:30}); await ev(()=>folk.tick(2.5));
      const road=await ev(()=>folk.road()); assert.ok(road.long>40,'there was no way there on the map: '+JSON.stringify(road)); assert.equal(road.off,0,'the way there is drawn on the road');
      const sat=await ev(()=>folk.sat()); assert.deepEqual(sat.out,[]); assert.ok(sat.who.includes('Merv') && sat.who.length>=2,'only '+sat.who+' sitting down'); said.push(sat.who.join(', ')+' sat down properly');
      const doors=await ev(()=>folk.doors(100)); assert.deepEqual(doors.odd,[]); const n=Object.values(doors.uses).reduce((a,b)=>a+b,0); assert.ok(n>=4,'hardly anybody used a door: '+JSON.stringify(doors.uses)); said.push(n+' in or out by a door');
      assert.deepEqual(await ev(()=>folk.rooms()),[]);
      await ev(()=>{ SY.book.open=()=>true; syStart('cake',1); }); await page.waitForFunction(()=>folk.run("folk.step(); !!SY.run"),undefined,{timeout:40000,polling:30}); const car=await ev(()=>folk.shove()); assert.ok(car.least>=0 && car.went>4 && car.far<4,'the pair pushing their car '+JSON.stringify(car)); said.push('the pair pushing their car');
    }
    if (mates) {
      // The two of you in the main street: whoever's standing or sitting still, near or a long way off, is the same on both.
      const both=await browser.newContext({viewport:{width:480,height:300}}), wait=ms=>new Promise(r=>setTimeout(r,ms)), two=await Promise.all([1,2].map(()=>open('mp=local&welcome=0',both,true))), [[A,a],[B,b]]=two;
      await a(()=>{mpStart(true,'FOLK',true);}); await wait(500); await b(()=>{mpStart(false,'FOLK');}); await Promise.all([A,B].map(p=>p.waitForFunction(()=>folk.run("[...MP.peers.values()].some(p=>p.av)"),undefined,{timeout:30000})));
      await Promise.all(two.map(async ([p,on])=>{ await on(()=>{ setActive('foot'); const [x,z]=townPoint(100,-3); F.pos.set(x,padHeight(x,z),z); camInit=false; }); await p.waitForFunction(()=>folk.run("TW.n.length>0 && TW.n.some(n=>n.root.visible)"),undefined,{timeout:30000}); }));
      await wait(5000); const gaps={}, far=(p,q)=>Math.max(...p.map((v,i)=>Math.hypot(...v.map((x,j)=>x-q[i][j]))));
      for (let i=0;i<12;i++) { await wait(400); const one=await a(()=>folk.spots()), other=await b(()=>folk.spots()), again=await a(()=>folk.spots()); for (const k in one) if (again[k] && far(one[k],again[k])<.02) (gaps[k]||=[]).push(other[k] ? far(one[k],other[k]) : 9); }
      const off=Object.entries(gaps).filter(([,g])=>g.length>5).map(([k,g])=>[k,g.sort((p,q)=>p-q)[g.length>>1]]); assert.deepEqual(off.filter(([,g])=>g>.04).map(([k,g])=>k+' is '+(g*100).toFixed(0)+' cm out'),[],'on a mate’s phone'); assert.ok(['Merv','Robbo','Brayden'].every(k=>off.some(([n])=>n===k)),'only '+off.map(([k])=>k)); said.push(off.length+' the same on a mate’s phone'); assert.deepEqual(await b(()=>folk.between()),[],'flying about on a mate’s phone');
    }
    assert.deepEqual(errors,[]);
    console.log('People passed: '+said.join(', ')+'.');
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
