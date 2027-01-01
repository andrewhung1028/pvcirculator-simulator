import {timing,referenceLength,stagePosition} from '../timing.js'
import {actionAt} from '../sequence.js'

// One preloaded stack, no AGV or junction box step. Use the repeated
// feed interval and retain Mobile's illustrative six-second brush finish.
const premium=timing('Premium',referenceLength,'2.2')
const feed=premium.repeat.map(([,ticks],i)=>[[0,.22,.30,.84,1][i],ticks])
const [,measure,,frame,first,second,out]=premium.windows
export const windows=[feed,measure,frame,first,second,[[0,0],[1,600]],out]
let ticks=0
export const starts=[0,...windows.map(window=>(ticks+=window.at(-1)[1])/100)]
export function progressAt(seconds){
  if(seconds>=starts[7])return 7
  if(seconds<=0)return 0
  const i=starts.findLastIndex(at=>at<=seconds)
  return i+stagePosition(windows[i],(seconds-starts[i])*100)
}
export function phase(p){
  if(!p)return 'Illustrative cycle'
  if(p>=7)return 'Cycle complete'
  const i=Math.floor(p),u=p-i+1e-8
  if(i===0)return u<.22?'Raise the stack':u<.30?'Lower the pusher':u<.84?'Feed the panel':'Lift and retract the pusher'
  if(i===1&&u>=.43)return u<.74?'Scan the panel':u<.82?'Release the stops':'Transfer to frame removal'
  if(i===4&&u>=.89)return 'Transfer glass through the brush'
  if(i===5)return u<.65?'Brush residual adhesive':'Clear the glass with the air knife'
  if(i===6&&u>=.25)return 'Lower the glass stack'
  const ref=i===1||i===6?i:i+1
  return actionAt(ref,ref+u,'Premium','2.2')
}
