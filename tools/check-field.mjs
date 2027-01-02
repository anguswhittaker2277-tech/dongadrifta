import { cell, newGround, cultivate, draftForce, rowGuide, RIP, DISC, GAS, PLANT, LISTER, hillSurface } from '../cultivation.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { coverage, packBits, readBits, paintSwath } from '../field-state.mjs';

test('a drone pass between the old 12 m sample centres earns coverage once',()=>{
  const c=coverage([1,1,0,1],2,0,0);
  assert.equal(paintSwath(c,[0,12],[24,12],6),12);
  assert.equal(paintSwath(c,[24,12],[0,12],6),0);
  assert.equal(c.done,12);
  assert.equal(c.total,48);
  assert.equal(paintSwath(c,[0,19],[11,19],4),0,'outside the crop');
});

test('coverage survives reloads, retains old scores and ignores corrupt data',()=>{
  const c=coverage([1,0,1],3,0,0,'220');
  assert.equal(c.done,16);
  paintSwath(c,[24,6],[36,6],7);
  const restored=coverage(c.mask,3,0,0,{bits:packBits(c.bits)});
  assert.deepEqual(restored,c);
  assert.equal(coverage(c.mask,3,0,0,{bits:'!'.repeat(8)}).done,0);
  assert.equal(readBits('AA==',2),null);
});

test('planting, fertilising and tillage each count overlapping rows only once',()=>{
  const g=newGround();
  const pass=(op,x,end)=>cultivate(g,op,{x,z:-120},{x:end,z:-120},{x,z:-110},{x:end,z:-110});
  pass(GAS,-152,-144); pass(GAS,-144,-152); pass(RIP,-151,-145);
  pass(PLANT,-152,-144); pass(PLANT,-144,-152);
  assert.deepEqual(g.area,[0,0,60,80,80,0]);
  const rows=(1<<GAS)|(1<<PLANT);
  for (let x=-153;x<=-144;x++)
    assert.equal(g.grid[cell(x,-119)] & rows,x>=-152 && x< -144 ? rows : 0,'row '+x);
  assert.equal(g.grid[cell(-149,-119)],(1<<GAS)|(1<<RIP)|(1<<PLANT));
});

test('row guidance follows the driver on both headings across the cotton fields',()=>{
  const guide=(x,yaw=0)=>rowGuide(x,yaw,8);
  assert.equal(guide(-148),'GPS on line');
  assert.equal(guide(-140.03),'GPS on line');
  assert.equal(guide(-148.25),'GPS ← 25 cm');
  assert.equal(guide(-148.25,Math.PI),'GPS → 25 cm');
  assert.equal(guide(-140.25,Math.PI),'GPS → 25 cm');
  assert.equal(guide(-140,Math.PI/2),'GPS align with rows');
  assert.equal(guide(-140,.05),'GPS straighten');
  assert.equal(guide(-92),'GPS on line');
  assert.equal(guide(-412),'GPS on line');
  assert.equal(guide(-412.1),'GPS ← 10 cm');
});

test('straight pass area is independent of frame rate and world offset',()=>{
  const a=coverage(Array(25).fill(1),5,-100,0), b=coverage(a.mask,5,-100,0);
  paintSwath(a,[-99,1],[-41,59],7);
  for(let i=0;i<58;i++) paintSwath(b,[i-99,i+1],[i-98,i+2],7);
  assert.ok(a.done);
  assert.deepEqual(a,b);
});


test('ripping and ploughing count their own areas across the western part of Field 6',()=>{
  const g=newGround();
  const pass=(op,x,w,z,end)=>cultivate(g,op,{x,z},{x:x+w,z},{x,z:end},{x:x+w,z:end});
  for (let x=-152;x<-107;x+=4.5) {
    pass(RIP,x,4.5,-48,-128);
    pass(RIP,x,4.5,-128,-48);
  }
  assert.equal(g.area[RIP],45*80);
  for (let z=-128;z<-48;z+=.5) pass(DISC,-152,4.2,z,z+.5);
  assert.equal(g.area[DISC],4*80);
  assert.equal(g.grid[cell(-152,-128)],(1<<RIP)|(1<<DISC));
  pass(DISC,-152,4.2,-128,-48);
  assert.equal(g.area[DISC],4*80);
  assert.ok(cell(-331,0)>=0);
  assert.equal(cell(-1057,0),-1);
  assert.equal(cell(270,0),-1);
});

test('overlap credit is independent of pass order, heading and strip length',()=>{
  const g=newGround();
  const strip=(op,a,b)=>cultivate(g,op,{x:a,z:a},{x:a+4.5,z:a},{x:b,z:b},{x:b+4.5,z:b});
  strip(DISC,-180,-140);
  for (let i=-140;i>-180;i--) strip(RIP,i,i-1);
  assert.equal(g.area[DISC],g.area[RIP]);
  assert.ok(g.area[RIP]>0);
});

test('a six-metre strip on a half-metre offset does not credit a seventh row',()=>{
  const g=newGround();
  cultivate(g,RIP,{x:.5,z:0},{x:6.5,z:0},{x:.5,z:10},{x:6.5,z:10});
  assert.equal(g.area[RIP],60);
});

test('working drag affects forward travel only and increases with load and speed',()=>{
  const D={workV:2,draft:1.5};
  assert.equal(draftForce(null,4,1),0);
  assert.equal(draftForce({D,low:0},4,1),0);
  const I={D,low:1};
  assert.equal(draftForce(I,-1,1),0);
  assert.ok(draftForce(I,1,1)>draftForce({D,low:.6},1,1));
  assert.ok(draftForce(I,3,1)>draftForce(I,2,1));
  assert.ok(draftForce(I,2,1)>1);
});

test('eight one-metre hills follow a turned pass, survive sowing and flatten under tillage',()=>{
  const surface=hillSurface(), g=newGround();
  const p=(u,v)=>({x:-301+.8*u+.6*v,z:141-.6*u+.8*v});
  const quad=[p(0,0),p(8,0),p(0,2),p(8,2)];
  const h=(u,v)=>{const {x,z}=p(u,v);return surface.height(x,z);};
  for(const op of [LISTER,LISTER,GAS,PLANT])cultivate(g,op,...quad);
  assert.equal(g.area[LISTER],16);
  assert.equal(g.area[PLANT],16);
  assert.equal(g.area[GAS],16);
  surface.stamp(0,LISTER,...quad);
  surface.stamp(1,GAS,...quad);
  surface.stamp(2,PLANT,...quad);
  for(const z of [.25,1.75])for(let i=0;i<8;i++){
    assert.ok(h(i,z)<1e-7);
    assert.equal(h(i+.5,z),.20);
    assert.ok(Math.abs(h(i+.125,z)-.075)<1e-7);
  }
  assert.equal(h(-.5,1),0);
  assert.equal(h(8.5,1),0);
  surface.stamp(3,DISC,p(0,0),p(2,0),p(0,2),p(2,2));
  assert.equal(h(.5,1),0);
  assert.equal(h(3.5,1),.20);
  surface.stamp(4,LISTER,...quad);
  assert.equal(h(.5,1),.20,'re-list without stacking soil');
  surface.clear();
  assert.equal(h(3.5,1),0);
});

test('overwriting an old strip removes its wheel contact surface',()=>{
  const surface=hillSurface(), p=(x,z)=>({x,z});
  surface.stamp(0,LISTER,p(0,0),p(8,0),p(0,1),p(8,1));
  assert.equal(surface.height(2.5,.5),.2);
  surface.stamp(0,LISTER,p(8,1),p(0,1),p(8,2),p(0,2));
  assert.equal(surface.height(2.5,.5),0);
  assert.equal(surface.height(2.5,1.5),.2);
});
