import {stageTicks} from './timing.js'
import {panelProfile} from './process.js'

// Display coordinates (metres) for the fixed 2.2 reference sheet. The
// published track has only 27 intervals per pass, fewer than the number
// of transverse cycles. Sample the motion on the sheet clock instead.
const mills=[
  {start:2.8065,approach:5.11,free:1.9912,grip:4.74083,ramp:.14067,spin:11.37,exit:3.8928/4.19,
    slide:[85,86,91,95,96,97,98],pin:79,crank:92,drive:89},
  {start:5.9715,approach:8.89,free:1.58455,grip:4.34576,ramp:.15225,spin:14.205,exit:.35492/.65,
    slide:[113,114,119,120,121,122,123],pin:116,crank:118,drive:115}
]
const clamp=t=>Math.min(1,Math.max(0,t))
const smooth=t=>clamp(t)**2*(3-2*clamp(t))
const tau=2*Math.PI
const radius=.12,cyclesPerSecond=.70472222
const span=1.567,passSeconds=40.01,feedSeconds=39.99149,changeAt=38.26138
const gripTurns=.5435,drivePerSheet=gripTurns+feedSeconds/6

// The infeed belt first takes the sheet to the nip. Ease both ends of
// the subsequent short roller movement, holding at the cutting datum.
function rollerTravel(time,{free,grip,ramp}){
  const duration=grip-free
  const t=clamp((time-free)/duration)*duration
  const edge=Math.min(t,duration-t),u=edge/ramp
  const distance=edge<ramp?ramp*u**3*(1-u/2):edge-ramp/2
  const fraction=distance/(duration-ramp)
  return t>duration/2?1-fraction:fraction
}

// One second of smooth acceleration / braking. Phase zero is the centre
// crossing at the start of cutting. Blend the parked pose while raised.
function phase(seconds,duration,spin,park){
  const ramp=t=>t<1?t**3*(1-t/2):t-.5
  const elapsed=Math.min(Math.max(seconds,0),duration)
  const coast=clamp(seconds-duration)
  const turns=cyclesPerSecond*(seconds<0
    ?ramp(Math.max(0,spin+seconds))-ramp(spin)
    :elapsed+coast-ramp(coast))
  return tau*(turns-(turns-Math.round(turns))*park)
}

export function millPose(station,u,window,entry,outlet,feedModel){
  const mill=mills[station-4]
  const [,,position,ready,start,end,,raised,release,done]=window.map(([,t])=>t)
  const tick=stageTicks(window,u)
  const cutting=(tick-start)/100
  const duration=(end-start)/100
  // Sampled knots on the 40.01 s reference pass. Preserve the faster
  // final feed and the short settling interval on rescaled batch windows.
  const time=clamp(cutting/duration)*passSeconds
  const distance=feedModel?feedModel(time).mm/1000:Math.min(span,Math.min(time,changeAt)*.03894266+Math.max(0,time-changeAt)*.0445059)
  const t=mill.approach*clamp((tick-position)/(ready-position))
  const grip=rollerTravel(t,mill)
  const inbound=(mill.start-.127-entry)*clamp(t/mill.free)+.127*grip
  const outbound=(outlet-mill.start-span)*clamp((tick-release)/(done-release)/mill.exit)
  const spin=Math.min(mill.spin,(start-position)/100)
  const park=1-smooth((tick/100)/(start/100-spin))+smooth((tick-end-100)/(raised-end-100))
  const angle=phase(cutting,duration-(passSeconds-feedSeconds),spin,park)
  return {
    x:entry+inbound+distance+outbound,cut:distance/span,angle,
    shift:-radius*Math.sin(angle),rise:radius*(1-Math.cos(angle)),
    driveTurns:gripTurns*grip+Math.min(time,feedSeconds)/6
  }
}

export function millingPoses(state,times,track,frames,grid){
  const poses=[]
  if(state.version!=='3.0'&&state.version!=='2.2')return poses
  times.forEach((time,slot)=>{
    const station=Math.floor(time)
    if(station!==4&&(station!==5||state.plan==='Economic'))return
    const window=panelProfile(state,slot)?.windows[station]
    // The Economic exit lies beyond the omitted second mill. Shorten the
    // destination only so the sheet keeps moving across that seam.
    const exit=state.plan==='Economic'?track[6*frames][0]/grid-3.165:track[(station+1)*frames][0]/grid
    if(window)poses[station]=millPose(station,time-station,window,track[station*frames][0]/grid,exit)
  })
  return poses
}

// Bind once to the fused display meshes. In the viewer, the machine's
// transverse Y motion is world Z. Keep the sampled vertical lift and tool
// rotation, but never interpolate the crank across multiple revolutions.
export function bindMills(geometry){
  const groups=mills.map(({slide,pin,crank,drive})=>({
    slide:slide.map(id=>geometry[id]),pin:geometry[pin],crank:geometry[crank],drive:geometry[drive]
  }))
  return (poses,times,count,offset=0)=>{
    for(const [i,{slide,pin,crank,drive}] of groups.entries()){
      const pose=poses[i+4]
      // Hold the drive angle between sheets, including at queue changes.
      const passed=times.reduce((n,t)=>n+Number(t>=i+5&&t<7),count)
      drive.obj.position.copy(drive.pivot)
      drive.obj.position.x+=offset
      drive.obj.rotation.set(0,0,-tau*(passed*drivePerSheet+(pose?.driveTurns??0)))
      if(!pose)continue
      const {shift,rise,angle}=pose
      for(const {obj,pivot} of slide){
        obj.position.x=pivot.x+offset
        obj.position.z=pivot.z+shift
      }
      pin.obj.position.set(pin.pivot.x+offset,pin.pivot.y+rise,pin.pivot.z+shift)
      const y=pin.pivot.y+radius,z=pin.pivot.z
      const dy=crank.pivot.y-y,dz=crank.pivot.z-z
      crank.obj.rotation.set(angle,0,0)
      crank.obj.position.set(crank.pivot.x+offset,y+dy*Math.cos(angle)-dz*Math.sin(angle),
        z+dy*Math.sin(angle)+dz*Math.cos(angle))
    }
  }
}
