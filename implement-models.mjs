// Trailed equipment, in metres. The pin is at x=z=0 and +Z points to the tractor.
// Batch the paint, weldments and hardware of each rigid part in vertex colours.
import * as T from 'three';
import { mergeGeometries, RoundedBoxGeometry } from './vendor/loaders.mjs';

const half = Math.PI/2, steel = 0x383b3e, silver = 0xc8cbd0, black = 0x1c2025;
const finish = new T.MeshPhongMaterial({vertexColors:true, specular:0x484848, shininess:38});
const iron = new T.MeshPhongMaterial({vertexColors:true, specular:0x373839, shininess:17, side:T.DoubleSide});
const sides = [-1,1];
const vec = p => new T.Vector3(...p);
function assembly(parent) {
  const parts = [];
  function add(g,colour,x=0,y=0,z=0,rx=0,ry=0,rz=0) {
    if (!g.attributes.color) {
      const c=new T.Color(colour), rgb=new Float32Array(g.attributes.position.count*3);
      for (let i=0;i<rgb.length;i+=3) c.toArray(rgb,i);
      g.setAttribute('color',new T.BufferAttribute(rgb,3));
    }
    g.rotateX(rx).rotateZ(rz).rotateY(ry).translate(x,y,z);
    g.deleteAttribute('uv');
    // Keep the index buffers on turned parts and discs. Flattening them
    // duplicates every colour and normal at every triangle corner.
    if (!g.index) g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i));
    parts.push(g);
  }
  function box(c,w,h,d,...at) { add(new T.BoxGeometry(w,h,d),c,...at); }
  function rail(c,w,h,d,...at) { add(new RoundedBoxGeometry(w,h,d,1,.009),c,...at); }
  // A profile seen side-on, with its local horizontal axis along Z.
  function plate(c,x,thickness,outline,bevel=.004) {
    const shape=new T.Shape(outline.map(([z,y])=>new T.Vector2(z,y)));
    const g=new T.ExtrudeGeometry(shape,{depth:thickness-2*bevel,bevelSize:bevel,bevelThickness:bevel,bevelSegments:1});
    g.translate(0,0,bevel-thickness/2).rotateY(-half);
    add(g,c,x);
  }
  function hose(points,r=.014,colour=black) {
    add(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(vec)),points.length*4,r,6,false),colour);
  }
  return {add,box,rail,plate,hose,
    pin:(c,r,len,...at)=>add(new T.CylinderGeometry(r,r,len,12),c,...at),
    bolt:(x,y,z,...angles)=>add(new T.CylinderGeometry(.024,.024,.026,6),silver,x,y,z,...angles),
    build(name,x=0,y=0,z=0,mat=finish) {
      const mesh=new T.Mesh(mergeGeometries(parts),mat);
      mesh.name=name;
      mesh.position.set(x,y,z);
      parent.add(mesh);
      return mesh;
    }
  };
}

// Each label is readable from outside the frame. All copies use the same texture.
const labels = new Map();
function decal(parent,text,x,y,z,w,h,yaw,colour='#fff') {
  if (!labels.has(text)) {
    const c=document.createElement('canvas'); c.width=512; c.height=64;
    const p=c.getContext('2d');
    if (text==='GESSNER') {
      p.fillStyle='white'; p.beginPath(); p.roundRect(0,0,512,64,31); p.fill();
      p.fillStyle='#171c21'; p.beginPath(); p.roundRect(5,5,502,54,26); p.fill();
    }
    p.fillStyle=colour; p.font='italic 900 54px sans-serif'; p.textAlign='center';
    p.translate(256,0); p.scale(440/p.measureText(text).width,1); p.fillText(text,0,52);
    const map=new T.CanvasTexture(c); map.colorSpace=T.SRGBColorSpace; map.anisotropy=4;
    labels.set(text,new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
  }
  const m=new T.Mesh(new T.PlaneGeometry(w,h),labels.get(text));
  m.position.set(x,y,z); m.rotation.y=yaw; parent.add(m);
}

// Rod and barrel swivel at their pins. The chrome rod retracts into the barrel.
function ram(parent,x,barrelLength) {
  const b=assembly(parent), r=assembly(parent), L=barrelLength;
  b.pin(black,.054,L,0,L/2,0);
  for (const y of [.05,L-.04]) {
    b.pin(steel,.062,.043,0,y,0);
    b.pin(silver,.02,.09,0,y,.047,half);
  }
  b.pin(steel,.056,.09,0,0,0,0,0,half);
  r.pin(silver,.03,1,0,.5,0);
  const barrel=b.build('Hydraulic cylinder',x), rod=r.build('Piston',x);
  return (y,z,endY,endZ)=>{
    barrel.position.set(x,y,z); rod.position.copy(barrel.position);
    barrel.rotation.x=rod.rotation.x=Math.atan2(endZ-z,endY-y);
    rod.scale.y=Math.hypot(endY-y,endZ-z);
  };
}

// Truck-pattern dual wheels on the ripper, wider flotation singles on the plough.
// The tyre shoulders, recessed rim, centre disc and both bead seats are turned profiles.
function wheels(parent,D) {
  const rip=D.id==='ripper', till=D.id==='tiller', paint=D.color;
  const b=assembly(parent), R=rip ? .50 : .444, sw=rip ? .116 : till ? .199 : .163, rim=rip ? .254 : .229;
  const xs=rip ? [-1.94,-1.55,1.55,1.94] : till ? [-.984,.984] : [-1.24,1.24];
  const hub=rip || till ? 0xe5e5e1 : paint;
  for(const x of xs) {
    function turn(colour,profile) {
      b.add(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),32),colour,x,0,0,0,0,half);
    }
    turn(0x242529,[[rim,-sw*.88],[rim+.06,-sw],[R-.08,-sw],[R-.032,-sw*.9],[R-.012,-sw*.77],
      [R-.012,sw*.77],[R-.032,sw*.9],[R-.08,sw],[rim+.06,sw],[rim,sw*.88]]);
    turn(hub,[[rim+.017,-sw*.92],[rim-.005,-sw*.93],[rim-.03,-sw*.78],[rim-.055,-sw*.55],
      [rim-.055,sw*.55],[rim-.03,sw*.78],[rim-.005,sw*.93],[rim+.017,sw*.92]]);
    b.pin(hub,rim-.05,.072,x,0,0,0,0,half);
    b.pin(paint,.097,sw*1.62,x,0,0,0,0,half);
    b.pin(steel,.056,sw*1.88,x,0,0,0,0,half);
    b.pin(paint,.046,sw*1.94,x,0,0,0,0,half);
    for (let i=0;i<8;i++) {
      const a=i*Math.PI/4, c=Math.cos(a), s=Math.sin(a);
      b.pin(steel,.022,.078,x,.152*c,.152*s,0,0,half);
      b.pin(silver,.013,sw*1.7,x,.076*c,.076*s,0,0,half);
    }
    for (const side of sides) {
      b.add(new T.TorusGeometry(R-.08,.005,4,32),steel,x+side*sw,0,0,0,half);
      b.add(new T.TorusGeometry(rim,.012,6,32),hub,x+side*sw*.91,0,0,0,half);
    }
    // Four bands of short, staggered tread blocks with continuous circumferential grooves.
    for (let lane=0;lane<4;lane++) for (let i=0;i<36;i++) {
      const a=(i+.45*(lane%2))*Math.PI/18, r=R-.012;
      const g=new T.BoxGeometry(sw*.38,.024,.067);
      g.rotateY(lane%2 ? .17 : -.17).translate((lane-1.5)*sw*.412,r,0).rotateX(a);
      b.add(g,0x2c2e31,x);
    }
  }
  for (const s of sides) b.pin(paint,.088,rip ? .4 : .43,s*(rip ? 1.745 : till ? .863 : 1.05),0,0,0,0,half);
  return b.build(rip?'Dual compactor wheels':'Transport wheels',0,R,0,iron);
}

// Slim, curved shanks with replaceable shin guards and worn chisel points.
// The stock is 32 mm plate. The four pairs sweep back from the centre tine.
function rhino(frame,D) {
  const b=assembly(frame), green=D.color;
  const sweep=Math.atan(.92), railLength=2.12/Math.cos(sweep);
  b.rail(green,4.25,.25,.15,0,0,-4.86);
  for (const s of sides) {
    b.rail(green,.15,.25,railLength,s*1.06,0,-3.715,0,-s*(half-sweep));
    b.rail(green,.13,.2,1.44,s*.69,0,-4.11);
    // The two wheel rams mount to the diagonal beam on plate ears.
    for (const offset of [-.065,.065]) {
      b.plate(green,s*1.745+offset,.027,[[-4.59,.06],[-4.46,.59],[-4.37,.65],[-4.28,.61],[-4.09,.08]]);
    }
    b.pin(silver,.046,.19,s*1.745,.551,-4.36,0,0,half);
    b.box(green,.24,.055,.34,s*1.745,.123,-4.34);
    for (const z of [-4.46,-4.22]) b.bolt(s*1.65,.158,z);
    b.box(0xb52816,.18,.066,.012,s*1.88,.02,-4.943);
    decal(frame,'RHINO',s*1.017,.002,-3.563,.51,.133,s*sweep);
    // Central headstock, braced back to the drawbar pivot.
    b.plate(green,s*.087,.043,[[-3.23,.06],[-2.95,.6],[-2.87,.65],[-2.79,.62],[-2.53,-.04]]);
    b.rail(green,.14,.19,.85,s*.65,0,-3.05);
    b.plate(0xffcd1a,s*.114,.012,[[-3.02,.18],[-2.92,.39],[-2.82,.18]]);
    b.box(black,.008,.072,.023,s*.122,.271,-2.92);
    b.box(black,.008,.021,.023,s*.122,.211,-2.92);
    b.hose([[s*.12,.13,-2.72],[s*.135,.42,-2.8],[s*.08,.55,-2.9],[s*.28,.31,-3.08],[s*.72,.168,-3.42],[s*1.16,.166,-3.81],
      [s*1.49,.18,-4.13],[s*1.62,.65,-4.38],[s*1.745,.59,-4.29]]);
  }
  b.pin(silver,.033,.255,0,.55,-2.875,0,0,half);
  b.rail(green,1.42,.22,.19,0,0,-2.69);
  b.box(green,.51,.24,.48,0,-.02,-2.84);
  b.pin(silver,.052,.55,0,0,-2.69,0,0,half);
  for (let i=-4;i<=4;i++) {
    const x=i*.5, z=-2.85-.46*Math.abs(i);
    b.plate(0x665e54,x,.032,[[z-.095,.23],[z+.056,.21],[z+.091,.1],[z+.065,-.38],
      [z+.086,-.55],[z+.145,-.694],[z+.27,-.846],[z+.38,-.96],[z+.25,-.993],
      [z+.055,-.845],[z-.039,-.7],[z-.093,-.54],[z-.112,-.25]]);
    b.plate(0xa9a092,x,.053,[[z+.069,-.36],[z+.09,-.52],[z+.16,-.69],[z+.26,-.81],
      [z+.226,-.848],[z+.10,-.694],[z+.042,-.54],[z+.026,-.36]]);
    b.plate(0x989184,x,.087,[[z+.204,-.845],[z+.51,-1.023],[z+.273,-1.015],[z+.156,-.90]]);
    b.plate(0xbdb8ac,x,.092,[[z+.39,-.956],[z+.52,-1.02],[z+.42,-1.02]]);
    for (const s of sides) {
      b.plate(green,x+s*.038,.035,[[z-.18,-.15],[z-.119,.212],[z-.061,.255],[z+.08,.192],[z+.175,-.15]]);
      for (const y of [-.094,.16]) b.bolt(x+s*.06,y,z-.035,0,0,half);
    }
    b.pin(silver,.036,.124,x,-.05,z+.059,0,0,half);
  }
  decal(frame,'GESSNER',0,.01,-4.939,.64,.13,Math.PI);
  b.build('Rhino frame and nine shanks');
}

// A dished 28-inch plate seen along its axle. Cut the scallops into the rim
// and follow those same notches with a narrow, polished cutting edge.
const radius=.3556;
function plateDisc(side,R=radius,steps=80) {
  const pos=[], colour=[], idx=[];
  for (let i=0;i<steps;i++) {
    const a=i*Math.PI*2/steps, r=R*(1-.118*Math.max(0,Math.cos(a*10))**.65);
    for (const [j,dist] of [.041,R*.65,r-.012,r].entries()) {
      const depth=.236*dist*dist/R;
      pos.push(side*depth,dist*Math.cos(a),dist*Math.sin(a));
      const col=new T.Color([0x27272a,0x17191d,0x373333,0x948d82][j]);
      col.toArray(colour,colour.length);
      if (j<3) {
        const v=i*4+j, n=(i+1)%steps*4+j;
        idx.push(v,v+1,n,n,v+1,n+1);
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colour,3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

function gang(frame,paint,side,count,pitch,z) {
  const pivot=new T.Group(), angle=side*.35, length=pitch*(count-1);
  pivot.position.set(side*.095,0,z);
  pivot.rotation.y=angle;
  frame.add(pivot);
  const shaft=assembly(pivot), rack=assembly(pivot), blade=plateDisc(side);
  rack.rail(paint,length+.24,.14,.15,0,-.19,0);
  shaft.pin(0x242326,.051,length+.16,0,0,0,0,0,half);
  for (let i=0;i<count;i++) {
    const x=i*pitch-length/2;
    shaft.add(blade.clone(),null,x,0,0,(i%3)*.105);
    shaft.pin(steel,.074,.07,x,0,0,0,0,half);
    if (i===0 || i===count-1 || i===Math.floor(count/2)) {
      // A pressed hanger between plates, with the bearing centred on the shaft.
      const u=x+(i===count-1 ? -.5 : .5)*pitch;
      rack.plate(paint,u,.05,[[-.08,-.24],[.085,-.24],[.081,-.72],[0,-.804],[-.075,-.72],[-.118,-.39]]);
      rack.pin(steel,.09,.092,u,-.74,0,0,0,half);
      rack.box(paint,.158,.036,.26,u,-.111,0);
      for (const s of sides) rack.bolt(u,-.08,s*.09);
    }
    // A slim scraper runs just inside the dish of each plate.
    rack.box(steel,.03,.34,.047,x+side*.079,-.405,-.101,.18);
    rack.box(0x695f50,.074,.111,.02,x+side*.069,-.55,-.141,.26);
  }
  for (const s of sides) {
    rack.box(paint,.15,.055,.49,s*.98,-.106,0);
    for (const k of sides) rack.bolt(s*.98,-.068,k*.187);
    shaft.pin(silver,.037,.095,s*(length/2+.074),0,0,0,0,half);
  }
  rack.build('Gang hangers and scrapers');
  return shaft.build(side>0?'Front discs':'Rear discs',0,-.74,0,iron);
}

// Shared tongue pivots and clevis for the levelling cylinder.
function headstock(b,paint) {
  for (const s of sides) {
    b.plate(paint,s*.48,.05,[[-2.90,.072],[-2.66,.098],[-2.42,-.02],[-2.47,-.17],[-2.83,-.13]]);
    b.pin(steel,.029,.142,s*.074,.123,-2.57);
  }
  b.plate(paint,0,.102,[[-3.18,.056],[-2.9,.376],[-2.75,.375],[-2.64,.05]]);
  b.pin(silver,.043,.143,0,.32,-2.83,0,0,half);
}

function countrywide(frame,D) {
  const b=assembly(frame), paint=D.color;
  // Two long chassis rails and an open centre with a depth cylinder and rockshaft.
  for (const s of sides) {
    const x=.92*s;
    b.rail(paint,.10,.20,4.63,x,0,-4.88);
    for (const z of [-2.72,-4.02,-5.81,-7.06]) {
      b.box(paint,.175,.026,.194,x,.106,z);
      for (const k of sides) b.bolt(x,.13,z+k*.068);
    }
    for (const z of [-3.47-s*.337,-6.29+s*.337]) {
      b.box(paint,.255,.03,.32,x,.114,z);
      for (const k of sides) b.bolt(x+k*.089,.14,z);
    }
    b.box(0xbd221a,.143,.064,.016,x,.007,-7.207);
    decal(frame,'Countrywide  Industries',s*.973,0,-4.92,2.38,.166,s*half,'#221e1a');

    const end=s===1 ? -4.14 : -4.89;
    b.hose([[s*.074,.15,-2.57],[s*.12,.19,-2.95],[s*.13,.116,-3.56],
      [s*.115,.15,-3.88],[s*.08,.31,end+.06],[s*.015,.3,end]]);
  }
  for (const z of [-2.67,-7.09]) b.rail(paint,2.16,.2,.15,0,0,z);
  headstock(b,paint);
  b.rail(paint,1.8,.14,.14,0,.01,-4.04);
  b.rail(paint,.115,.112,1.39,0,0,-3.35);
  b.pin(paint,.105,2.31,0,-.133,-5.55,0,0,half);
  b.box(paint,.16,.33,.17,0,.16,-4.045);
  b.pin(silver,.048,.19,0,.3,-4.045,0,0,half);
  b.build('Offset disc plough chassis');
  // 9 inch spacing in front, 10½ at the rear. Opposite dish and gang angles
  // return the soil displaced by the first rank.
  return [gang(frame,paint,1,19,.2286,-3.47),gang(frame,paint,-1,17,.2667,-6.29)];
}

function tongue(root,paint,length,rip) {
  const pivot=new T.Group();
  root.add(pivot);
  const b=assembly(pivot), spread=rip ? .65 : .48, start=rip ? .36 : .52;
  const angle=Math.atan2(spread,length-start);
  b.add(new T.TorusGeometry(.085,.028,7,18),steel,0,0,0,half);
  b.rail(paint,.154,.155,start+.17,0,0,-.155-start/2);
  for (const s of sides) {
    b.rail(paint,.125,.17,Math.hypot(spread,length-start),spread*s/2,0,-(start+length)/2,0,-s*angle);
    b.box(paint,.176,.2,.19,s*spread,0,-length);
    b.pin(silver,.043,.22,s*spread,0,-length,0,0,half);
    // Leave enough hose at the pin for the tractor to turn.
    const end=rip ? [s*.12,.15,-length-.03] : [s*.074,.156,-length-.04];
    b.hose([[s*.06,.114,-.18],[s*.131,.24,-.077],[s*.127,.34,-.20],[s*.104,.15,-.59],
      [s*.18,.105,-1.07],[s*(spread-.12),.103,-length+.48],[s*.24,.124,-length+.16],end],.017);
    b.pin(silver,.024,.105,s*.06,.116,-.18,.33);
    if (rip) decal(pivot,'GESSNER',s*(spread*.62+.067),0,-start-(length-start)*.62,
      .53,.088,s*(half-angle));
    b.plate(paint,s*.058,.034,[[-1.27,0],[-1.02,.19],[-.90,.16],[-.74,0]]);
  }
  b.rail(paint,spread*2,.14,.16,0,0,-length+.16);
  b.box(paint,.43,.14,.16,0,0,-1.02);
  b.pin(silver,.038,.186,0,.12,-1.02,0,0,half);
  if (rip) {
    // Sloping top member above the tow rails.
    b.rail(paint,.106,.119,1.23,0,.36,-1.58,.35);
    b.pin(silver,.043,.145,0,.57,-2.15,0,0,half);
    b.hose([[.14,.104,-1.07],[0,.36,-1.25],[0,.65,-2.06],[0,.59,-2.19]],.019);
  }
  b.build('Drawbar');
  const leg=assembly(root);
  leg.box(steel,.082,1,.082,0,.5,0);
  leg.box(steel,.26,.036,.20,0,.018,0);
  leg.box(paint,.107,.4,.11,0,.82,0);
  const stand=leg.build('Jack stand',0,0,-1.02);
  const adjust=ram(root,0,rip ? .43 : .99);
  return (h,y,tow)=>{
    const a=Math.asin((y-h)/length);
    pivot.position.y=h; pivot.rotation.x=a;
    stand.visible=!tow; stand.scale.y=h+1.02*Math.tan(a);
    const z=length*(1-Math.cos(a)), d=rip?2.15:1.02, u=rip ? .57 : .12;
    adjust(h+u*Math.cos(a)+d*Math.sin(a),u*Math.sin(a)-d*Math.cos(a),y+(rip ? .55 : .32),z-(rip?2.875:2.83));
    return z;
  };
}

// The Speedtiller's rolling baskets are open all the way through. Rings and
// spokes tie the bars to the shaft and the end plates carry the bearings.
const basketR=.29, speedR=.2794;
const sectionWidth=3, pitch=.25, hingeY=.1, bladeDrop=.675;
// In transport the underside of each wing faces out. Its lowest disc tip
// becomes the outer edge of the machine.
export const speedtillerSize={
  width:3*sectionWidth, foldWidth:sectionWidth+2*(hingeY+bladeDrop+speedR)
};
function basket(section,width) {
  const b=assembly(section), length=width-.15, earth=0x624d3a;
  b.pin(steel,.047,width-.024,0,0,0,0,0,half);
  const ribs=Math.ceil(length/.52);
  for (let i=0;i<=ribs;i++) {
    const x=length*(i/ribs-.5);
    b.add(new T.TorusGeometry(.247,.013,4,20),earth,x,0,0,0,half);
    if (!i || i===ribs || i===Math.floor(ribs/2)) {
      for (const a of [0,half]) b.box(steel,.03,.5,.042,x,0,0,a+.46);
      b.pin(steel,.084,.04,x,0,0,0,0,half);
    }
  }
  for (let i=0;i<10;i++) {
    const a=i*Math.PI/5;
    b.add(new T.CylinderGeometry(.022,.022,length+.016,7),i%2 ? earth : 0x79614c,
      0,.268*Math.cos(a),.268*Math.sin(a),0,0,half);
  }
  return b.build('Cage roller',0,-.58,-6.01);
}

// One bearing and sprung arm per blade. Share the notched disc across all
// three sections, with one instanced draw per section, even as the wings fold.
function speedSection(frame,paint) {
  const section=new T.Group(), width=sectionWidth, count=width/pitch;
  section.name='Speedtiller section';
  frame.add(section);
  const b=assembly(section), roller=basket(section,width), blade=plateDisc(1,speedR,60);
  const plates=new T.InstancedMesh(blade,iron,count*2), matrix=new T.Matrix4();
  plates.name='Speedtiller blades';
  plates.instanceMatrix.setUsage(T.DynamicDrawUsage);
  section.add(plates);
  const mounts=[], rotation=new T.Matrix4();
  for (const side of sides) {
    const z=side>0 ? -3.15 : -5.19;
    b.rail(paint,width-.035,.176,.158,0,0,z+.18);
    b.box(black,width-.013,.105,.11,0,-.148,z+.18);
    for (let i=0;i<count;i++) {
      const x=(i-(count-1)/2)*pitch, bearing=x+side*.052;
      // Offset the rear blades by half a pitch to cut between front blades.
      mounts.push({x:x-side*pitch/4,z,side});
      b.box(steel,.112,.108,.196,x,-.148,z+.18);
      b.box(black,.052,.507,.085,bearing,-.416,z+.092,.39);
      b.pin(steel,.071,.149,bearing-side*.05,-bladeDrop,z,0,side*.285,half);
      b.bolt(bearing-side*.133,-bladeDrop,z+side*.024,0,0,half);
    }
  }
  b.rail(paint,.126,.151,2.13,0,0,-3.997);
  b.hose([[0,.06,-3.01],[0,.13,-3.39],[.18,.174,-3.92],[.03,.103,-4.21],[0,.091,-5.01]]);
  b.rail(paint,width-.026,.146,.118,0,-.107,-5.78);
  b.rail(paint,width-.056,.135,.134,0,.009,-4.08);
  for (const s of sides) {
    const x=s*(width/2-.095), tip=s*(width/2-.045);
    b.rail(paint,.129,.167,2.14,x,0,-4.01);
    b.plate(paint,tip,.063,[[-5.02,.061],[-5.38,.073],[-5.9,-.05],[-6.118,-.619],
      [-5.945,-.66],[-5.771,-.212],[-5.06,-.103]]);
    b.pin(steel,.076,.113,tip,-.58,-6.01,0,0,half);
    b.bolt(tip+s*.064,-.58,-6.01,0,0,half);
    b.pin(silver,.043,.145,tip,0,-5.10,0,0,half);
    for (const z of [-2.96,-4.08,-5.01]) {
      b.box(paint,.176,.023,.27,x,.091,z);
      for (const k of sides) b.bolt(x,.114,z+k*.095);
    }
    // Depth adjusters run down to the roller beam.
    const u=x*.64;
    b.plate(paint,u,.054,[[-5.2,.02],[-5.08,.24],[-4.91,.254],[-4.81,.02]]);
    b.pin(silver,.026,.865,u,.067,-5.395,half-.35);
    b.pin(black,.056,.5,u,.124,-5.244,half-.35);
    b.pin(silver,.038,.154,u,.196,-5.04,0,0,half);
    b.box(steel,.12,.143,.18,u,-.106,-5.78);
    for (const k of sides) b.pin(silver,.009,.164,u+.045*k,-.108,-5.89,-.25);
    b.hose([[u,.17,-5.13],[u*.89,.267,-5.06],[u*.8,.129,-4.91],[x,.116,-4.73],[x,.099,-4.08]]);
  }
  b.build('Speedtiller frame and individual disc arms');
  // All three sections roll at the same speed. Share the rigid geometry
  // and the animated instance buffer, keeping each wing on its own pivot.
  const rollers=[roller];
  function addWing(hinge,s) {
    const wing=section.clone();
    wing.getObjectByName(plates.name).instanceMatrix=plates.instanceMatrix;
    rollers.push(wing.getObjectByName(roller.name));
    wing.position.set(s*width/2,-hingeY,0);
    hinge.add(wing);
    return wing;
  }
  let spin=0;
  function roll(distance) {
    for (const r of rollers) r.rotation.x+=distance/basketR;
    spin+=distance*Math.cos(.285)/speedR;
    for (let i=0;i<mounts.length;i++) {
      const {x,z,side}=mounts[i];
      // Flip the dish for the second rank without reversing its travel.
      matrix.makeRotationY(side*.285+(side<0 ? Math.PI : 0));
      matrix.multiply(rotation.makeRotationX(side*spin+i*.07)).setPosition(x,-bladeDrop,z);
      plates.setMatrixAt(i,matrix);
    }
    plates.instanceMatrix.needsUpdate=true;
  }
  roll(0);
  return {roll,addWing};
}

function speedtiller(frame,D) {
  const b=assembly(frame), paint=D.color, wings=[], pivot=sectionWidth/2;
  const sections=speedSection(frame,paint);
  headstock(b,paint);
  b.rail(paint,sectionWidth-.03,.18,.165,0,0,-2.67);
  b.pin(paint,.091,2.1,0,-.105,-4.96,0,0,half);
  // The folding rams pivot on the central mast in the transverse plane.
  const mast=new T.Group();
  mast.rotation.y=half; mast.position.z=-4.08; frame.add(mast);
  for (const s of sides) {
    b.rail(paint,.117,.17,1.42,s*.477,0,-3.33);
    b.plate(paint,s*.043,.042,[[-4.53,.045],[-4.14,.89],[-4.017,.89],[-3.62,.04]]);
    b.rail(paint,.084,.098,1.22,s*.045,.406,-3.62,.68);
    b.pin(silver,.04,.223,s*.069,.824,-4.08,half);
    b.hose([[s*.074,.15,-2.57],[s*.114,.18,-2.86],[s*.39,.154,-3.23],
      [s*.39,.185,-3.73],[s*.13,.501,-3.99],[s*.146,.817,-4.08]]);
    const hinge=new T.Group(), lug=assembly(hinge);
    hinge.name='Speedtiller wing';
    hinge.position.set(s*pivot,hingeY,0);
    frame.add(hinge);
    const section=sections.addWing(hinge,s);
    for (const z of [-2.97,-4.08,-5.01]) {
      b.box(paint,.14,.119,.112,s*(pivot-.064),.084,z);
      b.pin(steel,.061,.228,s*pivot,hingeY,z,half);
      b.pin(silver,.032,.274,s*pivot,hingeY,z,half);
      for (const k of sides) lug.box(paint,.142,.125,.04,s*.066,-.015,z+k*.079);
    }
    lug.box(paint,.174,.176,.158,s*.68,.038,-4.08);
    lug.pin(silver,.041,.191,s*.68,.079,-4.08,half);
    lug.box(0xc3361e,.159,.06,.011,s*(sectionWidth-.22),-.201,-5.845);
    decal(section,'SPEEDTILLER',0,-.103,-5.842,.94,.105,Math.PI);
    decal(section,'K-LINE',s*(pivot-.029),0,-3.55,.51,.12,s*half);
    lug.build('Wing pivot plates');
    wings.push({s,hinge,move:ram(mast,0,1.18)});
  }
  decal(frame,'K-LINE',0,-.1,-5.842,.51,.118,Math.PI);
  b.build('Speedtiller mast and headstock');
  return (fold,distance)=>{
    const a=fold*half;
    for (const {s,hinge,move} of wings) {
      hinge.rotation.z=s*a;
      move(.824,s*.069,hingeY+.68*Math.sin(a)+.079*Math.cos(a),
        s*(pivot+.68*Math.cos(a)-.079*Math.sin(a)));
    }
    if (distance && fold===0) sections.roll(distance);
  };
}

// The wheel arms swing in an arc as the frame lifts. Keep the hitch eye on
// the tractor, tyres on the ground and the correct pins at both ends of each ram.
export function buildTrailedTool(D) {
  const root=new T.Group(), body=new T.Group(), rip=D.id==='ripper', till=D.id==='tiller';
  root.add(body);
  const discs=D.id==='disc' ? countrywide(body,D) : [];
  if (rip) rhino(body,D);
  const speed=till && speedtiller(body,D);
  const towBar=tongue(root,D.color,rip ? 2.69 : 2.53,rip);
  const tyres=wheels(root,D), R=tyres.position.y;
  const mount=rip ? -4.36 : till ? -4.96 : -5.55;
  const pivot=rip ? -.04 : till ? -.105 : -.133;
  const armLength=rip ? 1.12 : till ? .925 : .94;
  const axle=assembly(body), lift=[];
  for (const s of sides) {
    const x=s*(rip ? 1.745 : till ? .754 : 1.06);
    axle.rail(D.color,.12,.14,armLength,x,0,armLength/2);
    axle.pin(steel,.09,.145,x,0,0,0,0,half);
    axle.pin(silver,.044,.17,x,0,0,0,0,half);
    axle.pin(D.color,.12,.125,x,0,armLength,0,0,half);
    if (rip) lift.push(ram(body,x,.79));
  }
  // The central wheel ram pulls a crank on the rockshaft.
  const depth=discs.length && ram(body,0,.91);
  if (depth) {
    axle.box(D.color,.133,.5,.122,0,.193,-.118,-.55);
    axle.pin(silver,.048,.19,0,.47*Math.cos(.55),-.47*Math.sin(.55),0,0,half);
  }
  const arms=axle.build('Wheel arms',0,pivot,mount);
  return {root,pose(low,tow,distance,fold) {
    const y=rip ? 1.25-.62*low : till ? 1.24-.37*low : 1.37-.38*low;
    body.position.y=y;
    body.position.z=towBar(tow==='rx' ? .751 : .57,y,tow);
    const drop=y+pivot-R;
    const run=Math.sqrt(armLength*armLength-drop*drop);
    arms.rotation.x=Math.atan2(drop,run);
    tyres.position.z=body.position.z+mount+run;
    tyres.rotation.x+=distance/R;
    for (const move of lift) move(.551,mount,R-y,mount+run);
    if (depth) {
      const a=arms.rotation.x-.55;
      depth(.3,-4.045,pivot+.47*Math.cos(a),mount+.47*Math.sin(a));
      if (low>.68) for (const d of discs) d.rotation.x+=distance*Math.cos(d.parent.rotation.y)/radius;
    }
    if (speed) speed(fold,low>.85 ? distance : 0);
  }};
}

// The little tractor carries its tank on a separate front cradle. The two
// stands stay with it when parked and the mounting rails follow the bonnet.
export function buildFrontTank() {
  const root=new T.Group(), b=assembly(root), feet=assembly(root), mount=assembly(root);
  const white=0xe5e7e0, green=0x265537, brass=0xb1955d, y=1.7, R=.626;
  const profile=[];
  for (const s of sides) {
    for (let i=0;i<=10;i++) {
      const a=half*(s<0 ? 1-i/10 : i/10);
      profile.push(new T.Vector2(R*Math.cos(a),s*(1.16+.372*Math.sin(a))));
    }
  }
  b.add(new T.LatheGeometry(profile,44),white,0,y,0,0,0,half);
  for (const s of sides) {
    b.add(new T.TorusGeometry(R,.009,5,44),0xc4c5bc,s*1.16,y,0,0,half);
    b.pin(white,.083,.031,s*1.531,y,0,0,0,half);
    b.bolt(s*1.554,y,0,0,0,half);
    // Saddles, retaining bands, tie-down eyes and two low work lamps.
    b.plate(white,s*.805,.103,[[-.52,.904],[-.515,1.38],[-.384,1.194],[-.207,1.08],[.208,1.08],
      [.385,1.195],[.514,1.38],[.52,.904]]);
    b.add(new T.CylinderGeometry(.635,.635,.053,44,1,true),0xd7d9d4,s*.805,y,0,0,0,half);
    b.add(new T.TorusGeometry(.058,.019,6,16),white,s*.91,y+.657,0);
    b.box(white,.18,.04,.086,s*.91,y+.624,0);
    b.rail(green,.14,.136,1.184,s*.806,.939,0);
    b.pin(black,.122,.10,s*.512,.976,.577,half);
    b.pin(0xfff9ce,.095,.021,s*.512,.976,.635,half);
    for (let k=0;k<6;k++) b.pin(silver,.014,.018,s*.512+.06*Math.sin(k*1.047),.976+.06*Math.cos(k*1.047),.652,half);
    b.pin(steel,.021,.204,s*.512,.94,.53);
    // Painted handles and the narrow guards visible over the bonnet.
    b.plate(white,s*.455,.032,[[-.23,2.285],[-.115,2.511],[.05,2.497],[.20,2.283]]);
    b.pin(steel,.033,.17,s*.239,2.39,-.048);
    b.pin(brass,.049,.072,s*.239,2.394,-.048);
    b.add(new T.TorusGeometry(.071,.014,6,14),0xad2820,s*.239,2.51,-.048,half);
    b.box(0xab271b,.151,.018,.023,s*.239,2.51,-.048);
    for (const k of sides) {
      feet.box(steel,.076,.937,.076,s*.805,.469,k*.391);
      feet.box(0x626a65,.11,.31,.11,s*.805,.794,k*.391);
    }
    feet.box(steel,.163,.052,1.01,s*.805,.026,0);
    mount.rail(green,.151,.144,1.58,s*.365,.937,-.638);
    mount.plate(green,s*.365,.105,[[-1.445,.93],[-1.45,1.4],[-1.24,1.42],[-.639,.997]]);
    mount.hose([[s*.125,2.398,-.04],[s*.21,2.369,-.31],[s*.286,2.082,-.63],
      [s*.428,1.748,-.928],[s*.525,1.44,-1.19]],.032,s<0 ? 0x297655 : 0x216147);
  }
  b.rail(green,1.824,.142,.185,0,.944,.426);
  b.rail(green,1.825,.147,.175,0,.946,-.461);
  b.box(steel,.59,.078,.112,0,2.379,-.043);
  b.pin(silver,.062,.103,0,2.454,-.042);
  b.build('BIG N ammonia tank');
  const legs=feet.build('Tank parking stands'), rails=mount.build('Front mounting rails');
  // Curve the front lettering around the shell.
  const c=document.createElement('canvas'); c.width=768; c.height=384;
  const p=c.getContext('2d');
  p.fillStyle='#141c20'; p.font='italic 1000 217px serif'; p.fillText('BIG',48,227,436);
  p.lineJoin='round'; p.lineWidth=44; p.strokeStyle='#172327'; p.beginPath();
  p.moveTo(68,252); p.lineTo(512,252); p.lineTo(527,73); p.lineTo(665,251); p.lineTo(686,58);
  p.stroke(); p.lineWidth=27; p.strokeStyle='#51b793'; p.stroke();
  p.font='900 46px sans-serif'; p.fillText('ANHYDROUS AMMONIA',47,344,645);
  const map=new T.CanvasTexture(c); map.colorSpace=T.SRGBColorSpace; map.anisotropy=4;
  const front=new T.PlaneGeometry(1.456,.726,1,22), pos=front.attributes.position;
  for (let i=0;i<pos.count;i++) {
    const a=pos.getY(i)/R;
    pos.setXYZ(i,pos.getX(i),(R+.005)*Math.sin(a),(R+.005)*Math.cos(a));
  }
  front.computeVertexNormals();
  const mark=new T.Mesh(front,new T.MeshPhongMaterial({map,transparent:true,depthWrite:false}));
  mark.position.y=y; root.add(mark);
  return {root,legs,rails};
}

// Field 6 has one-metre cotton rows. Keep the outer half-row on each
// side in the working width, including when checking for standing plants.
const gasRows=8, gasPitch=1, gasWidth=gasRows*gasPitch;
export const gasRigSize={
  label:`${gasRows}-row gas rig`, rows:gasRows, width:gasWidth, transport:gasWidth
};

// Three-point toolbar. Its short headstock stays square to the tractor,
// including in reverse. The row units lift together at the headland.
export function buildGasRig() {
  const root=new T.Group(), bar=new T.Group();
  root.add(bar);
  const b=assembly(bar), wheels=assembly(bar), coulters=assembly(bar);
  const grey=0x849492, rust=0x72523d, worn=0x54483e;
  const edge=gasWidth/2;
  for (const z of [-.65,-1.56]) b.rail(grey,gasWidth-.02,.175,.163,0,0,z);
  for (const s of sides) {
    for (const x of [.41,1.23,2.77,edge-.23]) {
      b.rail(grey,.17,.149,1.068,s*x,.034,-1.105);
      for (const z of [-.65,-1.56]) {
        b.box(worn,.216,.026,.24,s*x,.117,z);
        for (const k of sides) b.bolt(s*x,.143,z+k*.085);
      }
    }
    b.plate(grey,s*.347,.087,[[-.84,-.09],[-.686,.416],[-.563,.53],[-.48,.516],[.036,-.128],[.036,-.212]]);
    b.pin(silver,.046,.196,s*.346,-.147,-.014,0,0,half);
    b.pin(steel,.044,.195,s*.27,.334,-.415,0,0,half);
    b.hose([[s*.132,.334,-1.01],[s*.146,.548,-.83],[s*.229,.567,-.476],[s*.212,.334,-.415]],.025);
    // White-rim gauge wheels on the front corners of the toolbar.
    const x=s*(edge-.21);
    b.plate(grey,x,.104,[[-.825,.028],[-.534,.06],[-.216,-.448],[-.378,-.529]]);
    b.pin(rust,.081,.245,x,-.425,-.329,0,0,half);
    wheels.add(new T.LatheGeometry([[.16,-.113],[.286,-.123],[.326,-.088],[.326,.088],[.286,.123],[.16,.113]]
      .map(p=>new T.Vector2(...p)),26),0x252426,x,0,0,0,0,half);
    wheels.pin(0xe1dfd1,.187,.213,x,0,0,0,0,half);
    wheels.pin(rust,.066,.256,x,0,0,0,0,half);
    for (let i=0;i<6;i++) wheels.pin(steel,.023,.224,x,.124*Math.cos(i*1.047),.124*Math.sin(i*1.047),0,0,half);
    for (let i=0;i<24;i++) {
      const a=i*Math.PI/12;
      wheels.box(steel,.184,.014,.03,x,.326*Math.cos(a),.326*Math.sin(a),a);
    }
    b.box(0xb12719,.175,.069,.014,s*(edge-.186),.012,-1.648);
  }
  b.pin(steel,.067,.877,0,.43,-.625,0,0,half);
  b.rail(grey,.155,.125,.954,0,.015,-1.12);
  b.pin(grey,.124,.272,0,.176,-1.12);
  b.pin(0x39534f,.171,.082,0,.32,-1.12);
  for (let i=0;i<gasRows;i++) {
    const x=(i+.5)*gasPitch-edge;
    b.hose([[.035*x,.331,-1.14],[.41*x,.478,-1.23],[.78*x,.226,-1.26],
      [x,.187,-1.48],[x+.057,.024,-1.854],[x+.04,-.588,-1.897]],.017);
    b.box(rust,.177,.224,.263,x,.007,-1.56);
    b.plate(worn,x,.065,[[-1.638,.085],[-1.867,.044],[-1.947,-.415],[-1.878,-.694],
      [-1.672,-.761],[-1.772,-.49],[-1.776,-.215],[-1.576,-.071]]);
    b.plate(0xa69d8f,x,.103,[[-1.895,-.677],[-1.792,-.587],[-1.5,-.754],[-1.88,-.756]]);
    b.pin(rust,.066,.216,x,-.024,-1.69,0,0,half);
    b.pin(silver,.035,.239,x,-.024,-1.69,0,0,half);
    b.pin(rust,.059,.655,x,.06,-1.121,half);
    for (let k=0;k<9;k++) b.pin(worn,.073,.032,x,.06,-.88-k*.055,half);
    b.plate(steel,x+.064,.046,[[-.788,-.021],[-.621,-.021],[-.884,-.592],[-1.003,-.572]]);
    coulters.pin(worn,.221,.017,x,0,0,0,0,half);
    coulters.add(new T.TorusGeometry(.218,.007,4,24),0xb8aa96,x,0,0,0,half);
    coulters.pin(rust,.069,.207,x,0,0,0,0,half);
  }
  b.build(gasRigSize.label);
  const tyre=wheels.build('Gauge wheels',0,-.425,-.329,iron);
  const discs=coulters.build('Coulters',0,-.536,-.923);
  const links=sides.map(s=>ram(root,s*.347,.18));
  return {root,pose(low,tow,distance) {
    const lift=tow ? 1-low : 0;
    bar.position.y=.757+.475*lift;
    bar.rotation.x=.09*lift;
    for (const move of links) move(.605,.145,bar.position.y-.142,-.058);
    if (lift<.12) {
      tyre.rotation.x+=distance/.332;
      discs.rotation.x+=distance/.224;
    }
  }};
}
