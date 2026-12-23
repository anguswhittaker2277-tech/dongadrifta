import { openYardLink } from '../yard-transport.mjs';
import { setTimeout as wait } from 'node:timers/promises';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createPublisher,createReplica,batches,createFleet,createTrail } from '../yard-sync.mjs';
import { poseGroups,skipSnapshot,recordPlayer,samplePlayer,placeRemote,reconcileMotion } from '../multiplayer.mjs';

test('new guests recover missing topics without rolling back newer changes',()=>{
  const pub=createPublisher('room'), seen={};
  let loaded=false;
  const guest=createReplica((key,value)=>{
    if (key==='boom' && !loaded) return false;
    seen[key]=value;
  });
  pub.set('pile',[1,5]);
  pub.set('boom',1.6);
  pub.set('door',false);
  const initial=pub.changes();
  pub.set('pile',[1,5]);
  assert.deepEqual(pub.changes(3),[]);
  pub.set('door',true);
  guest.receive(pub.changes(3));
  guest.receive(initial.slice(1));
  assert.deepEqual(seen,{door:true});
  const keys=guest.missing(pub.manifest());
  assert.deepEqual(keys,['pile','boom']);
  loaded=true;
  guest.receive(pub.changes(0,keys));
  assert.deepEqual(seen,{door:true,pile:[1,5],boom:1.6});
  assert.deepEqual(guest.missing(pub.manifest()),[]);
});

test('large yard updates and crowds split up without losing records',()=>{
  const rows=Array.from({length:60},(_,i)=>['row'+i,i,'x'.repeat(180)]);
  for (const [split,limit] of [[poseGroups,910],[batches,6000]]) {
    const groups=split(rows);
    assert.ok(groups.length>1 && groups.every(g=>JSON.stringify(g).length<=limit));
    assert.deepEqual(groups.flat(),rows);
  }
  for (const k of ['npc','wild']) assert.ok(skipSnapshot({k},5000));
  assert.ok(!skipSnapshot({k:'pv',full:true},90000));
  for (const k of ['seat','yard','op']) assert.ok(!skipSnapshot({k},90000));
});

test('only one owner, even after simultaneous entry, switching or disconnect',()=>{
  const seats=createFleet();
  assert.ok(seats.claim('A','truck'));
  assert.ok(seats.claim('A','truck'));
  assert.ok(seats.claim('B','bmw'));
  assert.equal(seats.claim('B','truck'),false);
  assert.deepEqual(seats.entries(),{truck:'A'});
  seats.claim('A','picker');
  assert.ok(seats.claim('B','truck'));
  assert.equal(seats.release('A'),'picker');
  assert.equal(seats.owner('truck'),'B');
  assert.equal(seats.owner('picker'),undefined);
});

test('work history pages preserve order across wrap and clear on reset',()=>{
  const log=createTrail(4);
  for (let i=0;i<7;i++) log.append(i);
  assert.deepEqual(log.read(0,2),{start:3,rows:[3,4]});
  assert.deepEqual(log.read(5,10),{start:5,rows:[5,6]});
  assert.deepEqual(log.read(12,10),{start:7,rows:[]});
  log.clear();
  assert.deepEqual(log.read(0,10),{start:0,rows:[]});
});

test('23 m/s driving with repeated three-packet gaps and 30–140 ms delivery times',t=>{
  const p={buf:[],offs:[]}, packets=[], hz=20;
  for (let i=0;i<hz*28;i++) {
    if ([5,6,7].includes(i%24)) continue;
    const time=i/hz, x=time*23;
    packets.push({at:time+[.03,.05,.033,.046,.035,.061,.14,.035][i%8],
      m:{t:time,hz,r:[x,0,0],g:[x,0,0,0,0,0,0,0,0,0,23],a:'bmw'}});
  }
  packets.sort((a,b)=>a.at-b.at);
  let last=0,frames=0,paused=0,worst=0;
  for (let i=0;i<27*60;i++) {
    const now=i/60;
    while (packets[0]?.at<=now) recordPlayer(p,packets.shift().m,now);
    if (!p.buf.length) continue;
    const s=samplePlayer(p,now,1/60);
    const x=placeRemote({set:x=>x},s.a.g,s.b?.g,s.k,s.prev?.g,s.lead)+reconcileMotion(p,s,1/60)[0];
    if (now>1) {
      frames++;
      if (x-last<.01) paused++;
      worst=Math.max(worst,x-last);
      assert.ok(x<=now*23 && x>=now*23-7);
    }
    last=x;
  }
  t.diagnostic(frames+' frames, '+paused+' pauses or rewinds, largest step '+worst.toFixed(3)+' m');
  assert.equal(paused,0);
  assert.ok(worst<.6);
  const reset={t:28.2,hz,r:[500,0,0],g:[500,0,0],a:'bmw'};
  recordPlayer(p,reset,28.25);
  const snap=samplePlayer(p,28.6,1/60);
  assert.equal(snap.a,reset);
  assert.deepEqual(reconcileMotion(p,snap,1/60),[0,0,0]);
});

// Exercise the production transport lifecycle with in-memory sockets.
// No public lobby, broker or matchmaking service is used.
function links(host) {
  const MP={me:host?'host':'guest',run:4,name:'Test'};
  const sockets=[],direct=[],inbox=[],drops=[],hello=[];
  const open=()=>openYardLink('TEST',host,m=>inbox.push(m),why=>drops.push(why),{
    MP,mpSend:m=>hello.push(m),
    async mpTxPeer() {
      if (!host) throw new Error('no direct route');
      return {send:m=>direct.push(m),close(){}};
    },
    async mpRelayOpen(code,receive,disconnect) {
      const sent=[];
      const socket={disconnect,sent,close(){this.closed=true;},
        receive:m=>receive(JSON.stringify(m)),
        pub(body){
          const w=JSON.parse(body);
          if (w.ping && !host) socket.receive({r:'host',h:1,pong:w.ping});
          if (w.m) sent.push(w.m);
        }};
      sockets.push(socket);
      return socket;
    }
  });
  return {MP,open,sockets,direct,inbox,drops,hello};
}

test('a relay outage preserves direct connections and forwarding resumes',async()=>{
  const l=links(true);
  const tx=await l.open();
  try {
    assert.equal(l.MP.via,'both');
    l.sockets[0].disconnect();
    assert.equal(l.MP.via,'direct');
    tx.send({k:'s'},true);
    assert.deepEqual(l.direct,[{k:'s'}]);
    await wait(600);
    assert.equal(l.MP.via,'both');
    l.sockets[1].receive({r:'guest',m:{k:'hi'}});
    tx.send({k:'yard'});
    assert.deepEqual(l.sockets[1].sent,[{k:'yard'}]);
    assert.deepEqual(l.inbox,[{k:'hi'}]);
    assert.deepEqual(l.drops,[]);
  } finally { tx.close(); }
});

test('a relayed guest rechecks the host and leaving cancels retries',async()=>{
  const l=links(false);
  const tx=await l.open();
  try {
    assert.equal(l.MP.via,'relay');
    l.sockets[0].disconnect();
    tx.send({k:'s'},true);
    assert.equal(l.MP.via,'reconnecting');
    await wait(600);
    assert.equal(l.MP.via,'relay');
    assert.deepEqual(l.hello,[{k:'hi',f:'guest',name:'Test',run:4}]);
    assert.deepEqual(l.sockets[1].sent,[]);
    assert.deepEqual(l.drops,[]);
    l.sockets[1].disconnect();
  } finally { tx.close(); }
  await wait(600);
  assert.equal(l.sockets.length,2);
});
