import {male,female} from './quick.js'
// Deployment geometry only. No dimensions below override the engineering STEP files.
import * as T from 'three'
import {dx,dz,wallZ,sockets,outlets,centre} from './layout.js'
import {ease,mix} from './lift.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
const pi=Math.PI,V=(...xyz)=>new T.Vector3(...xyz),Y=V(0,1,0),Z=V(0,0,1)
const finish=(color,metalness=.15,roughness=.51)=>new T.MeshStandardMaterial({color,metalness,roughness,side:T.DoubleSide})
const silver=finish(0xc1cbd0,.62,.31),zinc=finish(0x7c8991,.46,.39),
      gasket=finish(0x263343),white=finish(0xedeff1),panel=finish(0xcfd5da),
      dark=finish(0x253f54),navy=finish(0x204569),amber=finish(0xfcc525)
function group(p,name){const m=new T.Group();p.add(m);m.name=name;return m}
function part(g,geo,mat,x,y,z) {
 const m=new T.Mesh(geo,mat);g.add(m);m.position.set(x,y,z)
 m.castShadow=m.receiveShadow=true
 return m
}
function block(g,mat,x,y,z,w,h,d){return part(g,new T.BoxGeometry(w,h,d),mat,x,y,z)}
function circle(g,mat,x,y,z,r,l,open=false,N=36){
 const m=part(g,new T.CylinderGeometry(r,r,l,N,1,open),mat,x,y,z)
 m.rotation.x=pi/2;return m
}
function ring(g,mat,x,y,z,r,a){
 return part(g,new T.TorusGeometry(r,a,8,48),mat,x,y,z)
}
function plate(g,mat,x,y,z,w,h,d,holes){
 const q=new T.Shape()
 const a=w/2,b=h/2,r=.009
 q.moveTo(-a+r,-b);q.lineTo(a-r,-b);q.quadraticCurveTo(a,-b,a,-b+r)
 q.lineTo(a,b-r);q.quadraticCurveTo(a,b,a-r,b);q.lineTo(-a+r,b)
 q.quadraticCurveTo(-a,b,-a,b-r);q.lineTo(-a,-b+r);q.quadraticCurveTo(-a,-b,-a+r,-b)
 for(const [cx,cy,radius]of holes){
   const hole=new T.Path();hole.absarc(cx-x,cy-y,radius,0,pi*2,true)
   q.holes.push(hole)
 }
 return part(g,new T.ExtrudeGeometry(q,{depth:d,curveSegments:24,bevelEnabled:false}),mat,x,y,z)
}
function bake(g){
 const groups=new Map()
 for(const m of [...g.children]){
   if(!m.isMesh)continue
   m.updateMatrix()
   const geo=m.geometry.index?m.geometry.toNonIndexed():m.geometry
   geo.applyMatrix4(m.matrix)
   if(!groups.has(m.material))groups.set(m.material,[])
   groups.get(m.material).push(geo);g.remove(m)
 }
 for(const [mat,parts] of groups)part(g,mergeGeometries(parts),mat,0,0,0)
}
export function plumbing(load){
 const g=group(load,'Fixed inboard wall · two hose inlets')
 const z=wallZ-dz,x=.5285
 const removable=group(load,'Detachable wall adapters')
 const holes=sockets.map(s=>[s-dx,2.420,.102])
 plate(g,panel,x,1.482,z-.041,5.854,2.736,.038,holes)
 for(let j=-10;j<=10;j++){
    const a=x+j*.278
    const stop=holes.some(([u])=>Math.abs(a-u)<.225)?2.207:2.795
    block(g,white,a,(stop+.17)/2,z+.001,.101,stop-.17,.008)
    block(g,panel,a+.056,(stop+.17)/2,z,.011,stop-.17,.008)
 }
 for(const [u,y]of holes){
   plate(g,gasket,u,y,z+.003,.372,.372,.004,[[u,y,.101]])
   male(removable,u,y,z)
   circle(g,zinc,u,y,z-.084,.097,.168,true,48)
   circle(g,gasket,u,y,z-.168,.096,.004)

   for(const k of [-1,1])for(const s of [-1,1]){
     const xx=u+k*.146,yy=y+s*.146
     circle(removable,zinc,xx,yy,z+.020,.014,.004)
     circle(removable,silver,xx,yy,z+.026,.010,.010,false,6)
     circle(removable,gasket,xx,yy,z+.032,.004,.002,false,6)
   }
 }
 bake(g)
 return t=>{
   removable.visible=t>=42.04
   if(removable.visible)removable.position.z=.122*(1-ease(42.04,42.86,t))
 }

}
const hoseMat=new T.MeshStandardMaterial({color:0xffffff,metalness:.21,roughness:.38,vertexColors:true,side:T.DoubleSide})
// A continuous raised helix on a flexible grey jacket. Each cross-section is
// perpendicular to its centreline. The joints are concentric with the spigots.
function corrugated(g,r,turns,segments=28){
 const rows=turns*7,cols=segments+1,n=(rows+1)*cols
 const geo=new T.BufferGeometry(),pos=new T.BufferAttribute(new Float32Array(n*3),3)
 const tint=new T.BufferAttribute(new Float32Array(n*3),3),ix=[]
 const wall=new T.Color(0xb9c2ce),wire=new T.Color(0x756758),high=new T.Color(0xead5bc)
 const t=new T.Color(),radii=new Float32Array(n*2)
 for(let j=0;j<=rows;j++)for(let k=0;k<=segments;k++){
   const i=j*cols+k,theta=2*pi*k/segments
   const u=.5+.5*Math.cos(2*pi*j/7-theta)
   const rib=Math.pow(u,3.1)
   const radius=r*(1+.063*rib)
   radii[i*2]=radius*Math.cos(theta);radii[i*2+1]=radius*Math.sin(theta)
   t.copy(wall).lerp(wire,Math.min(.96,rib*1.05)).lerp(high,Math.pow(rib,7)*.78)
   tint.setXYZ(i,t.r,t.g,t.b)
   if(k<segments&&j<rows)ix.push(i,i+1,i+cols,i+cols,i+1,i+cols+1)
 }
 geo.setAttribute('position',pos);geo.setAttribute('color',tint);geo.setIndex(ix)
 const body=part(g,geo,hoseMat,0,0,0)
 body.frustumCulled=false
 const tangent=V(),p=V(),u=V(),v=V()
 return points=>{
   const line=new T.CatmullRomCurve3(points,false,'centripetal')
   line.arcLengthDivisions=360
   const length=line.getLength()
   for(let j=0;j<=rows;j++){
     line.getPointAt(j/rows,p);line.getTangentAt(j/rows,tangent)
     u.crossVectors(Y,tangent).normalize()
     v.crossVectors(tangent,u)
     for(let k=0;k<cols;k++){
       const i=j*cols+k,a=radii[i*2],b=radii[i*2+1]
       pos.setXYZ(i,p.x+u.x*a+v.x*b,p.y+u.y*a+v.y*b,p.z+u.z*a+v.z*b)
     }
   }
   pos.needsUpdate=true;geo.computeVertexNormals()
   return length
 }
}
function cuff(p){
 const g=group(p,'Band clamp')
 circle(g,navy,0,0,0,.111,.097,true)
 for(const s of [-1,1]){
  circle(g,silver,0,0,s*.027,.1155,.024,true)
  ring(g,silver,0,0,s*.046,.109,.0035)
  block(g,zinc,.115,0,s*.027,.018,.042,.026)
  const bolt=circle(g,silver,.122,0,s*.027,.007,.066)
  bolt.rotation.x=0
 }
 bake(g)
 return g
}
export function hosePath(j,fix,push=1){
 const a=outlets[j],b=sockets[j],cx=mix(a,b,.5)
 const y=2.32
 const front=mix(-1.66,-.934,fix),rear=mix(-3.68,wallZ+.146+.110*(1-push),fix)
 const x0=mix(cx+.11,a,fix),x1=mix(cx-.11,b,fix)
 return [
    V(x0,mix(y+.04,2.450,fix),front),
    V(x0,mix(y+.06,2.45,fix),mix(-1.89,-1.235,fix)),
    V(x0,mix(y+.035,2.45,fix),mix(-2.06,-1.38,fix)),
    V(mix(x0,cx,.47),y+.038,mix(-2.32,-2.12,fix)),
    V(cx,y,-centre/2),
    V(mix(x1,cx,.42),y+.042,mix(-3.15,-3.34,fix)),
    V(x1,mix(y+.057,2.42,fix),mix(-3.49,wallZ+.433,fix)),
    V(x1,mix(y+.057,2.42,fix),rear)]
}
export function flexible(scene,j){
 const root=group(scene,'Flexible extraction hose '+(j+1)),a=outlets[j],b=sockets[j]
 const x=mix(a,b,.5),z=-centre/2
 const draw=corrugated(root,.0725,130),near=cuff(root),far=female(root)
 near.scale.set(.72,.72,1)
 let prev=-1
 return {root,x,z,update(delta,h,fix,t){
   const push=ease(48.2,49.19,t)
   far.pose(t)
   if(prev!==fix+push){
    const pts=hosePath(j,fix,push)
    draw(pts)
    near.position.copy(pts[0]);near.position.z-=.080
    far.root.position.copy(pts.at(-1));far.root.position.z-=.146
    prev=fix+push
   }
   root.position.set(delta,h-2.32,0)
 }}
}
export function brushBranch(parent){
 const root=group(parent,'Brush extraction · below the actuator')
 const path=[V(1.2785,1.86,-.30),V(1.2785,2.040,-.31),V(1.2785,2.125,-.43),V(1.2785,2.125,-1.5),V(1.24,2.154,-1.68),V(.76,2.285,-1.980),V(.516,2.357,-2.19)]
 corrugated(root,.055,88,18)(path)
 for(const j of [0,6]){
    const direction=V().subVectors(path[j?6:1],path[j?5:0]).normalize()
    const a=part(root,new T.CylinderGeometry(.062,.062,.067,28),silver,...path[j].toArray())
    a.quaternion.setFromUnitVectors(Y,direction)
 }
 return t=>{
   root.visible=t>46.91
   root.scale.setScalar(.001+.999*ease(46.91,47.46,t))
   root.position.copy(path[0]).multiplyScalar(1-root.scale.x)
 }
}
