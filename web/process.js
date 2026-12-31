import {palletSize,advanceInfeed,liftClear} from './infeed.js'
export {palletSize,palletView} from './infeed.js'
import {timing,refillTicks,pickupTicks,deliveryTicks,stageTicks,stagePosition,panelTiming,newTimingSeed,recordExit,clockState,elapsedAt} from './timing.js'
import {blocked,collect,checkFrameDrop} from './recovery.js'
import {economicProcess} from './models.js'
// One station index drives camera targets, PLC phases, cards and tour navigation.
export const stops = [
  ['Infeed','Feed','Panel infeed','A fork-type AGV delivers a pallet to the lift, which feeds one panel at a time, backsheet up. External leads are cut before loading.','Single solar module',0,[-8.5,1.36,.18]],
  ['Measurement','Measure','Panel measurement','The line aligns each panel, checks its dimensions and thickness, and locates the junction box for removal.','Aligned panel and measured dimensions',0,[-6.3,2.04,-.11],'pvc-process-02','Identification'],
  ['Junction box','J-box','Junction box removal','The removal head separates the junction box from the back of the panel and directs it to its own outlet.','Junction box',12,[-3.53,2.04,-.11]],
  ['Frame','Frame','Aluminum frame removal','The line supports the glass while separating the aluminum rails and routing them to a dedicated outlet.','Aluminum frame',25,[-.75,2.04,-.11]],
  ['Milling I','Mill I','Milling I · Backsheet','The first mechanical pass removes the backsheet at room temperature without shredding the panel.','Backsheet',45,[2.22,2.04,-.11]],
  ['Milling II','Mill II','Milling II · Cell layer','The second pass separates the cells and encapsulant. Enclosed collection outlets keep the material streams separate. Standard and Premium recover at least 99.3% by weight across the line.','EVA, silver-bearing silicon and copper',2,[5.38,2.04,-.11],'pvc-process-06','Material collection'],
  ['Glass outfeed','Glass','Glass outfeed','The remaining glass travels to the unloading lift. The glass cleaner removes residue for a reported glass purity above 99%.','Recovered glass',62,[9.55,.89,.27]]
].map(([short,compact,title,description,output,clip,pin,video='pvc-operation',caption='PV Circonomy'],at)=>
  ({short,compact,title,description,output,clip,pin,video,caption,at}))

// The same public station IDs select the camera, video and PLC row.
// 3.0 follows the r2 process steps. The 2.2 tour retains its own copy.
// The new 3.0 infeed, measurement/intake and frame stations have no live
// footage yet. Keep their cards and camera targets in every 3.0 configuration.
const premium30=stops.map(s=>[0,1,3].includes(s.at)?{...s,video:null}:{...s})
Object.assign(premium30[0],{pin:[-8.84,1.36,.18],description:'A forklift places the stack on the outer lift. A 1.5 kW motor turns the lead screw to lower the inner scissor lift until it finds the top panel. If the panel is still below reach, the outer lift raises the stack.'})
Object.assign(premium30[1],{pin:[-6.57,2.04,-.11],description:'Load the junction-box end first. A 1.5 kW motor turns the lead screw to raise the scissor lift. The fixed camera scans the leading half before the belts stop. The line weighs the panel and measures its width and layer thicknesses, then finishes scanning on exit.'})
Object.assign(premium30[2],{pin:[-3.84,2.04,-.11],description:'The removal head uses the scanned box position and places the junction box in a holding tray. Once the panel clears the station, the tray slides sideways and empties into the bag.'})
Object.assign(premium30[3],{pin:[-.91,2.04,-.11],description:'The blade assemblies move outward until the half-open cylinders touch the frame and trip the reed switches. Hydraulic swing clamps hold the rails flat. The blades push against the lower inside edges, short rails first. The rails stay supported until the panel clears.'})
premium30[4].description='The first mill uses the measured layer thickness to remove only the backsheet. Four heads sweep across the advancing panel.'
premium30[5].description='The second mill uses the thickness measurements to remove both EVA layers and the cells above the glass. The filter and cyclone collect separate material streams.'
premium30[6].description='The rear platform cleans the glass and transfers it to the stacking lift. The lift lowers as each sheet arrives.'
const standard=premium30.slice()
standard[0]={...premium30[0],description:'Remove the junction boxes before loading. The two lifts bring the top panel within reach of the vacuum cups.'}
standard[1]={...premium30[1],short:'Panel intake',compact:'Intake',title:'Panel intake and weighing',output:'Weighed panel with verified length',description:'The vacuum carriage pulls one panel onto the belts. The guides center it for weighing. A sensor and belt encoder check its length against the recipe as it exits.'}
standard[4]={...premium30[4],description:'The first mill uses cutting resistance to locate the backsheet and its boundary with the EVA layer.'}
standard[5]={...premium30[5],description:'The second mill uses cutting resistance to follow the EVA and cell layers down to the glass allowance.'}
const economic=standard.slice()
economic[4]={...standard[4],title:'Milling I · Single pass',description:economicProcess.intact+' '+economicProcess.broken+' The simulation shows an intact panel.',
  output:'Mixed material from intact panels, backsheet alone from broken panels',video:null}
economic[6]={...standard[6],short:'Panel outfeed',compact:'Outfeed',title:'Panel outfeed',
  description:'The rear platform cleans and stacks the glass from intact panels. Broken panels go to a shredder after backsheet removal.',
  output:'Glass from intact panels',video:null}
export const stopsFor=(plan,version)=>plan==='Economic'?economic:plan==='Basic'?standard:version==='3.0'?premium30:stops

// S03 and the second mill are optional bays.
export const available=(i,plan)=>!(plan!=='Premium'&&i===2||plan==='Economic'&&i===5)
const junctionBay=[-5.22,-2.46],secondMill=[3.805,6.97]
export const cuts=plan=>plan==='Premium'?[]:plan==='Basic'?[junctionBay]:[junctionBay,secondMill]
export function projectX(x,plan){
  return x-cuts(plan).reduce((s,[a,b])=>s+Math.max(0,Math.min(x,b)-a),0)
}
export function phase(t,plan='Premium'){
  let i=Math.max(0,Math.min(6,Math.floor(t)))
  while(!available(i,plan))i--
  return i
}
// A single step finishes the active station, including any transfer across
// an omitted bay. It always holds at the next boundary, even in loop mode.
export function advance(t, delta, plan, loop, step=false){
  if(step&&t+delta>=Math.floor(t)+1){
    let next=Math.floor(t)+1
    while(next<7&&!available(next,plan))next++
    return {time:next,run:false,completed:next===7?1:0}
  }
  let time=t+delta
  if(plan!=='Premium' && time>=2 && t<3)time+=1
  if(plan==='Economic' && time>=5 && t<6)time+=1
  if(time>=7)return {time:loop?time%7:7, run:loop, completed:1}
  return {time,run:true,completed:0}
}

// Use a continuous scrubber even when optional stages are absent.
export function displayPosition(time,plan){
  const omit=(edge)=>Math.max(0,Math.min(1,time-edge))
  return time-(plan!=='Premium'?omit(2):0)-(plan==='Economic'?omit(5):0)
}
export function seek(t,plan){
  let position=t
  if(plan!=='Premium'&&position>=2)position++
  if(plan==='Economic'&&position>=5)position++
  return Math.min(position,7)
}

// Times are in public animation stages (48 samples per stage). Only the first
// sheet uses the AGV delivery. Subsequent pickups wait for the transfer past
// measurement, leaving the preceding sheet free to continue downstream.
const pickup=.5
export function beginBatch(state,size=palletSize,timingSeed=newTimingSeed()){
  // Resume a preview in place, but never carry a finished run into a new batch.
  const time=state.time<7?state.time:0
  const elapsed=time?elapsedAt(panelTiming(timing(state.plan,state.lengthMm,state.version),timingSeed,0,0),time):0
  fractions.delete(state)
  Object.assign(state,{...clockState(),timingSeed,time,elapsed,batch:size,pallet:Math.min(size,palletSize),baseCount:0,count:0,tail:[]})
}

export function panelTimes(state){
  return [state.time,...(state.tail||[])]
}

// The deck follows the same lift as the unprocessed sheets. The exported
// single-sheet track already contains a small settling motion at handoff.
export function palletLift({size,index,time}){
  const smooth=(from,to)=>{
    const p=Math.min(1,Math.max(0,(time-from)/(to-from)))
    return p*p*(3-2*p)
  }
  const pitch=.04,settle=.05-1/74
  const rise=(palletSize-size+index)*pitch
  const waiting=index?Math.max(0,rise-pitch-settle):0
  const lifted=waiting+(rise-waiting)*smooth(.5,31/48)
  const drop=Math.min(rise,settle)*smooth(44/48,1)
  return (lifted-drop)*(index===size-1?1-smooth(1,liftClear):1)
}

// Centisecond steps keep handoffs exact at every speed. A busy receiving
// station holds the sender at its transfer point, while other stations run.
const fractions=new WeakMap()
// Cache only the current pallet, never the whole order. Profiles move with
// the panel when the head of the pipeline finishes or pauses for service.
const schedules=new WeakMap()
function currentPallet(state){
  const standard=timing(state.plan,state.lengthMm,state.version)
  const {timingSeed,baseCount=0,pallet}=state
  const saved=schedules.get(state)
  if(saved&&saved.standard===standard&&saved.timingSeed===timingSeed&&saved.baseCount===baseCount&&saved.pallet===pallet)return saved.profiles
  const profiles=Array.from({length:pallet||1},(_,i)=>panelTiming(standard,timingSeed,baseCount+i,i))
  schedules.set(state,{standard,timingSeed,baseCount,pallet,profiles})
  return profiles
}
// The renderer and the line clock must use the same per-sheet windows,
// including when a completed sheet is removed from the front of the queue.
export function panelProfile(state,slot){
  const index=state.batch?state.count-state.baseCount:0
  return currentPallet(state)[index+slot]
}
export function tickLine(state,seconds){
  const profiles=currentPallet(state)
  const ticks=seconds*100+(fractions.get(state)||0)
  fractions.set(state,ticks-Math.floor(ticks))
  let completed=0
  for(let i=0;i<Math.floor(ticks)&&state.run;i++)completed+=advanceLine(state,profiles)
  return completed
}
function move(t,prior,profile){
  const i=Math.floor(t)
  if(i>=7)return 7
  const window=profile.windows[i]
  const total=window.at(-1)[1],at=stageTicks(window,t-i)
  let receiver=i+1
  while(receiver<7&&!profile.durations[receiver])receiver++
  if(prior<receiver+1&&receiver<7&&at>=total-profile.gates[i])return t
  if(at+1>=total)return receiver
  return i+stagePosition(window,at+1)
}
// Use the same handoff check for PLC explanations as for actual motion.
export function waitingFor(state,times,slot){
  if(!state.batch||!slot)return -1
  const t=times[slot],prior=times[slot-1]
  const profile=panelProfile(state,slot)
  if(!profile||move(t,prior,profile)!==t)return -1
  return phase(prior,state.plan)
}
function advanceLine(state,profiles){
  if(state.delivery||state.resumeRequired||state.exchange>=0||blocked(state)){state.run=state.stepping=false;return 0}
  const {time,loop,stepping,batch,draining,count,baseCount=0}=state
  const index=batch?count-baseCount:0
  const next=move(time,Infinity,profiles[index])
  const tail=(state.tail||[]).map((t,i)=>move(t,i?state.tail[i-1]:time,profiles[index+i+1]))
  // Block the whole set before any of its rails are released.
  const entering=(from,to)=>from<4&&to>=3
  if((entering(time,next)||tail.some((t,i)=>entering(state.tail[i],t)))&&!checkFrameDrop(state))return 0
  state.elapsed=(state.elapsed||0)+1
  if(Math.floor(next)!==Math.floor(time))collect(state,time,next)
  tail.forEach((t,i)=>{if(Math.floor(t)!==Math.floor(state.tail[i]))collect(state,state.tail[i],t)})
  const last=tail.at(-1)??next
  advanceInfeed(state,index+tail.length,last)
  const feeding=profiles[index+tail.length]
  if(loop&&!draining&&count+tail.length+1<baseCount+state.pallet&&
    (last>=2||last>=1&&stageTicks(feeding.windows[1],last-1)>=feeding.release))tail.push(pickup)
  state.time=next
  if(stepping&&phase(next,state.plan)!==phase(time,state.plan))state.run=state.stepping=false
  if(next>=7){
    recordExit(state)
    state.count++
    state.run=state.stepping=false
    if(tail.length){
      state.time=tail.shift()
      state.run=!stepping
    }else if(draining||state.count===batch){
      state.batch=0
      state.draining=false
      if(draining)state.loop=false
    }else if(batch){
      state.time=0
      if(state.count===baseCount+state.pallet){
        state.baseCount=state.count
        state.pallet=Math.min(palletSize,batch-state.count)
        // The replacement travels during downstream work. For short layouts
        // finish only the unserved part, then require an explicit Resume.
        const ready=state.infeedTicks===refillTicks
        state.time=Math.max(0,state.infeedTicks-pickupTicks)/(2*deliveryTicks)
        state.infeedTicks=-1
        state.delivery=!ready
        state.resumeRequired=ready
      }
    }
  }
  state.tail=tail
  if(blocked(state))state.run=state.stepping=state.draining=false
  return Number(next>=7)
}
