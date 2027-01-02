import * as T from 'three'
import {dropStroke,forwardStroke} from './infeed-position.js'
import {technician} from './crew.js'

const sides=[-1,1],pi=Math.PI
const v=(...p)=>new T.Vector3(...p),down=v(0,-1,0)
const ease=(a,b,x)=>T.MathUtils.smoothstep(x,a,b)

// Retarget the existing two-link arms to the grip points and the socket axis.
// The walk, shoulder roll, head and leg motion still come from the shared crew rig.
function grip(tech){
  const bones=name=>tech.root.children.filter(o=>o.name===name)
  const upper=bones('Shirt sleeve'),lower=bones('Forearm'),glove=bones('Work glove')
  const tool=tech.root.getObjectByName('Compact impact driver')
  return (side,hold,work,release,turn)=>{
    const wrist=.049*Math.sin(4*pi*turn)
    tool.visible=work>.02||release>0
    for(let i=0;i<2;i++){
      const hand=glove[i],a=upper[i],b=lower[i],s=i*2-1
      const target=v(s*.058+side*.060,1.475,.451)
      const lock=i===0?v(side*.138+.066*Math.sin(wrist),1.57-.066*Math.cos(wrist),.381+.018*turn):v(.058+side*.060,1.475,.451)
      target.lerp(lock,work)
      hand.position.lerp(target,hold)
      const q=new T.Quaternion().setFromEuler(new T.Euler(-.32*(1-work),0,s*1.13*(1-work)+wrist))
      hand.quaternion.slerp(q,hold)
      if(!hold)continue
      const dir=v().subVectors(hand.position,a.position)
      const d=dir.length();dir.normalize()
      const reach=(.31**2-.277**2+d*d)/(2*d)
      const pole=v(s*.58,-1,-.17)
      b.position.copy(pole).addScaledVector(dir,-pole.dot(dir)).normalize()
        .multiplyScalar(Math.sqrt(Math.max(0,.31**2-reach**2))).addScaledVector(dir,reach).add(a.position)
      a.quaternion.setFromUnitVectors(down,v().subVectors(b.position,a.position).normalize())
      b.quaternion.setFromUnitVectors(down,v().subVectors(hand.position,b.position).normalize())
    }
  }
}

// The cross-rail and both actuators are a single removable DC04 assembly.
// Use the installed pose as zero, so both timelines meet at the CAD mounting face.
export function installPusher(parent,{pusher,drop,stroke}){
  parent.add(pusher)
  pusher.add(drop);drop.add(stroke)
  // G4 supplies I045 once. Mirror the block at the second actuator for
  // playback, as in the two-head 2.2 rig, without editing the CAD inventory.
  const block=stroke.children.find(m=>m.userData.ids?.includes(45))
  let pair=stroke.getObjectByName('I045 paired head')
  if(block&&!pair){
    pair=block.clone()
    pair.name='I045 paired head';pair.scale.z=-1
    pair.userData={pairedHead:true,parts:0}
    stroke.add(pair)
  }
  const crew=sides.map((side,i)=>{
    const tech=technician(4+i)
    parent.add(tech.root);tech.root.rotation.y=pi/2
    return {tech,side,hands:grip(tech)}
  })
  function trial(down,push){
    if(pair)pair.material=block.material
    drop.position.y=-dropStroke*down
    stroke.position.x=forwardStroke*push
  }
  function place(u){
    const phase=T.MathUtils.clamp((u-.005)/.406,0,1)
    const step=(phase<.15?phase*phase/.3:phase>.85?.85-(1-phase)**2/.3:phase-.075)/.85
    const carried=2.52*step+.088*ease(.39,.47,u)
    const work=ease(.47,.53,u),lock=ease(.53,.62,u),release=ease(.62,.684,u)
    const retreat=ease(.634,.973,u),walk=ease(0,.15,phase)-ease(.85,1,phase)+Math.sin(pi*retreat)
    pusher.position.set(carried-2.608,-.026*(1-ease(.32,.47,u)),0)
    trial(ease(.74,.792,u)-ease(.885,.933,u),ease(.795,.882,u)-ease(.936,.998,u))
    for(const {tech,side,hands} of crew){
      tech.root.visible=u<1
      tech.root.position.set(pusher.position.x-10.923+.023*work-1.54*retreat,0,side*(.398+.37*retreat))
      tech.pose(carried-1.54*retreat,walk,0,8*u,1-release)
      hands(side,1-release,work,release,lock)
    }
  }
  return {place,trial}
}
