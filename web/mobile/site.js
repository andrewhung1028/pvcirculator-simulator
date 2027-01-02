import {deckShift,deckX} from './infeed-position.js'
import {applyHinges} from './detail4.js'
import {installPusher} from './infeed.js'
import {pusherPhase} from './timing.js'
import {wingCatches} from './catches.js'
import {serviceKit} from './services.js'
import {collectionX,centre,dx,dz,wallZ,sockets,outlets} from './layout.js'
import {plumbing,flexible} from './hose.js'
import * as T from 'three'
import {ease,mix,delivery,ramp} from './lift.js'
import {technician} from './crew.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const V=(...a)=>new T.Vector3(...a), Y=V(0,1,0),pi=Math.PI
const navy=0x213750,blue=0x387499,silver=0xb4c1ca,chrome=0xd6e0e6,yellow=0xffbd01,orange=0xed6932,tyre=0x212c3a
const cube=new T.BoxGeometry(),cyl=new T.CylinderGeometry(1,1,1,14),mats=new Map()
function solid(p,g,c,x,y,z,w,h,d) {
  if(!mats.has(c))mats.set(c,new T.MeshStandardMaterial({color:c,roughness:.51,metalness:c===silver||c===chrome?.44:.17}))
  const m=new T.Mesh(g,mats.get(c));m.castShadow=m.receiveShadow=true
  m.scale.set(w,h,d);m.position.set(x,y,z);p.add(m);return m
}
const box=(g,...args)=>solid(g,cube,...args)
const rod=(g,c,r=.023)=>solid(g,cyl,c,0,0,0,r,1,r)
const at=(a,b,u)=>V().lerpVectors(a,b,u)
function link(m,a,b) {
  m.position.lerpVectors(a,b,.5);m.scale.y=a.distanceTo(b)
  m.quaternion.setFromUnitVectors(Y,V().subVectors(b,a).normalize())
}
function group(p){const o=new T.Group;p.add(o);return o}
function batch(g) {
 const store=new Map()
 for(const m of [...g.children]){
   if(!m.isMesh||m.material.map)continue
   m.updateMatrix()
   const a=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone()
   a.applyMatrix4(m.matrix)
   if(!store.has(m.material))store.set(m.material,[])
   store.get(m.material).push(a)
   g.remove(m)
 }
 for(const [mat,parts]of store){
  const m=new T.Mesh(mergeGeometries(parts),mat)
  m.castShadow=m.receiveShadow=true;g.add(m)
 }
}
// Closed STEP leaves are rigid bodies, including their corrugations and locking bars.
// The support cylinders are rebuilt between measured fixed and moving hinge pins.
function hinges(load,open,main){
 const z=main?0:-8.3,src=load.children.slice(),skin=src.find(m=>m.isGroup&&m.userData.idx===3)
 const arms=group(load),anchors=group(load),bodies=[],hardware=[]
 const ends=[-10.0435,2.1005],mid=-3.9715
 function leaf(side,end){
   const pivot=group(load)
   pivot.position.set(end?ends[(side+1)/2]:0,2.86,end?0:z+side*1.195)
   applyHinges(load,pivot,main,end,side)
   for(const part of [...skin.children]){
     const door=part.name==='Transport end panel'
     if(door!==end||(end?part.position.x-mid:part.position.z-z)*side<=0)continue
     part.position.sub(pivot.position)
     pivot.add(part);batch(part)
   }
   const locs=end?[-.8,.8]:main?[-8.9715,-7.7215,-6.6715,-4.9615,-3.6415,-1.3215,-.1215,1.1185]:[-2.1115,.8585,1.1685,3.2685]
   for(const v of locs){
     const pin=end?V(pivot.position.x-.895*side,2.4,v):V(v,2.4,z+.3*side)
     const tip=end?V(-.02*side,-.50,v):V(v,-.5,-.02*side)
     const block=group(pivot)
     block.position.copy(tip)
     box(block,navy,0,0,0,end?.04:.084,.115,end?.084:.04)
     const pinhead=solid(block,cyl,silver,0,0,0,.032,.116,.032)
     if(end)pinhead.rotation.x=pi/2;else pinhead.rotation.z=pi/2
     box(anchors,navy,pin.x,2.56,pin.z,.053,.346,.053)
     box(anchors,blue,pin.x,pin.y,pin.z,.083,.105,.083)
     hardware.push({pivot,pin,tip,a:rod(arms,navy,.036),b:rod(arms,chrome,.019)})
   }
   if(!main){pivot.name='Bag side only';pivot.userData.split=1.24}
   bodies.push({pivot,end,side})
 }
 for(const side of [-1,1]){if(main||side<0)leaf(side,false);if(main)leaf(side,true)}
 batch(anchors)
 for(const i of main?[3,4,5]:[3,4])src[i].visible=false
 const braces=open.children[5].clone()
 load.add(braces)
 if(!main){
   arms.name='Four bag-side actuators';arms.userData.split=.35
   braces.name='Four bag-side stays';braces.userData.split=.82
 }
 return t=>{
   const wing=ease(main?30.5:31.4,main?34.6:35.35,t)
   const ends=ease(31.35,35.48,t)
   src[6].visible=t<30.4
   braces.visible=!load.userData.study&&t>=(main?35.5:35.36)
   arms.visible=wing>0
   for(const {pivot,end,side}of bodies){
     if(end)pivot.rotation.z=side*ends*85*pi/180
     else pivot.rotation.x=-side*wing*(main&&side<0&&load.userData.study?90:85)*pi/180
   }
   if(arms.visible)for(const {pivot,pin,tip,a,b}of hardware){
     const next=tip.clone().applyQuaternion(pivot.quaternion).add(pivot.position)
     const gland=at(pin,next,.68/pin.distanceTo(next))
     link(a,pin,gland);link(b,gland,next)
   }
 }
}
function siteMarks(scene){
 const guides=group(scene),shortCones=group(scene)
 for(const [x,z,w] of [[-3.9715,0,12.192],[collectionX,-centre,6.058]]){
   for(const k of [-1,1]){
     const X=x+k*(w*.5+1.21),Z=z+1.76
     const cones=z<0?shortCones:guides
     box(cones,navy,X,.025,Z,.36,.049,.36)
     for(const [l,h,c]of [[0,.18,orange],[.18,.26,0xfdfdfc],[.26,.35,orange],[.35,.42,0xfdfdfc],[.42,.5,orange]]){
       solid(cones,new T.CylinderGeometry(.146-.207*h,.146-.207*l,h-l,16),c,X,.047+(l+h)/2,Z,1,1,1)
     }
   }
 }
 batch(shortCones);batch(guides)
 return t=>{shortCones.visible=t>=16.83&&t<30.3;guides.visible=t<30.3}
}
function pushBar(frame,x){
 for(const s of [-1,1])box(frame,navy,x,.536,s*.29,.042,.866,.042)
 box(frame,yellow,x,.97,0,.048,.045,.636)
 box(frame,blue,x,.922,0,.069,.138,.24)
 box(frame,silver,x,.963,0,.077,.048,.065)
 for(const s of [-1,1]){
   box(frame,tyre,x,.97,s*.194,.053,.056,.142)
   box(frame,blue,x,.226,s*.29,.072,.086,.097)
 }
 for(const k of [-1,1])solid(frame,cyl,chrome,x+.037*k,.965,0,.019,.016,.019).rotation.z=pi/2
}
function wheels(g,width,depth){
 for(const s of [-1,1])for(const k of [-1,1]){
   const X=width*s,Z=depth*k
   for(const [rad,col,len] of [[.074,tyre,.06],[.042,silver,.072],[.016,navy,.079]]){
     solid(g,cyl,col,X,.074,Z,rad,len,rad).rotation.x=pi/2
   }
   box(g,silver,X,.139,Z,.044,.057,.055)
 }
}
function pipeCart(frame){
 wheels(frame,.34,.405)
 box(frame,navy,0,.179,0,.87,.07,.94)
 box(frame,yellow,0,.635,0,.188,.84,.188)
 box(frame,navy,0,1.038,0,.222,.069,.23)
 for(const k of [-1,1]){
   box(frame,blue,0,.644,.098*k,.112,.702,.02)
   box(frame,navy,.102*k,.64,0,.026,.725,.079)
   box(frame,silver,.114*k,.67,0,.012,.6,.037)
   box(frame,navy,.06*k,.24,0,.125,.097,.292)
   for(let i=0;i<5;i++)box(frame,chrome,.067*k,.33+.138*i,.098,.018,.019,.023)
 }
 pushBar(frame,.419)
 batch(frame)
 const piston=box(frame,silver,0,1.12,0,.126,.22,.126)
 const support=group(frame)
 box(support,navy,0,0,0,.371,.074,.677)
 for(const k of [-1,1])box(support,yellow,.161*k,.091,0,.034,.164,.64)
 return h=>{
   const top=h-.143
   support.position.y=top
   piston.scale.y=top-1.035;piston.position.y=(top+1.035)*.5
 }
}
// A smooth walk with short acceleration and braking portions and constant
// wheel speed through the middle of the shot.
function travel(a,b,t){
 const u=ramp(a,b,t),f=.12
 return (u<f?u*u/(2*f):u>1-f?1-f-(1-u)*(1-u)/(2*f):u-.5*f)/(1-f)
}
function install(scene,layers) {
 const crew=group(scene)
 const jobs=[]
 // The recessed weigh deck stays at the site, independent of the trolley.
 const scale=layers.scale.clone()
 crew.add(scale)
 jobs.push(t=>{scale.visible=t>=35.6})
 for(const s of [-1,1]){
   const x=s<0?deckX+deckShift:3.1675,platform=group(crew)
   const deck=(s<0?layers.lift0:layers.lift1).clone()
   const seatedY=deck.position.y
   deck.position.x-=x;platform.add(deck)
   // Removable placement trolley lowers away from the base plate.
   const trolley=group(platform)
   wheels(trolley,.79,.47);pushBar(trolley,s*.981)
   box(trolley,navy,0,.167,0,1.96,.04,1.15)
   batch(trolley)
   const tech=technician(s<0?1:0);crew.add(tech.root);tech.root.rotation.y=-s*pi/2
   jobs.push(t=>{
     const a=35.6,b=40.53,dist=6.19*travel(a,b,t)
     platform.visible=tech.root.visible=t>=a
     platform.position.x=x+s*(6.19-dist)
     const dock=ease(40.55,41.45,t)
     deck.position.y=seatedY+.187*(1-dock)
     trolley.visible=t<41.45
     trolley.scale.y=Math.max(.001,1-dock)
     const w=ease(40.77,41.28,t)-ease(43.16,43.85,t)
     const retreat=ease(43.76,45.4,t)
     const walk=ease(a,a+.34,t)-ease(b-.45,b,t)
     tech.root.position.set(platform.position.x+s*(1.481+.02*w+.63*retreat),0,0)
     tech.pose(dist-.63*retreat,walk+.58*Math.sin(pi*retreat),w,t,1-ease(40.62,41.15,t))
   })
 }
 for(let j=0;j<2;j++){
   const hose=flexible(crew,j)
   const x=hose.x,z=hose.z,unit=group(crew),jack=pipeCart(unit)
   const tech=technician(j+2);crew.add(tech.root);tech.root.rotation.y=-pi/2
   const a=36.3+.27*j,b=43.68+.28*j
   jobs.push(t=>{
      unit.visible=hose.root.visible=tech.root.visible=t>=a
      if(!unit.visible)return
      const dist=8.25*travel(a,b,t)
      const walk=ease(a,a+.35,t)-ease(b-.44,b,t)
      const work=ease(b+.08,b+.61,t)-ease(46.86,47.65,t)
      const lift=ease(44.55,46.66,t)
      const fix=ease(46.45,47.65,t)
      const h=mix(1.326,2.32,lift)
      hose.update(8.25-dist,h,fix,t)
      unit.position.set(x+8.25-dist,0,z)
      jack(h-.32*ease(51.42,52.8,t))
      const back=ease(47.68,49.18,t)
      tech.root.position.set(unit.position.x+.919+work*.02+back*.41,0,z)
      tech.pose(dist-back*.41,walk+.35*Math.sin(pi*back),work,t,1-ease(b,b+.45,t))
   })
 }
 return t=>{crew.visible=t>=37.2;if(crew.visible)for(const f of jobs)f(t)}
}
export function deployment(world,cad,assembly){
 const {line:internal,layers}=assembly
 const site=group(world)
 site.name='Deployment'
 site.add(cad[1],cad[3])
 cad[3].add(internal)
 const mount=group(internal),arms=installPusher(mount,layers)

 function setArms(t){
    mount.visible=t>=37.16
    if(!mount.visible)return
    arms.place(pusherPhase(t))
 }
 const overlap=plumbing(cad[1])

 const links=serviceKit(site,cad,internal)
 cad[0].position.set(dx,0,dz)
 const dust=group(cad[1])
 dust.position.set(-dx,0,-dz)
 dust.add(layers.dust.clone(),layers.air.clone(),layers.supportFeet.clone())
 const hood=layers.vent.clone()
 hood.position.copy(dust.position);cad[1].add(hood)
 const update=[setArms,t=>{dust.visible=t>=30.5;hood.visible=t>=35.5},links,wingCatches(site),overlap,delivery(site,cad[3],false),delivery(site,cad[1],true),
   hinges(cad[3],cad[2],true),hinges(cad[1],cad[0],false),siteMarks(site),install(site,layers)]
 return {
   site, setArms, trial:arms.trial,
   seek(t){
     for(const f of update)f(t)
     internal.visible=t>30.4
   }
 }
}
