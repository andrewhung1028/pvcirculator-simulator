import * as T from 'three'
import {available,projectX} from './process.js'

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

// The display jacket and its inclined orange deflector share the same
// high-detail collector surfaces as the exterior. Distances below are local
// display coordinates. The fragments illustrate paths, not a size rating.
export const barrelX=i=>i===4?1.85:5.015
const V=(...p)=>new T.Vector3(...p)
const pitch=.028
export function particlePath(kind,lane){
  const side=lane%2?1:-1,z=side*(.015+.006*(lane%3))
  const points=[V(.191,.45,z),V(.137,.45,z),V(.098,.446,z),V(.049,.397,z),V(.002,.343,z)]
  function arc(a,b,y,end,r,n){
    for(let j=1;j<=n;j++){
      const f=j/n,theta=a+f*(b-a)
      points.push(V(r*Math.cos(theta),y+(end-y)*f,side*r*Math.sin(theta)))
    }
  }
  const end=V(-.038,.313,side*.071)
  points.push(end)
  if(kind==='flake'){
    arc(2,5.6+lane*.37,.313,-.11,.144+.006*(lane%3),14)
  }else{
    // Turn up the far wall. Fine lanes pass through the centres of
    // open cells on either side of both support rails.
    const angle=2.45+lane*.13
    arc(2,angle,.313,.55,.124,6)
    arc(angle,angle+4.35,.55,1.12,.116+.006*(lane%3),16)
    if(kind==='fine'){
      const x=(lane<3?2.5:1.5)*pitch,u=side*(1.5+lane%3)*pitch
      for(const y of [1.2,1.225,1.25,1.275,1.31])points.push(V(x,y,u))
      points.push(V(.018,1.41,side*.088),V(-.049,1.515,side*.045),V(-.012,1.578,z*.54),V(0,1.616,0))
    }else{
      points.push(V(.057,1.196,side*.084),V(.028,1.23,side*.113),V(-.009,1.198,side*.136))
      arc(1.65,4.4,1.198,.57,.16,12)
      arc(4.4,4.63,.57,.29,.16,7)
      arc(4.63,7.35,.29,-.11,.138,10)
    }
  }
  return new T.CatmullRomCurve3(points)
}

function screen(){
  const grid=new T.Group()
  const steel=new T.MeshStandardMaterial({color:0x294452,roughness:.38,metalness:.46})
  const wires=new T.InstancedMesh(new T.CylinderGeometry(1,1,1,8),steel,26)
  const dummy=new T.Object3D()
  let k=0
  for(const alongX of [true,false])for(let j=-6;j<=6;j++){
    const r=j*pitch,radius=j?.00175:.005
    dummy.rotation.set(alongX?0:Math.PI/2,0,alongX?Math.PI/2:0)
    dummy.position.set(alongX?0:r,alongX?-.0016:.0016,alongX?r:0)
    dummy.scale.set(radius,2*Math.sqrt(.2**2-r*r),radius)
    dummy.updateMatrix()
    wires.setMatrixAt(k++,dummy.matrix)
  }
  const rim=new T.Mesh(new T.TorusGeometry(.2,.006,10,80),steel)
  rim.rotation.x=Math.PI/2
  grid.add(wires,rim)
  grid.position.y=1.25
  return grid
}

const streams=[
  ['flake',23,0xe46709,.025,.010,.018,1.94],
  ['chip',17,0xb15319,.018,.009,.016,4.9],
  ['fine',74,0x008eaf,.007,.008,.007,3.18]
]
export function separator(parent){
  const sieve=screen()
  const particles=new T.IcosahedronGeometry(1,0)
  const paint=new T.MeshStandardMaterial({roughness:.56})
  const paths=streams.map(([kind])=>Array.from({length:6},(_,i)=>particlePath(kind,i)))
  const dummy=new T.Object3D()
  const filters=[4,5].map(station=>{
    const body=new T.Group()
    parent.add(body)
    body.add(sieve.clone())
    // A frosted back face keeps the fine stream readable over moving rollers.
    const backing=new T.Mesh(new T.CylinderGeometry(.199,.199,1.59,80,1,true),
      new T.MeshBasicMaterial({color:0xe5f5f8,transparent:true,opacity:.66,depthWrite:false,side:T.BackSide}))
    backing.position.y=.795
    backing.renderOrder=-1
    body.add(backing)
    const cloud=new T.InstancedMesh(particles,paint,streams.reduce((n,s)=>n+s[1],0))
    cloud.frustumCulled=false
    body.add(cloud)
    let idx=0
    for(const [,count,color] of streams){
      for(let i=0;i<count;i++)cloud.setColorAt(idx++,new T.Color(color))
    }
    return {station,body,cloud,backing}
  })
  return (plan,cutTimes,preview,seconds,focused)=>{
    for(const f of filters){
      const {station,body,cloud}=f
      body.visible=available(station,plan)
      if(!body.visible)continue
      body.position.set(projectX(barrelX(station),plan),.98,2.04)
      f.backing.visible=station===focused
      const time=preview===station?seconds:cutTimes[station]
      cloud.visible=time!=null
      if(!cloud.visible||time===f.last)continue
      f.last=time
      let idx=0
      streams.forEach(([,count,,x,y,z,period],j)=>{
        for(let i=0;i<count;i++){
          const u=(i*.618034+time/period)%1
          paths[j][i%6].getPointAt(u,dummy.position)
          const spin=u*15+i
          dummy.rotation.set(spin,spin*.54,spin*.8)
          const scale=Math.min(1,u*38,(1-u)*35)*(.9+.1*Math.sin(i))
          dummy.scale.set(x*scale,y*scale,z*scale)
          dummy.updateMatrix()
          cloud.setMatrixAt(idx++,dummy.matrix)
        }
      })
      cloud.instanceMatrix.needsUpdate=true
    }
  }
}
