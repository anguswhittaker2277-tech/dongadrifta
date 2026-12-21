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

test('straight pass area is independent of frame rate and world offset',()=>{
  const a=coverage(Array(25).fill(1),5,-100,0), b=coverage(a.mask,5,-100,0);
  paintSwath(a,[-99,1],[-41,59],7);
  for(let i=0;i<58;i++) paintSwath(b,[i-99,i+1],[i-98,i+2],7);
  assert.ok(a.done);
  assert.deepEqual(a,b);
});
