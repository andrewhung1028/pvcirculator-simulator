import {pickupTicks,refillTicks} from './timing.js'

export const palletSize=20
// Count a 3.0 sheet after its trailing edge clears the stack on the belts.
const departure=state=>state.version==='3.0'?.92:42/48
export const liftClear=1.75

// A panel is off the pallet once pushed, even if it hasn't left the line yet.
export function palletView(state){
  const size=state.pallet||Math.min(state.recipeSize||palletSize,palletSize)
  const completed=state.count-(state.baseCount||0)
  const idle=!!state.pallet&&completed>0&&!state.run&&(state.time===0||state.time===7)
  const index=state.pallet?Math.min(size-1,Math.max(0,completed+(state.tail?.length||0)-Number(idle))):0
  const time=idle?7:state.tail?.at(-1)??state.time
  const remaining=Math.max(0,size-index-Number(time>=departure(state)))
  return {size,index,time,remaining,idle,empty:remaining===0}
}

export function infeedLevel(remaining,size){
  if(remaining===0)return 3
  if(remaining*10<=size)return 2
  if(remaining*4<=size)return 1
  return 0
}

// This clock belongs to the inlet, independent of the panels in other bays.
// -1 = no job, 0 = called and waiting for the lift, positive = vehicle motion.
export function advanceInfeed(state,index,last){
  if(!state.batch||index!==state.pallet-1||last<departure(state))return
  if(!(state.infeedTicks>=0))state.infeedTicks=0
  if(last<liftClear)return
  const more=!state.draining&&state.batch>state.baseCount+state.pallet
  state.infeedTicks=Math.min(more?refillTicks:pickupTicks,state.infeedTicks+1)
}

// Use the existing AGV track in reverse to collect the empty pallet, then
// run the loaded approach only when more panels are actually on order.
export function inletJob(state){
  const ticks=state.infeedTicks
  if(!(ticks>=0))return null
  const size=state.draining?0:Math.max(0,Math.min(palletSize,state.batch-state.baseCount-state.pallet))
  if(!ticks)return {stage:'called',size}
  if(ticks<pickupTicks)return {stage:'pickup',size,frame:23*(1-ticks/pickupTicks)}
  if(!size)return {stage:'returned',size}
  const frame=24*(ticks-pickupTicks)/(refillTicks-pickupTicks)
  return {stage:ticks===refillTicks?'ready':'loading',size,frame,landed:frame>=16}
}

export function infeedStatus(state){
  const feed=palletView(state),job=inletJob(state)
  const size=job?.landed?job.size:feed.size
  const remaining=job?.landed?size:feed.remaining
  const level=state.pallet?infeedLevel(remaining,size):0
  return {size,remaining,level,job,feed}
}
