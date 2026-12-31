import {modelData} from './assets.js'
// All moving fittings use tessellations from the companion locked STEP.
// The fixed face and flexible jacket use the same datums, but the 3D jacket bends.
import * as T from 'three'
import {ease} from './lift.js'
const degrees=Math.PI/180,parts=[]
const colors=[0xe7ebed,0xc8d1d3,0x22303b,0xb3c3c9,0xff9016,0xed6a0f,0xed6a0f,0xffca1e,0x404f5a,0xd4dcdf,0x116bc4,0x536270,0x788b9a]
export async function loadJoint(){
 const arrays=await modelData('joint')
 if(arrays.length!==13)throw Error('Invalid coupling')
 for(let j=0;j<13;j++){
   const a=new Int16Array(Uint8Array.from(atob(arrays[j]),c=>c.charCodeAt(0)).buffer)
   const geo=new T.BufferGeometry()
   const p=Float32Array.from(a,n=>n*.00001)
   geo.setAttribute('position',new T.BufferAttribute(p,3))
   geo.computeVertexNormals()
   const metal=[1,3,9,11,12].includes(j)
   const mat=new T.MeshStandardMaterial({color:colors[j],roughness:metal?.28:.36,metalness:metal?.53:.13,side:T.DoubleSide})
   const m=new T.Mesh(geo,mat);m.castShadow=m.receiveShadow=true
   m.name='Coupling STEP component '+(j+1)
   parts.push(m)
 }
}
export function male(parent,x,y,z){
 const root=new T.Group();root.name='Square flange with three radial pins'
 parent.add(root);root.position.set(x,y,z)
 root.add(parts[0].clone(),parts[1].clone())
 return root
}
export function female(parent){
 const root=new T.Group(),collar=new T.Group(),tab=parts[7].clone()
 parent.add(root);root.add(collar)
 root.name='Hose adapter';collar.name='Captive locking collar'
 for(const j of [2,3,9,10])root.add(parts[j].clone())
 for(const j of [4,5,6,11,12])collar.add(parts[j].clone())
 collar.add(tab)
 return {root,pose(t){
   collar.rotation.z=-30*degrees*(1-ease(49.31,50.38,t))
   const d=.014*(1-ease(50.55,51.12,t))
   tab.position.set(d*Math.cos(10*degrees),d*Math.sin(10*degrees),0)
 }}
}
