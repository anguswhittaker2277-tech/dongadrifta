// The hands, the local pipe and the pipe seen by another player all sample
// one timeline. Times start when the farmer reaches the working position.
import * as T from 'three';
import {rowAngle} from './wingfield.mjs?v=1';

export const SET_DOWN=2.23, FINISH=2.9;
export function ease(a,b,t){
  const u=Math.max(0,Math.min(1,(t-a)/(b-a)));
  return u*u*(3-2*u);
}

// Lift at the crown, rock the intake into the head ditch twice, and lay
// the outlet in the furrow. Pitch lowers the inlet as the far end rises.
// Seconds, vertical lift, pitch, travel along pipe towards water.
const strokes=[
  [.51,0,0,0], [.86,.26,.126,.05], [1.08,.14,.151,.24],
  [1.40,.32,.137,-.045], [1.61,.15,.155,.23],
  [1.90,.27,.145,.014], [SET_DOWN,0,0,0]
];
export function takePipe(section,row){
  const {mesh,start,rest,origin}=section,i=row-start;
  const base=new T.Matrix4().fromArray(rest,i*16);
  const node=new T.Object3D(),local=new T.Matrix4();
  const foot=new T.Vector3(.395,0,-1.43).applyMatrix4(base).add(origin);
  const hand=(side)=>['on',{
    on:node,at:[0,.82,-1.43+side*.238],d:[0,0,-side],p:[-.28,-1,0],
    e:[.8,-.15,-.6],hand:['hold',.94]
  }];
  const grips={L:hand(1),R:hand(-1),lock:true};
  const crown=new T.Vector3(0,.82,-1.43);
  function pose(t,level){
    let iKey=1;
    while(iKey<strokes.length-1 && strokes[iKey][0]<t)iKey++;
    const a=strokes[iKey-1],b=strokes[iKey],k=ease(a[0],b[0],t);
    const lerp=j=>a[j]+(b[j]-a[j])*k;
    const lift=lerp(1),travel=lerp(3);
    // Tip the intake down a little further on a shallow supply, keeping
    // it below water while the farmer raises the outlet.
    const pitch=lerp(2)+lift*.32*(1-ease(.14,.46,level));
    // Keep the mesh in its existing batch. Its parent LOD has a local
    // origin, whereas the hand solver takes world-space targets.
    node.rotation.set(pitch,0,0);
    node.position.copy(crown).applyQuaternion(node.quaternion).negate().add(crown);
    node.position.y+=lift;node.position.z+=travel;
    node.updateMatrix();local.multiplyMatrices(base,node.matrix);
    mesh.setMatrixAt(i,local);mesh.instanceMatrix.needsUpdate=true;
    node.position.setFromMatrixPosition(local).add(origin);
    node.rotation.set(pitch,rowAngle,0,'YXZ');
    return {lift,travel};
  }
  function release(){
    mesh.setMatrixAt(i,base);
    mesh.instanceMatrix.needsUpdate=true;
  }
  return {foot,yaw:rowAngle-Math.PI/2,grips,node,pose,release};
}

// Bend both legs and counterbalance at the hips. The actor's own sole
// height is applied by plant(), including for the shorter farmer rig.
export function workPose(job){
  const {t,lift,travel,pipe}=job;
  const bend=ease(0,.48,t)*(1-ease(SET_DOWN+.08,FINISH-.07,t));
  const hip=(-1.69+lift*.98)*bend,knee=(2.34-lift*.95)*bend;
  return {
    hipL:hip,hipR:hip,kneeL:knee,kneeR:knee,
    bodyZ:-.128*bend,torsoX:(1.24-.53*lift)*bend,torsoY:travel*.7,
    headX:-.28*bend,headY:travel*1.55,
    hands:t>.13 && t<SET_DOWN+.09 ? pipe.grips : null
  };
}

// Two expanding rings and a small ballistic spray, reused for each dip.
// The outlet splash is narrower so it fits between the rotorbucks.
export function splashEffect(scene){
  const root=new T.Group();
  const ring=new T.RingGeometry(.94,1,32).rotateX(-Math.PI/2);
  const mat=new T.MeshBasicMaterial({color:0xd0ece3,transparent:true,depthWrite:false});
  const rings=[new T.Mesh(ring,mat),new T.Mesh(ring,mat)];
  const drops=new T.InstancedMesh(new T.OctahedronGeometry(),mat,22);
  drops.frustumCulled=false;
  root.add(...rings,drops);scene.add(root);
  const m=new T.Matrix4();
  let time,out;
  function start(job,at){
    time=at;out=at===SET_DOWN;
    root.position.set(0,0,out?-3.32:-.36);
    job.pipe.node.localToWorld(root.position);
    root.position.y=job.pipe.foot.y+(out ? .065 : job.r.c.level*job.r.level+.012);
    root.visible=true;
    return root.position;
  }
  function step(t){
    const s=t-time;
    if(!root.visible || s<0 || s>.52){root.visible=false;return;}
    mat.opacity=.83*(1-ease(.12,.52,s));
    for(let i=0;i<rings.length;i++){
      const size=(.08+s*.73)*(1-i*.38);
      rings[i].scale.set(out?size*.35:size,1,size);
    }
    drops.count=0;
    for(let i=0;i<22;i++){
      const u=s-.012*(i%7),a=2.4*i;
      const y=(1.2+.19*(i%6))*u-4.905*u*u;
      if(y<0)continue;
      const d=(.36+.11*(i%5))*u,w=.007+.001*(i%8);
      m.makeScale(w,w*1.45,w);
      m.setPosition(Math.cos(a)*d*(out ? .48 : 1),y,Math.sin(a)*d-(out ? .53*u : 0));
      drops.setMatrixAt(drops.count++,m);
    }
    drops.instanceMatrix.needsUpdate=true;
  }
  return {start,step,hide(){root.visible=false;}};
}
