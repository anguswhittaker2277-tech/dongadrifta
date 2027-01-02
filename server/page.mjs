// What you see if you open the yard server's address in a browser: how long it takes to get there and back from where you are.
export const PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Donga Drifta yard server</title>
<style>
body{margin:0;min-height:100vh;box-sizing:border-box;padding:20px;display:grid;place-content:center;text-align:center;background:#1c1a16;color:#f4ecdb;font:18px/1.5 system-ui,sans-serif}
p{margin:4px 0}.ms{font-size:84px;font-weight:800;line-height:1.1;font-variant-numeric:tabular-nums}.ms small{font-size:28px;font-weight:600}.how{font-size:22px;font-weight:700}.dim{color:#b8ad97}
</style></head><body><p class="dim">The Donga Drifta yard server is up.</p><p class="ms"><span id="ms">…</span><small> ms</small></p><p class="how" id="how">Seeing how far away it is</p><p class="dim" id="where"></p>
<script>
const TOWN={SYD:'Sydney',MEL:'Melbourne',BNE:'Brisbane',PER:'Perth',ADL:'Adelaide',CBR:'Canberra',HBA:'Hobart',AKL:'Auckland',CHC:'Christchurch',SIN:'Singapore',HKG:'Hong Kong',NRT:'Tokyo',KIX:'Osaka',LAX:'Los Angeles',SJC:'San Jose',SEA:'Seattle',DFW:'Dallas',ORD:'Chicago',EWR:'New York',IAD:'Washington',LHR:'London',FRA:'Frankfurt',AMS:'Amsterdam'};
const show=(id,t)=>{document.getElementById(id).textContent=t},town=c=>TOWN[c]||c;
(async()=>{const all=[];try{for(let i=0;i<16;i++){const t=performance.now(),r=await(await fetch('/ping?'+i,{cache:'no-store'})).json();if(i>2)all.push(performance.now()-t);   // (the first few are still connecting)
if(all.length){const ms=Math.round([...all].sort((a,b)=>a-b)[all.length>>1]);show('ms',ms);if(all.length>5)show('how',ms<80?'Quick. This will do nicely':ms<150?'Not bad':'Slow. You’re being sent the long way round');}
if(r.in)show('where','You come in through '+town(r.in)+(r.yard?', and the yard’s in '+town(r.yard):''));}}catch{show('how','Lost it. Try again in a minute');}})();
</script></body></html>`;
