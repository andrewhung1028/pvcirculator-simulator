import {deliveryTicks} from './timing.js'
import {glassCapacity} from './sequence.js'
import {blocked,frameCart,outlets,yieldKg,startExchange,byAGV,addDowntime} from './recovery.js'

// Auto Resume only handles service holds in a started simulation. A
// deliberate Pause, Step or Stop must never restart the line.
export const automaticService=s=>!!(s.autoResume&&s.batch&&!s.manualHold&&!s.stepping&&!s.draining)
export function resumeService(state){
  if(!automaticService(state)||!state.resumeRequired||!canPlay(state))return false
  // In manual feed, wait for a Feed command before admitting a new sheet.
  if(!state.loop&&(state.time===0||state.time===.5&&state.count===state.baseCount))return false
  if(state.time===0)state.time=.5
  state.resumeRequired=false
  state.run=true
  return true
}

// One service at a time. A cart that can still be leveled stays in place.
export function dispatch(state){
  if(state.delivery||state.exchange>=0)return
  const cart=frameCart(state)
  const glass=state.bins[6]
  const loaded=state.glassSheets>=glassCapacity||glass>=outlets[6].limit||glass>0&&glass+yieldKg(6,state.plan,state.mass)>outlets[6].limit+1e-8
  if(cart.kg&&(cart.overWeight||cart.held&&!cart.canLevel)&&startExchange(state,1))return 'Frame cart'
  if(loaded&&startExchange(state,6))return 'Glass pallet'
  if(automaticService(state)){
    if(cart.held&&cart.canLevel&&startExchange(state,1,true))return 'Level frames'
    const bag=outlets.findIndex(({limit},i)=>!byAGV(i)&&state.bins[i]>=limit)
    if(bag>=0&&startExchange(state,bag))return outlets[bag].name
  }
  const requested=state.batch||state.run&&!state.stepping
  if(!blocked(state)&&requested&&state.time===0&&state.count===state.baseCount&&!state.tail.length&&!state.draining){
    Object.assign(state,{delivery:true,run:false,stepping:false,resumeRequired:false})
    return 'Infeed pallet'
  }
}

export function deliver(state,seconds){
  if(!state.delivery)return false
  const full=deliveryTicks
  const previous=state.time*2*full
  const next=Math.min(full,previous+seconds*100)
  const ticks=Math.round(next)-Math.round(previous)
  // The first load is startup. Later pallets only add the unserved part
  // after concurrent downstream work has finished.
  if(state.baseCount>0)addDowntime(state,ticks)
  else state.elapsed=(state.elapsed||0)+ticks
  state.time=next/(2*full)
  if(state.time<.5)return false
  Object.assign(state,{delivery:false,run:false,resumeRequired:true})
  return true
}

export function canPlay(state,step=false){
  return !state.delivery&&state.exchange<0&&!blocked(state)&&!state.draining&&!(step&&state.resumeRequired)
}
