import {windows} from './cycle.js'
import {millPose} from '../milling.js'
import {railPose} from '../sequence.js'

const clamp=t=>Math.min(1,Math.max(0,t))
const ease=(t,a,b)=>{const f=clamp((t-a)/(b-a));return f*f*(3-2*f)}
const pulse=(t,a,b,c,d)=>ease(t,a,b)-ease(t,c,d)
const inlet=-11.1105,measure=-8.263,frame=-5.486,out=3.1675
const entries=[-3.45,-.48,1.64]

// Translate the 2.2 feed law to DC10 cutter axes, keeping the same
// 1567 mm pass, transverse crank and approach/release timing.
function mill(j,p){
  const u=clamp(p-3-j)
  const offset=[-1.7105,.7515][j]-.7835-[2.8065,5.9715][j]
  const pose=millPose(j+4,u,windows[j+3],entries[j]-offset,entries[j+1]-offset)
  return {...pose,x:pose.x+offset,depth:pulse(u,.23,.30,.72,.78),hood:pulse(u,.16,.23,.78,.84)}
}
export function poseAt(p){
  const mills=[mill(0,p),mill(1,p)]
  const down=pulse(p,.22,.30,.84,.91),push=pulse(p,.30,.50,.91,1)
  const x=p<1?inlet+.35*ease(p,.30,.50)+(measure-inlet-.35)*ease(p,.50,.84):
    p<2?measure+(frame-measure)*ease(p,1.82,2):
    p<3?frame+(entries[0]-frame)*ease(p,2.75,3):
    p<4?mills[0].x:p<5?mills[1].x:
    p<6?entries[2]+(2.25-entries[2])*ease(p,5,6):2.25+(out-2.25)*ease(p,6,6.19)
  const lift=pulse(p,1.16,1.25,1.74,1.81)
  const grip=pulse(p,2.21,2.31,2.5625,2.67)
  const scan=pulse(p,1.43,1.74,1.74,1.98)
  const rails=[0,1,2,3].map(i=>{
    const r=railPose(i,144+48*clamp(p-2),0)
    // Cross belt discharges towards the operator, -Z in the DC10 assembly.
    return {x:Math.min(x,frame)+r.x,z:-r.z,yaw:-r.yaw,
      drop:r.y-1.074-(.387+i*.024)*ease(p,2.895833,3)**2}
  })
  // The brush is just 310 mm downstream of mill II. Engage as the
  // leading edge enters, without waiting for the trailing edge to clear.
  const brush=clamp((x-1.0615+.815)/1.63)
  return {x,down,push,lift,grip,scan,rails,mills,brush}
}

// Absolute transforms keep pause, seek and mode changes reversible.
// The STEP batches are in assembly coordinates. Deframe alone mirrors X.
export function bindMotion(layers){
  const commands=[]
  for(const [stage,group] of [[1,layers.Intake],[2,layers.Deframe]]){
    for(const m of group.children){
      const role=m.userData.role
      if(!role)continue
      // The three separate rotary arms in the assembly share a pivot
      // with their actuator. Keep the pivot fixed during the clamping turn.
      const swing=role.startsWith('swing')
      const n=Number(role.at(-1))
      const pivot=swing?m.position.clone().set(...[
        [-5.460,1.445,-.170],[-6.333,1.445,-.384],[-5.958,1.445,-.384]
      ][n]):null
      commands.push((p,s)=>{
        const u=p-stage
        if(role==='scan')m.position.x=2.26*s.scan
        if(role==='lift')m.position.y=.035*s.lift
        if(role==='clamp')m.position.y=.099*s.grip
        if(role==='gate')m.position.y=-.06*pulse(u,stage===1?.74:.67,stage===1?.82:.75,1,1.12)
        if(role.startsWith('center')){
          const stroke=stage===1?.054:.014
          m.position.z=(role.endsWith('+')?-1:1)*stroke*pulse(u,0,.16,stage===1?.74:.21,stage===1?.82:.31)
        }
        if(swing||/^(blade|slide|housing)/.test(role)){
          const i=swing?(n===0?0:2):n,short=i<2,sign=i%2?1:-1
          const open=pulse(u,.14,.25,.65,.74)
          const push=pulse(u,.3125+i/16,.375+i/16,.61,.72)
          const travel=(short?.045:.030)*open+
            (swing||role.startsWith('blade')?(short?.145:.155)*push:0)
          m.position.set(0,0,0)
          if(swing){
            const turn=pulse(u,.25,.30,.59,.64)
            m.rotation.y=(pulse(u,0,.12,.74,.95)-turn)*Math.PI/2
            m.position.copy(pivot).applyQuaternion(m.quaternion).negate().add(pivot)
            m.position.y=-.010*pulse(u,.30,.3125,.5625,.59)
          }
          if(short)m.position.x-=sign*travel
          else m.position.z+=sign*travel
        }
      })
    }
  }
  for(const [j,group] of [layers.Milling,layers.second].entries()){
    for(const m of group.children){
      const u=m.userData.unit||''
      if(/^Mill (Y carriage|Z feed|Spindle|Photointerrupter)/.test(u)){
        commands.push((p,s)=>{
          m.position.z=s.mills[j].shift
          if(u.startsWith('Mill Spindle'))m.position.y=-.044*s.mills[j].depth
        })
      }
      if(u==='Mill Dust shoe')commands.push((p,s)=>{m.position.y=-.004*s.mills[j].hood})
    }
  }
  for(const m of layers.Exit.children){
    const u=m.userData.unit
    if(u==='S06 Steel brush'){
      m.geometry.computeBoundingBox()
      const axis=m.geometry.boundingBox.getCenter(m.position.clone())
      commands.push((p,s)=>{
        m.rotation.z=-s.brush*2*Math.PI*28
        m.position.copy(axis).applyQuaternion(m.quaternion).negate().add(axis)
      })
    }
    if(u==='S06 Comb'||u==='S06 Comb slide')commands.push((p,s)=>{
      m.position.z=.022*Math.sin(s.brush*16*Math.PI)
    })
  }
  return (p,s)=>{for(const command of commands)command(p,s)}
}
