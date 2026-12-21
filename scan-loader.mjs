// Keep completed slices in the output buffer. On a dropped connection,
// restart only the failed slice, bypassing any truncated browser cache entry.
export async function readScan(scan, progress, retry, timeout=30000) {
  let cache;
  try {
    cache=await caches.open('wfy-scan');
    const hit=await cache.match(scan.url);
    if (hit) {
      const buffer=await hit.arrayBuffer();
      if (buffer.byteLength===scan.size) return {buffer,cached:true};
      await cache.delete(scan.url);
    }
  } catch { /* Private browsing can disable Cache Storage. */ }
  const data=new Uint8Array(scan.size);
  const urls=scan.urls || [scan.url];
  const size=scan.partSize || scan.size;
  const counts=urls.map(()=>0);
  const tasks=urls.map(async (url,index)=>{
    const offset=index*size, expected=Math.min(size,scan.size-offset);
    for (let attempt=0;attempt<3;attempt++) {
      const controller=new AbortController();
      let timer;
      const arm=()=>{
        clearTimeout(timer);
        timer=setTimeout(()=>controller.abort(),timeout);
      };
      counts[index]=0;
      function write(bytes) {
        if (counts[index]+bytes.length>expected) throw Error('Unexpected map file size');
        data.set(bytes,offset+counts[index]);
        counts[index]+=bytes.length;
        progress(counts.reduce((n,x)=>n+x,0));
        arm();
      }
      try {
        arm();
        const res=await fetch(url,{cache:attempt?'reload':'force-cache',signal:controller.signal});
        if (!res.ok) throw Error('Map request failed ('+res.status+')');
        if (res.body?.getReader) {
          const reader=res.body.getReader();
          for (;;) {
            const {done,value}=await reader.read();
            if (done) break;
            write(value);
          }
        } else write(new Uint8Array(await res.arrayBuffer()));
        if (counts[index]!==expected) throw Error('Map download interrupted');
        return;
      } catch (error) {
        controller.abort();
        if (attempt===2) throw error;
        retry(index+1,attempt+1);
        await new Promise(r=>setTimeout(r,400*(attempt+1)));
      } finally { clearTimeout(timer); }
    }
  });
  await Promise.all(tasks);
  // A full disk should never block entering the yard.
  if (cache) {
    try { await cache.put(scan.url,new Response(data)); } catch {}
  }
  return {buffer:data.buffer,cached:false};
}
