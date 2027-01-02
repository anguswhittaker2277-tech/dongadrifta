import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createWater,across} from '../water-control.mjs?v=1';
import {irrigationAt,channels,channelPoint} from '../irrigation.mjs?v=1';

const advance=(w,n)=>{for(let t=0;t<n*10;t++)w.step(.1);};
test('priming a siphon on a dry bank waits for the field gate and supply',()=>{
  const w=createWater(),r=w.runFor(6);
  w.apply(['rows',6,31,1,1]);
  advance(w,30);
  assert.equal(r.wet[31],0);
  assert.ok(!r.running);
  w.apply(['supply',0,0]);w.apply(['gate',r.key,2]);
  advance(w,30);assert.equal(r.level,0);
  w.apply(['supply',0,1]);
  advance(w,6);
  assert.ok(r.running && r.wet[31]>0 && r.wet[31]<1);
  assert.equal(r.wet[30],0);
  assert.equal(r.wet[32],0);
  advance(w,20);
  assert.equal(r.through,1);assert.ok(r.tail>0);
  const drain=channels.find(c=>c.id===6&&c.kind==='tail');
  const at=c=>irrigationAt(...channelPoint(c,80),'water',w);
  assert.ok(at(drain)>0 && at(r.c)>0);
  w.apply(['rows',6,31,1,0]);advance(w,5);
  assert.equal(at(drain),0);
  assert.ok(r.wet[31]>0 && !r.running);
  w.apply(['gate',r.key,0]);advance(w,100);
  assert.ok(!at(r.c) && !r.wet[31]);
});
test('the two supplies and separate western runs can be routed independently',()=>{
  const w=createWater(),a=w.runFor(4),b=w.runFor(6),n=w.runFor(12);
  w.apply(['gate',a.key,1]);w.apply(['gate',b.key,2]);w.apply(['gate',n.key,2]);
  advance(w,6);
  assert.equal(b.rate,1);assert.equal(n.rate,1);
  assert.ok(a.level>0 && a.level<b.level);
  const [east,west]=w.byField[4];
  w.apply(['gate',west.key,2]);advance(w,7);
  assert.ok(west.level>0 && !east.level);
  assert.ok(a.rate<b.rate && b.rate<1);
  w.apply(['supply',0,0]);advance(w,7);
  assert.equal(b.level,0);assert.equal(n.level,1);
  w.apply(['supply',1,0]);advance(w,6);
  assert.equal(n.level,0);
});
test('every pipe is individually reachable and aligned to its own bed',()=>{
  const w=createWater();
  for(const r of w.runs){
    assert.equal(w.nearby(...r.gateAt).r,r);
    r.rows.forEach(([x,z],i)=>{
      const hit=w.nearby(x,z-1.5);
      assert.equal(hit.r.id,r.id);
      assert.equal(hit.row,i);
      assert.ok(Math.abs(across(x,z)-r.first-i)<.001);
      assert.ok(Number.isFinite(r.ends[i]) && r.ends[i]<z-10);
    });
  }
  assert.equal(w.nearby(0,0),null);
});
test('partial sets, uneven last sets and whole-field shutoff survive a late join',()=>{
  const w=createWater(),guest=createWater();
  for(const r of w.runs.filter(r=>r.rows.length)){
    const n=r.rows.length;
    w.apply(['gate',r.key,2]);
    w.apply(['rows',r.id,0,n,1]);w.apply(['rows',r.id,11,12,0]);
    w.apply(['rows',r.id,n-1,1,0]);w.apply(['rows',r.id,n-1,1,0]);
    assert.equal(r.count,n-13);
  }
  advance(w,9);
  const snapshot=w.snapshot();
  assert.ok(JSON.stringify(snapshot).length<3000);
  assert.ok(guest.restore(snapshot));
  assert.deepEqual(guest.snapshot(),snapshot);
  const r=guest.runFor(8);
  assert.ok(r.running&&r.wet[0]>0);
  guest.apply(['rows',8,0,r.rows.length,0]);
  assert.equal(r.count,0);assert.ok(!r.running);
});
test('invalid commands and corrupt saves never partly overwrite a run',()=>{
  const w=createWater();
  w.apply(['rows',4,0,5,1]);
  const before=w.snapshot();
  for(const op of [null,['gate',1,4],['gate',1.5,1],['rows',0,0,1,1],['rows',6,-2,3,1],
    ['rows',4,0,0,1],['rows',4,0,99999,1],['rows',8,0,5,2],['rows',2,0,5,1],['supply',2,1]]){
    assert.equal(w.apply(op),false);
  }
  const bad=w.snapshot();bad[1]=0;bad.at(-1)[3]='junk';
  assert.equal(w.restore(bad),false);assert.deepEqual(w.snapshot(),before);
});

test('hand priming requires a wet, supplied ditch at set-down and only starts the selected pipe once',()=>{
  const w=createWater(),r=w.runFor(6);
  const open=()=>w.apply(['prime',6,100]);
  assert.equal(open(),false);
  w.apply(['gate',r.key,2]);
  assert.equal(open(),false);
  advance(w,2);
  w.apply(['supply',0,0]);
  assert.ok(r.level>.14 && !open());
  w.apply(['supply',0,1]);
  w.apply(['gate',r.key,0]);
  assert.equal(open(),false);
  w.apply(['gate',r.key,2]);
  for(const row of [-1,.5,r.rows.length,null,'0'])assert.equal(w.apply(['prime',6,row]),false);
  assert.ok(open() && r.running);
  assert.equal(open(),false);
  advance(w,1);
  assert.equal(r.count,1);
  assert.ok(r.wet[100]>0 && !r.wet[99] && !r.wet[101]);
});
