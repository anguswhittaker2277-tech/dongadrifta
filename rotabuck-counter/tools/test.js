const fs=require('fs');require(require('path').join(__dirname,'counter-core.js'));
const [file,yc,bh,x1,x2]=[process.argv[2],+process.argv[3],+process.argv[4],+process.argv[5],+process.argv[6]];
const W=320,H=568,buf=fs.readFileSync(file),N=buf.length/(W*H)|0;
const c=new RotabuckCounter(W,H,bh);c.calibrate(x1,x2,yc);
const y0=Math.round(yc-bh/2);let s;
for(let f=0;f<N;f++){const fr=new Float32Array(buf.subarray(f*W*H,(f+1)*W*H));
 s=c.push(fr); (globalThis.Y=globalThis.Y||[]).push([s.y,s.acc,s.period]); if(f%120==0)console.log(f,s.rotabucks,s.period.toFixed(1),s.quality.toFixed(2),s.vel.toFixed(1),'y',s.y.toFixed(1));}
console.log('FINAL rotabucks',s.rotabucks,'rows',s.rows,'moved',s.moved.toFixed(1));
fs.writeFileSync(process.argv[7]||require('path').join(__dirname,'track.json'),JSON.stringify(globalThis.Y));
