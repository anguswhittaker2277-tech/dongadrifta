import test from 'node:test';
import assert from 'node:assert/strict';
import {fields, fieldAt, storages, storageAt, lanes, onFarm, contains, farmMask, farmCoverage, jobs, rowAngle} from '../wingfield.mjs?v=1';
import {cell} from '../cultivation.mjs?v=6';
import {packBits, paintSwath} from '../field-state.mjs';
import {channels,channelPoint,irrigationAt,cottonHeads,siphonRows} from '../irrigation.mjs?v=1';
import {combineHome,motherHome,binHome,receival} from '../wheat.mjs?v=4';
import {wheat,cotton,cropBits,readCrop,cropBounds} from '../crop-grid.mjs?v=1';

const mask=farmMask();
function sample(x,z){
  const k=2*((Math.floor(z)-mask.z0)*mask.width+Math.floor(x)-mask.x0);
  return {soil:mask.pixels[k]>>5,track:mask.pixels[k+1]};
}
test('the fourteen numbered fields follow the two offset spines and printed proportions',()=>{
  assert.equal(fields.length,14);
  for(const [i,{id,poly,at,t,ha}] of fields.entries()){
    assert.equal(id,i+1);
    assert.equal(fieldAt(...at).id,id);
    assert.equal(sample(...at).soil,t);
    assert.ok(poly.every(([x,z])=>onFarm(x,z) && cell(x,z)>=0));
    const area=poly.reduce((s,[x,z],k)=>{
      const [u,v]=poly[(k+1)%poly.length];
      return s+x*v-z*u;
    },0)/2;
    // One-third linear scale, allowing for lanes and the existing yard.
    assert.ok(Math.abs(area*9/(ha*10000)-1)<.05,'area of '+id);
    if(i%2===1)assert.ok(at[0]>fields[i-1].at[0]);
    if(i>=2)assert.ok(at[1]<fields[i-2].at[1]);
  }
  assert.ok(fields[8].poly[1][0]>fields[6].poly[1][0]+150);
});

test('farm tracks are connected to driveable terrain without crossing crops or storages',()=>{
  for(const path of lanes)for(let i=1;i<path.length;i++){
    const [x,z]=path[i-1],[a,b]=path[i],n=Math.ceil(Math.hypot(x-a,z-b));
    for(let j=0;j<=n;j++){
      const u=x+(a-x)*j/n,v=z+(b-z)*j/n;
      assert.ok(onFarm(u,v));
      assert.ok(sample(u,v).track>=224);
    }
  }
  const areas=[...fields,...storages];
  for(let i=1;i<mask.pixels.length;i+=2){
    if(mask.pixels[i]<128)continue;
    const k=i>>1,x=mask.x0+(k%mask.width)+.5,z=mask.z0+Math.floor(k/mask.width)+.5;
    if(areas.some(f=>contains(f.poly,x,z)))assert.fail('track inside field or water at '+[x,z]);
  }
});

test('reservoirs fit the notches at 1 and 5 and the west side of 11 and 13',()=>{
  for(const [x,z,ml] of [[-943,-891,1400],[-937,-610,1400],[-856,165,850],[-695,490,null]]){
    assert.equal(storageAt(x,z).ml,ml);
    assert.ok(!fieldAt(x,z));
    assert.equal(sample(x,z).soil,5);
  }
  assert.ok(!onFarm(-1300,0));
  assert.ok(!storageAt(-730,570));
});

test('all harvest cells match the numbered paddocks, row positions and ground texture',()=>{
  const mask=new Uint8Array(cropBounds.width*cropBounds.height);
  for(const f of fields){
    assert.equal(cotton.at(...f.at)>=0,[4,6,8].includes(f.id));
    assert.equal(wheat.at(...f.at)>=0,f.id===2);
  }
  assert.ok(cotton.count>150000 && wheat.count>20000);
  for(const grid of [cotton,wheat]){
    for(let k=0;k<grid.count;k++){
      const x=grid.x(k),z=grid.z(k);
      assert.equal(grid.at(x,z),k);
      assert.equal(grid===cotton?fieldAt(x,z).t:fieldAt(x,z).id,grid===cotton?1:2);
      grid.paint(mask,k,1);
    }
  }
  assert.equal(mask.reduce((n,b)=>n+b,0),cotton.count+2*wheat.count);
  for(const [x,z] of [[-119,-60],[-150,10],[-390,40]]){
    assert.ok(cotton.at(x,z)>=0 && wheat.at(x,z)<0);
    assert.equal(sample(x,z).soil,1);
  }
});
test('EVION and grain bins sit on the clear headland inside Field 2',()=>{
  for(const [x,z] of [[combineHome.x,combineHome.z],binHome.hitch,[receival.x,receival.z],
    motherHome.hitch,[motherHome.hitch[0]-25,motherHome.hitch[1]]]){
    assert.equal(fieldAt(x,z)?.id,2);
    assert.equal(wheat.at(x,z),-1);
  }
});
test('crop snapshots compress normal passes, round-trip dense cuts and reject broken runs',()=>{
  const bytes=new Uint8Array(Math.ceil(cotton.count/8));
  bytes.fill(255,14,900);
  assert.ok(cropBits(bytes).length<30);
  assert.deepEqual(readCrop(cropBits(bytes),bytes.length),bytes);
  for(let i=0;i<bytes.length;i++)bytes[i]=i%256;
  assert.deepEqual(readCrop(cropBits(bytes),bytes.length),bytes);
  for(const bad of ['~','~AAAA','~////','~AAEE','~bad',null])assert.equal(readCrop(bad,bytes.length),null);
});

test('all drone and duster passes stay inside a single cotton field',()=>{
  for(const [x,z,hw,hl,a=rowAngle] of [...jobs.spray,...jobs.duster]){
    const f=fieldAt(x,z);
    assert.equal(f?.t,1);
    for(const u of [-hw,hw])for(const v of [-hl,hl]){
      assert.equal(fieldAt(x+u*Math.cos(a)+v*Math.sin(a),z-u*Math.sin(a)+v*Math.cos(a)),f);
    }
  }
});

test('old spray saves migrate by field and current saves round-trip without resampling',()=>{
  const cells=176*219;
  const all=farmCoverage('2'.repeat(cells));
  assert.ok(all.total>0);
  assert.equal(all.done,all.total);
  const old=new Uint8Array(cells*2);
  // A completed strip across the northern end of the former Field 8.
  old.fill(255,0,176*50*2);
  const some=farmCoverage({bits:packBits(old)});
  assert.ok(some.done>0 && some.done<some.total);
  for(let k=0;k<some.mask.length;k++){
    if(some.bits[k*2]||some.bits[k*2+1])assert.equal(some.mask[k],8);
  }
  assert.ok(paintSwath(some,[-300,-31],[-300,25],12)>0);
  assert.deepEqual(farmCoverage({bits:packBits(some.bits)}),some);
  assert.equal(farmCoverage({bits:'bad'}).done,0);
});

test('head ditches sit south of the tail drains and spare the access roads',()=>{
  for(const f of fields){
    const runs=channels.filter(c=>c.id===f.id);
    const head=runs.find(c=>c.kind==='head'),tail=runs.find(c=>c.kind==='tail');
    assert.ok(head && tail && head.a[1]>tail.a[1] && head.b[1]>tail.b[1]);
    if(f.id%2===0)assert.ok(runs.some(c=>c.kind==='supply'));
  }
  for(const c of channels){
    for(let i=1;i<c.length;i++){
      const centre=channelPoint(c,i);
      assert.ok(irrigationAt(...centre,'water')>0);
      const crest=channelPoint(c,i,c.water+.40*(c.half-c.water));
      assert.ok(irrigationAt(...crest)>=c.crest-.001);
      for(const d of [-c.half,0,c.half]){
        const [x,z]=channelPoint(c,i,d);
        assert.ok(sample(x,z).track<128,'road through irrigation bank on '+c.id);
        assert.ok(!(x>=-152 && x<=-86 && z>=-128 && z<=-48),'picker clearance');
        assert.ok(!(x>=-188 && x<=-116 && z>=-36 && z<=36),'EVION clearance');
      }
    }
  }
});
test('each cotton siphon runs over the bank and discharges between beds',()=>{
  assert.deepEqual(cottonHeads.map(c=>c.id),[4,6,8]);
  const sin=Math.sin(rowAngle),cos=Math.cos(rowAngle);
  for(const c of cottonHeads){
    const hoses=siphonRows(c);
    assert.ok(hoses.length>400);
    let last;
    for(const [x,z] of hoses){
      const u=x*cos-z*sin;
      assert.ok(Math.abs(u-Math.round(u))<1e-6);
      if(last!==undefined)assert.ok(Math.abs(u-last-1)<1e-6);
      last=u;
      assert.ok(irrigationAt(x,z,'water')>0);
      const out=[x-3.12*sin,z-3.12*cos];
      assert.equal(irrigationAt(...out,'water'),0);
      assert.equal(fieldAt(...out)?.id,c.id);
    }
  }
});
