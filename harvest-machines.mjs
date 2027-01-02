// CLAAS EVION 450 with VARIO 620. The rear axle is at zero, +Z forward, +X left.
import {GLTFLoader, MeshoptDecoder, mergeGeometries} from './vendor/loaders.mjs';
import * as T from 'three';
import {capacity,centre} from './wheat.mjs?v=2';
import {weathered,painted,dustUV} from './farm-paint.mjs?v=1';
import {assembly} from './implement-models.mjs?v=6';

const pi=Math.PI, half=pi/2, tau=2*pi, sides=[-1,1];
const red=0xce2921, cream=0xf6f5e9;
const steel=0x474b50, black=0x191e23, tyre=0x202022, silver=0xb6b9b9, dark=0x31363b;
const group=(parent,x=0,y=0,z=0)=>{
  const g=new T.Group(); g.position.set(x,y,z); parent.add(g); return g;
};
function mesh(parent,g,m,x,y,z) {
  const o=new T.Mesh(g,m); o.position.set(x,y,z); parent.add(o); return o;
}
function pipe(a,c,r,from,to) {
  const p=new T.Vector3(...from), q=new T.Vector3(...to), d=q.clone().sub(p);
  const g=new T.CylinderGeometry(r,r,d.length(),8);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()));
  a.add(g,c,...p.lerp(q,.5).toArray());
}
function sign(parent,text,x,y,z,w,h,angle=0,color='#ce231e') {
  const c=document.createElement('canvas'); c.width=512;c.height=96;
  const p=c.getContext('2d');
  p.font=(text==='CLAAS'?'':'italic ')+'900 88px sans-serif';
  p.fillStyle=color; p.textAlign='center';
  p.translate(256,0); p.scale(492/p.measureText(text).width,1);
  p.fillText(text,0,80); p.lineWidth=3; p.strokeStyle=color;p.strokeText(text,0,80);
  const map=new T.CanvasTexture(c); map.colorSpace=T.SRGBColorSpace; map.anisotropy=4;
  const label=mesh(parent,new T.PlaneGeometry(w,h),new T.MeshLambertMaterial({map,alphaTest:.4}),x,y,z);
  label.rotation.y=angle;
}

// Replace the three start-up screens on the supplied cab with live readouts.
// Remap the screen rectangles from their rest poses, seen from the driver's seat.
function monitor(o) {
  const c=document.createElement('canvas');c.width=384;c.height=178;
  const ctx=c.getContext('2d'),map=new T.CanvasTexture(c);
  map.colorSpace=T.SRGBColorSpace;
  const p=o.geometry.attributes.position, bounds=new T.Box3().setFromObject(o,true);
  const uv=new T.BufferAttribute(new Float32Array(p.count*2),2),v=new T.Vector3();
  for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);
    bounds.getParameter(v,v);
    uv.setXY(i,1-v.x,v.y);
  }
  o.geometry.setAttribute('uv',uv);
  o.material=new T.MeshBasicMaterial({map,side:T.DoubleSide,toneMapped:false});
  let before;
  return (title,text,ratio,colour)=>{
    const w=Math.round(342*ratio);
    if(before===title+text+w)return;
    before=title+text+w;
    ctx.fillStyle='#091317';ctx.fillRect(0,0,384,178);
    ctx.fillStyle=colour;ctx.fillRect(0,0,8,178);
    ctx.fillStyle='#c7d9dd';ctx.font='bold 29px sans-serif';ctx.fillText(title,23,40);
    ctx.fillStyle='#f0f4ee';ctx.font='bold 68px sans-serif';ctx.fillText(text,20,116,345);
    ctx.fillStyle='#324349';ctx.fillRect(23,138,342,16);
    ctx.fillStyle=colour;ctx.fillRect(23,138,w,16);
    map.needsUpdate=true;
  };
}

// Collapse hundreds of separate fittings into one vertex-coloured mesh per
// moving assembly. Keep the original pivots and the translucent cab glass.
function batchModel(scene,pivots,paint,lamps,env) {
  const parts=new Map(), glass=new Map(), nodes={};
  scene.updateMatrixWorld(true);
  function collect(o,parent) {
    if(o.userData.hidden || o.isSkinnedMesh || /^(feederChain|decals|night_left|night_right|decal_(left|right)1?)$/.test(o.name))return;
    if(pivots.includes(o.name)){
      const pivot=nodes[o.name]=group(parent);
      pivot.name=o.name;
      new T.Matrix4().copy(parent.matrixWorld).invert().multiply(o.matrixWorld)
        .decompose(pivot.position,pivot.quaternion,pivot.scale);
      pivot.updateWorldMatrix(false,false);
      parent=pivot;
    }
    if(o.isMesh) {
      const src=o.material, lamp=src.name==='m68_lamp';
      if(src.transparent||src.map||lamp) {
        const m=lamp?lamps:src;
        if(src.transparent){
          if(!glass.has(src)){
            const cab=src.name==='m90_lens', material=src.clone();
            if(cab)material.color.setHex(0x508797);
            Object.assign(material,{envMap:env,envMapIntensity:.94,roughness:.12,opacity:cab?.26:.4,depthWrite:false,side:T.DoubleSide});
            glass.set(src,material);
          }
          o.material=glass.get(src);
        }else o.material=m;
        if(/^start_decal[12]?_q$/.test(o.name))nodes[o.name]=monitor(o);
        parent.attach(o);
        return;
      }
      const g=new T.BufferGeometry(), raw=o.geometry;
      for(const key of ['position','normal']){
        const a=raw.attributes[key],f=new T.BufferAttribute(new Float32Array(3*a.count),3);
        for(let i=0;i<a.count;i++)f.setXYZ(i,a.getX(i),a.getY(i),a.getZ(i));
        g.setAttribute(key,f);
      }
      if(raw.index)g.setIndex(raw.index);
      else g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i));
      dustUV(g,o.matrixWorld);
      g.applyMatrix4(new T.Matrix4().copy(parent.matrixWorld).invert().multiply(o.matrixWorld));
      painted(g,src.color);
      if(!parts.has(parent))parts.set(parent,[]);
      parts.get(parent).push(g);
    }
    for(const child of [...o.children])collect(child,parent);
  }
  nodes.base=new T.Group();
  collect(scene,nodes.base);
  for(const [parent,geos] of parts)mesh(parent,mergeGeometries(geos),paint,0,0,0);
  return nodes;
}

export function buildEvion(fetchLater,env,tyreModel,ready) {
  const root=new T.Group(), body=group(root), wheels=[],rear=[];
  const paint=weathered(env), lamps=new T.MeshStandardMaterial({color:0xc4c5ba,emissive:0xfff6d2,emissiveIntensity:0});
  const mats={rubber:0x232222,rim:0xdb3418,steel:0x999990,dark:0x272527};
  for(const k in mats)mats[k]=new T.MeshStandardMaterial({color:mats[k]});
  // The pack references external tyre files. Use the game's agricultural
  // tread with the pack's 800/65R32 fronts and 500/85R24 steering tyres.
  for(const back of [false,true])for(const side of sides){
    const r=back ? .69 : .91, pivot=group(root,side*(back?1.44:1.31),r,back?0:3.56);
    if(back){pivot.name='rearSteer';rear.push(pivot);}
    const spin=group(pivot), t=tyreModel(r,back?.305:.406,back?.5:.8,back?19:23,mats);
    t.scale.x=side;spin.add(t);
    wheels.push({spin,r,rear:back});
    t.traverse(o=>{if(o.isMesh){painted(o.geometry,o.material.color);dustUV(o.geometry,o.matrix);o.material=paint;}});
  }
  const machine={root,body,lamps,wheels,steerPivots:[],exhaustTip:new T.Vector3(.96,3.86,-.78),
    animate(){},turnWheel(angle){for(const p of rear)p.rotation.y=-angle;}};
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  async function load(url,pivots){
    const response=await fetchLater(url);
    if(!response.ok)throw Error(url+' '+response.status);
    const model=await loader.parseAsync(await response.arrayBuffer(),'');
    return batchModel(model.scene,pivots,paint,lamps,env);
  }
  const flaps=['grainTankDoorFront','grainTankDoorBack','grainTankDoorLeft','grainTankDoorRight'];
  const tines=Array.from({length:6},(_,i)=>'reelTine0'+(i+1));
  Promise.all([
    load('evion450.glb',['pipe~2','feeder','doorleft','steeringWheel','grainTankAugerBase',...flaps]),
    load('vario620.glb',['reel','reelPart','drum','cutterMove',...tines])
  ]).then(([e,h])=>{
    h.base.name='cutterTable';
    e.base.position.z=1.48;body.add(e.base,h.base);
    machine.door=e.doorleft;
    const tube=e['pipe~2'], rest=tube.quaternion.clone(), axis=new T.Vector3(0,1,0);
    const reel=h.reel.rotation.x, reelEnd=h.reelPart.rotation.x, knife=h.cutterMove.position.x;
    const tank=mesh(e.base,new T.SphereGeometry(1,24,12,0,tau,0,half),grainMaterial(),-.12,3.18,1.1);
    tank.scale.set(1.13,.18,.71);
    tank.userData.noWreck=true;
    for(const s of sides){
      sign(e.base,'CLAAS',1.495*s,2.58,1.119,.818,.224,s*half);
      sign(e.base,'EVION 450',1.495*s,2.58,-.956,1.01,.195,s*half,'#252933');
      sign(h.base,'CLAAS',s*3.456,.458,-.074,.659,.169,s*half);
    }
    sign(e.base,'CLAAS',0,3.806,4.004,.611,.092);
    sign(e.base,'CLAAS',0,2.88,-4.255,.75,.162,pi);
    const hydraulics=assembly(e.base);
    for(const s of sides){
      // Vented covers behind the engine and bright lift cylinder rods.
      for(let i=0;i<13;i++)hydraulics.box(0x414537,.012,.157,.017,1.49*s,2.844,-1.32+i*.066,-.22);
      for(const z of [-1.53,-.366,.3,1.236])
        hydraulics.pin(steel,.013,.021,s*1.487,2.322,z,0,0,half);
    }
    hydraulics.build('Vents and panel fasteners');
    const rod=mesh(e.base,new T.CylinderGeometry(.026,.026,1,10),
      new T.MeshStandardMaterial({color:silver,metalness:.61,envMap:env}),0,0,0);
    rod.name='liftRod';
    const coupler=new T.Vector3(), up=new T.Vector3(0,1,0), jack=new T.Vector3(0,.64,2.16);
    const swing=new T.Quaternion(), liftAxis=new T.Vector3(1,0,0);
    let turn=0,refresh=0;
    machine.animate=(state,st,dt,driving)=>{
      refresh-=dt;
      if(driving && refresh<=0){
        refresh=.2;
        const speed=Math.abs(st.v)*3.6;
        e.start_decal_q('EVION 450',speed.toFixed(1)+' km/h',Math.min(1,speed/30),'#a6d862');
        e.start_decal1_q('VARIO 620',state.down?'Down':'Raised',state.rotor,'#f7bd52');
        const spill=state.flow===2;
        e.start_decal2_q(spill?'SPILLING':state.flow?'UNLOADING':'GRAIN TANK',Math.round(state.litres)+' L',state.litres/capacity,spill?'#fe6040':'#f7bd52');
      }
      const {pipe,open,lift,rotor,litres}=state;
      tube.quaternion.copy(rest).multiply(swing.setFromAxisAngle(axis,-pipe*105*pi/180));
      e.grainTankAugerBase.rotation.z=.576*(1-open);
      e.grainTankDoorFront.rotation.x=-2.356*(1-open);e.grainTankDoorBack.rotation.x=2.356*(1-open);
      e.grainTankDoorLeft.rotation.z=half*(1-open*open);
      e.grainTankDoorRight.rotation.z=-e.grainTankDoorLeft.rotation.z;
      tank.visible=litres>0;tank.position.y=3.04+litres/capacity;
      e.steeringWheel.rotation.z=(st.steer||0)*-5;
      // At the coupling, the feeder pivots while the table stays level.
      const angle=.337-lift*.328;
      e.feeder.rotation.x=angle;
      coupler.set(0,-.714,1.58).applyAxisAngle(liftAxis,angle).add(e.feeder.position);
      rod.position.copy(jack).lerp(coupler,.5);
      rod.scale.y=coupler.distanceTo(jack);
      rod.quaternion.setFromUnitVectors(up,coupler.sub(jack).normalize());
      h.base.position.set(0,.62-1.77*Math.sin(angle),4.12+1.77*Math.cos(angle));
      turn=(turn+dt*rotor*220*pi/180)%(tau*11);
      h.reel.rotation.x=reel+turn; h.reelPart.rotation.x=reelEnd+turn;
      for(const t of tines)h[t].rotation.x=-turn;
      h.drum.rotation.x=turn*700/220;
      h.cutterMove.position.x=knife+.036*Math.sin(turn*16);
    };
    machine.animate({pipe:0,open:0,lift:1,rotor:0,litres:0},{},0);
    root.userData.ready=true;
    ready();
  }).catch(err=>console.error('EVION 450 / VARIO 620',err));
  return machine;
}

// Finch 38 t haulout bin, tandem axles on 3 m wheel centres.
// All trailer dimensions are relative to the hitch pin.
const blue=0x1262a5, deep=0x114476, mid=0x2580bf;
export const finchSize={label:'Finch 38T',width:3.87,transport:3.87,L:centre,depth:10.15,bin:true};
function binWheel(g,x,z) {
  const s=Math.sign(x);
  g.pin(tyre,.829,.714,x,0,z,0,0,half);
  for(const face of sides) {
    g.add(new T.TorusGeometry(.665,.158,10,34),tyre,x+.229*face,0,z,0,half);
    for(let j=0;j<18;j++) {
      const t=(j+.222*face)*tau/18;
      const b=new T.BoxGeometry(.423,.103,.139);
      b.rotateY(-face*.542).translate(face*.185,.842,0).rotateX(t);
      g.add(b,0x29282a,x,0,z);
    }
  }
  g.pin(cream,.496,.808,x,0,z,0,0,half);
  g.add(new T.TorusGeometry(.476,.026,6,30),cream,x+.413*s,0,z,0,half);
  g.pin(blue,.148,.938,x,0,z,0,0,half);
  for(let i=0;i<10;i++)g.pin(steel,.022,.059,x+.414*s,.212*Math.cos(tau*i/10),z+.212*Math.sin(tau*i/10),0,0,half);
}

export function buildFinch(env) {
  const root=new T.Group(), a=assembly(root), stand=group(root);
  const z=-finchSize.L;
  root.name='Finch 38T chaser bin';
  const jack=assembly(stand);
  jack.pin(steel,.062,.54,.29,.287,-1.631);
  jack.box(blue,.286,.059,.34,.29,.039,-1.631);
  jack.build('Jack leg');
  a.pin(blue,.104,.624,.29,.783,-1.631);
  a.add(new T.TorusGeometry(.105,.046,7,24),blue,0,.548,0,half);
  a.box(blue,.341,.132,.43,0,.55,-.312);
  a.pin(black,.077,1.723,0,.737,-1.453,half);
  a.pin(0xecd643,.091,.329,0,.743,-.601,half);
  a.hose([[.09,.58,-.201],[.135,.93,-.653],[.282,.824,-1.499],[.441,1.121,-2.746]],.029);
  a.rail(deep,1.89,.58,7.563,0,1.237,z);
  // Open hopper with a sloping lower tub, rim, centre braces and rolled tarp.
  const end=[[-.896,1.461],[.896,1.461],[.907,1.877],[1.782,2.694],[1.812,2.876],[1.812,3.751],[-1.812,3.557],[-1.812,2.886],[-1.782,2.694],[-.907,1.877]];
  for(const s of sides) {
    a.rail(blue,.219,.219,2.995,s*.511,.735,-1.485,.145,-s*.306);
    a.rail(blue,.294,.556,7.684,s*.937,1.121,z);
    for(let i=0;i<9;i++) a.rail(deep,.025,.209,.557,s*1.087,1.162,-2.872-i*.779);
    a.rail(blue,.11,.552,7.352,s*.894,1.676,z);
    a.box(blue,.115,1.273,7.455,s*1.321,2.299,z,0,0,-.807*s);
    // Braced lower skins, flanged panels and rivets along the side rail.
    for(let j=0;j<=6;j++){
      const offset=z-3.548+j*1.183;
      a.rail(deep,.076,1.23,.097,s*1.398,2.264,offset,0,0,-s*.807);
      a.box(mid,.04,.845,.042,s*1.835,3.21,offset);
      for(let k=0;k<4;k++)a.pin(silver,.011,.023,s*1.854,2.878+.204*k,offset,0,0,half);
      if(j%2===0)a.box(0xe9b14f,.038,.061,.129,s*1.839,2.812,offset);
    }
    a.rail(deep,.135,.109,7.508,s*1.787,2.751,z);
    const y=3.23+s*.05;
    a.rail(blue,.117,.913+.1*s,7.456,s*1.766,y,z);
    a.rail(deep,.177,.065,7.575,s*1.762,y+.475+.05*s,z);
    a.rail(mid,.053,.072,7.434,s*1.83,y+.115,z);
    for (const h of [-.016,-.089]) a.box(cream,.014,.043,7.397,s*1.832,y+h,z);
    sign(root,'Finch',s*1.871,y+.295,z,1.739,.417,s*half,'#f9fcff');
    sign(root,'ENGINEERING',s*1.857,y-.051,z,1.469,.151,s*half,'#f3bd3f');
    sign(root,'38T',s*1.857,y+.228,z+s*3.147,.551,.215,s*half,'#ffffff');
    const wall=group(root,0,0,z+s*3.721);wall.rotation.y=half;
    const m=assembly(wall);
    m.plate(blue,0,.086,end);m.build('Hopper ends');
    for (const tx of [-.905,.905]) a.box(mid,.087,2.025,.108,tx,2.55,z+s*3.793);
    a.rail(blue,.17,.218,3.078,s*1.267,.879,z);
    a.box(black,.209,.526,.125,s*.928,1.827,z-3.82);
    for(const [dx,c] of [[-.053,red],[.053,0xff960c]])a.box(c,.072,.405,.063,s*(.928+dx),1.832,z-3.893);
  }
  for(const u of [-2.38,0,2.38])a.pin(steel,.035,3.524,0,3.582,z+u,0,0,half+.05);
  a.pin(cream,.111,7.528,-1.77,3.71,z,half);
  a.pin(deep,.209,7.326,0,1.615,z,half);
  const drums=[];
  for(const off of [-1.041,1.041]) {
    const p=assembly(root);
    for(const side of sides)binWheel(p,side*1.5,0);
    drums.push(p.build('Finch tandem',0,.895,z+off));
  }
  for (const x of [-.643,-.101]) a.pin(deep,.034,2.982,x,2.167,z-3.929);
  for(let i=0;i<9;i++)a.pin(silver,.028,.597,-.372,.796+.341*i,z-3.934,0,0,half);
  sign(root,'Finch',.394,3.221,z-3.794,.91,.426,pi,'#fff');
  sign(root,'38T',.394,2.816,z-3.787,.615,.218,pi,'#fff');
  // Split drive. The top half folds across the front face for transport.
  pipe(a,blue,.248,[-.461,1.024,-2.122],[1.467,3.29,-2.122]);
  a.pin(cream,.283,.36,-.461,1.024,-2,half);
  pipe(a,steel,.07,[.266,1.399,-2.393],[1.396,3.016,-2.386]);
  const hinge=group(root,1.467,3.29,-2.122), p=assembly(hinge);
  p.pin(blue,.255,3.442,1.721,0,0,0,0,half);
  p.pin(deep,.301,.129,.067,0,0,0,0,half);
  p.pin(deep,.315,.553,0,0,0,half);
  p.pin(silver,.079,.612,0,0,0,half);
  p.rail(blue,.537,.552,.53,3.379,-.024,0);
  p.rail(black,.462,.569,.489,3.524,-.382,0,0,0,.401);
  for(const x of [.444,1.74,2.985]){
    p.pin(deep,.268,.062,x,0,0,0,0,half);
    p.pin(silver,.272,.013,x+.02,0,0,0,0,half);
  }
  p.rail(deep,.322,.067,2.79,1.728,.263,0,0,half);
  p.hose([[.154,.212,.22],[.751,.285,.154],[2.92,.28,.154],[3.298,.118,.277]],.026);
  a.hose([[.013,.77,-1.234],[.561,.947,-1.959],[1.431,2.833,-1.846],[1.426,3.26,-1.791]],.022);
  a.hose([[.451,1.15,-2.281],[.111,1.546,-1.861],[.719,2.475,-1.841],[1.432,3.16,-1.752]],.032);
  for(const x of [-1.66,-1.19,.12,.723,1.659]){
    a.pin(steel,.029,.227,x,3.714,-2.4,half);
    a.pin(silver,.047,.032,x,3.714,-2.281,half);
  }
  for(const s of sides){
    const x=1.549*s;
    a.pin(deep,.112,1.284,x,1.808,z+3.752);
    pipe(a,steel,.043,[x,2.38,z+3.747],[x,3.589,z+3.744]);
    pipe(a,mid,.061,[s*.26,1.755,z-3.828],[x,3.547,z-3.824]);
    a.box(black,.305,.206,.079,x,2.738,z-3.822);
    a.box(red,.247,.154,.087,x,2.741,z-3.834);
    a.box(cream,.503,.247,.051,x*.768,2.132,z-3.828);
    for(let j=0;j<3;j++)a.box(red,.089,.261,.017,x*.768+(j-1)*.16,2.132,z-3.862,0,0,s*.45);
  }
  p.build('Finch folding auger');
  a.build('Finch 38T');
  const finish=weathered(env);
  root.updateMatrixWorld(true);
  root.traverse(o=>{
    if(!o.geometry?.attributes.color)return;
    dustUV(o.geometry,o.matrixWorld);o.material=finish;
  });
  const load=mesh(root,new T.SphereGeometry(1,26,9,0,tau,0,half),grainMaterial(),0,1.586,z);
  return {root,pose(low,tow,distance) {
    stand.visible=!tow;
    for(const d of drums)d.rotation.x+=distance/.895;
  },update(extension,fill) {
    hinge.rotation.z=pi+( .649-pi)*extension;
    load.visible=fill>0; load.position.y=1.632+1.867*Math.sqrt(fill);
    load.scale.set(Math.min(1.723,.59+Math.sqrt(fill)*1.76),.171+.187*fill,3.639);
  }};
}

export function buildFieldBin() {
  const root=new T.Group(), h=assembly(root);
  // Corrugated field storage with a wide hopper and sight ladder.
  h.pin(steel,1.892,.296,0,.248,0);
  h.add(new T.CylinderGeometry(1.898,1.898,2.91,48,1,true),silver,0,1.82,0);
  for(let i=0;i<28;i++)h.add(new T.TorusGeometry(1.883,.042,5,48),0x9da3a3,0,.469+i*.103,0,half);
  for(let j=0;j<10;j++)h.pin(steel,.042,3.389,1.951*Math.sin(tau*j/10),1.709,1.951*Math.cos(tau*j/10));
  h.add(new T.TorusGeometry(1.903,.081,8,48),dark,0,3.28,0,half);
  const inside=new T.MeshLambertMaterial({color:0x575759,side:T.BackSide});
  mesh(root,new T.CylinderGeometry(1.89,1.89,2.91,48,1,true),inside,0,1.82,0);
  const grain=mesh(root,new T.SphereGeometry(1,32,8,0,tau,0,half),grainMaterial(),0,.41,0);
  grain.scale.set(1.895,.168,1.895);
  for(const x of [-.267,.267])h.pin(steel,.038,3.58,x,1.817,1.996);
  for(let i=0;i<12;i++)h.pin(silver,.028,.612,0,.21+i*.291,1.996,0,0,half);
  h.box(deep,1.492,.657,.158,0,2.126,-1.902);
  sign(root,'WHEAT',0,2.141,-1.985,1.363,.408,pi,'#fff');
  h.build('Wheat field bin');
  return {root,fill(litres){
    grain.visible=litres>0;
    grain.position.y=.41+Math.min(2.66,litres/11200);
    return grain.position.y+.16;
  }};
}

let kernels;
export function grainMaterial() {
  if(kernels)return kernels;
  const c=document.createElement('canvas');c.width=c.height=256;
  const ctx=c.getContext('2d');ctx.fillStyle='#b98135';ctx.fillRect(0,0,256,256);
  let seed=167;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  for(let i=0;i<7400;i++) {
    ctx.beginPath();ctx.fillStyle='hsl('+(34+rand()*11)+' 63% '+(45+rand()*31)+'%)';
    ctx.ellipse(rand()*256,rand()*256,2.747,1.222,rand()*pi,0,tau);ctx.fill();
  }
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(7,4);
  return kernels=new T.MeshLambertMaterial({map});
}

export function grainStream(scene) {
  const n=1176, geom=new T.BufferGeometry(), pos=new T.BufferAttribute(new Float32Array(3*n),3);
  const color=new T.BufferAttribute(new Float32Array(3*n),3);
  for(let i=0;i<n;i++) {const t=.38+.62*(i%27)/27;color.setXYZ(i,t,t*.573,t*.128);}
  geom.setAttribute('position',pos.setUsage(T.DynamicDrawUsage));geom.setAttribute('color',color);
  const flow=new T.Points(geom,new T.PointsMaterial({vertexColors:true,size:.062}));
  flow.frustumCulled=false; flow.visible=false;scene.add(flow);
  let phase=0;
  return (dt,on,x,y,z,bottom)=>{
    flow.visible=!!on;
    if(!on)return;
    phase=(phase+dt*1.35)%1;
    flow.position.set(x,y,z);
    for(let i=0;i<n;i++){
      const f=(i/n+phase)%1, r=(i%13)/13*(.087+.051*f*f), angle=i*2.4;
      pos.setXYZ(i,r*Math.sin(angle),(bottom-y)*(.32*f+.68*f*f),r*Math.cos(angle));
    }
    pos.needsUpdate=true;
  };
}

// One crossed stand per two-metre cell. Draw the fine straw, seed heads and
// awns into a shared cutout atlas instead of meshing every stem in the paddock.
export function wheatStand(low) {
  const c=document.createElement('canvas');c.width=1024;c.height=512;
  const ctx=c.getContext('2d');
  let seed=417;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  for(let i=0;i<231;i++){
    const x=random()*1024,y=54+random()*122, bend=random()*108-54;
    const hue=33+random()*12,tone=45+random()*23;
    ctx.strokeStyle='hsl('+hue+' 55% '+tone+'%)';ctx.lineWidth=4;
    ctx.beginPath();ctx.moveTo(x,512);ctx.quadraticCurveTo(x,y+129,x+bend,y);ctx.stroke();
    for(let k=0;k<3;k++){
      const f=k%2?1:-1, h=y+112+k*96;
      ctx.beginPath();ctx.moveTo(x,h+37);ctx.lineTo(x+f*(19+random()*28),h-58);
      ctx.lineTo(x+f*14,h+21);ctx.fillStyle=ctx.strokeStyle;ctx.fill();
    }
    ctx.save();ctx.translate(x+bend,y);ctx.rotate(bend*.007);
    ctx.lineWidth=1;
    for(let j=0;j<11;j++){
      const d=j%2?1:-1;
      ctx.fillStyle='hsl('+hue+' 66% '+(tone+random()*18)+'%)';
      ctx.beginPath();ctx.ellipse(d*3,-j*3.7,3,6,d*.47,0,tau);ctx.fill();
      ctx.beginPath();ctx.moveTo(d*4,-j*3.7);ctx.lineTo(d*9,-j*3.7-19);ctx.stroke();
    }
    ctx.restore();
  }
  ctx.globalCompositeOperation='source-atop';
  const shade=ctx.createLinearGradient(0,0,0,512);
  shade.addColorStop(0,'#ffc84800');shade.addColorStop(1,'#432806ca');
  ctx.fillStyle=shade;ctx.fillRect(0,0,1024,512);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  map.wrapS=T.RepeatWrapping;
  const mat=new T.MeshLambertMaterial({map,alphaTest:.31,side:T.DoubleSide,emissive:0x36210a});
  // The top of a wheat stalk catches the sun from either side of a card.
  mat.onBeforeCompile=shader=>{
    const normal=T.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;','');
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',normal);
  };
  const strips=[],rows=low?4:6;
  for(const dir of [0,half])for(let i=0;i<rows;i++){
    const g=new T.PlaneGeometry(2,1.08);
    for(let j=0;j<4;j++)g.attributes.normal.setXYZ(j,0,1,0);
    const shift=random();
    for(let j=0;j<4;j++)g.attributes.uv.setX(j,shift+g.attributes.uv.getX(j));
    g.rotateX((random()-.5)*.36).translate(0,.51,(i+.45+random()*.1)*2/rows-1).rotateY(dir);
    strips.push(g);
  }
  return {geometry:mergeGeometries(strips),mat};
}
// What the header leaves behind: stalks about as high as your ankle, a foot apart. Along the rows they make a line, and across them it's one
// clump after another with dirt in between, so there's a strip of each in the picture.
export function stubbleStand(low) {
  const c=document.createElement('canvas');c.width=512;c.height=128;
  const ctx=c.getContext('2d'),rows=low?4:6;
  let seed=911;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  for(const [top,n] of [[0,250],[64,low?76:110]])for(let i=0;i<n;i++){
    const row=Math.floor(random()*rows)+.5, x=top?(row/rows+(random()+random()-1)*.2/rows)*512:random()*512;
    const y=top+8+random()**2*34,lean=(random()-.5)*(top?17:9),tone=56+random()*25;
    ctx.strokeStyle='hsl('+(36+random()*9)+' '+(38+random()*16)+'% '+tone+'%)';ctx.lineWidth=2.2+random()*1.6;
    ctx.beginPath();ctx.moveTo(x,top+64);ctx.lineTo(x+lean,y);ctx.stroke();
  }
  ctx.globalCompositeOperation='source-atop';
  for(const top of [0,64]){
    const shade=ctx.createLinearGradient(0,top,0,top+64);
    shade.addColorStop(0,'#ffe9b400');shade.addColorStop(.55,'#6a4c2812');shade.addColorStop(1,'#5a402670');
    ctx.fillStyle=shade;ctx.fillRect(0,top,512,64);
  }
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.wrapS=T.RepeatWrapping;
  const mat=new T.MeshBasicMaterial({map,alphaTest:.3,side:T.DoubleSide});      // (lit by whoever plants it, the same as the ground: see ddShadowify in index.html)
  const strips=[];
  for(const along of [true,false])for(let i=0,n=along?rows:low?3:4;i<n;i++){
    const g=new T.PlaneGeometry(2,.2),uv=g.attributes.uv,shift=along?random():0;
    for(let j=0;j<4;j++){
      uv.setXY(j,shift+uv.getX(j),(uv.getY(j)>.5?.985:.5)-(along?0:.5)+(uv.getY(j)>.5||!along?0:.01));
    }
    g.rotateX((random()-.5)*.3).translate(0,.1,along?(i+.5)*2/rows-1:(i+.3+random()*.4)*2/n-1);
    if(along)g.rotateY(half);
    strips.push(g);
  }
  return {geometry:mergeGeometries(strips),mat};
}
// Walkabout MotherBin 6000. Hitch 12.58 m ahead of the mod origin.
// The tyre file lives in the simulator. Rebuild its 385/65R22.5 wheels
// as one instanced mesh for all nine steerable axle pairs.
export function buildWalkabout(fetchLater,env) {
  const root=new T.Group(), paint=weathered(env), wheels=new T.Group();
  root.name='Walkabout MotherBin 6000';
  const rim=assembly(wheels), radius=.536;
  const profile=[[.28,-.144],[.311,-.181],[.44,-.193],[.512,-.165],[.529,-.13],
    [.529,.13],[.512,.165],[.44,.193],[.311,.181],[.28,.144]].map(p=>new T.Vector2(...p));
  rim.add(new T.LatheGeometry(profile,32),tyre,0,0,0,0,0,half);
  for(let i=-2;i<=2;i++)rim.pin(0x303033,radius,.05,.063*i,0,0,0,0,half);
  rim.pin(cream,.296,.29,0,0,0,0,0,half);
  rim.pin(steel,.211,.26,.031,0,0,0,0,half);
  rim.pin(silver,.163,.304,.032,0,0,0,0,half);
  rim.pin(blue,.084,.321,.055,0,0,0,0,half);
  for(let j=0;j<10;j++){
    const t=tau*j/10;
    rim.pin(steel,.016,.041,.192,.123*Math.sin(t),.123*Math.cos(t),0,0,half);
  }
  const wheel=rim.build('385/65 R22.5');
  const set=new T.InstancedMesh(wheel.geometry,wheel.material,18);
  set.name='Walkabout running gear';
  root.add(set);
  const axles=[8.59,6.92,5.24,3.56,1.89,-6.34,-8.02,-9.7,-11.37];
  const pose=new T.Object3D();
  let model,turn=0,towing=false,drawAngle=0;
  function roll(distance,angle){
    turn+=distance/radius;
    let i=0;
    for(const z of axles)for(const side of sides){
      pose.position.set(1.51*side,radius,z-12.58);
      pose.rotation.set(turn*side,angle*(z+1.44)/14+(side<0?pi:0),0,'YXZ');
      pose.updateMatrix();
      set.setMatrixAt(i++,pose.matrix);
    }
    set.instanceMatrix.needsUpdate=true;
  }
  roll(0,0);
  const grain=mesh(root,new T.SphereGeometry(1,32,10,0,tau,0,half),grainMaterial(),0,1,-14.02);
  grain.visible=false;
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  fetchLater('walkabout-6000.glb').then(r=>{
    if(!r.ok)throw Error(r.status);
    return r.arrayBuffer();
  }).then(bytes=>loader.parseAsync(bytes,'')).then(({scene})=>{
    // In FS these are particle emitters and material masks, not solid meshes.
    for(const key of ['effect','alphaGrid','alphaGrid1'])scene.getObjectByName(key)?.removeFromParent();
    model=batchModel(scene,['drawbar','supportArm','augerArm02','augerArm02Holder','screen','covers_opened','covers_closed'],paint,null,env);
    model.base.position.set(0,.216,-12.58);
    root.add(model.base);
    for(const s of sides){
      sign(root,'WALKABOUT',s*2.097,2.82,-13.96,4.51,.54,s*half,'#174884');
      sign(root,'MOTHER BIN   6000',s*2.097,2.413,-13.96,3.53,.207,s*half,'#333c41');
    }
    apply();
    root.userData.ready=true;
  }).catch(e=>console.error('Walkabout MotherBin',e));
  let arm=0,covered=false;
  function apply(){
    if(!model)return;
    model.augerArm02.rotation.z=2.5976*(1-arm);
    model.augerArm02Holder.rotation.z=1.14*Math.max(0,1-arm*6);
    model.screen.rotation.z=-half*Math.max(0,1-arm*6);
    model.drawbar.rotation.x=drawAngle;
    model.supportArm.rotation.z=towing?0:half;
    model.covers_opened.visible=!covered;
    model.covers_closed.visible=covered;
    grain.visible=fill>0 && !covered;
    grain.position.y=1.07+2.21*Math.sqrt(fill);
    grain.scale.set(.77+1.16*Math.sqrt(fill),.173+.133*fill,10.72);
  }
  let fill=0;
  return {root,pose(low,tow,distance,fold,angle=0,pitch=0){
    towing=!!tow;
    // Follow the Model A pin down as the tractor rears up. The frame
    // stays level on all nine axles behind the 1.83 m hinged drawbar.
    drawAngle=tow==='deereA'?Math.asin((.063-.75*Math.sin(pitch)-.298*(1-Math.cos(pitch)))/1.83):0;
    roll(distance,angle);
    apply();
  },update(extension,amount,closed){
    if(arm===extension && fill===amount && covered===closed)return;
    arm=extension;fill=amount;covered=closed;apply();
  }};
}
