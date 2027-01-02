import {windows,syncAt,dischargeX} from './cycle.js'
import {replayFeed} from './s04-feed.js'
import {millPose} from '../milling.js'
import {infeedCenter,forwardStroke,freeTravel,backOff} from './infeed-position.js'
import {stageTicks} from '../timing.js'

const clamp=t=>Math.min(1,Math.max(0,t))
const ease=(t,a,b)=>{const f=clamp((t-a)/(b-a));return f*f*(3-2*f)}
const pulse=(t,a,b,c,d)=>ease(t,a,b)-ease(t,c,d)
// DC10: the two stop faces are at X = -7433 mm. Seat the leading
// 12 mm web against them with the belt alone, after I045's stroke.
const inlet=infeedCenter,measure=-7.433-.815,frame=-5.486
// First approach at 250 mm/s for 1.9912 s to the 127 mm grip segment.
const entries=[-2.494-.127-.250*1.9912,-.48,1.64]

// Translate the 2.2 feed law to DC10 cutter axes, keeping the same
// 1567 mm pass, transverse crank and approach/release timing.
function mill(j,p){
  const u=clamp(p-3-j)
  const offset=[-1.7105,.7515][j]-.7835-[2.8065,5.9715][j]
  const pose=millPose(j+4,u,windows[j+3],entries[j]-offset,entries[j+1]-offset,replayFeed)
  return {...pose,x:pose.x+offset,depth:.35*pulse(u,.09,.16,.72,j===0?.76:.78)+.65*pulse(u,.26,.30,.72,j===0?.76:.78),
    hood:pulse(u,j===0?.23:.228,.24,.78,j===0?.81:.82)}
}
// Belt markings follow the seekable clock even when the panel has reached
// the stops. Run for one more second, then wait for the standstill indication.
export function measuringBeltTravel(p){
  const feed=stageTicks(windows[0],clamp(p))
  const measureTicks=stageTicks(windows[1],clamp(p-1))
  const run=Math.max(0,feed-1414)+Math.min(measureTicks,186)
  const restart=Math.max(0,Math.min(measureTicks,stageTicks(windows[1],.97))-1385)
  return (run+restart)*.003 // Visual belt speed, metres per centisecond
}
export function poseAt(p){
  const mills=[mill(0,p),mill(1,p)]
  const down=pulse(p,.22,.28,.85,.91)
  // Only the inner web drives the sheet. The belt owns it during back-off.
  const advance=forwardStroke*ease(p,.30,.50)
  const push=(advance-backOff*ease(p,.84,.85))*(1-ease(p,.91,.96))/forwardStroke
  const carried=Math.max(0,advance-freeTravel)
  const sync=syncAt(p)
  const x=p<1.07?inlet+carried+(measure-inlet-carried)*ease(p,.50,1.07):
    p<2?measure+(frame-measure)*ease(p,1.82,1.97):
    p<3?frame+(entries[0]-frame)*ease(p,2.80,3):
    p<4?mills[0].x:p<4.89?mills[1].x:p<6?sync.x:dischargeX(p)
  const lift=pulse(p,1.17,1.25,1.76,1.81)
  // The four ball supports start 3.85 mm below the glass underside.
  const panelRise=Math.max(0,.015*lift-.00385)
  const align=pulse(p,1.25,1.31,1.31,1.37)
  const releaseStops=pulse(p,1.31,1.37,1.97,2)
  const grip=pulse(p,2.21,2.25,2.58,2.63)
  const scan=pulse(p,1.37,1.65,1.65,1.74)
  const rails=[0,1,2,3].map(i=>{
    const short=i<2,sign=i%2?1:-1,begin=2.3125+i/16
    const separate=ease(p,begin,begin+1/16)
    const move=ease(p,2.63,2.66),fall=ease(p,2.66,2.71)**2
    const turn=short?ease(p,2.75,2.89):0
    const discharge=ease(p,2.75,2.97)
    const side=short?sign*(.803+.145*separate):0
    const edge=short?0:sign*(.488+.155*separate)
    // D750 to the operator-side cart. Its deck is at Y 180 mm.
    return {x:Math.min(x,frame)+side*(1-discharge)-.3295*move,
      z:edge*(1-discharge)+(-1.999+(i-1.5)*.26)*discharge,
      yaw:-sign*Math.PI*.5*turn,
      drop:-.548*fall-.647*ease(p,2.89,2.97)**2}
  })
  const brush=clamp((x-1.061+.8085)/1.617)
  const contact=ease(x,.2525,.269)*(1-ease(x,1.864,1.8695))*(1-pulse(p,4.72,4.728,4.89,4.925))
  const brushLift=1-contact
  const spin=stageTicks(windows[4],clamp(p-4))/100+6*clamp(p-5)
  const turns=Math.max(0,Math.min(50,spin-19))*1.6
  const comb=brush*13%1
  const nip=pulse(x,.531,.55,2.148,2.17)
  return {x,down,push,lift,panelRise,align,releaseStops,grip,scan,rails,mills,brush,brushLift,contact,turns,comb,nip}
}

// DC10 G4 batches store cylinders in STEP order. Move only the rods and
// pads, leaving the four JD40 bodies and both STB40 bodies on their mounts.
// Offsets are vertex ranges [start,end) from the packed Intake rows.
function retractable(mesh,stroke,ranges){
  const geometry=mesh.geometry
  const pos=geometry.attributes.position
  if(pos.count!==ranges.at(-1)[1])throw Error('Check DC10 '+mesh.userData.role+' mesh ranges')
  if(!geometry.morphAttributes.position){
    const retracted=pos.clone()
    for(const [start,end] of ranges){
      for(let i=start;i<end;i++)retracted.setY(i,pos.getY(i)-stroke)
    }
    geometry.morphAttributes.position=[retracted]
    geometry.boundingBox=geometry.boundingSphere=null
  }
  mesh.updateMorphTargets()
  return amount=>{mesh.morphTargetInfluences[0]=amount}
}

// Absolute transforms keep pause, seek and mode changes reversible.
// The STEP batches are in assembly coordinates. Deframe alone mirrors X.
export function bindMotion(layers){
  const commands=[]
  for(const [stage,group] of [[1,layers.Intake],[2,layers.Deframe]]){
    for(const m of group.children){
      const role=m.userData.role
      if(!role)continue
      if(stage===1&&role==='lift'){
        // I184–186, I190–192, I196–198, I202–204
        const retract=retractable(m,.015,[[2672,3316],[6002,6653],[9310,9960],[12609,13263]])
        commands.push((p,s)=>retract(1-s.lift))
        continue
      }
      if(stage===1&&role==='gate'){
        // I180 and I182
        const retract=retractable(m,.030,[[2194,2450],[4625,4881]])
        commands.push((p,s)=>retract(s.releaseStops))
        continue
      }
      // The three separate rotary arms in the assembly share a pivot
      // with their actuator. Keep the pivot fixed during the clamping turn.
      const swing=stage===2&&role.startsWith('swing')
      const n=Number(role.at(-1))
      const pivot=swing?m.position.clone().set(...[
        [-5.460,1.445,-.170],[-6.333,1.445,-.384],[-5.958,1.445,-.384]
      ][n]):null
      const arm=role==='swingArm'||role==='topProbe'
      const hinge=arm?m.position.clone().set(-8.117,1.468,.662):null
      commands.push((p,s)=>{
        const u=p-stage
        // From the stowed orientation to the measurement datum. Withdraw
        // both probes before rotating away. Travel is illustrative.
        if(arm){
          m.rotation.y=-Math.PI/2*(1-pulse(p,1.45,1.49,1.62,1.65))
          m.position.copy(hinge).applyQuaternion(m.quaternion).negate().add(hinge)
          if(role==='topProbe')m.position.y=-.04*pulse(p,1.49,1.52,1.59,1.62)
        }
        if(role==='bottomProbe')m.position.y=.14*pulse(p,1.49,1.52,1.59,1.62)
        if(role==='lengthProbe')m.position.y=-.10*(1-pulse(p,1.37,1.42,1.65,1.71))
        if(role==='scan')m.position.x=2.26*s.scan
        if(role==='clamp')m.position.y=.099*s.grip
        if(role==='gate')m.position.y=-.06*pulse(u,.16,.21,1,1.12)
        if(role.startsWith('center')){
          // 576.9 mm inner contact face to the 499 mm frame half-width.
          const travel=stage===1?.0779*s.align:.014*pulse(u,.04,.10,.16,.21)
          m.position.z=(role.endsWith('+')?-1:1)*travel
        }
        if(swing||/^(blade|slide|housing)/.test(role)){
          const i=swing?(n===0?0:2):n,short=i<2,sign=i%2?1:-1
          const open=pulse(u,.25,.28,.71,.75)
          const push=pulse(u,.3125+i/16,.375+i/16,.71,.75)
          const travel=(i===0?.035*pulse(u,.10,.16,.75,.80):0)+(short?.045:.030)*open+
            (swing||role.startsWith('blade')?(short?.145:.155)*push:0)
          m.position.set(0,0,0)
          if(swing){
            const turn=pulse(u,.28,.30,.67,.70)
            m.rotation.y=(pulse(u,.25,.28,.71,.75)-turn)*Math.PI/2
            m.position.copy(pivot).applyQuaternion(m.quaternion).negate().add(pivot)
            m.position.y=-.010*pulse(u,.30,.3125,.66,.67)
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
      if(u==='Mill Deflector')commands.push((p,s)=>{
        m.position.z=(m.userData.role==='left'?1:-1)*.009*pulse(p-j,3.23,3.24,j?3.82:3.81,j?3.84:3.82)
      })
      if(u==='Mill Upper roller')commands.push(p=>{
        m.position.y=-.003*pulse(p-j,3.14,3.16,3.84,3.85)
      })
      const teeth={98:16,99:17,142:14}[m.userData.role]
      if(teeth){
        m.geometry.computeBoundingBox()
        const axis=m.geometry.boundingBox.getCenter(m.position.clone())
        commands.push((p,s)=>{
          m.rotation.z=-2*Math.PI*s.mills[j].driveTurns*17/teeth
          m.position.copy(axis).applyQuaternion(m.quaternion).negate().add(axis)
        })
      }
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
    if(u==='S06 Brush drive'||u==='S06 Brush assembly'){
      commands.push((p,s)=>{m.position.y=.010*(s.brushLift-1)})
    }
    if(u==='S06 Steel brush'){
      m.geometry.computeBoundingBox()
      const axis=m.geometry.boundingBox.getCenter(m.position.clone())
      commands.push((p,s)=>{
        m.rotation.z=-s.turns*2*Math.PI
        m.position.copy(axis).applyQuaternion(m.quaternion).negate().add(axis)
        m.position.y+=.010*(s.brushLift-1) // Exaggerated clearance cue only
      })
    }
    if(u==='S06 Roller'||u==='S06 Clamping')commands.push((p,s)=>{m.position.y=-.006*s.nip})
    if(u==='S06 Comb'||u==='S06 Comb slide')commands.push((p,s)=>{
      const offset=Number(m.userData.role)%2===1?.5:0
      if(u==='S06 Comb')m.position.x=-.012*s.contact*pulse(s.comb-offset,0,.18,.24,.47)
      m.position.z=.012*Math.sin(s.brush*16*Math.PI)*ease(s.x,.2525,.3)*(1-ease(s.x,1.90,1.99))
    })
  }
  return (p,s)=>{for(const command of commands)command(p,s)}
}
