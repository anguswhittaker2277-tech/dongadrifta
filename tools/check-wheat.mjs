import {packBits} from '../field-state.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {harvestState,wheat,spout,combineHome,binHome,capacity,finchCapacity,centre,overBin,overStore,outlet,finchSpout,motherHome,motherCapacity,motherSpout,receival,overMother} from '../wheat.mjs?v=4';

function machine() {
  const cells=new Set(), piles=[];
  const h=harvestState((k,cut)=>cut?cells.add(k):cells.delete(k),(p,n)=>piles.push([p,n]));
  const bin={yaw:binHome.yaw,hitch:{x:binHome.hitch[0],z:binHome.hitch[1]}};
  const st={pos:{...combineHome},yaw:combineHome.yaw,v:2.75};
  function run(seconds,driver=true,tow=true,host=true) {
    for(let i=0;i<Math.round(seconds*30);i++)h.tick(1/30,st,bin,driver,tow,host);
  }
  return {...h,run,bin,st,cells,piles};
}

test('VARIO cuts one 6.2 m pass at a time, leaving standing wheat either side',()=>{
  const {st,run,cells,state:s,toggle,reset}=machine();
  st.pos.z=456;run(2);assert.equal(cells.size,0);
  toggle('on');run(2);assert.equal(cells.size,0);
  st.v=-2;toggle('down');run(2);assert.equal(cells.size,0);
  st.v=2;st.air=true;run(1);assert.equal(cells.size,0);
  st.air=false;run(1);
  assert.equal(cells.size,3);
  for(const k of cells)assert.ok(Math.abs(wheat.x(k)-st.pos.x)<3.11);
  const lane=i=>{
    st.pos.x=combineHome.x-i*6;
    for(st.pos.z=490;st.pos.z>415;st.pos.z-=.4)run(1/30);
  };
  lane(0);
  const first=cells.size;
  const expected=new Set();
  for(let k=0;k<wheat.count;k++){
    if(Math.abs(wheat.x(k)-combineHome.x)<3.1 && wheat.z(k)>=490-187*.4-6.71-.71 &&
        wheat.z(k)<=490-6.71+.71)expected.add(k);
  }
  assert.deepEqual(cells,expected);
  lane(0);assert.equal(cells.size,first);
  for(let i=1;i<26;i++)lane(i);
  assert.equal(cells.size,Math.floor(capacity/3));
  assert.equal(s.litres,cells.size*3);
  assert.equal(s.left,wheat.count-cells.size);
  toggle('next');assert.equal(s.crop,1);
  Object.assign(st.pos,combineHome);
  toggle('extended');toggle('feeding');run(100);
  assert.equal(s.bin,cells.size*3);assert.equal(s.litres,0);
  toggle('next');assert.equal(s.crop,1,'standing rows remain after a full tank');
  const full=machine().snapshot();
  const allCut=new Uint8Array(Math.ceil(wheat.count/8)).fill(255);
  full[0]=packBits(allCut);
  const m=machine();
  assert.ok(m.restore(full));
  assert.equal(m.state.left,0);
  m.toggle('next');
  assert.equal(m.state.crop,2);
  assert.equal(m.cells.size,0);
  assert.equal(m.state.left,wheat.count);
  reset();assert.equal(s.bin+s.stored+s.lost,0);
});

test('Lining up, both outlets, full-bin overflow, stopping, and conservation of grain',()=>{
  const {st,bin,toggle,run,state:s,piles}=machine();
  assert.equal(capacity,8000);assert.equal(finchCapacity*.00076,38);
  assert.ok(overBin(outlet(st.pos,st.yaw,spout),bin));
  assert.ok(overStore(outlet(bin.hitch,bin.yaw,finchSpout)));
  const x=bin.hitch.x,z=bin.hitch.z;
  assert.equal(overBin({x:x+1.8,z:z+centre},bin),false);
  assert.ok(overBin({x:x-centre,z},{hitch:bin.hitch,yaw:Math.PI/2}));
  s.litres=3000;
  toggle('feeding');assert.equal(s.feeding,false);
  toggle('extended');toggle('feeding');run(5);
  assert.equal(s.litres,3000);
  run(2);assert.ok(s.bin>0);assert.equal(piles.length,0);
  st.pos.x+=2;run(1);assert.equal(s.flow,2);assert.equal(s.lost,90);
  run(1,false);assert.equal(s.feeding,false);
  st.pos.x-=2;s.bin=finchCapacity-5;toggle('feeding');run(1);
  assert.equal(s.bin,finchCapacity);assert.equal(s.lost,175);
  toggle('extended');assert.equal(s.feeding,false);
  toggle('binExtended');toggle('binFeeding');run(4);
  assert.ok(s.stored>0);
  bin.hitch.x+=3;run(1);
  assert.equal(s.binFlow,2);assert.equal(s.lost,475);
  run(1,true,false);
  assert.equal(s.binFeeding,false);
  assert.equal(s.lost,piles.reduce((n,p)=>n+p[1],0));
});

test('Late join, client animation without duplicate harvest, malformed updates and restoration',()=>{
  const host=machine(),peer=machine(),solo=peer.snapshot();
  host.state.on=host.state.down=true;
  host.st.pos.z=456;host.run(2);
  assert.ok(peer.restore(host.snapshot()));
  assert.deepEqual(peer.cells,host.cells);
  peer.st.pos.z=419;peer.run(6,true,true,false);
  assert.deepEqual(peer.snapshot(),host.snapshot());
  assert.equal(peer.state.rotor,1);
  const bad=host.snapshot();
  bad[bad.length-4]=capacity+1;
  assert.equal(peer.restore(bad),false);
  assert.deepEqual(peer.snapshot(),host.snapshot());
  assert.ok(peer.restore(solo));assert.equal(peer.cells.size,0);
});

test('The measured outlets take precedence over level-ground estimates on a slope',()=>{
  const {st,bin}=machine(),piles=[];
  const tip={...outlet(st.pos,st.yaw,spout),y:4.45};
  const auger={...outlet(bin.hitch,bin.yaw,finchSpout),y:5.13};
  bin.hitch.x+=1.62;
  tip.x-=.17;
  auger.z+=1.82;
  assert.ok(overBin(outlet(st.pos,st.yaw,spout),bin));
  assert.ok(overStore(outlet(bin.hitch,bin.yaw,finchSpout)));
  const h=harvestState(()=>{},(p,amount)=>piles.push([p,amount]),cart=>cart?auger:tip);
  Object.assign(h.state,{litres:100,bin:300,extended:true,binExtended:true,feeding:true,binFeeding:true,pipe:1,arm:1});
  h.tick(.1,st,bin,true,true);
  assert.deepEqual(piles,[[tip,9],[auger,30]]);
  assert.equal(h.state.lost,39);
});

test('Open Walkabout catches both augers, covered or full it spills, unload requires a driver',()=>{
  const {st,bin}=machine(), piles=[];
  const mother={hitch:{x:motherHome.hitch[0],z:motherHome.hitch[1]},yaw:motherHome.yaw};
  const port=outlet(mother.hitch,mother.yaw,{x:0,z:-7});
  assert.ok(overMother(port,mother));
  assert.ok(!overMother({...port,z:port.z+2},mother));
  assert.ok(!overMother(mother.hitch,mother));
  const h=harvestState(()=>{},(p,n)=>piles.push(n),cart=>cart==='mother'?receival:port);
  const s=h.state;
  Object.assign(s,{litres:90,bin:300,extended:true,binExtended:true,feeding:true,binFeeding:true,pipe:1,arm:1});
  const tick=(dt,driver=true)=>h.tick(dt,st,bin,true,true,true,mother,driver);
  tick(.5);
  assert.equal(s.mother,195);
  assert.equal(s.flow,3);
  assert.equal(s.binFlow,3);
  h.toggle('covered');
  tick(.5);
  assert.deepEqual(piles,[45,150]);
  assert.equal(s.lost,195);
  h.toggle('covered');
  s.bin=motherCapacity;
  h.toggle('binFeeding');
  tick(motherCapacity/300);
  assert.equal(s.mother,motherCapacity);
  assert.equal(s.lost,390);
  h.toggle('motherFeeding');
  assert.equal(s.motherFeeding,false);
  h.toggle('motherExtended');
  h.toggle('motherFeeding');
  tick(5);
  assert.equal(s.stored,0);
  tick(1);
  assert.equal(s.stored,4000);
  assert.equal(s.mother,216000);
  const peer=machine();
  assert.ok(peer.restore(h.snapshot()));
  assert.deepEqual(peer.snapshot(),h.snapshot());
  const invalid=h.snapshot();
  invalid[invalid.length-5]=motherCapacity+1;
  assert.equal(peer.restore(invalid),false);
  tick(1,false);
  assert.equal(s.motherFeeding,false);
  assert.equal(s.stored,4000);
  h.toggle('motherFeeding');
  h.toggle('motherExtended');
  assert.equal(s.motherFeeding,false);
  assert.equal(s.mother+s.stored+s.lost,motherCapacity+390);
});

test('Fully extended Walkabout outlet lines up with the field bin from the west',()=>{
  const {st,bin}=machine();
  const mother={hitch:{x:receival.x-motherSpout.x,z:receival.z-motherSpout.z},yaw:0};
  const h=harvestState(()=>{},()=>assert.fail('missed the field bin'));
  Object.assign(h.state,{mother:750,boom:1,motherExtended:true,motherFeeding:true});
  h.tick(.5,st,bin,false,false,true,mother,true);
  assert.equal(h.state.stored,750);
  assert.equal(h.state.mother,0);
  assert.equal(h.state.motherFeeding,false);
});
