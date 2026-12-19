import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// These five models have sealed bodywork or photogrammetry across the windows.
// Build the inside of just the occupied vehicle. All dimensions are metres,
// relative to eye height and seat station, with +X on the driver's left.
const profiles = {
  suv:    { name:'4WD',   width:1.84, roof:.32, hood:0x151b25, leather:0x282d31, trim:0xbabdbc, glow:'#87dbff', scale:220 },
  ute:    { name:'UTE',   width:1.85, roof:.28, hood:0xddd9ce, leather:0x393633, trim:0xa29c91, glow:'#ffb757', scale:180 },
  buggy:  { name:'SXS',   width:1.60, roof:.32, hood:0x495338, leather:0x202523, trim:0xd48736, glow:'#ffbb52', scale:240, cage:true },
  trophy: { name:'RACE',  width:1.70, roof:.26, hood:0xe9ebed, leather:0x181d25, trim:0x2764c4, glow:'#8ee7ff', scale:260, cage:true },
  truck:  { name:'DIESEL',width:2.34, roof:.58, hood:0xa3221b, leather:0x392620, trim:0x986042, glow:'#fcca76', scale:140 }
};
const rubber = 0x101419, graphite = 0x252930, alloy = 0x92989e, red = 0xc53626;
const vec = (x,y,z) => new THREE.Vector3(x,y,z);

// Bake static parts (including paint) into one mesh. Moving parts have
// their own pivots, and the backlit instrument faces use a canvas atlas.
function parts(parent) {
  const pieces = [];
  function add(g, color, x,y,z, rx=0,ry=0,rz=0) {
    if (g.index) g = g.toNonIndexed();
    g.deleteAttribute('uv');
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx,ry,rz)));
    g.translate(x,y,z);
    const c = new THREE.Color(color), rgb = new Float32Array(g.attributes.position.count*3);
    for (let i=0; i<rgb.length; i+=3) { rgb[i]=c.r; rgb[i+1]=c.g; rgb[i+2]=c.b; }
    g.setAttribute('color',new THREE.BufferAttribute(rgb,3));
    pieces.push(g);
  }
  return {
    box(c,w,h,d,x,y,z,r=0,rx=0,ry=0,rz=0) {
      add(r ? new RoundedBoxGeometry(w,h,d,1,r) : new THREE.BoxGeometry(w,h,d),c,x,y,z,rx,ry,rz);
    },
    tube(c,r,a,b) {
      const dir = b.clone().sub(a), mid = a.clone().lerp(b,.5);
      const g = new THREE.CylinderGeometry(r,r,dir.length(),12);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(vec(0,1,0),dir.normalize()));
      add(g,c,mid.x,mid.y,mid.z);
    },
    ring(c,r,t,x,y,z,arc=Math.PI*2,angle=0) {
      add(new THREE.TorusGeometry(r,t,10,56,arc),c,x,y,z,0,0,angle);
    },
    finish() {
      const m = new THREE.Mesh(mergeGeometries(pieces),new THREE.MeshPhongMaterial({
        vertexColors:true, specular:0x16191d, shininess:26
      }));
      m.userData.nodent = m.userData.noWreck = true;
      parent.add(m);
      pieces.length=0;
    }
  };
}

function instruments(parent, x, profile, heavy) {
  const cv = document.createElement('canvas'); cv.width=1024; cv.height=384;
  const c = cv.getContext('2d');
  const texture = new THREE.CanvasTexture(cv);
  texture.colorSpace=THREE.SRGBColorSpace;
  texture.generateMipmaps=false; texture.minFilter=THREE.LinearFilter;
  // The driver faces +Z, so the display's normal is -Z.
  const face = new THREE.Mesh(new THREE.PlaneGeometry(.464,.174),
    new THREE.MeshBasicMaterial({map:texture, toneMapped:false}));
  face.rotation.set(.18,Math.PI,0);
  face.position.set(x,-.243,.607);
  face.userData.nodent = face.userData.noWreck = true;
  parent.add(face);
  const ink = profile.glow;
  function label(str,x,y,px,color='white') {
    c.fillStyle=color; c.font='bold '+px+'px sans-serif'; c.fillText(str,x,y);
  }
  function dial(x,value,max,caption,rpm) {
    const a0 = .76*Math.PI, arc = 1.48*Math.PI;
    c.save(); c.translate(x,196);
    const g=c.createRadialGradient(0,0,10,0,0,168);
    g.addColorStop(0,'#303840');g.addColorStop(1,'#0c0f14');
    c.fillStyle=g;c.beginPath();c.arc(0,0,166,0,Math.PI*2);c.fill();
    c.strokeStyle='#818991';c.lineWidth=6;c.stroke();
    const steps = rpm ? max : max/20;
    for(let i=0;i<=steps*4;i++) {
      const f=i/(steps*4), a=a0+f*arc, u=Math.cos(a), v=Math.sin(a);
      const major=i%4===0, color=rpm && f>=.8 ? '#ff553b' : major ? '#fafaf8' : ink;
      c.beginPath();c.moveTo(u*152,v*152);c.lineTo(u*(major?131:140),v*(major?131:140));
      c.strokeStyle=color;c.lineWidth=major?6:3;c.stroke();
      if(major) label(String(Math.round(f*max)),u*109,v*109+8,22,color);
    }
    label(caption,0,75,18,ink);
    c.rotate(a0+Math.min(value/max,1)*arc);
    c.beginPath();c.moveTo(-22,-9);c.lineTo(145,0);c.lineTo(-22,9);c.fillStyle='#ff533c';c.fill();
    c.fillStyle='#acb2b9';c.beginPath();c.arc(0,0,16,0,Math.PI*2);c.fill();
    c.restore();
  }
  let next=0, prev='';
  return (state, time, hp, rpm, hour, night) => {
    if (time<next) return;
    next=time+.08;
    const speed=Math.round(Math.abs(state.v)*3.6), gear=state.v<-.1?'R':state.v>.1?'D':'N';
    const revs = hp<=0 ? 0 : Math.round((rpm || (heavy?620:850)+Math.min(1,speed/40)*(heavy?900:2100))/100);
    const clock=String(Math.floor(hour)).padStart(2,'0')+':'+String(Math.floor(hour*60)%60).padStart(2,'0');
    const key=[speed,gear,revs,hp,clock,night].join('/');
    if (prev===key) return;
    prev=key;
    c.fillStyle='#080b0e';c.fillRect(0,0,1024,384);
    c.textAlign='center';
    dial(182,revs/10,heavy?4:8,'x1000 RPM',true);
    dial(842,speed,profile.scale,'KM/H',false);
    c.fillStyle='#111b23';c.fillRect(369,36,286,314);
    label(clock,448,81,33,ink);label(gear,596,84,42,gear==='R'?'#ff7956':ink);
    label(String(speed),512,210,133);label('KM/H',512,250,27,ink);
    label(hp<=0?'ENGINE OFF':hp<40?'SERVICE':profile.name,512,302,27,hp<40?'#ff7448':ink);
    c.fillStyle='#43505c';c.fillRect(405,319,214,9);
    c.fillStyle=hp<40?'#ff7448':ink;c.fillRect(405,319,2.14*hp,9);
    face.material.color.setScalar(night ? .66 : 1);
    texture.needsUpdate=true;
  };
}

function buildWheel(parent, x, heavy, race) {
  const mount=new THREE.Group(), wheel=new THREE.Group();
  mount.position.set(x,heavy ? -.307 : -.294,.484);
  mount.rotation.x=heavy ? .56 : .36;
  mount.add(wheel); parent.add(mount);
  const p=parts(wheel), radius=heavy ? .205 : .181;
  p.ring(rubber,radius,.019,0,0,0);
  p.ring(0x424850,radius-.012,.002,0,0,-.014);
  if (race) p.ring(0xffb128,radius,.0205,0,0,0,.12,Math.PI/2-.06);
  for (const s of [-1,1]) {
    p.box(graphite,.155,.048,.031,s*.105,-.016,0,.01,0,0,s*.12);
    p.box(alloy,.083,.008,.01,s*.113,-.035,-.019,.003,0,0,s*.12);
    p.box(rubber,.048,.033,.014,s*.105,-.01,-.019,.005);
    for(let i=-1;i<=1;i++) p.box(i===0?alloy:0x656e77,.008,.003,.002,s*.105+i*.012,-.01,-.027);
    p.tube(rubber,.023,vec(s*.165,-.053,0),vec(s*.167,.047,0));
    p.box(graphite,.034,.146,.022,s*.032,-.108,0,.01,0,0,-s*.22);
  }
  p.box(race?0x191e24:graphite,.164,.109,.065,0,-.019,-.017,.031);
  p.ring(alloy,.022,.002,0,-.016,-.05);
  p.box(race?red:alloy,.019,.008,.003,0,-.016,-.051,.001);
  p.finish();
  return wheel;
}

// Use one small rear camera for both mirrors. Crop different sides of its
// image, reversing U for the reflection. Reuse the main shadow map.
let rear;
function mirror(shell, side, x, heavy) {
  if (!rear) rear = {
    target:new THREE.WebGLRenderTarget(384,160),
    camera:new THREE.PerspectiveCamera(41,384/160,.22,105),
    next:0, vehicle:null
  };
  const geom = new THREE.PlaneGeometry(.208, heavy ? .29 : .127);
  const uv = geom.attributes.uv;
  const fraction = heavy ? .25 : .53;
  for (let i=0; i<uv.count; i++) {
    const center = .5 + side*(heavy ? .155 : .212);
    uv.setX(i,center + (.5-uv.getX(i))*fraction);
    uv.setY(i,.50 + (uv.getY(i)-.5)*.82);
  }
  const glass = new THREE.Mesh(geom,new THREE.MeshBasicMaterial({
    map:rear.target.texture, color:0xd2dce2, toneMapped:false
  }));
  glass.material.defines={DD_NOGRADE:1};
  glass.rotation.y = Math.PI + side*.46;
  glass.position.set(x-side*.016,-.119,.758);
  shell.add(glass);
}

export function renderMirrors(renderer, scene, time, phone) {
  if (!inside || (inside===rear.vehicle && time<rear.next)) return;
  const { target, camera } = rear;
  const model = inside.model, seat=inside.seat;
  model.root.updateWorldMatrix(true,false);
  camera.position.set(0,seat.hip + .72*seat.k,-inside.spec.rear-.09).applyMatrix4(model.root.matrixWorld);
  model.root.getWorldQuaternion(camera.quaternion);
  camera.rotateX(-.108);
  const prev = renderer.getRenderTarget(), update = renderer.shadowMap.autoUpdate;
  const visible = model.root.visible;
  try {
    model.root.visible=false;
    renderer.shadowMap.autoUpdate=false;
    renderer.setRenderTarget(target);
    renderer.render(scene,camera);
    rear.vehicle=inside;
    rear.next=time+(phone ? .25 : .125);
  } finally {
    renderer.setRenderTarget(prev);
    renderer.shadowMap.autoUpdate=update;
    model.root.visible=visible;
  }
}

// Use the near end of the depth buffer for cabin geometry, so cotton and
// grass can't grow through the footwell or obscure the instruments.
function cabDepth(shader) {
  shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>', `
    #include <project_vertex>
    gl_Position.z = .12 * gl_Position.z - .88 * gl_Position.w;`);
}

// A laminated screen stays in place. Short, branching cracks fan inwards
// from the lower corner on the impact side, clear of the driver's sightline.
function screenFracture(shell, glass, roof, sill) {
  const points = [], rgb = [];
  let seed = 53;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  function branch(x,y,angle,n,fork) {
    for (let i=0; i<n; i++) {
      const len = .004 + .015*random();
      angle += (random()-.5)*.69;
      const u=x+len*Math.cos(angle), v=y+len*Math.sin(angle);
      if (u < -.095 || u > .18 || v < -.085 || v > .24) return;
      points.push(x,y,0,u,v,0);
      const c = .5+.5*random();
      rgb.push(.86*c,.95*c,c,.86*c,.95*c,c);
      if (fork && i===3) branch(u,v,angle+(random()>.5 ? .75 : -.75),5,false);
      x=u; y=v;
    }
  }
  for (let i=0; i<13; i++) branch(0,0,i*.483,3+Math.floor(random()*13),true);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  const material = new THREE.LineBasicMaterial({vertexColors:true, transparent:true, opacity:.65, depthWrite:false});
  material.onBeforeCompile=cabDepth;
  const lines = new THREE.LineSegments(geometry,material);
  lines.name='Windscreen fracture';
  lines.rotation.x=-Math.atan2(glass-.7,roof-sill);
  lines.position.set(0,-.057,glass-.263*(glass-.7)/(roof-sill)-.01);
  shell.add(lines);
  return lines;
}

function buildCab(v) {
  const profile=profiles[v.name], heavy=v.name==='truck', race=profile.cage;
  const { leather, hood, trim }=profile;
  const root=new THREE.Group(), shell=new THREE.Group();
  root.name='Cab '+v.name; root.userData.noWreck=true; root.userData.noMap=true;
  const {box,tube,finish}=parts(shell);
  const x=v.seat.x, half=profile.width/2, roof=profile.roof;
  const floor=-1.12, sill=-.32, glass=heavy ? .89 : .98;
  shell.position.set(0,v.seat.hip+.86*v.seat.k,v.seat.z+.06);
  root.add(shell);
  // The exterior is hidden for this camera. Follow its hinge (including
  // a door lost in a crash) instead of animating a second set of controls.
  const hinges=[];
  function leaf(key,x,y,z) {
    const pivot=new THREE.Group(), panel=new THREE.Group();
    pivot.position.set(x,y,z);
    panel.position.copy(pivot.position).negate();
    pivot.add(panel); shell.add(pivot);
    pivot.name='Cab hinge '+key;
    hinges.push([key,pivot]);
    return {panel,...parts(panel)};
  }
  const nose = v.spec.front-shell.position.z;
  // The bonnet drops away under the windscreen. Heavy vehicles have a
  // narrower engine cover and raised wings, race cars have external bracing.
  const hoodWidth=heavy?1.24:profile.width, depth=nose-glass+.14;
  box(hood,hoodWidth,.27,depth,0,-.445,glass+depth*.5-.12,.06,.072);
  if (heavy) {
    box(0xc7c9c9,.06,.14,.04,0,-.18,nose-.15,.02);
    for(const s of [-1,1]) {
      box(hood,.57,.28,depth,s*.88,-.64,glass+depth*.5-.12,.055,.08);
      tube(alloy,.044,vec(s*1.02,-.54,1.03),vec(s*1.02,.18,1.03));
      tube(alloy,.118,vec(s*1.02,-.48,1.03),vec(s*1.02,-.03,1.03));
    }
  } else {
    for(const s of [-1,1]) box(hood,.125,.065,depth*.83,s*half*.74,-.302,glass+depth*.44,.026,.07);
  }
  box(graphite,profile.width,.07,2.22,0,floor,-.12);
  if (v.name==='ute') {
    // Raised intake beside the driver's pillar and the rail of the bull bar.
    tube(rubber,.049,vec(-half-.02,-.48,1.19),vec(-half-.016,.171,.819));
    box(graphite,.145,.108,.213,-half-.02,.186,.854,.032);
    tube(rubber,.028,vec(-.85,-.235,nose),vec(.85,-.235,nose));
    for(const s of [-1,1]) tube(rubber,.028,vec(s*.85,-.235,nose),vec(s*.94,-.46,nose));
  }
  box(graphite,profile.width,.065,1.83,0,roof,-.13,.028);
  box(leather,profile.width,.61,.09,0,-.59,-.88);
  box(rubber,profile.width,.056,.092,0,roof-.046,.702,.016);
  box(graphite,profile.width,.06,.11,0,roof-.065,-.88);
  for(const s of [-1,1]) {
    const side=s*(half-.04);
    const foot=vec(side,sill-.065,glass), top=vec(side*.92,roof-.035,.7);
    tube(race?trim:graphite,race ? .035 : .052,foot,top);
    tube(rubber,.012,foot.clone().add(vec(-.035*s,0,0)),top.clone().add(vec(-.035*s,0,0)));
    tube(graphite,.045,vec(side,sill,-.37),vec(side,roof,-.37));
    tube(graphite,.044,vec(side,-.56,-.87),vec(side,roof,-.87));
    const key=s>0?'L':'R';
    const net=v.name==='trophy';
    const front=leaf('F'+key,side,net?sill:0,net || race ? -.37 : .923);
    const back=!race && !heavy ? leaf('R'+key,side,0,-.37) : null;
    const skin=net ? {box} : front;
    skin.box(leather,.086,.79,1.29,side,-.72,.278,.024);
    skin.box(rubber,.12,.076,1.33,side,-.34,.295,.017);
    if(net) {
      for(let i=0;i<=10;i++) front.box(rubber,.012,roof-sill-.04,.013,side,sill+(roof-sill-.04)/2,-.37+.104*i);
      for(let i=0;i<=5;i++) front.box(rubber,.014,.012,1.05,side,sill+i*(roof-sill-.04)/5,.15);
      front.box(red,.023,.041,.084,side,roof-.062,-.244);
    }
    const rearSkin=back || {box};
    rearSkin.box(leather,.086,.79,.52,side,-.72,-.63,.024);
    rearSkin.box(rubber,.12,.076,.51,side,-.34,-.625,.017);
    if(back) back.finish();
    if (race) {
      tube(trim,.03,vec(side,-.33,.84),vec(side,-.168,-.35));
      tube(trim,.03,vec(side,-.77,.76),vec(side,-.18,-.34));
      tube(trim,.029,vec(side,-.69,-.85),vec(-side,roof,-.85));
      tube(trim,.03,vec(side,roof,-.39),top);
    } else {
      front.box(leather,.16,.084,.55,side-.05*s,-.558,.15,.025);
      front.box(trim,.015,.032,.79,side-.048*s,-.428,.27,.006);
      front.box(rubber,.024,.076,.24,side-.063*s,-.443,.383,.014);
      front.box(alloy,.018,.025,.165,side-.078*s,-.444,.4,.007);
      box(graphite,.51,.032,.16,half*.52*s,roof-.068,.60,.012,-.16);
    }
    // Side mirrors and window seals.
    const mount=race ? {tube,box,panel:shell} : front;
    mount.tube(rubber,.019,vec(side,-.3,.78),vec(side+s*.175,-.155,.78));
    mount.box(rubber,.236,heavy ? .33 : .155,.067,side+s*.22,-.119,.79,.029,0,s*.46);
    mirror(mount.panel,s,side+s*.22,heavy);
    front.finish();
    // Bolstered seats with headrest mounts and contrasting seams.
    const seat=Math.abs(x)*s;
    box(leather,.49,.145,.50,seat,-.75,0,.061);
    box(leather,.476,.61,.153,seat,-.41,-.275,.07,-.14);
    for(const j of [-1,1]) {
      box(graphite,.096,.521,.178,seat+j*.20,-.404,-.214,.042,-.15);
      box(trim,.012,.492,.013,seat+j*.173,-.396,-.119,.005,-.15);
      tube(alloy,.011,vec(seat+j*.08,-.16,-.31),vec(seat+j*.08,.01,-.31));
    }
    box(leather,.277,.221,.14,seat,-.041,-.314,.046);
  }
  // Dash, glove box, kick panels and instrument binnacle.
  box(leather,profile.width,.36,.41,0,-.455,.862,.041);
  box(graphite,profile.width-.04,.071,.35,0,-.281,.865,.026,.052);
  box(trim,profile.width-.13,.018,.027,0,-.398,.649,.006);
  box(graphite,profile.width-.07,.46,.08,0,-.827,.892);
  box(rubber,.523,.223,.18,x,-.243,.706,.035,.18);
  box(graphite,.53,.028,.245,x,-.132,.719,.013,.067);
  box(rubber,.46,.19,.035,-x,-.526,.656,.014);
  box(leather,.452,.18,.038,-x,-.526,.653,.012);
  box(alloy,.101,.02,.015,-x,-.476,.63,.006);
  for(const vx of [half-.155,-half+.155,-.089,.089]) {
    box(alloy,.15,.087,.028,vx,-.341,.65,.01);
    box(rubber,.139,.074,.028,vx,-.341,.646,.009);
    for(let j=-2;j<=2;j++) box(graphite,.13,.006,.018,vx,-.341+.012*j,.628,0,.17);
    box(alloy,.025,.01,.013,vx,-.341,.621,.004);
  }
  // Switch bank, radio surround, knobs and gear selector.
  box(graphite,.366,.37,.135,0,-.577,.672,.021,.21);
  box(rubber,.302,.119,.032,0,-.464,.605,.008,.21);
  for(let i=-2;i<=2;i++) {
    box(i===0?red:graphite,.043,.027,.012,i*.053,-.49,.578,.004);
    box(i===0?0xffbd91:alloy,.018,.004,.004,i*.053,-.489,.571);
  }
  for(const a of [-.108,0,.108]) {
    tube(alloy,.043,vec(a,-.586,.57),vec(a,-.586,.60));
    tube(rubber,.038,vec(a,-.586,.554),vec(a,-.586,.57));
    box(0xdddddd,.005,.015,.005,a,-.564,.55);
  }
  box(graphite,.27,.28,.72,0,-.85,.235,.033);
  tube(graphite,.022,vec(0,-.73,.343),vec(0,-.514,.279));
  box(leather,.074,.087,.077,0,-.504,.275,.036);
  box(alloy,.056,.01,.049,0,-.461,.274,.004);
  tube(rubber,.038,vec(x,-.39,.692),vec(x,-.315,.489));
  for(const s of [-1,1]) {
    tube(graphite,.014,vec(x,-.34,.602),vec(x+s*.214,-.32,.55));
    tube(rubber,.021,vec(x+s*.17,-.323,.561),vec(x+s*.224,-.318,.55));
    box(graphite,.07,.11,.03,x+s*.094,-.934,.705,.01,.34);
  }
  if(heavy) {
    box(leather,profile.width,.15,.33,0,roof-.125,.571,.02);
    for(let i=-3;i<=3;i++) box(rubber,.207,.086,.021,i*.26,roof-.12,.404,.007);
    tube(rubber,.016,vec(0,-.28,glass),vec(0,roof,.703));
  }
  finish();
  const wheel=buildWheel(shell,x,heavy,race);
  const updatePanel=instruments(shell,x,profile,heavy);
  const wipers=[];
  if (!race) for(const s of [-1,1]) {
    const base=new THREE.Group(), arm=new THREE.Group();
    base.position.set(s*half*.49,-.275,glass-.038);
    base.rotation.x=-Math.atan2(glass-.7,roof-sill);
    const w=parts(arm);
    w.tube(rubber,.006,vec(0,0,0),vec(-.34,.046,0));
    w.box(rubber,.53,.013,.012,-.382,.051,0);
    w.finish(); base.add(arm); shell.add(base); wipers.push(arm);
  }
  root.traverse(o => {
    if (!o.isMesh) return;
    o.userData.cabDetail = o.userData.noWreck = o.userData.nodent = true;
    o.material.onBeforeCompile = cabDepth;
  });
  let phase=0, fracture;
  return { root, update(st,dt,wx,hp,rpm,screen) {
    for (const [key,pivot] of hinges) {
      const d=v.doors?.[key];
      if (!d) continue;
      pivot.visible=!d.off;
      pivot.rotation[d.axis]=d.obj.rotation[d.axis];
    }
    root.position.copy(v.model.body.position);
    root.quaternion.copy(v.model.body.quaternion);
    wheel.rotation.z=-(st.steer || 0)*(race?3.5:6.8);
    if (!race && screen && !fracture) fracture=screenFracture(shell,glass,roof,sill);
    if (fracture) {
      fracture.visible=!!screen;
      fracture.position.x=(screen || 1)*(half-.225);
      fracture.scale.x=-(screen || 1);
    }
    updatePanel(st,wx.t,hp,rpm,wx.hour, wx.hour<6 || wx.hour>18);
    if (wx.rain>.12 || phase>0) {
      phase += dt*(.55+.66*wx.rain);
      if (phase>=1) phase = wx.rain>.12 ? phase%1 : 0;
      for(const arm of wipers) arm.rotation.z=-.91*(1-Math.cos(phase*Math.PI*2));
    }
  }};
}

// Keep the scanned exteriors intact for chase view, parked machines and
// repairs. A sibling of the body follows the same suspension and roll.
const cabins = new Map();
let inside=null;
export function updateCab(v, state, dt, weather, damage, rpm, screen) {
  const next = v && profiles[v.name] ? v : null;
  if (inside && inside!==next) {
    inside.model.body.visible=true;
    cabins.get(inside).root.visible=false;
    inside=null; rear.vehicle=null;
  }
  if (!next) return;
  if (!cabins.has(v)) {
    const cabin=buildCab(v);
    cabins.set(v,cabin);
    v.model.root.add(cabin.root);
  }
  inside=v;
  const cab=cabins.get(v);
  v.model.body.visible=false;
  cab.root.visible=true;
  const health=damage ? Math.round(100*damage.hp / damage.max) : 100;
  cab.update(state,dt,weather,health,rpm,screen);
}
