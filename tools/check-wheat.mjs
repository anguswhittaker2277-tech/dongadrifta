import test from 'node:test';
import assert from 'node:assert/strict';
import {harvestState,wheat,spout,combineHome,binHome,capacity,finchCapacity,centre,overBin,overStore,outlet,finchSpout} from '../wheat.mjs';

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
  st.pos.z=24;run(2);assert.equal(cells.size,0);
  toggle('on');run(2);assert.equal(cells.size,0);
  st.v=-2;toggle('down');run(2);assert.equal(cells.size,0);
  st.v=2;st.air=true;run(1);assert.equal(cells.size,0);
  st.air=false;run(1);
  assert.equal(cells.size,3);
  for(const k of cells)assert.ok(k%36>=33);
  const lane=i=>{
    st.pos.x=-119-i*6;
    for(st.pos.z=44;st.pos.z>-32;st.pos.z-=.1)run(1/30);
  };
  lane(0);lane(0);assert.equal(cells.size,108);
  for(let i=1;i<12;i++)lane(i);
  assert.equal(cells.size,wheat.N*wheat.N);
  assert.equal(s.litres,3888);
  assert.equal(s.left,0);
  toggle('next');assert.equal(s.crop,1);
  Object.assign(st.pos,combineHome);
  toggle('extended');toggle('feeding');run(54);
  assert.equal(s.bin,3888);assert.equal(s.litres,0);
  toggle('next');assert.equal(s.crop,2);assert.equal(cells.size,0);
  assert.equal(s.bin,3888);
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
  host.st.pos.z=24;host.run(2);
  assert.ok(peer.restore(host.snapshot()));
  assert.deepEqual(peer.cells,host.cells);
  peer.st.pos.z=-24;peer.run(6,true,true,false);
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
