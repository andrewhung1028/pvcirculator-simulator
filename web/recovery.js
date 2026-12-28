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
  if(i===6&&plan==='Economic')weight+=outlets[4].weight+outlets[5].weight
  // The incoming mass on pre-stripped lines excludes the junction box.
  const input=1611.66+11.36-(plan==='Premium'?0:outlets[0].weight)
  return mass*weight/input
}
export function level(kg,limit){
  return kg>=limit?3:kg>=limit*.9?2:kg>=limit*.8?1:0
}
export function signals(state){
  const lamps=Array(7).fill(0)
  outlets.forEach(({station,limit},i)=>{
    if(present(i,state.plan))lamps[station]=Math.max(lamps[station],level(state.bins[i],limit))
  })
  return lamps
}
export const blocked=state=>state.bins?.some((kg,i)=>present(i,state.plan)&&kg>=outlets[i].limit)

// Credit only real forward playback across the station exit. Camera changes,
// seeking and repeated renders must never change a receiver's weight.
export function collect(state,from,to){
  if(!state.bins)return
  outlets.forEach(({station},i)=>{
    if(from>=station+1||to<station+1)return
    const kg=yieldKg(i,state.plan,state.mass)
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
  if(state.exchange>=0||!state.bins[i]||!present(i,state.plan))return false
  Object.assign(state,{run:false,stepping:false,draining:false,exchange:i,progress:0})
  return true
}
export function advanceExchange(state,dt){
  if(!(state.exchange>=0))return
  state.progress=Math.min(1,state.progress+dt/(byAGV(state.exchange)?8:10))
  if(state.progress<1)return
  const i=state.exchange,load=state.bins[i]
  state.bins[i]=Math.min(state.pending?.[i]||0,outlets[i].limit)
  if(state.pending)state.pending[i]-=state.bins[i]
  state.exchange=-1
  state.progress=0
  return {i,load}
}
