import test from 'node:test';
import assert from 'node:assert/strict';
import { readScan } from '../scan-loader.mjs';

const scan={url:'map',urls:['first','second','last'],partSize:3,size:7};
const chunks={first:[1,2,3], second:[4,5,6], last:[7]};
const response=bytes=>new Response(Uint8Array.from(bytes));
const noop=()=>{};

test('a stalled part retries alone and the completed pieces stay in order',async t=>{
  const seen=[], retries=[];
  t.mock.method(globalThis,'fetch',async (url,{signal,cache})=>{
    seen.push([url,cache]);
    if (url==='first' && cache==='force-cache') {
      return new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(signal.reason)));
    }
    return response(chunks[url]);
  });
  const result=await readScan(scan,noop,(...r)=>retries.push(r),20);
  assert.deepEqual(Array.from(new Uint8Array(result.buffer)),[1,2,3,4,5,6,7]);
  assert.deepEqual(retries,[[1,1]]);
  assert.deepEqual(seen,[['first','force-cache'],['second','force-cache'],['last','force-cache'],['first','reload']]);
});

test('a damaged cache entry is replaced and a valid hit avoids all downloads',async t=>{
  let entry=response([1]),calls=0;
  const cache={
    match:async()=>entry.clone(),
    delete:async()=>{entry=null;},
    put:async(_,value)=>{entry=value;}
  };
  Object.defineProperty(globalThis,'caches',{configurable:true,value:{open:async()=>cache}});
  t.after(()=>{delete globalThis.caches;});
  t.mock.method(globalThis,'fetch',async url=>{calls++;return response(chunks[url]);});
  const first=await readScan(scan,noop,noop), second=await readScan(scan,noop,noop);
  assert.equal(first.cached,false);
  assert.equal(second.cached,true);
  assert.equal(calls,3);
  assert.deepEqual(first.buffer,second.buffer);
});
