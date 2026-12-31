import {collectionX,centre,dx,dz} from './layout.js'
// Illustrated sidelifter, in metres. Every transform is a function of film time.
// X = road, Y = elevation, Z = pick and place. The scene is seekable both ways.
import * as T from 'three'
import {truck} from './truck.js'

const PI=Math.PI, Y=new T.Vector3(0,1,0)
const V=(...v)=>new T.Vector3(...v)
export const sat=u=>Math.min(1,Math.max(0,u))
export const ramp=(a,b,t)=>sat((t-a)/(b-a))
export const ease=(a,b,t)=>{const u=ramp(a,b,t);return u*u*(3-2*u)}
export const mix=(a,b,u)=>a+u*(b-a)
const yellow=0xf7ad16,amber=0xca7508,night=0x183453,graphite=0x1e2835,iron=0x465264,
      chrome=0xd4dbe1,ice=0xe2e9ed,red=0xb7432c
// Repeated moving parts share the same vertex buffers.
function rig(root) {
 const mot=new T.Object3D(),dir=V()
 const build=(geo,n,metalness,roughness)=>{
   const obj=new T.InstancedMesh(geo,new T.MeshStandardMaterial({metalness,roughness}),n)
   obj.castShadow=obj.receiveShadow=true;obj.frustumCulled=false
   obj.instanceMatrix.setUsage(T.DynamicDrawUsage);root.add(obj)
   return obj
 }
 const rect=build(new T.BoxGeometry(),160,.2,.49),round=build(new T.CylinderGeometry(1,1,1,14),220,.49,.36)
 const ring=build(new T.TorusGeometry(.039,.012,5,9),410,.48,.44)
 const tint=new T.Color()
 function put(kind,color,pos,x,y,z,orient,roll=0){
   mot.position.copy(pos);mot.scale.set(x,y,z)
   mot.quaternion.identity()
   if(orient)mot.quaternion.setFromUnitVectors(Y,orient)
   if(roll)mot.rotateY(roll)
   mot.updateMatrix()
   kind.setMatrixAt(kind.count,mot.matrix);kind.setColorAt(kind.count++,tint.set(color))
 }
 function bar(color,a,b,w,d=w,kind=rect) {
   const l=dir.subVectors(b,a).length()
   if(l>1e-4)put(kind,color,V().lerpVectors(a,b,.5),w,l,d,dir.divideScalar(l))
 }
 const cylinder=(c,a,b,r)=>bar(c,a,b,r,r,round)
 const brick=(c,p,w,h,d)=>put(rect,c,p,w,h,d)
 const at=(a,b,u)=>V().lerpVectors(a,b,u)
 function pin(p,w,r){
   for(const [d,rad,co] of [[w,r,night],[w+.035,r*.73,chrome],[w+.047,r*.32,iron]]){
    cylinder(co,p.clone().add(V(-d/2,0,0)),p.clone().add(V(d/2,0,0)),rad)
   }
 }
 function ram(a,b,r){
   cylinder(chrome,a,b,r*.60)
   cylinder(iron,a,at(a,b,.57),r)
   cylinder(night,at(a,b,.53),at(a,b,.58),r*1.08)
   cylinder(ice,at(a,b,.58),at(a,b,.62),r*.89)
 }
 function draw(length,u) {
   const {leg,boom,rigged,height,z}=u
   rect.count=round.count=ring.count=0
   for(const side of [-1,1]){
     const x=side*(length/2+.475),P=(z,y,dx=0)=>V(x+side*dx,y,z)
     brick(night,P(0,1.42),.80,.16,2.45)
     brick(iron,P(-.67,1.57),.68,.28,.75)
     for(let n=0;n<4;n++)brick(n%2?yellow:night,P(1.231,1.419,-.29+.193*n),.192,.093,.014)
     // Stabiliser and levelling shoe. The foot remains planted for the entire lift.
     const s= P(.08,1.54,.225),foot=P(.99+2.62*ease(0,.82,leg),1.52-1.424*ease(.15,1,leg),.225)
     const span=s.distanceTo(foot),f=d=>at(s,foot,Math.min(1,d/span))
     bar(iron,s,foot,.23,.17)
     bar(amber,s,f(2.48),.25,.20)
     bar(yellow,s,f(1.43),.292,.26)
     bar(night,f(1.34),f(1.48),.303,.275)
     brick(night,foot.clone().add(V(0,-.05,0)),.39,.092,.46)
     pin(foot,.26,.074)
     const shoulder=P(-.65,1.72)
     const head=P(mix(.99,z,boom)+.21*Math.sin(PI*boom),mix(1.91,height+3.425,boom)+.15*Math.sin(PI*boom))
     const dy=head.y-shoulder.y,dz=head.z-shoulder.z,r=Math.hypot(dy,dz)
     // Solve an elbow-up linkage. Only the second stage telescopes with reach.
     const a=2.38,b=2.18+Math.max(0,r-4.02)*.94
     const proj=(r*r+a*a-b*b)/(2*r),h=Math.sqrt(Math.max(0,a*a-proj*proj))
     const elbow=P(shoulder.z+(proj*dz-h*dy)/r,shoulder.y+(proj*dy+h*dz)/r)
     bar(yellow,shoulder,elbow,.42,.338)
     bar(amber,shoulder,at(shoulder,elbow,.25),.455,.4)
     bar(night,elbow,head,.265,.193)
     const outer=at(elbow,head,1.85/b)
     bar(yellow,elbow,outer,.37,.311)
     bar(night,at(elbow,head,1.72/b),at(elbow,head,1.88/b),.39,.33)
     for(const k of [-1,1]){
       const off=(p,v)=>p.clone().add(V(v*side*k,0,0))
       ram(off(P(.24,1.735),.161),off(at(shoulder,elbow,.72),.176),.086)
       ram(off(at(shoulder,elbow,.49),.245),off(at(elbow,head,.27),.219),.068)
       bar(night,off(at(shoulder,elbow,.77),.216),off(at(shoulder,elbow,.91),.216),.018,.18)
     }
     pin(shoulder,.55,.182);pin(elbow,.494,.184);pin(head,.364,.127)
     const eye=head.clone().add(V(-side*.276,-.074,0))
     cylinder(iron,head,eye,.074)
     if(rigged>.001){
       for(const k of [-1,1]){
         const hook=at(eye,P(z+1.138*k,height+.055,-.452),rigged)
         const line=V().subVectors(hook,eye)
         // Links are paid out from the head, then tensioned to the four lower castings.
         const n=Math.ceil(line.length()/.087)
         cylinder(graphite,eye,hook,.017)
         for(let j=0;j<n;j++)put(ring,j%2?iron:graphite,at(eye,hook,Math.min(1,(j+.5)*.087/line.length())),.82,1.4,1,line.clone().normalize(),j%2?PI/2:0)
         brick(red,hook,.091,.078,.058)
       }
     }
   }
   for(const obj of [rect,round,ring]){
     obj.visible=!!obj.count
     obj.instanceMatrix.needsUpdate=true
     if(obj.instanceColor)obj.instanceColor.needsUpdate=true
   }
 }
 return draw
}
export const secondStart=16,secondRate=.77,offset=3.25
export function liftState(t,short=false){
 const a=t<4?1-ramp(0,4,t):0, b=ramp(14.5,18.5,t)
 const travel=(b*b*(2.3-1.3*b))*32-(a*a*(2.3-1.3*a))*(short?24:28)
 const leg=ease(4,5.36,t)-ease(13.34,14.42,t)
 const boom=ease(5.17,6.35,t)-ease(12.05,13.45,t)
 const rigged=ease(6.29,6.84,t)-ease(11.42,12,t)
 const height=1.4+.49*ease(6.87,7.80,t)-.17*ease(8.62,9.7,t)-1.72*ease(9.73,11.32,t)
 const z=offset*ease(7.61,9.94,t)
 return {travel,leg,boom,rigged,height,z}
}
export function delivery(scene,load,short){
 const L=short?6.058:12.192,x=short?collectionX:-3.9715,z=short?-centre:0
 const {root,drive}=truck(L)
 root.name=short?'20 ft sidelifter':'40 ft sidelifter'
 scene.add(root)
 const update=rig(root)
 return seconds=>{
   const t=short?(seconds-secondStart)/secondRate:seconds
   const state=liftState(t,short)
   const {travel,height,z:out}=state
   root.visible=t>=0&&t<18.5
   load.visible=t>=0
   load.position.set((short?dx:0)+(t<4?travel:0),height,out-offset+(short?dz:0))
   if(root.visible){
     root.position.set(x+travel,0,z-offset)
     drive(travel)
     update(L,state)
   }
 }
}
