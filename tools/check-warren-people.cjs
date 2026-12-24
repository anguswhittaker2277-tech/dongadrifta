// Serve the checkout on port 3000. The people who live in Warren, their jobs and
// their voices, on an emulated phone and a controlled clock. No sound comes out.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');

function install() {
  window.town = {
    run(code) { return eval(code); },      // (the game's a module: this reaches inside it)
    tick(seconds) { for (let i=0;i<seconds*30;i++) advanceWorld(1/30); },
    // Where everybody is: off their feet, in a wall, away from their post?
    roll() {
      const L=NPC.list.filter(n=>n.tw), issues=[];
      for (const n of L) {
        if (n.st==='twIn') continue;
        const [x,z]=n.tw.walk ? [n.pos.x,n.pos.z] : twPostOf(n), was=n.pos.clone();
        if (Math.hypot(n.pos.x-x,n.pos.z-z)>1) issues.push(n.name+' is away from their post');
        if (Math.abs(n.pos.y-groundAt(n.pos.x,n.pos.z,n.pos.y+1,-9))>.9) issues.push(n.name+' is not on the ground');
        if (!twSits(n) && twWalls(n,.1)) issues.push(n.name+' is in a wall');
        n.pos.copy(was);
      }
      const at=(v,home,mid=0)=>{const [x,z,yaw]=twSpot(home), p=v.state.pos; return v.model.root.visible && Math.hypot(p.x-x+Math.sin(yaw)*mid,p.z-z+Math.cos(yaw)*mid)<1;};
      return {names:L.map(n=>n.name).sort(),issues,cars:[at(VEH.bomb,TWN.SEDAN_HOME),at(VEH.patrol,TWN.PATROL_HOME,1.35),at(VEH.mack,TWN.TRUCK_HOME)],truckie:TK.st};
    },
    // Watch the street for a while: nobody on the road, nobody stuck.
    street(seconds) {
      const road=[], still={}, was={}; let worst=0, shops=0;
      for (let i=0;i<seconds*30;i++) {
        advanceWorld(1/30);
        for (const n of TW.n) if (n.tw.walk) {
          if (n.st==='twIn') shops++;
          if (n.st!=='twWalk') { still[n.name]=0; was[n.name]=null; continue; }
          const p=was[n.name]; still[n.name]=p && Math.hypot(n.pos.x-p[0],n.pos.z-p[1])<.004 ? (still[n.name]||0)+1/30 : 0; was[n.name]=[n.pos.x,n.pos.z]; worst=Math.max(worst,still[n.name]);
          const [u,v]=TWN.toStreet(n.pos.x,n.pos.z); if (Math.abs(v)<9 && Math.abs(u)>13 && !TWN.onCrossing(u,v)) road.push(n.name+' '+Math.round(u)+','+Math.round(v));
        }
      }
      return {road:[...new Set(road)],worst,shops};
    },
    put(x,z,yaw=S.yaw) { S.pos.set(x,groundAt(x,z,padHeight(x,z)+2.5,padHeight(x,z))+.05,z); S.yaw=yaw; S.v=S.vx=S.vz=S.r=0; S.air=false; },
    card() { const e=document.getElementById('twRes'); if (!e?.classList.contains('show')) return null; const r={title:e.querySelector('h2').textContent,stars:e.querySelector('.stars')?.firstChild?.textContent.length??0,rows:[...e.querySelectorAll('.g span')].map(s=>s.textContent)}; e.querySelector('[data-a=x]').click(); return r; },
    pies() {
      twPies(); this.tick(.1); const order=TW.job.to.slice();
      for (let i=0;i<order.length;i++) { this.put(TW.target[0]+3,TW.target[1]+3); this.tick(1); }
      return {order,card:this.card(),best:TW.mem.best.pies};
    },
    // Already sliding when it starts, then full lock and enough gas to hold it. In normal mode it would just grip and drive off.
    burnout() {
      twJobGo({kind:'skid',ph:'go',pts:0,left:TWN.BURNOUT.time}); this.put(...twSpot([22,-1,0,-1])); this.tick(.2); const from=TW.job.ph, buttons=STB.on; STB.on=false;      // (the steering buttons would write over input.x)
      S.vx=8.3*Math.sin(S.yaw-.6); S.vz=8.3*Math.cos(S.yaw-.6); S.r=1.7;
      for (let i=0;i<270;i++) { input.gas=Math.hypot(S.vx,S.vz)<10; input.gasAmt=1; input.x=-1; advanceWorld(1/30); }
      const loose=DRIFTM; input.gas=false; input.x=0; STB.on=buttons; const points=TW.job.pts, cheering=TW.n.filter(n=>n.st==='twCheer').length; TW.job.t=TWN.BURNOUT.time; this.tick(.1);
      return {from,points,cheering,drift:[loose,DRIFTM],card:this.card()};
    },
    police() {
      TW.heat.clear(); TW.cool=0; twAsk('tw:dare'); this.tick(5.6); const out=[TW.chase?.ph,VEH.patrol.npc?.name,THF.cops.map(c=>c.st)];
      for (let i=0;i<40 && !TW.book;i++) this.tick(.5);
      const closest=Math.hypot(VEH.patrol.state.pos.x-S.pos.x,VEH.patrol.state.pos.z-S.pos.z);
      return {out,booked:TW.book && TW.book.c,closest,fines:TW.mem.fines,rows:TWN.ticket(TW.book?TW.book.c:[]).rows.length};
    },
    // They drive their lap for real while you sit there; then you turn up at each corner in turn.
    race() {
      TW.talk=twBy('Jaxon'); twChoose('race'); this.tick(7); const g=twSpot(TWN.RACE.grid); this.put(...g); this.tick(1); const ph=TW.race?.ph; this.tick(3.5);
      const hp=()=>vd('bomb').hp, hp0=hp(); let t=0; for (;t<110 && !TW.job.fin;t+=.5) this.tick(.5);
      for (let i=0;i<=TWN.RACE.gates.length && TW.job;i++) { this.put(TW.target[0],TW.target[1]); this.tick(.1); }
      return {ph,lap:t,damage:hp0-hp(),card:this.card()};
    },
    reset() { twAsk('tw:dare'); this.tick(6.5); resetAll(); return {on:TW.on,folk:NPC.list.filter(n=>n.tw).length,chase:TW.chase,race:TW.race,job:TW.job,cars:[VEH.bomb,VEH.patrol].map(v=>v.model.root.visible||!!v.npc)}; },
    ask(name) { TW.near=twFind(); twOpen(TW.near); const s=document.getElementById('twSheet'); const r=[TW.near?.name,s.querySelector('h2').textContent===name,s.querySelectorAll('[data-tw]').length>2]; twShut(); return r; }
  };
}

// Nothing of ours may sit on top of the game's own buttons and panels.
function layout() {
  const ids=['twChip','conditions','topright','minimap','speedo','machineName','stick','stL','stR','gas','brake','hbrake','talkBtn','toast'], out=[];
  const boxes=[...document.querySelectorAll(ids.map(id=>'#'+id).join(',')+', #act button')].filter(n=>getComputedStyle(n).visibility!=='hidden' && +getComputedStyle(n).opacity>.05).map(n=>({name:n.id||n.dataset.id,r:n.getBoundingClientRect()})).filter(b=>b.r.width && b.r.height);
  for (const {name,r} of boxes.filter(b=>['twChip','talkBtn'].includes(b.name))) {
    if (r.left<0||r.top<0||r.right>innerWidth+1||r.bottom>innerHeight+1) out.push(name+' offscreen');
    for (const b of boxes) if (b.name!==name && r.left<b.r.right-1 && r.right>b.r.left+1 && r.top<b.r.bottom-1 && r.bottom>b.r.top+1) out.push(name+' overlaps '+b.name);
  }
  return [boxes.some(b=>b.name==='twChip'),out];
}

const root=path.join(__dirname,'..');
const head=file=>{const b=fs.readFileSync(path.join(root,file)), n=b.readUInt32LE(0); return JSON.parse(b.subarray(4,4+n));};
(async()=>{
  // Everything anybody can say has been recorded, and the race can be won.
  const T=await import(path.join(root,'townsfolk.mjs')), voices=head('voices-town.bin'), missing=[];
  for (const who in T.LINES) for (const line of Object.values(T.LINES[who]).flat()) if (!(voices[who]?.[line]?.[2]>.3)) missing.push(who+': '+line);
  assert.deepEqual(missing,[],'run tools/voices/render_thf.mjs for the new lines');
  assert.deepEqual(head('town-sfx-v1.bin').map(c=>c[0]).sort(),['bell','bite','buzz','cheer','wail','yay','yelp']);
  const line=T.RACE.line, along=line.map((p,i)=>i?Math.hypot(p[0]-line[i-1][0],p[1]-line[i-1][1]):0).map((d=>s=>d+=s)(0));
  const gates=T.RACE.gates.map((_,i)=>{const [x,z,r]=T.gateAt(i), near=line.map((p,k)=>{const q=line[Math.min(k+1,line.length-1)],L=Math.hypot(q[0]-p[0],q[1]-p[1])||1,t=Math.max(0,Math.min(1,((x-p[0])*(q[0]-p[0])+(z-p[1])*(q[1]-p[1]))/L/L));return [Math.hypot(p[0]+(q[0]-p[0])*t-x,p[1]+(q[1]-p[1])*t-z),along[k]+L*t];}).sort((a,b)=>a[0]-b[0])[0]; assert.ok(near[0]<r-3,'gate '+i+' is off the line'); return near[1];});
  assert.deepEqual(gates,gates.slice().sort((a,b)=>a-b)); assert.ok(along[T.RACE.finish]>gates.at(-1)+15,'the finish is before the last gate');

  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader']}), errors=[];
  try {
    const viewport={width:844,height:390}, page=await browser.newPage({viewport,screen:viewport,isMobile:true,hasTouch:true});
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>localStorage.setItem('wfy.sound','0'));
    const url='http://127.0.0.1:3000/?solo=1&mp=local';
    await page.route(url,async route=>{const response=await route.fetch(); await route.fulfill({response,body:(await response.text()).replace('renderer.setAnimationLoop(frame);','('+install.toString()+')();')});});
    await page.goto(url,{waitUntil:'domcontentloaded',timeout:120000});
    await page.waitForFunction(()=>window.__game?.ready && __game.VEH.bmw.doors && __game.VEH.mack.ready!==false,undefined,{timeout:180000});
    const ev=(fn,...args)=>page.evaluate(([code,args])=>town.run('('+code+')')(...args),[String(fn),args]);
    const go=async k=>{await ev(k=>{twGoThere(k);},k); await page.waitForFunction(()=>town.run("activeName!=='foot' && Math.hypot(S.pos.x-TOWN.x,S.pos.z-TOWN.z)<400"),undefined,{timeout:9000}); await ev(()=>town.tick(2.5));};

    // Nobody's in the world till you go to town, then they're all where they live.
    assert.deepEqual(await ev(()=>{town.tick(2); return [TW.on,NPC.list.filter(n=>n.tw).length,VEH.bomb.model.root.visible,VEH.patrol.model.root.visible];}),[false,0,false,false]);
    await go('pies'); const roll=await ev(()=>town.roll());
    assert.deepEqual(roll,{names:['Brayden','Col','Const. Nguyen','Deb','Jaxon','Jodie','Merv','Ness','Robbo','Sgt Reid','Shaz','Thommo','Wayne'],issues:[],cars:[true,true,true],truckie:'away'});
    for (const [k,name] of [['pies','Shaz'],['skid','Robbo'],['race','Jaxon'],['cops','Sgt Reid']]) { await go(k); assert.deepEqual(await ev(n=>town.ask(n),name),[name,true,true]); }

    // The jobs.
    await go('pies'); const pies=await ev(()=>{const r=town.pies(); return r;}); assert.equal(pies.order.length,5); assert.equal(pies.card.title,'All delivered'); assert.equal(pies.card.stars,3);
    await ev(()=>{twPies(); town.tick(.3);});
    const says=[['PIE RUN','0/5','Sgt Reid','100% hot'],['BURNOUT','','get on the roundabout',''],['BURNOUT','12,345','★★★','0:45'],['RACE','','line up beside the bomb',''],['RACE','1:02.3','2nd','−123 m'],['COPS ON YA','123 m','1:23.4','']];
    for (const [width,height] of [[844,390],[667,375],[568,320],[390,844],[320,640],[1024,768]]) {
      await page.setViewportSize({width,height}); await ev(()=>town.tick(.2));
      for (const say of says) { const [there,issues]=await ev(`say=>{twChip(...say); return (${layout})();}`,say); assert.ok(there); errors.push(...issues.map(i=>i+' at '+width+'x'+height+': '+say.join(' '))); }
    }
    await page.setViewportSize(viewport); await ev(()=>twJobEnd());
    const skid=await ev(()=>town.burnout()); assert.equal(skid.from,'on'); assert.ok(skid.points>700,'burnout points '+skid.points); assert.deepEqual(skid.drift,[true,false]); assert.ok(skid.card);
    await go('race'); const race=await ev(()=>town.race()); assert.equal(race.ph,'count'); assert.ok(race.lap>40 && race.lap<95,'their lap '+race.lap); assert.ok(race.damage<5,'their car took '+race.damage); assert.equal(race.card.title,'Beaten by the bomb'); assert.ok(race.card.rows.includes('Their time'));
    await go('cops'); const cops=await ev(()=>town.police()); assert.deepEqual(cops.out,['go','Const. Nguyen',['cpSeat','cpSeat']]); assert.ok(cops.booked.includes('dare')); assert.ok(cops.closest>4,'they parked on you'); assert.ok(cops.fines>0);

    // The street, a reset in the middle of a chase, and home.
    await go('skid'); const street=await ev(()=>town.street(45)); assert.deepEqual(street.road,[]); assert.ok(street.worst<9.5,'somebody stood still for '+street.worst); assert.ok(street.shops>0);
    await go('cops'); assert.deepEqual(await ev(()=>{TW.cool=0; return town.reset();}),{on:false,folk:0,chase:null,race:null,job:null,cars:[false,false]});
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify({pies:pies.best,skid:Math.round(skid.points),lap:race.lap,fine:cops.fines,street:+street.worst.toFixed(1)}));
    console.log('Warren people passed: homes, talk, pie run, burnout, race, police, street, reset, voices and six touch layouts.');
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
