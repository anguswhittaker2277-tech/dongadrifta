import test from 'node:test';
import assert from 'node:assert/strict';
import { nextSend, recordPlayer, samplePlayer, placeRemote, skipSnapshot, sendNpcPose } from '../multiplayer.mjs';

const player=()=>({buf:[],offs:[]});
const state=(t,x=t*18,a='bmw')=>({t,a,r:[x,1,0],g:[x,0,0]});
const out={set(x){return x;}};
function position(p,t,dt=1/60) {
  const s=samplePlayer(p,t,dt);
  return placeRemote(out,s.a.g,s.b?.g,s.k,s.prev?.g,s.lead);
}

test('steady 15 Hz driving and 10 Hz world updates across different display rates',()=>{
  for (const fps of [20,24,30,50,60,90,120,144]) for (const hz of [15,10]) {
    let count=0, due=0;
    for (let i=0;i<fps*10;i++) {
      due-=1/fps;
      if (due<=1e-8) { count++; due=nextSend(due,1/hz); }
    }
    assert.ok(Math.abs(count-hz*10)<=1, fps+' fps, '+count+' packets');
  }
  assert.equal(nextSend(-2,1/15),1/15);
});

test('old and duplicate states do not rewind the vehicle or refresh its timeout',()=>{
  const p=player();
  assert.ok(recordPlayer(p,state(12),8));
  for (const t of [12,11.9,5,NaN]) assert.equal(recordPlayer(p,state(t),9),false);
  assert.equal(p.last,8);
  assert.equal(p.buf.length,1);
  assert.equal(position(p,8.2),216);
});

test('short losses use bounded movement, longer ones stop',()=>{
  const p=player();
  recordPlayer(p,state(0),0);
  recordPlayer(p,state(.07),.07);
  const x=position(p,.22);
  assert.ok(Math.abs(x-2.16)<.001);
  assert.ok(Math.abs(position(p,1)-2.88)<.001);
  assert.equal(position(p,1),position(p,4));
  recordPlayer(p,state(4),4);
  assert.equal(position(p,4.01),72);
  assert.equal(p.buf.length,1);
});

test('a reset, exit or vehicle swap never interpolates between different vehicles',()=>{
  for (const next of [state(.07,240),state(.07,2,'foot'),state(.07,3,'tractor')]) {
    const p=player();
    recordPlayer(p,state(0),0);
    recordPlayer(p,next,.07);
    assert.equal(position(p,.15),0);
    assert.equal(position(p,.23),next.g[0]);
  }
});

test('driving with variable latency, drops and reordering stays smooth with bounded history',t=>{
  const p=player(), packets=[];
  for (let i=0;i<180;i++) {
    if (i%11===6) continue;
    const t=i/15;
    packets.push({m:state(t),at:t+[.04,.08,.05,.055,.065,.04,.06,.135][i%8]});
  }
  packets.sort((a,b)=>a.at-b.at);
  let last=0, pauses=0, worst=0;
  for (let f=0;f<720;f++) {
    const t=f/60;
    while (packets[0]?.at<=t) recordPlayer(p,packets.shift().m,t);
    if (!p.buf.length) continue;
    const x=position(p,t);
    if (t>1) {
      if (Math.abs(x-last)<.001) pauses++;
      assert.ok(x>=last-1e-6,'rewind');
      worst=Math.max(worst,x-last);
      assert.ok(18*t-x<6,'unbounded latency');
    }
    last=x;
  }
  t.diagnostic('After warmup: '+pauses+' paused frames, largest step '+worst.toFixed(3)+' m at 18 m/s');
  assert.ok(pauses<4 && worst<.7,'pauses '+pauses+', max jump '+worst);
  assert.ok(p.buf.length<=32 && p.offs.length<=30);
});

test('backpressure only drops replaceable snapshots',()=>{
  for (const k of ['s','w','pg','pv']) {
    assert.equal(skipSnapshot({k},65536),true);
    assert.equal(skipSnapshot({k},0),false);
    assert.equal(skipSnapshot({k},undefined),false);
  }
  for (const k of ['act','chat','si','hi','bye','swing','jack','ros']) {
    assert.equal(skipSnapshot({k},65536),false);
  }
});

test('steady delivery sheds 30 ms of buffering and jitter gets more room',()=>{
  const p=player();
  for (let i=0;i<=45;i++) {
    recordPlayer(p,state(i/15),i/15+.025);
    position(p,i/15+.025,1/15);
  }
  assert.ok(Math.abs(p.dly-.07)<1e-6 && p.dlyS<.071);
  for (let i=46;i<=75;i++) recordPlayer(p,state(i/15),i/15+.025+(i%2)*.05);
  assert.ok(p.dly>=.14 && p.dly<=.16);
  for (let i=76;i<=105;i++) recordPlayer(p,state(i/15),i/15+.025+(i%2)*.2);
  assert.equal(p.dly,.25);
});

test('a busy connection prioritises players over background updates',()=>{
  for (const k of ['pg','pv','w']) assert.ok(skipSnapshot({k},5000));
  assert.ok(!skipSnapshot({k:'s'},5000));
  assert.ok(skipSnapshot({k:'s'},9000));
  assert.ok(!skipSnapshot({k:'act'},9000));
});

test('idle NPCs refresh after a loss and transitions go out immediately',()=>{
  const poses=new Map();
  const pose=(arm=0)=>['Matt','',1,2,3,0,0,0,1,1,[arm,0],'home',4,100];
  assert.ok(sendNpcPose(poses,pose(),0));
  assert.ok(!sendNpcPose(poses,pose(.01),.1));
  assert.ok(!sendNpcPose(poses,pose(.04),.2));
  assert.ok(sendNpcPose(poses,pose(.04),.3));
  assert.ok(sendNpcPose(poses,pose(.23),.4));
  for (const [i,v] of [[1,'bmw'],[2,4],[10,0],[11,'drive'],[12,0],[13,85]]) {
    const next=[...poses.get('Matt').pose];
    next[i]=v;
    assert.ok(sendNpcPose(poses,next,.45));
  }
});
