import * as T from 'three';
import {fields, storages} from './wingfield.mjs?v=1';

// One set of two-sided plates and posts for the entrances along both spines.
export function farmFurniture(scene,height,water){
  const c=document.createElement('canvas');
  c.width=1024;c.height=512;
  const ctx=c.getContext('2d'),verts=[],uv=[],index=[];
  const posts=new T.InstancedMesh(new T.BoxGeometry(.103,1.35,.103),
    new T.MeshLambertMaterial({color:0x70553a}),fields.length*2);
  const m=new T.Matrix4();
  for(const [i,f] of fields.entries()){
    const right=f.id%2===1;
    // Field 3 has a bevel at the north-west corner.
    const p=f.poly,j=f.id===3?2:1;
    const a=right?p[j]:p[0],b=right?p[j+1]:p.at(-1);
    // Set back into the field to leave space for the turning circle of a header.
    const x=a[0]+(right?-2:2)+(b[0]-a[0])*.14,z=a[1]+(b[1]-a[1])*.14,y=height(x,z);
    const angle=right?-.52:.52,dx=Math.cos(angle),dz=Math.sin(angle);
    for(const side of [-1,1]){
      m.makeTranslation(x+side*.69*dx,y+.675,z+side*.69*dz);
      posts.setMatrixAt(2*i+(side===1?1:0),m);
    }
    const u=(i%4)*256,v=(i>>2)*128;
    ctx.fillStyle='#123d34';ctx.fillRect(u,v,256,128);
    ctx.lineWidth=4;ctx.strokeStyle='#ffe9a8';ctx.strokeRect(u+6,v+6,244,116);
    ctx.textAlign='center';ctx.fillStyle='#ffe9a8';ctx.font='bold 25px sans-serif';
    ctx.fillText('WINGFIELD',u+128,v+39);
    ctx.font='900 47px sans-serif';ctx.fillStyle='#fff9da';
    ctx.fillText('FIELD '+f.id,u+128,v+99);
    for(const side of [-1,1]){
      const k=verts.length/3;
      for(const [s,h] of [[-1,0],[1,0],[1,1],[-1,1]]){
        verts.push(x+side*(s*dx-.065*dz),y+1+h,z+side*(s*dz+.065*dx));
        uv.push((u+128+126*s)/1024,1-(v+126-124*h)/512);
      }
      index.push(k,k+1,k+2,k,k+2,k+3);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(index);g.computeVertexNormals();
  const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
  const signs=new T.Mesh(g,new T.MeshLambertMaterial({map:texture}));
  signs.name='Wingfield field signs';scene.add(posts,signs);

  // Match the homestead dam's surface and wading depth. All three storages
  // are outside the scan on level ground.
  const surface=water.clone();
  surface.color.setHex(0x407f83);
  const shapes=storages.map(s=>new T.Shape(s.poly.map(([x,z])=>new T.Vector2(x,-z))));
  const pool=new T.Mesh(new T.ShapeGeometry(shapes).rotateX(-Math.PI/2),surface);
  pool.position.y=height(...storages[0].poly[0])+.12;
  pool.name='Wingfield water storages';
  scene.add(pool);
}
