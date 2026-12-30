import {infeedStatus} from './infeed.js'
// Public California material balance, tonnes per 81,151 reference panels.
// https://www.pvcirconomy.com/pv-circulator/?market=US
// Seven receiver estimates, not readings. The polymer split and the two
// first-pass fractions are illustrative. Limits are showroom presets in kg.
const polymer=116.08,backsheet=polymer*.35
export const outlets=[
  {station:2,name:'Junction box bag',limit:100,weight:12.17},
  {station:3,name:'Frame cart',limit:100,weight:275.91},
  {station:4,name:'Mill I · Cyclone',limit:50,weight:backsheet*.10},
  {station:4,name:'Mill I · Filter',limit:50,weight:backsheet*.90},
  {station:5,name:'Mill II · Cyclone',limit:200,weight:54.95+.18},
  {station:5,name:'Mill II · Filter',limit:200,weight:polymer-backsheet+16.25},
  {station:6,name:'Glass pallet',limit:800,weight:1136.12}
]
export const lights=['Normal','Notice','Alarm','Danger']
export const emptyBins=()=>outlets.map(()=>0)
export function present(i,plan){
  const {station}=outlets[i]
  return !(station===2&&plan!=='Premium'||station===5&&plan==='Economic')
}
export function yieldKg(i,plan,mass){
  if(!present(i,plan))return 0
  let weight=outlets[i].weight
  // The demonstration follows an intact panel. Both polymers leave via
  // Mill I on Economic, using the same illustrative cyclone/filter split.
  if(plan==='Economic'){
    if(i===2||i===3)weight=polymer*weight/backsheet
    if(i===6)weight+=outlets[4].weight+outlets[5].weight-(polymer-backsheet)
  }
  // The incoming mass on pre-stripped lines excludes the junction box.
  const input=1611.66+11.36-(plan==='Premium'?0:outlets[0].weight)
  return mass*weight/input
}
export const thresholds=[75,90,100]
export function level(kg,limit){
  return thresholds.reduce((severity,pct)=>severity+Number(kg>=limit*pct/100),0)
}
// Display envelope for S04. A loose pile grows faster than parallel rails.
// Height and weight are independent. No sensor data or machine controls.
export const frameLimit=355
export const emptyCart=()=>({frameSets:0,frameLeveled:0,frameHeld:false})
export function stackHeight(sets,leveled){
  const flat=40*Math.ceil(leveled/10)
  const loose=sets-leveled
  return flat+(loose>0?40+22*loose:0)
}
export function frameCart(state){
  const {frameSets:sets=0,frameLeveled:flat=0,frameHeld=false}=state
  const kg=state.bins[1],limit=outlets[1].limit
  const height=stackHeight(sets,flat),next=stackHeight(sets+1,flat)
  const nextKg=kg+yieldKg(1,state.plan,state.mass)
  const weight=level(kg,limit),pile=level(height,frameLimit)
  const severity=frameHeld?3:Math.max(weight,pile)
  const overWeight=nextKg>limit+1e-8||kg>=limit
  const fitsAfter=stackHeight(sets+1,sets)<=frameLimit
  const canLevel=severity>0&&sets>flat&&fitsAfter&&!overWeight&&stackHeight(sets,sets)<height
  const action=!severity?'':canLevel&&(pile>=weight||frameHeld)?'level':'change'
  return {kg,limit,height,next,nextKg,severity,action,canLevel,overWeight,held:frameHeld||kg>=limit}
}
export function checkFrameDrop(state){
  if(!state.bins)return true
  const cart=frameCart(state)
  if(!cart.overWeight&&cart.next<=frameLimit)return true
  // The operator straightens loose rails in parallel with production.
  // Only a cart that still cannot receive the next set holds the line.
  if(cart.canLevel)return levelFrames(state)
  state.frameHeld=true
  state.run=state.stepping=state.draining=false
  return false
}
// Charge only the centiseconds that actually stop the batch.
export function addDowntime(state,ticks){
  if(!state.batch)return
  state.elapsed=(state.elapsed||0)+ticks
  state.serviceTicks=(state.serviceTicks||0)+ticks
}
export function levelFrames(state){
  if(state.exchange>=0||!frameCart(state).canLevel)return false
  state.frameLeveled=state.frameSets
  state.frameHeld=false
  return true
}
export function signals(state,infeed=infeedStatus(state).level){
  const lamps=Array(7).fill(0)
  lamps[0]=infeed
  outlets.forEach(({station,limit},i)=>{
    if(present(i,state.plan))lamps[station]=Math.max(lamps[station],level(state.bins[i],limit))
  })
  lamps[3]=frameCart(state).severity
  return lamps
}
export const blocked=state=>!!state.frameHeld||state.bins?.some((kg,i)=>present(i,state.plan)&&kg>=outlets[i].limit)

// Credit only real forward playback across the station exit. Camera changes,
// seeking and repeated renders must never change a receiver's weight.
export function collect(state,from,to){
  if(!state.bins)return
  outlets.forEach(({station},i)=>{
    if(from>=station+1||to<station+1)return
    const kg=yieldKg(i,state.plan,state.mass)
    if(i===6)state.glassSheets=(state.glassSheets||0)+1
    if(i===1)state.frameSets=(state.frameSets||0)+1
    // Hold any remainder at the outlet until a fresh container is in place.
    const load=state.bins[i]+kg
    state.bins[i]=Math.min(load,outlets[i].limit)
    if(load>state.bins[i]){
      state.pending??=emptyBins()
      state.pending[i]+=load-state.bins[i]
    }
    state.recovered[i]+=kg
  })
}

export const byAGV=i=>i===1||i===6
export function startExchange(state,i){
  if(state.delivery||state.exchange>=0||!state.bins[i]||!present(i,state.plan))return false
  Object.assign(state,{run:false,stepping:false,draining:false,exchange:i,progress:0})
  return true
}
export function advanceExchange(state,dt){
  if(!(state.exchange>=0))return
  if(state.exchange===6){
    // 40 s for pallet exchange, then 35.37 s for the independent lift.
    const prev=state.progress<.9?state.progress*40/.9:40+(state.progress-.9)*353.7
    const next=Math.min(75.37,prev+dt)
    state.progress=next>=75.37?1:next<40?next*.9/40:.9+(next-40)/353.7
    addDowntime(state,Math.round(next*100)-Math.round(prev*100))
  }else{
    const duration=byAGV(state.exchange)?8:10
    const prev=state.progress*duration,next=Math.min(duration,prev+dt)
    state.progress=next/duration
    addDowntime(state,Math.round(next*100)-Math.round(prev*100))
  }
  if(state.progress<1)return
  const i=state.exchange,load=state.bins[i]
  state.resumeRequired=!!state.batch||state.time>0&&state.time<7
  state.exchange=-1
  state.progress=0
  state.bins[i]=Math.min(state.pending?.[i]||0,outlets[i].limit)
  if(state.pending)state.pending[i]-=state.bins[i]
  if(i===1)Object.assign(state,emptyCart())
  if(i===6)Object.assign(state,{glassReady:true,glassSheets:0})
  return {i,load}
}
