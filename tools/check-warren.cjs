// Serve the checkout on port 3000. Exercise the real car, collision tiles,
// bridge ramps and map, using a controlled clock as in check-cars.cjs.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');

function install() {
  window.warrenTest = async () => {
    const {route,bridges,townPoint,servoPoint,SERVO,lines,LANE,APRON} = await import('./warren-road.mjs');
    for (let i=0;i<6;i++) advanceWorld(1/30);
    const start=camera.position.clone();
    for(const [z,h,far] of [[TOWN.z,3,1000],[TOWN.z,80,3400],[0,3,3400]]) {
      camera.position.set(TOWN.x,h,z); updateFogForHeight();
      if (camera.far!==far || camera.far<=scene.fog.far) throw Error('Wrong view distance');
    }
    camera.position.copy(start); updateFogForHeight();
    // Nothing solid may stand where a car drives. Look at the middle of each
    // lane, every metre, for blocks between the bumper and the roof.
    const spots=new Map(), blocked=[], allowed=[[-2810,680,50],[66,52,10]]; // a track that runs into the cotton gin, and a lane that ends at a loading dock
    for (const {name,kind,points,half} of lines) if (kind!==2) for (let i=1;i<points.length;i++) {
      const [a,b]=points[i-1], dx=points[i][0]-a,dz=points[i][1]-b, long=Math.hypot(dx,dz), n=Math.ceil(long);
      for (let k=0;k<n;k++) for (const side of [-1,1]) {
        const off=side*Math.min(LANE,half[i-1]+(half[i]-half[i-1])*k/n)/2, x=a+dx*k/n+off*dz/long, z=b+dz*k/n-off*dx/long;
        if (Math.hypot(x,z)<APRON+1 || allowed.some(([u,v,r])=>Math.hypot(.6*x+.8*z-u,-.8*x+.6*z-v)<r)) continue;
        const key=Math.floor(x/8)*4096+Math.floor(z/8);
        if (!spots.has(key)) spots.set(key,[]);
        spots.get(key).push([name,x+TOWN.x,z+TOWN.z]);
      }
    }
    const p=new THREE.Vector3(), inside=new Set();
    for (const part of townCells.flatMap(g=>g.parts)) {
      p.setFromMatrixPosition(part.m); const x=p.x-TOWN.x,z=p.z-TOWN.z, r=Math.hypot(part.h[0],part.h[2])+1;
      for (let i=Math.floor((x-r)/8);i<=Math.floor((x+r)/8);i++) for (let j=Math.floor((z-r)/8);j<=Math.floor((z+r)/8);j++) for (const [name,a,b] of spots.get(i*4096+j)||[]) {
        p.set(a,groundAt(a,b,6,0)+1.1,b).applyMatrix4(part.inv);
        if (inside.has(part) || Math.abs(p.x)>part.h[0]+.95 || Math.abs(p.y)>part.h[1]+.7 || Math.abs(p.z)>part.h[2]+.95) continue;
        inside.add(part); blocked.push([name||'lane',Math.round(.6*(a-TOWN.x)+.8*(b-TOWN.z)),Math.round(-.8*(a-TOWN.x)+.6*(b-TOWN.z))].join(' '));
      }
    }
    setActive('ute');
    // Use the analogue steering option. Button steering writes its own
    // value over the analogue stick on touchscreens.
    STB.on=false;
    const bridge=bridges.find(b=>b.name==='Burton Street');
    const {roads}=await import('./warren/streets.mjs');
    quietMode = true;
    function place(x,z,yaw,speed) {
      S.pos.set(x,groundAt(x,z,6,0),z);
      S.yaw=yaw; S.v=speed; S.vx=speed*Math.sin(yaw); S.vz=speed*Math.cos(yaw);
      for (const k of ['r','steer','pitch','roll','bodyRoll','bodyPitch','rollV','bpV','sus','susV','gVel','vy','pitchV','shake']) S[k]=0;
      S.air=false; S.car=null;
    }
    const at = (u,v) => townPoint(u,v);
    const dist = p => Math.hypot(p.x-S.pos.x,p.z-S.pos.z);
    function run(path,slow=false) {
      let frame=0, i=0, rise=0, drop=0, high=0, air=0;
      for (; frame<19500; frame++) {
        while (i+1<path.length && dist(path[i+1])<dist(path[i])) i++;
        if (i===path.length-1 || dist(path[i])>16) break;
        const target = path.find((p,k)=>k>i && dist(p)>Math.max(7,S.v*.75)) || path.at(-1);
        const delta = Math.atan2(target.x-S.pos.x,target.z-S.pos.z)-S.yaw;
        const turn = Math.atan2(Math.sin(delta),Math.cos(delta));
        input.x = -Math.sign(turn)*Math.min(1,Math.abs(turn*2.1)**(2/3));
        const speed = slow ? 5 : S.pos.z > TOWN.z-350 && S.pos.z < TOWN.z-210 ? 6 : S.pos.z > TOWN.z-800 ? 11 : 19;
        input.gasAmt = Math.min(.75,Math.max(0,(speed-S.v)*.25));
        input.gas = input.gasAmt>0;
        input.brake = S.v>speed+2;
        const y=S.pos.y;
        step(1/30);
        rise=Math.max(rise,S.pos.y-y); drop=Math.max(drop,y-S.pos.y); high=Math.max(high,S.pos.y);
        if (S.air) air++;
      }
      return {frame,i,last:path.length-1,rise,drop,high,air,pos:S.pos.toArray(),yaw:S.yaw,speed:S.v};
    }
    place(192,401,.03,8);
    // Follow the mapped highway through Coonamble Road onto Burton St.
    const path=route.slice();
    let point=[1634.6,-2620];
    for (let i=0;i<45 && point[1]<-29;i++) {
      const next=roads.find(([name,,,,points])=>['Oxley Highway','Coonamble Road','Burton Street'].includes(name) &&
        point[0]===points[0][0] && point[1]===points[0][1] && (points.at(-1)[1]>point[1] || points.at(-1)[0]<point[0]));
      if (!next) throw Error('Disconnected at '+point);
      for(const [x,z] of next[4].slice(1)) {
        const dx=x-point[0],dz=z-point[1],n=Math.ceil(Math.hypot(dx,dz)/6);
        if(z>-28) break;
        for(let k=1;k<=n;k++) path.push({x:TOWN.x+point[0]+dx*k/n,z:TOWN.z+point[1]+dz*k/n,yaw:Math.atan2(dx,dz)});
        point=[x,z];
      }
    }
    const lane = d => path.map(p=>({x:p.x+d*Math.cos(p.yaw),z:p.z-d*Math.sin(p.yaw)}));
    const street = (u,v) => {const [x,z]=at(u,v);return {x,z}};
    const toTown = run([{x:192,z:401},{x:193,z:408},...lane(1.7)]);
    chatOpen(true);
    drawMinimap(CHAT.map,7800);
    drawMinimap(CHAT.map,350);
    chatOpen(false);
    // Dubbo St to Hale St, Thornton Ave, Readford St and back via Dubbo.
    const waypoints=[[3,-40],[4,-23],[7,-13],[13,-7],[24,-3],[213,-2],[228,0],
      [235,7],[236,88],[233,97],[225,102],[-219,100],[-228,97],[-232,89],[-232,11],
      [-228,4],[-218,1],[-25,1],[-14,-3],[-9,-8],[-4,-19],[-2,-45]];
    const loop=[];
    for(let i=1;i<waypoints.length;i++){
      const [u,v]=waypoints[i-1], [x,z]=waypoints[i];
      const steps=Math.ceil(Math.hypot(x-u,z-v)/2);
      for(let k=1;k<=steps;k++) loop.push(street(u+(x-u)*k/steps,v+(z-v)*k/steps));
    }
    setActive('bmw');
    place(...at(3,-40),TOWN.yaw,5);
    const lap=run(loop,true);
    const toFarm = run(lane(-1.7).reverse());
    const hit = (u,v,y,a,b) => {
      const [x,z]=at(u,v), [xx,zz]=at(a,b);
      return structRay(new THREE.Vector3(x,y,z), new THREE.Vector3(xx-x,0,zz-z).normalize(),20)?.distance;
    };
    const collisions = [structRay(new THREE.Vector3(bridge.x,2.14,bridge.z),
      new THREE.Vector3(bridge.dz,0,-bridge.dx),10)?.distance,hit(0,-37,1,20,-37),hit(0,-12,.66,0,0)];
    // A full-width BMW passes between the pump islands. Check the same
    // collision boxes via a ray, a real impact, a replica update and reset.
    const laneAt=(x,z)=>{const [u,v]=servoPoint(x,z); return {x:u,z:v};};
    const apron=Array.from({length:34},(_,i)=>laneAt(-12,i-20));
    place(apron[0].x,apron[0].z,SERVO.yaw,5);
    const through=run(apron,true);
    const pump=()=>{
      const [x,z]=servoPoint(-20,-6.55);
      return wpnTrace(new THREE.Vector3(x,1.45,z),new THREE.Vector3(Math.cos(SERVO.yaw),0,-Math.sin(SERVO.yaw)),10);
    };
    if (!pump().part?.servo || warren.servo.ruined) throw Error('Missing or obstructed pumps');
    const tap=pump();
    structImpact(tap.part,tap.point,new THREE.Vector3(1,0,0),2,2380);
    if (warren.servo.ruined || !tap.part.alive) throw Error('Minor bump set off the servo');
    input.gas=input.brake=false; input.gasAmt=input.x=0;
    place(...servoPoint(-15.8,-20),SERVO.yaw,17);
    for(let i=0;i<38 && !warren.servo.ruined;i++) advanceWorld(1/30);
    if (activeName!=='foot' || !(F.dead>0)) throw Error('Still at the wheel after the blast');
    const snapshot=yardStructures();
    if (!snapshot.servo || pump().part?.servo || !WPN.booms.length) throw Error('No impact blast');
    wpnReset();
    if (!pump().part?.servo) throw Error('Reset lost pump');
    yardSetStructures(snapshot);
    if (!warren.servo.ruined || pump().part?.servo || WPN.booms.length) throw Error('Late join replayed blast');
    wpnReset();
    const target=pump();
    wpnApplyHit(target,new THREE.Vector3(1,0,0),35,{});
    const count=WPN.booms.length;
    wpnNet({k:'boom',servo:true});
    if (!warren.servo.ruined || !count || WPN.booms.length!==count) throw Error('Blast was not idempotent');
    wpnReset();
    wpnBoom(new THREE.Vector3(servoX,1.5,servoZ),5,.65);
    if (!warren.servo.ruined || WPN.fires.length!==2) throw Error('No chain reaction');
    // Tilly's ball comes back off a wall in town.
    tlInit();
    const [bx,bz]=at(60,14), from=new THREE.Vector3(bx,padHeight(bx,bz)+1.2,bz), ball=TL.ball;
    const wall=[0,1,2,3,4,5,6,7].map(k=>new THREE.Vector3(Math.sin(k*Math.PI/4),0,Math.cos(k*Math.PI/4))).map(way=>({way,hit:castHit(from,way,14)})).find(w=>w.hit?.struct && w.hit.distance>1.5);
    Object.assign(ball,{st:'fly',t:0,delay:0,far:0}); ball.pos.copy(from); ball.from.copy(from); ball.vel.copy(wall.way).multiplyScalar(14).setY(3);
    for(let i=0;i<60 && ball.vel.dot(wall.hit.face.normal)<=0;i++) tlBallStep(1/60);
    if (!(ball.vel.dot(wall.hit.face.normal)>1)) throw Error('The ball went through the wall');
    ball.st='hand';
    // Everybody's down for a few seconds after that. Then it's back to the farm, and the world's still turning.
    for(let i=0;i<200 && F.dead>0;i++) advanceWorld(1/30);
    if (F.dead>0 || F.mode!=='walk' || F.hp!==100 || activeName!=='foot') throw Error('Never got back up: '+[F.dead,F.mode,F.hp,activeName]);
    return {toTown,toFarm,lap,through,collisions,blocked,touch:STB_TOUCH};
  };
}

(async()=>{
  const mobile=process.argv.includes('--mobile');
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader']});
  try {
    const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:mobile,isMobile:mobile});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>(localStorage.setItem('wfy.sound','0'),localStorage.setItem('wfy.adult','1')));
    const url='http://127.0.0.1:3000/?mp=local&solo=1';
    await page.route(url,async route=>{
      const response=await route.fetch();
      await route.fulfill({response,body:(await response.text()).replace('renderer.setAnimationLoop(frame);',`(${install})();`)});
    });
    await page.goto(url,{waitUntil:'domcontentloaded',timeout:120000});
    await page.waitForFunction(()=>window.__game?.ready && __game.VEH.ute.doors && __game.VEH.bmw.doors,null,{timeout:150000});
    const result=await page.evaluate(()=>warrenTest());
    console.log(JSON.stringify(result));
    for (const trip of [result.toTown,result.toFarm]) {
      assert.equal(trip.i,trip.last);
      assert.ok(trip.high>1.48 && trip.high<1.67);
      assert.ok(trip.rise<.15 && trip.drop<.15);
    }
    assert.deepEqual(result.blocked,[]);
    assert.equal(result.touch,mobile);
    assert.equal(result.lap.i,result.lap.last);
    assert.equal(result.through.i,result.through.last);
    assert.ok(result.collisions.every(d=>d>4 && d<18));
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
})();
