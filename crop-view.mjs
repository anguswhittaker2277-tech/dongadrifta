import * as T from 'three';
import {rowAngle} from './wingfield.mjs?v=1';
import {cropBounds,across,along,cotton,wheat} from './crop-grid.mjs?v=1';

// Distant rows, including harvest progress, cost a single texture lookup.
// Each texel covers one metre across the beds and two metres along them.
const {width,height,left,top}=cropBounds;
const cover=new Uint8Array(width*height);
for(const grid of [cotton,wheat])for(let k=0;k<grid.count;k++)grid.paint(cover,k,255);
export const cropTexture=new T.DataTexture(cover,width,height,T.RedFormat);
cropTexture.needsUpdate=true;
export const cropOrigin=new T.Vector2(left,top);

// Pool nearby 20 m tiles. Rebuild a dirty tile once per frame, even when
// a single header pass, reset or multiplayer snapshot changes many cells.
export function cropView(scene,grid,padHeight,low,standing,stubble){
  const size=20,range=low?2:3,capacity=size*size/(2*grid.step);
  // Blend the cards down into the coloured terrain before a tile leaves
  // the pool. Use the same distance for every vertex of a plant. (One that's been burnt down to a stub is black.)
  const horizon=size*range;
  for(const [,mat] of stubble?[standing,stubble]:[standing]){
    const compile=mat.onBeforeCompile.bind(mat);
    const cacheKey=mat.customProgramCacheKey();
    mat.customProgramCacheKey=()=>cacheKey+'-crop-'+horizon;
    mat.onBeforeCompile=(shader,renderer)=>{
      compile(shader,renderer);
      shader.fragmentShader='varying float vChar;\n'+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n  diffuseColor.rgb*=1.-.93*vChar;');
      shader.vertexShader='varying float vChar;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vChar=1.-step(.6,length(instanceMatrix[1].xyz));
        float farCrop=smoothstep(${horizon-16}.,${horizon}.,distance(cameraPosition,instanceMatrix[3].xyz));
        transformed.y*=1.-farCrop;
      `);
    };
  }
  const active=new Map(),free=[],matrix=new T.Matrix4(),lean=new T.Matrix4();
  const key=(x,z)=>z*1024+x;
  function mesh([geometry,material]){
    const m=new T.InstancedMesh(geometry,material,capacity);
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    m.visible=false;
    scene.add(m);
    return m;
  }
  function rebuild(tile){
    const a=tile.a,b=tile.b;
    a.count=0;
    if(b)b.count=0;
    for(let i=tile.x*size/grid.step;i<(tile.x+1)*size/grid.step;i++){
      for(let j=tile.z*size/2;j<(tile.z+1)*size/2;j++){
        const k=grid.index(i,j);
        if(k<0)continue;
        const state=cover[(j-top)*width+i*grid.step-left];
        const m=state>99?a:state?b:null;
        if(!m)continue;
        const x=grid.x(k),z=grid.z(k);
        matrix.makeRotationY(rowAngle+(k%2)*Math.PI);
        matrix.elements[5]=(.91+((k*137)%89)/500)*(m===b && state>1?.42:1);
        if(state<255 && m===a){      // trampled: flat on the ground, the way whatever it was went
          const h=(state-200)*Math.PI/4+((k*71)%13-6)*.04;
          matrix.premultiply(lean.set(1,Math.sin(h)*.85,0,0, 0,.17+((k*53)%11)*.012,0,0, 0,Math.cos(h)*.85,1,0, 0,0,0,1));
        }
        matrix.setPosition(x,padHeight(x,z)-.03,z);
        m.setMatrixAt(m.count++,matrix);
      }
    }
    for(const m of [a,b])if(m){
      m.visible=m.count>0;
      if(m.visible){m.instanceMatrix.needsUpdate=true;m.computeBoundingSphere();}
    }
    tile.dirty=false;
  }
  // How one bit of it looks, whatever's really there: 255 standing, 1 stalks, 0 bare, 2 burnt (3 to 12: burnt, and the ground still glowing),
  // 200 to 207 trampled flat (and which way, an eighth of a turn at a time from straight down the map).
  function look(k,v){
    const p=grid.texel(k),was=cover[p];
    if(was===v)return;
    grid.paint(cover,k,v);
    cropTexture.needsUpdate=true;
    if(was>1&&was<99&&v>1&&v<99)return;
    const tile=active.get(key(Math.floor(grid.u(k)/size),Math.floor(grid.v(k)/size)));
    if(tile)tile.dirty=true;
  }
  const set=(k,cut,worked=false)=>look(k,cut?(stubble&&!worked?1:0):255);
  let lastX,lastZ;
  function follow({x,z}){
    const cx=Math.floor(across(x,z)/size),cz=Math.floor(along(x,z)/size);
    if(cx!==lastX || cz!==lastZ){
      lastX=cx;lastZ=cz;
      for(const [id,t] of active)if(Math.abs(t.x-cx)>range||Math.abs(t.z-cz)>range){
        t.a.visible=false;
        if(t.b)t.b.visible=false;
        free.push(t);active.delete(id);
      }
      for(let i=cx-range;i<=cx+range;i++)for(let j=cz-range;j<=cz+range;j++){
        const id=key(i,j);
        if(active.has(id) || !occupied.has(id))continue;
        const tile=free.pop() || {a:mesh(standing),b:stubble && mesh(stubble)};
        tile.x=i;tile.z=j;tile.dirty=true;
        active.set(id,tile);
      }
    }
    for(const tile of active.values())if(tile.dirty)rebuild(tile);
  }
  const occupied=new Set();
  for(let k=0;k<grid.count;k++)occupied.add(key(Math.floor(grid.u(k)/size),Math.floor(grid.v(k)/size)));
  return {follow,set,look};
}
