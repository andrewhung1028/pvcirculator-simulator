import {timing,feedWindow} from './timing.js'
import {glassCapacity} from './sequence.js'
import {blocked,frameCart,outlets,yieldKg,startExchange} from './recovery.js'

// One service at a time. A cart that can still be leveled stays in place.
// Bag changes are deliberately absent from the automatic dispatch list.
export function dispatch(state){
  if(state.delivery||state.exchange>=0)return
  const cart=frameCart(state)
  const glass=state.bins[6]
  const loaded=state.glassSheets>=glassCapacity||glass>=outlets[6].limit||glass>0&&glass+yieldKg(6,state.plan,state.mass)>outlets[6].limit+1e-8
  if(cart.kg&&(cart.overWeight||cart.held&&!cart.canLevel)&&startExchange(state,1))return 'Frame cart'
  if(loaded&&startExchange(state,6))return 'Glass pallet'
  const requested=state.batch||state.run&&!state.stepping
  if(!blocked(state)&&requested&&state.time===0&&state.count===state.baseCount&&!state.tail.length&&!state.draining){
    Object.assign(state,{delivery:true,run:false,stepping:false,resumeRequired:false})
    return 'Infeed pallet'
  }
}

export function deliver(state,seconds){
  if(!state.delivery)return false
  const profile=timing(state.plan,state.lengthMm)
  const full=feedWindow(profile,0,state.baseCount)[1][1]
  const previous=state.time*2*full
  const next=Math.min(full,previous+seconds*100)
  state.elapsed=(state.elapsed||0)+Math.round(next)-Math.round(previous)
  state.time=next/(2*full)
  if(state.time<.5)return false
  Object.assign(state,{delivery:false,run:false,resumeRequired:true})
  return true
}

export function canPlay(state,step=false){
  return !state.delivery&&state.exchange<0&&!blocked(state)&&!state.draining&&!(step&&state.resumeRequired)
}
