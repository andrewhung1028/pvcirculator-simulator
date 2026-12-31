import {modelData} from './assets.js'
import * as T from 'three'
import {textileKit} from './textiles.js'
import {bags,dx} from './layout.js'
const library=new Map()
const sample=(name)=>library.get(name).clone()
const V=(...args)=>new T.Vector3(...args)
function grain(type){
  const n=type==='hose'?128:1024,data=new Uint8Array(n*16*4)
  let seed=707
  const random=()=>((seed=seed*16807%2147483647)/2147483647-.5)
  for(let j=0;j<n;j++){
    const v=type==='hose'? .61+.37*Math.cos(2*Math.PI*j/n):.91+random()*.094
    for(let i=0;i<16;i++){
      const k=4*(16*j+i)
      data[k]=data[k+1]=data[k+2]=Math.round(255*(v+.02*random()));data[k+3]=255
    }
  }
  const t=new T.DataTexture(data,16,n)
  t.wrapS=t.wrapT=T.RepeatWrapping;t.generateMipmaps=true
  t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.anisotropy=8;t.needsUpdate=true;return t
}
// Distance along the five straight/tangent sections of the Ø150 STEP transfer hose.
// Texture follows the STEP jacket without changing its outside diameter.
function hoseV(v){
 const x=v.x>1?2.39:0
 const a=[[-.801,2.347,-8.89],[-.801,2.48,-8.89],[-.801,2.48,-8.47],[-.021,2.48,-8.47],[-.021,2.135,-8.72],[.1619,2.135,-8.76]]
 const p=v.clone();p.x-=x
 let best=Infinity,d=0,len=0
 for(let i=1;i<a.length;i++){
   const b=V(...a[i-1]),u=V(...a[i]).sub(b),l=u.length()
   const f=T.MathUtils.clamp(p.clone().sub(b).dot(u)/u.lengthSq(),0,1)
   const dist=p.distanceToSquared(b.addScaledVector(u,f))
   if(dist<best){best=dist;d=len+f*l}
   len+=l
 }
 return d/.026
}
export async function loadFine(world){
 const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
 const raw=await modelData('detail')
 const mat=(color,metalness,roughness,extra={})=>new T.MeshStandardMaterial({color,metalness,roughness,side:T.DoubleSide,...extra})
 const map=grain('hose')
 const finishes={
   white:mat(0xf3f4f3,.135,.36),rack:mat(0xafbcc4,.49,.32),
   vent:mat(0x394c5d,.43,.38),pipe:mat(0x627b8c,.38,.39),
   steel:mat(0xc3cdd2,.87,.23,{map:grain('steel'),envMap:world.environment,envMapIntensity:.82}),
   ring:mat(0xbac6ce,.88,.19,{envMap:world.environment,envMapIntensity:.91}),
   hose:mat(0x537487,.24,.43,{map,bumpMap:map,bumpScale:.016}),
   wall:mat(0xdfe3e5,.125,.45),gold:mat(0xf8bd21,.42,.34),
   seal:mat(0x1d2833,.05,.77),liner:mat(0x667682,.32,.39)
 }
 for(const [id,[a,b,c]] of Object.entries(raw)){
   const [name,m]=id.split('|')
   if(!library.has(name)){const root=new T.Group();root.name=name;library.set(name,root)}
   const g=new T.BufferGeometry(),p=new T.BufferAttribute(new Float32Array(bytes(a).buffer),3)
   g.setAttribute('position',p)
   g.setAttribute('normal',new T.BufferAttribute(new Int8Array(bytes(b).buffer),3,true))
   g.setIndex(new T.BufferAttribute(new Uint32Array(bytes(c).buffer),1))
   if(m==='hose'||m==='steel'){
     const uv=[],v=V()
     for(let j=0;j<p.count;j++){
       v.fromBufferAttribute(p,j);uv.push(v.x+v.z,m==='hose'?hoseV(v):v.y*.95)
     }
     g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
   }
   const obj=new T.Mesh(g,finishes[m])
   obj.castShadow=obj.receiveShadow=true
   library.get(name).add(obj)
 }
}
export function dustEquipment(cad){
 const group=sample('dust'),makeBag=textileKit()
 for(let i=0;i<4;i++){
   const bag=makeBag(i*2.39)
   bag.position.set(bags[i]-dx,.173,-8.89)
   group.add(bag)
 }
 cad[1].add(group);cad[0].add(group.clone())
 return group
}
export function applyHinges(load,pivot,main,end,sign){
 const suffix=main?(sign<0?'-':'+'):'S'
 const mount=(part,cover=false)=>{
   const a=sample(part+suffix);a.position.copy(pivot.position).negate();if(cover)a.userData.cover=true
   pivot.add(a)
 }
 if(end){
   load.add(sample('endbase'+suffix))
   mount('endframe');mount('endcover',true)
 }else{
   load.add(sample('base'+suffix))
   mount('wing')
 }
}
