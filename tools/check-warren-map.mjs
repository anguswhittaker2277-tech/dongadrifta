import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TOWN, route, bridges, bridgeRise, worldPoint, roadAccess, roadSurface } from '../warren-road.mjs';
import { roads, buildings, streams } from '../warren/streets.mjs';
import { footprints } from '../warren/footprints.mjs';

test('the farm link joins the mapped highway without rescaling the town',()=>{
  const last=route.at(-1);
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
  for (const [name,,kind,,path] of roads) {
    if (kind===2) continue;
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
