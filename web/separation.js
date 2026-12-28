import * as T from 'three'
import {panelTimes,projectX} from './process.js'

// Separate complete triangles of the fused public display surface. The original
// and extracted parts share the position buffer, including layout adjustments.
export function detach(surface,inside,material=surface.material){
  const source=surface.geometry,p=source.attributes.position
  const rest=[],taken=[],origin=surface.position
  const contains=i=>inside(p.getX(i)+origin.x,p.getY(i)+origin.y,p.getZ(i)+origin.z)
  for(let i=0;i<p.count;i+=3){
    const indices=contains(i)&&contains(i+1)&&contains(i+2)?taken:rest
    indices.push(i,i+1,i+2)
  }
  source.setIndex(rest)
  const geometry=new T.BufferGeometry()
  for(const [key,attr] of Object.entries(source.attributes))geometry.setAttribute(key,attr)
  geometry.setIndex(taken)
  const mesh=new T.Mesh(geometry,material)
  mesh.position.copy(origin)
  mesh.castShadow=mesh.receiveShadow=!material.transparent
  return mesh
}

export function separator(parent,surface){
  const shell=detach(surface,(x,y,z)=>y>=.95&&y<=2.74&&Math.hypot(x-1.85,z-2.04)<.25,
    new T.MeshStandardMaterial({color:0x75bbc9,roughness:.27,transparent:true,opacity:.22,depthWrite:false,side:T.DoubleSide}))
  parent.add(shell)
  const stream=new T.Group()
  parent.add(stream)
  for(const y of [1.12,1.81,2.23,2.56]){
    const band=new T.Mesh(new T.TorusGeometry(.21,.009,8,48),new T.MeshStandardMaterial({color:0x3d5864,metalness:.36}))
    band.rotation.x=Math.PI/2
    band.position.y=y
    stream.add(band)
  }
  // Illustrative flow only. Warm flakes settle, fine particles rise to the outlet.
  const dummy=new T.Object3D(),n=144
  const specks=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshStandardMaterial({roughness:.75}),n)
  specks.frustumCulled=false
  for(let i=0;i<n;i++)specks.setColorAt(i,new T.Color(i%3?0xe77a0b:0x007f98))
  stream.add(specks)
  return state=>{
    if(state.shell)return
    stream.position.set(projectX(1.85,state.plan),0,2.04)
    const sheet=panelTimes(state).find(t=>t>=4&&t<5)
    const phase=sheet===undefined?0:sheet-4
    for(let i=0;i<n;i++){
      const falling=i%3!==0
      const f=(i*.618034+phase*(falling?3:5))%1
      const theta=f*11+i*1.73
      const r=falling?.12+.05*Math.sin(i*5):.068*Math.sin(Math.PI*f)
      dummy.position.set(r*Math.cos(theta),falling?2.44-1.54*f:1.64+1.06*f,r*Math.sin(theta))
      dummy.rotation.set(i+theta,theta,theta*.4)
      dummy.scale.set(falling?.025:.012,falling?.009:.012,.014)
      dummy.updateMatrix()
      specks.setMatrixAt(i,dummy.matrix)
    }
    specks.instanceMatrix.needsUpdate=true
  }
}
