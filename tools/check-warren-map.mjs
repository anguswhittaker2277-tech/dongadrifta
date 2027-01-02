import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TOWN, route, bridges, bridgeRise, worldPoint, roadAccess, roadSurface,
  sections, covered, LANE, ANGLED, PARALLEL, BAY_ANGLE, servoPoint, streetLabels } from '../warren-road.mjs?v=4';
import { roads, buildings, streams } from '../warren/streets.mjs';
import { footprints } from '../warren/footprints.mjs';

test('the farm link joins the mapped highway without rescaling the town',()=>{
  const last=route.at(-1);
  assert.ok(last.distance>2300 && last.distance<2400);
  assert.deepEqual([last.x,last.z],worldPoint([1634.6,-2620]));
  for (const {x,z} of route) {
    assert.ok(roadAccess(x,z));
    assert.ok(roadSurface(x,z));
  }
  const burton=bridges.find(b=>b.name==='Burton Street');
  assert.ok(Math.abs(burton.len-59.36)<.1);
  assert.ok(Math.abs(Math.hypot(burton.x-TOWN.x,burton.z-TOWN.z)-353.2)<.5);
  assert.equal(roadSurface(TOWN.x,TOWN.z),'grass');
  assert.equal(roadSurface(TOWN.x+11,TOWN.z),'tarmac');
  assert.equal(roadAccess(0,0),false);
});

test('all mapped motor roads have playable centre lines, including river crossings',()=>{
  const names=new Set();
  let length=0;
  // Two service lanes run under the shops, so nobody can drive on them.
  assert.equal(roads.filter(([,,,,path])=>covered(path)).length,2);
  for (const [name,,kind,,path] of roads) {
    if (kind===2 || covered(path)) continue;
    if (name) names.add(name);
    for (let i=1;i<path.length;i++) {
      const [x,z]=worldPoint(path[i-1]),[u,v]=worldPoint(path[i]);
      const dist=Math.hypot(x-u,z-v), n=Math.ceil(dist/2);
      length+=dist;
      for (let k=0;k<=n;k++) {
        const a=x+(u-x)*k/n,b=z+(v-z)*k/n;
        assert.ok(roadAccess(a,b) && roadSurface(a,b),name);
      }
    }
  }
  assert.ok(length>68000 && names.size>=65);
  assert.ok(buildings.length+footprints.length>=1262);
});

test('the Macquarie blocks off-road shortcuts and bridge grades are continuous',()=>{
  const bend=streams.find(([w,p])=>w===34 && p.length>100)[1][60];
  assert.equal(roadAccess(...worldPoint(bend)),false);
  for (const b of bridges) {
    assert.equal(bridgeRise(b.x,b.z),1.35);
    let y=0;
    for (let d=-100;d<=100;d++) {
      const next=bridgeRise(b.x+d*b.dx,b.z+d*b.dz);
      assert.ok(Math.abs(next-y)<.05);
      y=next;
    }
  }
});

test('parking and moving lanes use the same dimensions as the tyre surface',()=>{
  assert.equal(LANE,3.35);
  const bmwHalfWidth=1.08;
  assert.ok(LANE/2-bmwHalfWidth>.5);
  assert.ok(PARALLEL-LANE>2.16);
  assert.ok(ANGLED-LANE>Math.sin(BAY_ANGLE)*5.04+Math.cos(BAY_ANGLE)*1.88);
  // Measure on a long, even stretch with no side street beside it.
  const gap=(x,z,[a,b],[c,d])=>{ const t=Math.max(0,Math.min(1,((x-a)*(c-a)+(z-b)*(d-b))/((c-a)**2+(d-b)**2))); return Math.hypot(x-a-t*(c-a),z-b-t*(d-b)); };
  const alone=(x,z,w,own)=>sections.every(([,h,kind,,p,end])=>kind===2 || p===own || p.slice(1).every((q,i)=>gap(x,z,p[i],q)>Math.max(h,end)+w+1));
  for (const w of [ANGLED,PARALLEL,4.3]) {
    const spans=sections.filter(([,h,kind,,,end])=>kind!==2 && h===w && end===w).flatMap(([,,,,p])=>p.slice(1).map((b,i)=>[p[i],b,p]));
    const [a,b,k]=spans.filter(([a,b])=>Math.hypot(b[0]-a[0],b[1]-a[1])>60)
      .flatMap(([a,b,own])=>[.5,.4,.3,.6,.7].map(k=>[a,b,k,own]))
      .find(([a,b,k,own])=>alone(a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,w,own));
    const yaw=Math.atan2(b[0]-a[0],b[1]-a[1]);
    const at=d=>roadSurface(TOWN.x+a[0]+(b[0]-a[0])*k+d*Math.cos(yaw),TOWN.z+a[1]+(b[1]-a[1])*k-d*Math.sin(yaw));
    for (const side of [-1,1]) {
      assert.equal(at(side*(w-.05)),'tarmac');
      assert.ok(!at(side*(w+.05)));
    }
  }
});

test("both driveways connect to Uncle Clarrie's and the map gives it priority",()=>{
  for (const z of [-22,12]) for (let x=-34;x<=-2;x+=.5) {
    assert.equal(roadSurface(...servoPoint(x,z)),'tarmac');
  }
  assert.ok(!roadSurface(...servoPoint(-26,-4)));
  const [x,z]=servoPoint(-33,-20), labels=[];
  const ctx={save(){},restore(){},canvas:{width:420,height:420},measureText:()=>({width:80}),
    strokeText(){},fillText:s=>labels.push(s)};
  streetLabels(ctx,{x,z},240,1,(u,v)=>[210+u-x,210+v-z]);
  assert.equal(labels[0],"Uncle Clarrie's");
  const shop=buildings.find(([,p])=>p[0][0]===419.8 && p[0][1]===-384.2)[1];
  for (const [i,d] of [[0,-12.7],[3,12.7]]) {
    const [u,v]=servoPoint(0,d);
    const [a,b]=worldPoint(shop[i]);
    assert.ok(Math.hypot(a-u,b-v)<.05);
  }
});
