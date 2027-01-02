import assert from 'node:assert/strict';
import {test} from 'node:test';
import {farmTracks, roadState} from '../road-maintenance.mjs';
import {route, SEAL} from '../warren-road.mjs?v=4';

const road=()=>roadState([{tracks:4,points:[[0,0],[0,30]]}]);

test('a soaking rain cuts ruts once and a second storm undoes repairs',()=>{
  const r=road();
  assert.equal(r.bump(-2.4,3.5),0);
  assert.equal(r.grade(-1.6,3,-1.6,5),0);
  assert.equal(r.weather(.7,.1),false);
  assert.ok(r.weather(.7,.3));
  assert.equal(r.grade(-1.6,3,-1.6,5),4);
  assert.equal(r.weather(1,1),false);
  r.weather(0,0);
  assert.equal(r.area,6);
  assert.equal(r.bump(-2.4,3.5),0);
  assert.notEqual(r.bump(2.4,3.5),0);
  assert.ok(r.weather(.8,.6));
  assert.equal(r.storm,2);
  assert.equal(r.area,0);
  assert.notEqual(r.bump(-2.4,3.5),0);
});

test('one pass repairs one lane, overlapping and invalid strokes earn no area',()=>{
  const r=road();
  r.weather(1,.9);
  assert.equal(r.grade(-1.6,3,-1.6,3),0);
  assert.equal(r.grade(-1.6,3,-1.6,27),0);
  assert.equal(r.grade(9,3,9,5),0);
  assert.equal(r.grade(-1.6,3,-1.6,5),4);
  assert.equal(r.grade(-1.6,3,-1.6,5),0);
  assert.equal(r.grade(1.6,5,1.6,3),4);
  assert.equal(r.area,13);
  assert.equal(r.fixed(r.sample(.8,4.5)),true);
  assert.equal(r.fixed(r.sample(.8,5.5)),false);
  assert.equal(r.bump(9,4),0);
});

test('a late join preserves the last storm, graded lane and remaining ruts',()=>{
  const r=road(), guest=road();
  r.weather(1,.9);
  r.grade(-1.6,3,-1.6,5);
  assert.ok(guest.restore(r.snapshot()));
  assert.equal(guest.weather(.8,.8),false);
  assert.equal(guest.area,r.area);
  assert.deepEqual(guest.snapshot(),r.snapshot());
  assert.equal(guest.restore([1,true,'junk']),false);
  assert.equal(guest.restore([-1,true,r.snapshot()[2]]),false);
  assert.deepEqual(guest.snapshot(),r.snapshot());
  guest.reset();
  assert.equal(guest.storm,0);
  assert.equal(guest.area,0);
});

test('the yard and dirt link are repairable up to the seal, away from the cotton',()=>{
  const r=roadState(farmTracks([[34,5],[34,14],[166,290]],route,SEAL));
  assert.ok(r.sample(153,33)>=0);
  assert.ok(r.sample(244,640)>=0);
  assert.ok(r.sample(321,1035)>=0);
  assert.equal(r.sample(1054,1955),-1);
  assert.equal(r.sample(-148,-117),-1);
  assert.ok(r.snapshot()[2].length<1500);
});

test('outward and return passes follow the curves on the Warren dirt road',()=>{
  const link=route.filter(p=>p.z<=SEAL).map(({x,z})=>[x,z]);
  const r=roadState([{tracks:4,points:link}]);
  r.weather(.74,.45);
  const path=r.cells.filter((_,i)=>i%4===0).map(p=>p.a);
  path.push(r.cells.at(-1).b);
  for (const lane of [-1.6,1.6]) {
    let previous;
    for (const p of path) {
      const at=[p.x+lane*p.nx,p.z+lane*p.nz].map(v=>Math.round(v*100)/100);
      if (previous) r.grade(...previous,...at);
      previous=at;
    }
    path.reverse();
  }
  assert.ok(r.cells.every((_,i)=>r.fixed(i)),'no missed ruts on the bends');
});
