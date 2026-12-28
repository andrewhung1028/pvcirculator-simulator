import {carrierFinish} from './agv.js'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

const V=(...args)=>new T.Vector3(...args)
const up=V(0,1,0)
export function operator(){
  const root=new T.Group(),body=new T.Group(),jack=new T.Group()
  root.add(body,jack)
  const navy=0x20374b,sole=0x16212b,vest=0xff9911,strip=0xe1eadc,gold=0xffc000
  const paints=new Map()
  function mesh(parent,g,color,x,y,z){
    if(!paints.has(color))paints.set(color,new T.MeshStandardMaterial({color,roughness:.63}))
    const obj=new T.Mesh(g,paints.get(color))
    obj.position.set(x,y,z)
    obj.castShadow=obj.receiveShadow=true
    parent.add(obj)
    return obj
  }
  function block(parent,c,x,y,z,w,h,d,r=.01){
    return mesh(parent,new RoundedBoxGeometry(w,h,d,2,r),c,x,y,z)
  }
  function oval(parent,c,x,y,z,w,h,d){
    const obj=mesh(parent,new T.SphereGeometry(1,20,14),c,x,y,z)
    obj.scale.set(w,h,d)
    return obj
  }
  function rod(parent,color,r){
    const obj=mesh(parent,new T.CylinderGeometry(r,r*.92,1,14),color,0,0,0)
    return (a,b)=>{
      obj.position.lerpVectors(a,b,.5)
      obj.scale.y=a.distanceTo(b)
      obj.quaternion.setFromUnitVectors(up,b.clone().sub(a).normalize())
    }
  }
  // Helmet, wraparound visor, respirator, reflective vest and safety boots.
  block(body,navy,0,.9,0,.356,.22,.238,.075)
  block(body,vest,0,1.205,0,.412,.552,.272,.085)
  block(body,sole,0,.944,0,.376,.054,.258,.022)
  for(const y of [1.055,1.157])block(body,strip,0,y,0,.417,.044,.28,.015)
  for(const s of [-1,1]){
    block(body,strip,.114*s,1.319,0,.045,.32,.276,.02)
    oval(body,navy,s*.207,1.395,0,.085,.09,.092)
  }
  oval(body,navy,0,1.493,0,.081,.096,.085)
  oval(body,0xb5815d,0,1.613,-.028,.105,.137,.116)
  oval(body,0x183040,0,1.631,-.077,.112,.045,.087)
  oval(body,strip,0,1.566,-.1,.086,.07,.069)
  oval(body,gold,0,1.705,-.026,.132,.103,.148)
  oval(body,gold,0,1.682,-.049,.144,.017,.175)
  block(body,gold,0,1.787,-.028,.044,.056,.183,.018)
  const sides=[]
  for(const sign of [-1,1]){
    const x=.107*sign
    const knee=oval(root,navy,0,0,0,.073,.08,.074)
    const elbow=oval(root,navy,0,0,0,.061,.062,.061)
    const glove=oval(root,sole,0,0,0,.047,.051,.067)
    const boot=block(root,sole,0,0,0,.146,.134,.265,.047)
    const thigh=rod(root,navy,.085),shin=rod(root,navy,.074),upper=rod(root,navy,.068),lower=rod(root,navy,.058)
    sides.push((height,gait,reach,size)=>{
      const phase=gait+(sign===1?0:Math.PI)
      const ankle=V(x,.104+.083*Math.max(0,Math.sin(phase)),.221*Math.cos(phase))
      const hip=V(x,height+.895,0)
      const bend=Math.sqrt(Math.max(0,.41**2-hip.distanceToSquared(ankle)/4))
      knee.position.lerpVectors(hip,ankle,.5).z-=bend
      boot.position.copy(ankle).add(V(0,-.033,-.05))
      thigh(hip,knee.position);shin(knee.position,ankle)
      const shoulder=V(sign*.209,height+1.395-.054*reach,-.055-.227*reach)
      const hand=V(sign*.139,1.097,-.38).lerp(V(sign*(size/2-.045),size+.125,-.79),reach)
      elbow.position.lerpVectors(shoulder,hand,.5)
      elbow.position.x+=sign*.093
      elbow.position.z+=.155*(1-.6*reach)
      elbow.position.y-=.157-.103*reach
      upper(shoulder,elbow.position);lower(elbow.position,hand)
      glove.position.copy(hand)
    })
  }
  // Walk-behind electric truck. The rollers stay on the floor while the
  // short lift raises the fork pair and the pallet together.
  const {yellow:[yellow],black:[black],rubber:[rubber],trim:[trim],gold:[rollerColor]}=carrierFinish
  for(const [color,metalness,roughness] of Object.values(carrierFinish)){
    paints.set(color,new T.MeshStandardMaterial({color,metalness,roughness}))
  }
  const red=0xe12812
  const forks=new T.Group()
  jack.add(forks)
  function wheel(x,y,z,r,w){
    const roller=mesh(jack,new T.CylinderGeometry(r,r,w,24),rollerColor,x,y,z)
    roller.rotation.z=Math.PI/2
    block(jack,rubber,x,y+.032,z,w+.019,.054,r*2+.015,.015)
    oval(jack,0x71818a,x,y,z,w*.62,r*.39,r*.39)
  }
  block(jack,black,0,.144,-.574,.394,.204,.323,.073)
  block(jack,trim,0,.351,-.618,.311,.386,.205,.048)
  block(jack,rubber,0,.545,-.636,.254,.028,.155)
  block(jack,red,-.086,.568,-.607,.037,.03,.037)
  block(jack,yellow,0,.355,-.753,.472,.515,.108,.046)
  block(jack,black,0,.331,-.687,.391,.394,.107,.032)
  wheel(0,.093,-.499,.093,.123)
  for(const sign of [-1,1]){
    const x=sign*.204
    block(jack,yellow,x,.326,-.679,.082,.525,.18,.036)
    block(jack,rubber,x,.135,-.646,.086,.141,.232,.022)
    for(let i=0;i<6;i++)block(jack,rubber,.156*sign,.338+i*.026,-.593,.005,.012,.065,.002)
    wheel(x,.049,-.476,.049,.05)
    block(forks,black,sign*.172,.04,-1.23,.13,.033,1.014,.016)
    wheel(sign*.172,.024,-1.633,.024,.077)
    rod(jack,rubber,.017)(V(0,.844,-.419),V(x,.977,-.4))
    rod(jack,rubber,.017)(V(x,.977,-.4),V(x,1.112,-.38))
    rod(jack,trim,.023)(V(0,1.097,-.38),V(x,1.097,-.38))
    for(let j=0;j<3;j++)block(jack,j<2?strip:sign===1?0x22a765:red,sign*.014,1.065-j*.027,-.341,.019,.019,.008,.003)
  }
  rod(jack,rubber,.035)(V(0,.175,-.486),V(0,1.102,-.38))
  block(jack,rubber,0,1.051,-.381,.094,.217,.077,.024)
  block(jack,red,0,1.161,-.381,.076,.046,.066,.019)
  return {root,pose(size,distance,reach,current){
    const gait=distance*5.9
    const height=.018*Math.cos(gait*2)-reach*(size===1?.037:.126)
    body.position.y=height
    body.rotation.x=-.04-.373*reach
    body.position.z=.275*reach
    forks.position.y=current
    for(const side of sides)side(height,gait,reach,size)
  }}
}
