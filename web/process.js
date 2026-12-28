import {timing,stageTicks,stagePosition,panelTiming,newTimingSeed,recordExit,clockState,elapsedAt} from './timing.js'
import {blocked,collect,checkFrameDrop} from './recovery.js'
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

export const available=(i,plan)=>!(plan!=='Premium'&&[1,2].includes(i)||plan==='Economic'&&i===5)
export const cuts=plan=>plan==='Premium'?[]:plan==='Basic'?[[-4.91,-2.15]]:[[-4.91,-2.15],[3.805,6.97]]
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
export const palletSize=20
const pickup=.5
export function beginBatch(state,size=palletSize,timingSeed=newTimingSeed()){
  // Resume a preview in place, but never carry a finished run into a new batch.
  const time=state.time<7?state.time:0
  const elapsed=time?elapsedAt(panelTiming(timing(state.plan,state.lengthMm),timingSeed,0,0),time):0
  fractions.delete(state)
  Object.assign(state,{...clockState(),timingSeed,time,elapsed,batch:size,pallet:Math.min(size,palletSize),baseCount:0,count:0,tail:[]})
}

export function panelTimes(state){
  return [state.time,...(state.tail||[])]
}

export function palletView(state){
  const times=panelTimes(state)
  const size=state.pallet||Math.min(state.recipeSize||palletSize,palletSize)
  const completed=state.count-(state.baseCount||0)
  const idle=!!state.pallet&&completed>0&&!state.run&&(state.time===0||state.time===7)
  const index=state.pallet?Math.min(size-1,Math.max(0,completed+times.length-1-Number(idle))):0
  const time=idle?7:times.at(-1)
  const departed=time>=42/48
  const remaining=Math.max(0,size-index-Number(departed))
  return {size,index,time,remaining,idle,empty:remaining===0&&time>=1}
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
  return (lifted-drop)*(index===size-1?1-smooth(1,1.75):1)
}

// Centisecond steps keep handoffs exact at every speed. A busy receiving
// station holds the sender at its transfer point, while other stations run.
const fractions=new WeakMap()
// Cache only the current pallet, never the whole order. Profiles move with
// the panel when the head of the pipeline finishes or pauses for service.
const schedules=new WeakMap()
function currentPallet(state){
  const standard=timing(state.plan,state.lengthMm)
  const {timingSeed,baseCount=0,pallet}=state
  const saved=schedules.get(state)
  if(saved&&saved.standard===standard&&saved.timingSeed===timingSeed&&saved.baseCount===baseCount&&saved.pallet===pallet)return saved.profiles
  const profiles=Array.from({length:pallet||1},(_,i)=>panelTiming(standard,timingSeed,baseCount+i,i))
  schedules.set(state,{standard,timingSeed,baseCount,pallet,profiles})
  return profiles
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
  const profile=currentPallet(state)[state.count-state.baseCount+slot]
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
      }
    }
  }
  state.tail=tail
  if(blocked(state))state.run=state.stepping=state.draining=false
  return Number(next>=7)
}
