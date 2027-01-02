import * as T from 'three';
import {takePipe} from './siphon.mjs?v=1';
import {rowAngle} from './wingfield.mjs?v=1';
import {channels,channelPoint,bankHeight,cottonHeads,siphonRows} from './irrigation.mjs?v=1';

// Strip meshes keep an entire bank or water surface in one draw. Cross
// sections carry their own colour, and share a repeating gravel texture.
function strips(){
  const positions=[],colours=[],uv=[],faces=[];
  const colour=new T.Color();
  return {
    row(points,join){
      const n=positions.length/3,w=points.length;
      for(const [x,y,z,tint,u,v] of points){
        positions.push(x,y,z);uv.push(u,v);
        colour.setHex(tint);colours.push(colour.r,colour.g,colour.b);
      }
      if(join)for(let k=n;k<n+w-1;k++)faces.push(k-w,k,k+1,k-w,k+1,k-w+1);
    },
    geometry(){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      g.setAttribute('color',new T.Float32BufferAttribute(colours,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      g.setIndex(faces);g.computeVertexNormals();return g;
    }
  };
}

function grain(ripple){
  const n=128,data=new Uint8Array(n*n*4);
  let seed=982;
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const r=seed/4294967296;
    const wave=Math.sin(y*.49+2*Math.sin(x*.098+y*.15));
    const clods=28*Math.sin(.34*x+2*wave)*Math.cos(.52*y)+14*Math.sin(x*.49+.24*y);
    const v=ripple?190+27*wave+32*r:Math.min(255,99+141*r+clods);
    data.fill(v,4*(y*n+x),4*(y*n+x)+3);data[4*(y*n+x)+3]=255;
  }
  const t=new T.DataTexture(data,n,n);
  t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;
  t.wrapS=t.wrapT=T.RepeatWrapping;t.needsUpdate=true;
  return t;
}

function buildBanks(scene,height,earth,water){
  const dirt=strips(),wet=strips(),spans=[];
  let offset=0;
  for(const c of channels){
    const span=c.half-c.water,steps=Math.ceil(c.length/3);
    spans.push({c,offset,size:4*(steps+1),last:-1});
    offset+=4*(steps+1);
    const side=[[0,0x523927],[.26,0x916844],[.52,0xb08c5d],[1,0x8d704d]];
    const profile=[...side.slice().reverse().map(([d,t])=>[-c.water-d*span,t]),
      ...side.map(([d,t])=>[c.water+d*span,t])];
    for(let i=0;i<=steps;i++){
      const s=c.length*i/steps;
      dirt.row(profile.map(([d,t])=>{
        const [x,z]=channelPoint(c,s,d);
        return [x,height(x,z)+bankHeight(c,Math.abs(d))+.012,z,t,s*.5,d*.5];
      }),i>0);
      wet.row([-1,-.76,.76,1].map(f=>{
        const d=f*(c.water+.26*span*c.level/c.crest);
        const [x,z]=channelPoint(c,s,d);
        return [x,height(x,z)+c.level,z,Math.abs(f)===1?0x48594b:0x809987,d*.42,s*.36];
      }),i>0);
    }
    // Earthen end stops also cover the mouths of the buried cross pipes.
    for(const s of [0,c.length]){
      for(const top of [false,true]){
        dirt.row(profile.map(([d,t])=>{
          const [x,z]=channelPoint(c,s,d);
          const h=Math.abs(d)<=c.water?c.level+.015:bankHeight(c,Math.abs(d));
          return [x,height(x,z)+(top?h:0),z,t,d,top?1:0];
        }),top);
      }
    }
  }
  const bank=new T.Mesh(dirt.geometry(),earth),stream=new T.Mesh(wet.geometry(),water);
  bank.name='Wingfield channel banks';stream.name='Head ditches, tail drains and supply channels';
  scene.add(bank,stream);
  const pos=stream.geometry.attributes.position,full=pos.array.slice();
  stream.geometry.computeBoundingSphere();
  return state=>{
    let changed=false;
    for(const span of spans){
      const {c,offset,size}=span,h=state.level(c);
      if(span.last===h)continue;
      span.last=h;changed=true;
      const drop=c.level*(1-h)+(h<.055 ? .12 : 0);
      for(let i=offset;i<offset+size;i++)pos.setY(i,full[3*i+1]-drop);
    }
    if(changed)pos.needsUpdate=true;
  };
}

// The black siphon crosses the bank, with a short submerged intake and
// the outlet between two raised rotorbucks. The next instance shares the
// neighbouring ridge. Their spacing follows the actual crop shader.
function rowUnit(){
  const earth=strips(),tube=strips(),wet=strips();
  const sections=[[1.69,.64,.17],[2.27,.26,.42],[2.68,.08,.48],[3.10,.015,.48],
    [3.71,.01,.42],[4.5,0,.29],[5.38,0,.13],[6.18,-.02,.015]];
  for(const [i,[d,b,h]] of sections.entries()){
    earth.row([[-.41,.03,0x513223],[-.24,.76,0x82512f],[-.11,1,0xb58051],
      [.09,.96,0xb58859],[.26,.73,0x966739],[.41,.03,0x593823]].map(([x,y,t])=>
      [x+.5+.023*Math.sin(17*x+11*d),b+h*y*(1+.085*Math.cos(26*x+8*d))+.014,-d,t,x*1.35,d*.42]),i>0);
  }
  for(const [i,[d,w,h]] of [[2.65,.13,.058],[3.4,.18,.053],[5.7,.127,.031],[8,.06,.019],[9,.002,0]].entries()){
    wet.row([-1,-.7,.7,1].map(f=>[w*f,h,-d,Math.abs(f)===1?0x422b21:0x829e8e,f*.17,d]),i>0);
  }
  // Short falling stream between the raised lip and the furrow surface.
  // Batched with the live water, so a closed pipe can never pour.
  for(const [i,[d,h,w]] of [[3.09,.156,.036],[3.19,.126,.038],[3.31,.063,.05],[3.39,.047,.102]].entries()){
    wet.row([[-w,h-.026,-d,0x688880,0,d*3],[0,h+.022,-d,0xd6eff0,.2,d*3],
      [w,h-.026,-d,0x688880,.4,d*3]],i>0);
  }
  const bend=new T.CatmullRomCurve3([[0,.047,.12],[0,.57,-.49],[0,.81,-1.09],[0,.82,-1.67],
    [0,.72,-2.12],[0,.25,-2.70],[0,.146,-3.12]].map(p=>new T.Vector3(...p)));
  const ring=(p,n,r,tint,join)=>{
    const pts=[];
    for(let i=0;i<=8;i++){
      const a=i*Math.PI*.25,v=Math.sin(a)*r;
      pts.push([Math.cos(a)*r,p.y-v*n.z,p.z+v*n.y,tint,0,0]);
    }
    tube.row(pts,join);
  };
  for(let i=0;i<=12;i++){
    const k=i/12,p=bend.getPoint(k),n=bend.getTangent(k);
    ring(p,n,.052,i===5||i===6?0xffffff:0x363938,i>0);
    if(i===12){
      ring(p,n,.042,0x535955,true);
      ring(p.clone().addScaledVector(n,-.16),n,.041,0x070807,true);
    }
  }
  return [earth.geometry(),tube.geometry(),wet.geometry()];
}
// From the air the cross section and the arch still read at a distance.
// Replace the round pipe with a ribbon instead of losing entire rows.
function farUnit(){
  const low=strips();
  for(const [i,[z,h]] of [[1.9,.72],[3,.46],[6,.01]].entries()){
    low.row([[.06,.04,-z,0x402a1c,0,0],[.5,h,-z,0xa47246,.5,z],[.94,.04,-z,0x50311d,1,0]],i>0);
  }
  for(const [i,[z,h]] of [[.30,.49],[1.46,.88],[3.12,.065]].entries()){
    const t=0x191d1c,w=.065;
    low.row([[-w,h,-z,t,0,0],[w,h,-z,t,0,0]],i>0);
  }
  return low.geometry();
}
function addRows(scene,height,earth,water,metal){
  const models=rowUnit(),mats=[earth,metal,water],matrix=new T.Matrix4().makeRotationY(rowAngle);
  const low=farUnit(),sections=[];
  for(const c of cottonHeads){
    const rows=siphonRows(c);
    // The distant ground shader already supplies the beds. Cull the
    // individual hoses, outlets and ridges together by section.
    for(let i=0;i<rows.length;i+=72){
      const group=rows.slice(i,i+72),lod=new T.LOD(),near=new T.Group();
      const [ox,oz]=group[group.length>>1];
      lod.position.set(ox,0,oz);
      const far=new T.InstancedMesh(low,earth,group.length);
      group.forEach(([x,z],j)=>far.setMatrixAt(j,matrix.setPosition(x-ox,height(x,z),z-oz)));
      models.forEach((geo,k)=>{
        const mesh=new T.InstancedMesh(geo,mats[k],group.length);
        mesh.name=['Rotorbucks','Cotton siphons','Water in furrows'][k]+' · Field '+c.id;
        group.forEach(([x,z],j)=>{
          const seed=x*653.21+z*13.77;
          const m=new T.Matrix4().makeRotationY(rowAngle);
          if(k===0){
            m.scale(new T.Vector3(1,.94+.07*Math.cos(seed),1+.044*Math.sin(seed*8)));
          }else{
            // The stream starts inside this pipe. Vary its width only.
            m.elements[12]=.024*Math.sin(seed);
            if(k===2)m.scale(new T.Vector3(.89+.15*Math.sin(seed*2),1,1));
          }
          m.elements[12]+=x-ox;m.elements[13]=height(x,z);m.elements[14]=z-oz;
          mesh.setMatrixAt(j,m);
          mesh.setColorAt(j,new T.Color().setScalar(.86+.14*Math.cos(seed*4)));
        });
        if(k!==0)sections.push({id:c.id,start:i,mesh,origin:lod.position,hose:k===1,rest:mesh.instanceMatrix.array.slice()});
        near.add(mesh);
      });
      lod.addLevel(near,0);lod.addLevel(far,116,.08);lod.addLevel(new T.Group(),750,.05);scene.add(lod);
    }
  }
  const off=new T.Color(0x47473e),on=new T.Color(0x127794),waiting=new T.Color(0xbb8a4a);
  function grab(id,row){
    const section=sections.find(s=>s.hose && s.id===id && row>=s.start && row<s.start+s.mesh.count);
    return section && takePipe(section,row);
  }
  function update(state){
    for(const {id,start,mesh,hose,rest} of sections){
      const r=state.runFor(id);
      for(let i=0;i<mesh.count;i++){
        const j=start+i,primed=r.on[j],live=primed && r.running;
        const y=i*16+13;
        // The hose rests on its bank even with the prime broken. Only
        // the outlet stream drops out of view when flow ceases.
        if(!hose)mesh.instanceMatrix.array[y]=rest[y]+(live?0:-2);
        if(hose)mesh.setColorAt(i,live?on:primed?waiting:off);
      }
      mesh.instanceMatrix.needsUpdate=true;
      if(hose)mesh.instanceColor.needsUpdate=true;
    }
  }
  return {grab,update};
}

// Galvanised slide gates at the head of each run, facing the supply.
function addGates(scene,height,metal){
  const gates=channels.filter(c=>c.kind==='head');
  const parts=[
    [0,.58,0,.13,1.08,1.72,0x687772],[0,1.53,0,.15,.10,2.18,0xa4ae9f],
    [0,1.47,0,.046,1.01,.046,0x48514b],[0,1.99,0,.09,.07,.54,0xd89b37]
  ];
  for(const side of [-1,1]){
    parts.push([0,.8,side*.98,.17,1.54,.14,0x949e98],[.25,.52,side*.99,.95,.98,.24,0x8b8573]);
  }
  // Recessed concrete headwalls cover the two ends of each underpass.
  const feeds=channels.filter(c=>c.kind==='supply');
  const g=new T.InstancedMesh(new T.BoxGeometry(),metal,gates.length*parts.length+feeds.length*6);
  const m=new T.Matrix4();let index=0;
  for(const c of gates){
    const s=c.id%2?c.length-1.4:1.4;
    for(const [u,y,v,w,h,d,color] of parts){
      const [x,z]=channelPoint(c,s+u,v);
      m.makeRotationY(-Math.atan2(c.tz,c.tx)).scale(new T.Vector3(w,h,d));
      g.setMatrixAt(index,m.setPosition(x,height(x,z)+y,z));g.setColorAt(index++,new T.Color(color));
    }
  }
  const pipes=new T.InstancedMesh(new T.CylinderGeometry(.38,.38,1,16,1,true).rotateZ(-Math.PI/2),
    new T.MeshLambertMaterial({color:0x6a7470,side:T.DoubleSide}),feeds.length*2);
  let pipe=0;
  for(const c of feeds)for(const [s,sign] of [[0,1],[c.length,-1]]){
    const yRot=-Math.atan2(c.tz,c.tx);
    for(const [du,v,w,d] of [[0,0,.23,4.05],[.46,-1.69,1.18,.23],[.46,1.69,1.18,.23]]){
      const [x,z]=channelPoint(c,s+sign*du,v);
      m.makeRotationY(yRot).scale(new T.Vector3(w,1.07,d));
      g.setMatrixAt(index,m.setPosition(x,height(x,z)+.51,z));g.setColorAt(index++,new T.Color(0x968f7e));
    }
    const [x,z]=channelPoint(c,s+sign*.24);
    m.makeRotationY(yRot).scale(new T.Vector3(.84,1,1));
    pipes.setMatrixAt(pipe++,m.setPosition(x,height(x,z)+.52,z));
  }
  g.name='Irrigation slide gates';scene.add(g,pipes);
  const base=g.instanceMatrix.array.slice();
  return state=>{
    for(const r of state.runs){
      const i=r.key*parts.length;
      for(const k of [0,2,3]){
        const y=(i+k)*16+13;
        g.instanceMatrix.array[y]=base[y]+r.gate*.31;
      }
      g.setColorAt(i+3,new T.Color([0xb34c32,0xddaf40,0x30aa97][r.gate]));
    }
    g.instanceMatrix.needsUpdate=g.instanceColor.needsUpdate=true;
  };
}

export function buildIrrigation(scene,height){
  const earth=new T.MeshLambertMaterial({vertexColors:true,map:grain(false),side:T.DoubleSide});
  const metal=new T.MeshPhongMaterial({vertexColors:true,shininess:28,side:T.DoubleSide});
  const ripple=grain(true);
  const water=new T.MeshPhongMaterial({vertexColors:true,map:ripple,specular:0x586c6a,shininess:48,side:T.DoubleSide});
  const banks=buildBanks(scene,height,earth,water);
  const hoses=addRows(scene,height,earth,water,metal);
  const gates=addGates(scene,height,new T.MeshLambertMaterial());
  // A texel per furrow, addressed by the same coordinates as the bed
  // shader. Share one small texture rather than drawing 1,642 long planes.
  const data=new Float32Array(1024*4*cottonHeads.length);
  const rows=new T.DataTexture(data,1024,cottonHeads.length,T.RGBAFormat,T.FloatType);
  let rev=-1,change=-1;
  function update(state,dt){
    ripple.offset.y=(ripple.offset.y+dt*.19)%1;
    if(change!==state.change){
      change=state.change;
      gates(state);hoses.update(state);
    }
    if(rev===state.revision)return;
    rev=state.revision;
    banks(state);
    cottonHeads.forEach((c,k)=>{
      const r=state.runFor(c.id);
      for(let j=0;j<r.rows.length;j++){
        const i=4*(k*1024+r.first+768+j),z=r.rows[j][1];
        data[i]=z;
        data[i+1]=z-r.wet[j]*(z-r.ends[j]);
        data[i+2]=r.running && r.on[j]?1:0;
        data[i+3]=r.wet[j];
      }
    });
    rows.needsUpdate=true;
  }
  return {rows,update,grab:hoses.grab};
}
