import {modelData} from './assets.js'
import * as T from 'three'
const library=new Map()
const sample=(name)=>library.get(name).clone()
export async function loadFine(world){
 const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
 const raw=await modelData('hinges')
 const mat=(color,metalness,roughness,extra={})=>new T.MeshStandardMaterial({color,metalness,roughness,side:T.DoubleSide,...extra})
 const finishes={
   rack:mat(0xafbcc4,.49,.32),
   vent:mat(0x394c5d,.43,.38),
   ring:mat(0xbac6ce,.88,.19,{envMap:world.environment,envMapIntensity:.91}),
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
   const obj=new T.Mesh(g,finishes[m])
   obj.castShadow=obj.receiveShadow=true
   library.get(name).add(obj)
 }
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
