import { skipSnapshot } from './multiplayer.mjs?v=2';

// A host can serve direct and relayed players at once. A guest uses one
// route at a time. Keep each connection's lifecycle inside its own room.
export async function openYardLink(code,isHost,onMsg,onDrop,{MP,mpSend,mpRelayOpen,mpTxPeer}) {
  const me=MP.me;
  let relay=null, direct=null, closed=false, hostId=null, pong=null;
  let online=false, verified=false, lastRelayGuest=0, retry=0, attempt=0;
  function close() {
    if (closed) return;
    closed=true;
    clearTimeout(retry);
    pong?.(null);
    relay?.close();
    direct?.close();
  }
  function drop(why) {
    if (closed) return;
    close();
    onDrop(why);
  }
  function publish(message,quick) {
    if (!relay || !verified || skipSnapshot(message,relay.bufferedAmount)) return;
    relay.pub(JSON.stringify({r:me,h:+isHost,q:+!!quick,m:message}));
  }
  function forward(message,quick) {
    if (Date.now()-lastRelayGuest<15000) publish(message,quick);
  }
  function onData(text) {
    if (closed || !relay) return;
    let w;
    try { w=JSON.parse(text); } catch { return; }
    if (!w || w.r===me) return;
    if (w.ping) {
      if (isHost && online) {
        lastRelayGuest=Date.now();
        relay.pub(JSON.stringify({r:me,h:1,pong:w.ping}));
      }
      return;
    }
    if (w.pong) {
      if (w.pong===me) pong?.(w.r);
      return;
    }
    if (!online || !verified || !w.m) return;
    if (isHost) {
      // Two hosts opened the code simultaneously. Use the same winner.
      if (w.h) {
        if (w.r<me) drop('Someone else opened this game first');
        return;
      }
      lastRelayGuest=Date.now();
      onMsg(w.m);
      direct?.send(w.m,!!w.q);
    } else {
      onMsg(w.m);
      if (w.m.k==='bye' && w.m.f===hostId) drop('The host left');
    }
  }
  function askHost() {
    return new Promise(resolve=>{
      const timeout=setTimeout(()=>pong?.(null),2500);
      pong=id=>{clearTimeout(timeout);pong=null;resolve(id);};
      relay.pub(JSON.stringify({r:me,ping:me}));
    });
  }
  function updateRoute() {
    MP.via=direct ? (verified?'both':'direct') : (verified?'relay':'reconnecting');
  }
  // A relay outage must not drop healthy WebRTC players. Reconnect with
  // backoff and verify the same host before a guest resumes sending.
  function lostRelay() {
    relay=null;
    verified=false;
    pong?.(null);
    if (closed || !online || (!isHost && direct)) return;
    updateRoute();
    if (!direct && attempt>=3) { drop('Lost the connection to the yard');return; }
    clearTimeout(retry);
    retry=setTimeout(reopen,Math.min(15000,500*2**Math.min(attempt++,5)));
  }
  async function connectRelay() {
    const connection=await mpRelayOpen(code,onData,lostRelay).catch(()=>null);
    if (closed || (!isHost && direct)) { connection?.close();return null; }
    relay=connection;
    return connection;
  }
  async function reopen() {
    if (closed) return;
    const connection=await connectRelay();
    if (!connection) { lostRelay();return; }
    if (!isHost) {
      const id=await askHost();
      if (closed || relay!==connection) return;
      if (id!==hostId) { connection.close();lostRelay();return; }
    }
    verified=true;
    attempt=0;
    updateRoute();
    if (!isHost) mpSend({k:'hi',f:me,run:MP.run,name:MP.name});
  }

  const relayReady=connectRelay();
  if (isHost) {
    const peerReady=mpTxPeer(code,true,onMsg,why=>{ if (!relay) drop(why); },forward,10000)
      .then(link=>{direct=link;return null;},error=>error);
    await relayReady;
    const taken=relay && await askHost();
    const error=await peerReady;
    if (taken || (!direct && (error?.type==='unavailable-id' || !relay))) {
      close();
      throw taken?new Error('That code is taken, try again'):error;
    }
    online=true;
    verified=!!relay;
    if (!relay) lostRelay();
  } else {
    try {
      direct=await mpTxPeer(code,false,onMsg,why=>{if (online) drop(why);},null,8000);
      relay?.close();
      relay=null;
    } catch (error) {
      await relayReady;
      if (relay) hostId=await askHost();
      if (!hostId || !relay) {
        close();
        if (error?.type==='peer-unavailable' || relay) throw new Error('No game with that code (check it, or ask them to host again)');
        throw error;
      }
      verified=true;
    }
    online=true;
  }
  updateRoute();
  return {
    send(message,quick) {
      if (closed) return;
      direct?.send(message,quick);
      if (isHost) forward(message,quick);
      else if (!direct) publish(message,quick);
    },
    close,
    kick(id) { direct?.kick(id); },
    get peer() { return direct?.peer; }
  };
}
