// Durable yard state travels separately from lossy movement. Each topic is
// independently replaceable, so a delayed packet cannot undo a newer change.
// The guest asks for only the records it missed. A room restart gets a new id.
export function createPublisher(id) {
  let revision=0;
  const records=new Map();
  function set(topic,value) {
    const json=JSON.stringify(value);
    if (records.get(topic)?.json===json) return;
    records.set(topic,{json,rev:++revision,value});
  }
  function manifest() { return Object.fromEntries([...records].map(([k,v])=>[k,v.rev])); }
  function changes(since=0,keys=null) {
    const rows=[];
    for (const [key,{rev,value}] of records) {
      if (rev>since && (!keys || keys.includes(key))) rows.push([key,rev,value]);
    }
    return rows;
  }
  return {id,set,manifest,changes,get revision(){return revision;}};
}

export function createReplica(apply) {
  const versions=new Map();
  return {
    receive(rows) {
      if (!Array.isArray(rows)) return;
      for (const row of rows) {
        if (!Array.isArray(row)) continue;
        const [key,rev,value]=row;
        if (typeof key!=='string' || !Number.isSafeInteger(rev) || rev<1 || rev<=(versions.get(key)||0)) continue;
        // A model may still be loading on a slower phone. Don't acknowledge
        // state until the corresponding scene object actually exists.
        if (apply(key,value)!==false) versions.set(key,rev);
      }
    },
    missing(manifest) {
      return Object.keys(manifest).filter(key=>(versions.get(key)||0)<manifest[key]);
    }
  };
}

// Coalesce related changes, but never send one enormous data-channel
// message on a late join. Large histories are already divided into pages.
export function batches(rows,limit=6000) {
  const packets=[];
  let size=1, packet=[];
  for (const row of rows) {
    const n=JSON.stringify(row).length+1;
    if (packet.length && n+size>limit) {packets.push(packet);packet=[];size=1;}
    packet.push(row);size+=n;
  }
  if (packet.length) packets.push(packet);
  return packets;
}

// Both local pages and network clients use host-assigned driving rights.
// Each peer can own at most one machine. Changing seats releases the old one.
export function createFleet() {
  const drivers=new Map(), seats=new Map();
  function release(player) {
    const veh=seats.get(player);
    if (veh) {drivers.delete(veh);seats.delete(player);}
    return veh;
  }
  function claim(player,veh) {
    if (seats.get(player)===veh) return true;
    release(player);
    if (!veh) return true;
    if (drivers.has(veh)) return false;
    drivers.set(veh,player);seats.set(player,veh);
    return true;
  }
  return {claim,release,owner:veh=>drivers.get(veh),entries:()=>Object.fromEntries(drivers)};
}

// A bounded append-only history for the two ground decal rings. The host
// assigns sequence numbers so reordered batches cannot leave permanent gaps.
export function createTrail(limit) {
  const log=[];
  let end=0;
  return {
    get end(){return end;},
    append(value) {
      log[end%limit]=value;
      end++;
    },
    read(start,count) {
      start=Math.max(0,end-limit,Math.min(end,start));
      const rows=[];
      for (let i=start;i<end && rows.length<count;i++) rows.push(log[i%limit]);
      return {start,rows};
    },
    clear() { log.length=0;end=0; }
  };
}
