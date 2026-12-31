// EY Modding's John Deere A. Set the rear axle at the game origin and
// keep the paired front wheels on a common steering spindle.
import * as T from 'three';
import {GLTFLoader,MeshoptDecoder} from './vendor/loaders.mjs';
import {weathered,painted,dustUV} from './farm-paint.mjs?v=1';
import {assembly} from './implement-models.mjs?v=6';

export function buildDeereA(fetchLater,env,cpTyre) {
  const root=new T.Group(),body=new T.Group(),steer=new T.Group(),wheels=[];
  root.add(body);
  body.add(steer);
  steer.position.set(0,.356,2.23);
  const metal=color=>new T.MeshStandardMaterial({color,envMap:env,envMapIntensity:.38,roughness:.48,metalness:.22});
  const rubber=new T.MeshStandardMaterial({color:0x312d28,roughness:.91});
  const yellow=metal(0xffc911),steel=metal(0xb0ad9e),dark=metal(0x282723);
  const finish=weathered(env,.67);
  function dust(o,color=o.material.color){
    o.updateWorldMatrix(true,false);
    dustUV(o.geometry,o.matrixWorld);
    painted(o.geometry,color);
    o.material=finish;
  }
  const lamps=metal(0xdbddcc);
  lamps.emissive.setHex(0xffecbb);lamps.emissiveIntensity=0;
  let column;
  const hubs=[];
  for(const s of [1,-1])for(const rear of [true,false]){
    const spin=new T.Group(),r=rear?.755:.356;
    (rear?root:steer).add(spin);
    wheels.push({spin,r,rear});
    if(rear){
      spin.position.set(s*.85,r,0);
      const tyre=cpTyre(r,.482,.315,22,{rubber,rim:yellow,steel,dark});
      if(s<0)tyre.scale.x=-1;
      spin.add(tyre);
      hubs.push({spin,name:'backRim',tyre,s});
    }else{
      spin.position.x=s*.14;
      const ribs=assembly(spin);
      const profile=[[.204,-.058],[.243,-.073],[.285,-.079],[.33,-.066],[.344,-.046],
        [.347,.046],[.33,.066],[.285,.079],[.243,.073],[.204,.058]].map(([x,y])=>new T.Vector2(x,y));
      ribs.add(new T.LatheGeometry(profile,40),0x292726,0,0,0,0,0,Math.PI/2);
      for(const x of [-.045,0,.045])ribs.add(new T.TorusGeometry(.344,.012,6,40),0x36322b,x,0,0,0,Math.PI/2);
      ribs.build('Steering tyre');
      hubs.push({spin,name:'frontRim',s});
    }
  }
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  async function load(url){
    const response=await fetchLater(url);
    if(!response.ok)throw Error(url+' '+response.status);
    return (await loader.parseAsync(await response.arrayBuffer(),'')).scene;
  }
  load('deere-wheels.glb').then(scene=>{
    for(const {s,spin,name,tyre} of hubs){
      const rim=scene.getObjectByName(name+(s>0?'Left':'Right'));
      spin.add(rim);
      rim.traverse(o=>{if(o.isMesh)dust(o,yellow.color);});
      if(tyre)for(const part of tyre.children){
        part.visible=part.material===rubber;
        if(part.visible)dust(part);
      }
    }
  }).catch(err=>console.error('Model A rims',err));
  load('john-deere-a.glb').then(scene=>{
    scene.position.z=.87;
    const axle=scene.getObjectByName('frontAxleBone');
    column=scene.getObjectByName('steeringWheelBone');
    const fan=scene.getObjectByName('engineFanBone');
    scene.traverse(o=>{
      if(o.userData.hidden)o.visible=false;
      if(!o.isMesh)return;
      const m=o.material;
      if(m.name.endsWith('_lamp'))o.material=lamps;
      else if(m.map){
        Object.assign(m,{alphaTest:.4,transparent:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
        m.map.anisotropy=4;
      }else if(m.transparent)Object.assign(m,{depthWrite:false,opacity:.38});
      else if(m.name.endsWith('_paint'))dust(o);
      else if(m.name==='m8_plastic' && o.name==='grid_q')o.material=dark;
      else Object.assign(m,{envMap:env,envMapIntensity:.43,roughness:.46});
    });
    body.add(scene);
    machine.turnWheel=angle=>{
      // The body and steering spindle pitch about the driven axle, while
      // both rear tyres stay on the ground. Remote poses use this too.
      body.position.z=-.755*Math.sin(body.rotation.x);
      axle.rotation.y=angle;
      column.rotation.y=-angle*6;
      if(fan)fan.rotation.z=wheels[0].spin.rotation.x*5;
    };
    root.userData.ready=true;
  }).catch(err=>console.error('John Deere A',err));
  const machine={root,body,wheels,steerPivots:[steer],lamps,exhaustParent:body,exhaustTip:new T.Vector3(0,2.24,1.84)};
  return machine;
}
