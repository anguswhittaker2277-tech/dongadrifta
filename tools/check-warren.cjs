// Serve the checkout on port 3000. Exercise the real car, collision tiles,
// bridge ramps and map, using a controlled clock as in check-cars.cjs.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');

function install() {
  window.warrenTest = async () => {
    const {route,bridges,townPoint} = await import('./warren-road.mjs');
    for (let i=0;i<6;i++) advanceWorld(1/30);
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
        const speed = slow ? 5 : S.pos.z > 5700 && S.pos.z < 5840 ? 6 : S.pos.z > 5250 ? 11 : 19;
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
    place(...at(3,-40),TOWN.yaw,5);
    const lap=run(loop,true);
    const toFarm = run(lane(-1.7).reverse());
    const hit = (u,v,y,a,b) => {
      const [x,z]=at(u,v), [xx,zz]=at(a,b);
      return structRay(new THREE.Vector3(x,y,z), new THREE.Vector3(xx-x,0,zz-z).normalize(),20)?.distance;
    };
    const collisions = [structRay(new THREE.Vector3(bridge.x,2.14,bridge.z),
      new THREE.Vector3(bridge.dz,0,-bridge.dx),10)?.distance,hit(0,-37,1,20,-37),hit(0,-12,.66,0,0)];
    return {toTown,toFarm,lap,collisions,touch:STB_TOUCH};
  };
}

(async()=>{
  const mobile=process.argv.includes('--mobile');
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader']});
  try {
    const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:mobile,isMobile:mobile});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>localStorage.setItem('wfy.sound','0'));
    const url='http://127.0.0.1:3000/?mp=local&solo=1';
    await page.route(url,async route=>{
      const response=await route.fetch();
      await route.fulfill({response,body:(await response.text()).replace('renderer.setAnimationLoop(frame);',`(${install})();`)});
    });
    await page.goto(url,{waitUntil:'domcontentloaded',timeout:120000});
    await page.waitForFunction(()=>window.__game?.ready && __game.VEH.ute.doors,null,{timeout:150000});
    const result=await page.evaluate(()=>warrenTest());
    console.log(JSON.stringify(result));
    for (const trip of [result.toTown,result.toFarm]) {
      assert.equal(trip.i,trip.last);
      assert.ok(trip.high>1.48 && trip.high<1.67);
      assert.ok(trip.rise<.15 && trip.drop<.15);
    }
    assert.equal(result.touch,mobile);
    assert.equal(result.lap.i,result.lap.last);
    assert.ok(result.collisions.every(d=>d>4 && d<18));
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
})();
