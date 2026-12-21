import * as THREE from 'three';

// Local metres. The clear lane between the old chassis and water tank
// goes straight into this bay, leaving the rocket trolley on u = 0.
export const bay = {u:-7.25,v:-1.65,halfWidth:1.85,halfLength:3.35};
const cream='#ffedc8', gold='#ffbb35', teal='#123c44', ink='#101f29';

function paint(w,h,draw) {
  const c=document.createElement('canvas');
  c.width=w; c.height=h;
  draw(c.getContext('2d'));
  const map=new THREE.CanvasTexture(c);
  map.colorSpace=THREE.SRGBColorSpace;
  map.anisotropy=4;
  return map;
}

function type(g,str,x,y,size,color,width,italic=false) {
  g.fillStyle=color;
  g.textAlign='center';
  g.textBaseline='middle';
  g.font=(italic?'italic ':'')+'900 '+size+'px sans-serif';
  g.fillText(str,x,y,width);
}

// Use the existing terrain-following shed mesh, including the apron.
// Bake the pools of light, tyre wear and contact shadows once.
export function workshopSlab(eu,ev) {
  const map=paint(1536,1536,g=>{
    let seed=724;
    const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    const px=768/eu, pz=768/ev;
    g.translate(768,768);
    g.fillStyle='#9c9a91'; g.fillRect(-768,-768,1536,1536);
    const rect=(x,z,w,h,colour)=>{
      g.fillStyle=colour; g.fillRect(x*px,z*pz,w*px,h*pz);
    };
    function pool(x,z,w,h,colour) {
      g.save(); g.translate(x*px,z*pz); g.scale(w*px,h*pz);
      const v=g.createRadialGradient(0,0,.1,0,0,1);
      v.addColorStop(0,colour); v.addColorStop(1,colour.slice(0,7)+'00');
      g.fillStyle=v; g.fillRect(-1,-1,2,2); g.restore();
    }
    for (let i=0;i<350;i++)
      pool(rand()*33-16.5,rand()*34-17,.2+rand()*2,.2+rand()*2,i%2?'#40332713':'#fff7dd12');
    for (const u of [-10,0,10]) for (const v of [-12,-4,9]) pool(u,v,8,7,'#fff7d960');
    for (const u of [-15.5,15.5]) pool(u,-9,2.6,23,'#071218b0');
    pool(0,-16,33,3,'#071218d0');
    for (const [u,v,w,d] of [[-5,-15,6,1.5],[-12.4,-15,2,1.2],[-10,-15,1.4,.9],[-14.7,-10,1.6,6],
      [-9.2,-10.4,2.4,1.4],[-6.3,-7,1,.7],[-4.2,-6.3,1,1.3],[0,-8,1.45,1.4],[4.8,-15.2,2,.9],
      [8,-11,2.4,1.3],[11.4,-10,1.2,2],[13,-15,2.4,1.1],[14.8,-6.7,1,2],[9.2,9.6,3.2,1.8],
      [-11.3,7.4,3,3],[-3.5,9.2,3,2]]) pool(u,v,w,d,'#0f1a20ad');
    for (let i=-4;i<=4;i++) {
      rect(i*4,-17,.03,34,'#363b3e90'); rect(i*4+.03,-17,.02,34,'#ece9d980');
      rect(-17,i*4,34,.03,'#383e4290'); rect(-17,i*4+.03,34,.02,'#ece9d980');
    }
    const yellow='#ffd052d9', white='#fff5dacc';
    const {u,v,halfWidth:w,halfLength:d}=bay;
    rect(u-w,v-d,2*w,2*d,'#233f4f48');
    for (const s of [-1,1]) {
      rect(u+s*w-.05,v-d,.1,d*2,yellow);
      rect(u-w,v+s*d-.05,w*2,.1,yellow);
      pool(u+s*w,v,.9,1.8,'#15212ad9');
      for (let i=0;i<30;i++) {
        rect(u-1.8+i*.125,v-d+.08,.08,.24,i%2?ink:yellow);
        rect(1.05*s,-9+i*.84,.08,.47,yellow);
      }
      for (let i=0;i<110;i++) rect(u+s*.85+rand()*.24-.12,v+rand()*16-2,.055,.5+rand()*2,'#27241f12');
      for (let i=0;i<3;i++) {
        g.strokeStyle=white; g.lineWidth=6; g.beginPath();
        g.moveTo(u*px, (5+3.8*i)*pz); g.lineTo((u+.72*s)*px,(5.45+3.8*i)*pz); g.stroke();
      }
    }
    for (const [x,z,str,size] of [[u,2.55,'SERVICE',34],[0,1.5,'KEEP',27],[0,2.15,'CLEAR',25]]) {
      type(g,str,x*px,z*pz,size,white,155);
    }
    for (let i=0;i<200;i++) {
      const a=rand()*6.28, r=rand()**2;
      pool(u+Math.sin(a)*r,v-1+Math.cos(a)*r,rand()*.11+.02,rand()*.12+.02,'#3823195e');
    }
    // Break up both the paint and concrete without a separate detail map.
    const image=g.getImageData(0,0,1536,1536), data=image.data;
    for (let i=0;i<data.length;i+=4) {
      const grain=(rand()-.5)*27-(rand()<.026?42:0);
      data[i]+=grain; data[i+1]+=grain; data[i+2]+=grain;
    }
    g.putImageData(image,0,0);
  });
  return new THREE.MeshLambertMaterial({map,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
}

function enamel(g) {
  g.fillStyle=teal; g.fillRect(0,0,1024,256);
  g.strokeStyle=cream; g.lineWidth=4; g.strokeRect(9,9,1006,238);
  // Sunrise behind the windpump, with two outriggers and the tail vane.
  g.fillStyle=gold; g.beginPath(); g.arc(135,129,96,0,Math.PI*2); g.fill();
  g.save(); g.translate(119,99); g.strokeStyle=teal; g.lineWidth=8;
  for (const d of [-1,1]) {
    g.beginPath(); g.moveTo(0,0); g.lineTo(d*31,117); g.stroke();
    g.beginPath(); g.moveTo(-d*15,65); g.lineTo(d*25,100); g.stroke();
  }
  g.fillStyle=teal; g.fillRect(0,-3,78,7); g.fillRect(69,-13,27,26);
  for (let i=0;i<14;i++) {
    g.rotate(Math.PI/7); g.beginPath(); g.moveTo(0,-8); g.lineTo(0,-55); g.lineTo(18,-52); g.fill();
  }
  g.restore();
  type(g,"MATT'S",625,105,176,cream,665,true);
  type(g,'W O R K S H O P',618,202,47,gold,655);
  for (const x of [24,1000]) for (const y of [24,232]) {
    g.fillStyle=ink; g.beginPath(); g.arc(x,y,8,0,Math.PI*2); g.fill();
    g.fillStyle='#abb3b0'; g.beginPath(); g.arc(x,y-2,6,0,Math.PI*2); g.fill();
  }
}

function drawing(g) {
  g.fillStyle='#123354'; g.fillRect(0,0,768,384);
  g.fillStyle='#8ee4ff37';
  for (let i=0;i<768;i+=24) {g.fillRect(i,0,1,384);g.fillRect(0,i,768,1);}
  g.strokeStyle='#e2fffc'; g.lineWidth=3; g.strokeRect(12,12,744,360);
  type(g,'WINGFIELD    /    FLIGHT TEST',313,55,35,cream,570);
  type(g,'WF-01',661,337,32,gold,140);
  type(g,'FIN JIG     •     4 × 90°',210,335,24,cream,400);
  g.strokeRect(15,302,738,1); g.strokeRect(563,304,1,64);
  const line=coords=>{g.beginPath();for (const [x,y] of coords) g.lineTo(x,y);g.stroke();};
  for (const s of [-1,1]) {
    line([[40,180],[130,180+s*32],[470,180+s*32],[470,180],[40,180]]);
    line([[351,180+s*32],[461,180+s*82],[485,180+s*82],[456,180+s*32]]);
    for (const x of [130,162,345,424,447]) line([[x,180],[x,180+s*32]]);
  }
  for (const r of [19,41,91]) {g.beginPath();g.arc(625,178,r,0,Math.PI*2);g.stroke();}
  g.setLineDash([9,5]); line([[520,178],[730,178]]); line([[625,70],[625,285]]);
}

// All the hardware is static. Box, cylinder and pipe meshes stay direct
// children of the workshop, so the game's weldKids can batch by material.
export function fitWorkshop({root,box,cyl,solid,M,fy}) {
  const sheet=(w,h,draw)=>{
    const map=paint(w,h,draw);
    return new THREE.MeshLambertMaterial({map,emissiveMap:map,emissive:0x757575});
  };
  function panel(material,w,h,u,y,v,angle=0) {
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),material);
    mesh.position.set(u,y,v); mesh.rotation.y=angle; root.add(mesh);
  }
  function ring(x,y,z,r,t,m) {
    const mesh=new THREE.Mesh(new THREE.TorusGeometry(r,t,6,20),m);
    mesh.position.set(x,y,z); root.add(mesh);
    return mesh;
  }
  const petrol=new THREE.MeshLambertMaterial({color:0x145564});
  const back=fy(0,-15);
  // Steel kick plates, air line and frames along the corrugated walls.
  for (const [h,y,m] of [[1.1,.55,petrol],[.09,1.2,M.yellow],[.09,2.84,M.dark]]) {
    box(31,h,.08,m,0,back+y,-16.1);
    for (const d of [-1,1]) box(.08,h,18.4,m,d*15.55,back+y,-6.9);
  }
  for (const u of [-15.5,-9.39,-3.13,3.13,9.39,15.5]) {
    box(.13,6.15,.15,M.dark,u,back+3.075,-16);
  }
  const badge=sheet(1024,256,enamel);
  for (const [x,y,z,w] of [[-5,back+4.25,-15.8,8],[0,fy(0,2)+6.84,2.67,8.4]]) {
    box(w+.1,w/4+.1,.1,M.dark,x,y,z);
    panel(badge,w,w/4,x,y,z+.055);
  }
  panel(sheet(768,384,drawing),4.6,2.3,8.5,back+4.23,-15.83);
  const binTag=(number,title)=>sheet(640,128,g=>{
    g.fillStyle=ink; g.fillRect(0,0,640,128);
    g.fillStyle=gold; g.fillRect(0,0,145,128);
    type(g,number,72,67,94,ink,122,true);
    type(g,title,390,68,74,cream,445,true);
  });
  panel(binTag('02','STORES'),4.8,.96,-12.3,back+3.7,-15.8);
  panel(binTag('03','FABRICATION'),5,1,15.39,back+3.98,-10,-Math.PI/2);
  panel(binTag('04','MACHINING'),5,1,-15.39,back+3.98,-10,Math.PI/2);

  // A lighted tool wall with punched steel, drawer banks, bin lips and
  // labels. Keep the desktop clear for the belt and mission parts.
  const f=fy(-5,-15.2);
  const peg=sheet(1536,240,g=>{
    const c=g.createLinearGradient(0,0,0,240);
    c.addColorStop(0,'#ffefcd'); c.addColorStop(.4,'#989a8e'); c.addColorStop(1,'#465a5f');
    g.fillStyle=c; g.fillRect(0,0,1536,240);
    g.fillStyle='#192632b5';
    for (let y=5;y<240;y+=10) for (let x=5;x<1536;x+=10) g.fillRect(x,y,3,3);
    for (let x=0;x<1536;x+=384) g.fillRect(x,0,4,240);
  });
  panel(peg,7.99,1.19,-5,f+1.78,-15.613);
  for (const x of [-8,-6,-4,-2]) {
    box(1.98,.13,.35,petrol,x,f+2.47,-15.5);
    box(1.82,.045,.07,M.fluoro,x,f+2.41,-15.3);
  }
  for (let i=0;i<9;i++) {
    const x=-8.6+i*.12;
    ring(x,f+2.12,-15.59,.023+i*.001,.008,M.chrome);
    ring(x,f+1.98-i*.024,-15.59,.018,.007,M.chrome);
    cyl(.012,.012,.06,M.dark,x,f+2.13,-15.58,8).rotation.x=Math.PI/2;
  }
  for (const x of [-8,-5.98,-4.02,-2]) {
    box(1.82,.59,.64,M.dark,x,f+.56,-15.16);
    for (const d of [-1,1]) for (let i=0;i<4;i++) {
      const a=x+d*.45, y=f+.35+i*.14;
      box(.88,.128,.04,M.red,a,y,-14.825);
      box(.81,.022,.047,M.chrome,a,y+.039,-14.796);
      box(.13,.04,.01,M.cream,a-.28,y-.014,-14.80);
    }
  }
  for (const x of [-8.14,-3.63]) {
    const base=x<-5?1.26:1.76;
    for (let j=0;j<2;j++) {
      const y=f+base+j*.18;
      box(1.45,.026,.19,M.dark,x,y,-15.53);
      for (let i=0;i<7;i++) {
        const a=x-.6+i*.2;
        box(.18,.14,.16,[M.yellow,M.red,M.blue][(j+Math.floor(i/3))%3],a,y+.08,-15.52);
        box(.165,.044,.008,M.black,a,y+.123,-15.434);
        box(.105,.04,.01,M.cream,a,y+.047,-15.433);
      }
    }
  }
  for (const x of [-10.35,-11.56]) {
    box(.2,.15,.38,M.dark,x,back+2.15,-15.85);
    for (let k=0;k<5;k++) ring(x,back+1.84,-15.84+.038*k,.32,.023,x<-11?M.orange:M.black);
    box(.038,.57,.038,M.dark,x+.32,back+1.59,-15.66);
    box(.06,.16,.06,M.chrome,x+.32,back+1.27,-15.66);
  }

  // Machine tools and the fume extractor, well above the fin jig camera.
  const lathe=fy(4.8,-15.2);
  for (const x of [3.6,4.4,5.2,6]) {
    box(.79,.78,.41,petrol,x,lathe+2.28,-15.77);
    box(.73,.71,.03,M.green,x,lathe+2.28,-15.55);
    box(.21,.036,.045,M.chrome,x,lathe+1.99,-15.52);
    for (let i=0;i<3;i++) box(.3,.023,.02,M.dark,x,lathe+2.54-i*.045,-15.53);
  }
  box(2.9,.05,.09,M.fluoro,4.8,lathe+1.86,-15.53);
  box(2.25,.08,.14,M.dark,4.8,lathe+.7,-15.02);
  for (const x of [4.91,5.61]) {
    ring(x,lathe+1.03,-14.93,.112,.015,M.chrome);
    box(.21,.026,.032,M.chrome,x,lathe+1.03,-14.93).rotation.z=.54;
    cyl(.023,.023,.095,M.black,x+.096,lathe+1.09,-14.89).rotation.x=Math.PI/2;
  }
  const safety=sheet(512,192,g=>{
    g.fillStyle=gold; g.fillRect(0,0,512,192);
    g.lineWidth=6; g.strokeStyle=ink; g.strokeRect(10,10,492,172);
    type(g,'MIND THE SWARF',256,73,55,ink,450);
    type(g,'EYE PROTECTION REQUIRED',256,133,27,ink,450);
  });
  panel(safety,2.2,.825,4.43,back+3.86,-15.83);
  const weld=fy(8,-11);
  cyl(.145,.145,4.42,M.grey,8,weld+5.23,-11,16);
  for (let i=0;i<8;i++) cyl(.16,.16,.065,M.dark,8,weld+3.14+i*.145,-11,16);
  cyl(.21,.59,.38,petrol,8,weld+2.87,-11,16);
  cyl(.59,.59,.065,M.yellow,8,weld+2.65,-11,16);
  cyl(.555,.555,.04,M.dark,8,weld+2.595,-11,16);
  ring(8,weld+2.57,-11,.455,.024,M.fluoro).rotation.x=Math.PI/2;
  box(.41,.29,.022,M.dark,9.55,weld+.63,-11.38);
  for (let i=0;i<4;i++) box(.27,.017,.018,M.grey,9.55,weld+.55+i*.04,-11.36);
  for (const x of [9.49,9.61]) cyl(.041,.041,.04,M.red,x,weld+.72,-11.35).rotation.x=Math.PI/2;
  for (let i=0;i<3;i++) ring(8.62,weld+.58,-10.47+i*.032,.212,.018,M.rubber);
  for (const d of [-1,1]) {
    box(.23,.14,.4,M.blue,7.4+d*.16,weld+.29,-10.81);
    box(.18,.07,.025,M.cream,7.4+d*.16,weld+.3,-10.6);
  }
  // The rebuild on the engine stand. Rocker covers, exhaust primaries
  // into collectors and a round air cleaner with a chrome lid.
  const ey=fy(-6.5,-7), ex=-6.12;
  for (const d of [-1,1]) {
    box(.64,.15,.2,M.red,ex,ey+1.19,-7+d*.178).rotation.x=d*.32;
    for (const offset of [-.04,0,.04]) box(.54,.018,.012,M.chrome,ex,ey+1.267-offset*d*.32,-7+d*.19+offset);
    for (let i=0;i<4;i++) {
      const x=ex-.23+.15*i;
      cyl(.033,.033,.28,M.steel,x,ey+.885,-7+d*.285,8).rotation.x=-d*.43;
    }
    cyl(.058,.058,.6,M.dark,ex,ey+.76,-7+d*.34).rotation.z=Math.PI/2;
  }
  cyl(.12,.11,.18,M.steel,ex,ey+1.24,-7);
  cyl(.204,.204,.09,M.cream,ex,ey+1.36,-7,24);
  for (const h of [1.31,1.41]) cyl(.22,.22,.018,M.chrome,ex,ey+h,-7,24);
  for (const r of [.15,.105]) ring(ex+.32,ey+.84,-7,r,.022,M.black).rotation.y=Math.PI/2;

  // Two-post service hoist, parked with the arms folded out of the lane.
  const {u,v,halfWidth:w}=bay, y=fy(u,v);
  const hazard=sheet(256,64,g=>{
    g.fillStyle=gold; g.fillRect(0,0,256,64); g.fillStyle=ink;
    g.transform(1,0,-.65,1,0,0);
    for (let x=0;x<320;x+=64) g.fillRect(x,0,32,64);
  });
  for (const d of [-1,1]) {
    const x=u+w*d, base=fy(x,v);
    box(.68,.08,.8,M.dark,x,base+.04,v);
    box(.35,4.05,.44,M.blue,x,y+2.04,v);
    box(.29,3.68,.025,petrol,x,y+1.98,v+.225);
    for (const h of [.3,1.94,3.7]) panel(hazard,.31,.107,x,y+h,v+.245);
    box(.08,3.64,.32,M.dark,x-d*.19,y+2.04,v);
    cyl(.038,.038,3.58,M.chrome,x-d*.247,y+2.06,v);
    box(.19,.72,.55,M.blue,x-d*.26,y+.51,v);
    box(.08,.63,.36,M.rubber,x-d*.36,y+.54,v);
    solid(x,y+2.04,v,.295,2.04,.275);
    for (const s of [-1,1]) {
      const a=x-d*.27;
      box(.16,.11,1.18,M.yellow,a,y+.16,v+s*.74);
      box(.12,.075,.45,M.steel,a,y+.165,v+s*1.42);
      cyl(.105,.11,.065,M.rubber,a,y+.233,v+s*1.6);
      cyl(.085,.085,.2,M.steel,a,y+.20,v+s*.24);
      for (const t of [-1,1]) cyl(.043,.043,.04,M.chrome,x+t*.26,base+.1,v+s*.31,6);
    }
    box(.28,.62,.22,M.grey,x,y+1.39,v+.32);
    for (const [h,m] of [[1.54,M.bottle],[1.32,M.red]])
      cyl(.066,.066,.085,m,x,y+h,v+.45).rotation.x=Math.PI/2;
  }
  box(2*w+.36,.35,.45,M.blue,u,y+4.08,v);
  solid(u,y+4.08,v,w+.18,.175,.23);
  box(2.9,.035,.12,M.fluoro,u,y+3.88,v);
  panel(binTag('01','SERVICE'),2.55,.51,u,y+4.08,v+.25);
  for (const d of [-1,1]) panel(hazard,.66,.24,u+1.64*d,y+4.08,v+.24);
}
