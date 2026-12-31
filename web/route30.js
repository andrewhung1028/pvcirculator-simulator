// 3.0 showroom clock. Only one sheet may occupy a bay. S01 and S02
// share the vacuum carriage, so they also share one pickup clock.
import {intakePose} from './intake30.js'
import {junctionPose} from './junction30.js'
import {framePose} from './frame30.js'
import {stackHeight} from './recovery.js'

export const stockShift=-.342,deckShift=-.284
export function frameApproach(t,plan){
  const [start,send,end]=plan==='Premium'?[2.67,2.74,2.89]:[1.32,1.42,2]
  if(t<start||t>=3)return -1
  return t<send?-1+.55*(t-start)/(send-start):-.45*Math.max(0,(end-t)/(end-send))
}

export function route30(state,times,feed){
  const {plan,lengthMm,frameSets=0,frameLeveled=0}=state
  const intake=intakePose(feed.idle?0:feed.time,feed.index,feed.size,plan,state.scanLengthMm)
  const box=times.find(t=>t>=2&&t<3)
  const junction=box===undefined?null:junctionPose(box-2)
  const frame=times.find(t=>t>=3&&t<4)
  const upstream=plan==='Premium'?box:feed.time
  const u=frame===undefined?frameApproach(upstream??0,plan):frame-3
  const removal=framePose(u,lengthMm,stackHeight(frameSets,frameLeveled)/1000)
  return {intake,junction,removal}
}

export function action30(station,t,plan,feed){
  if(station<2)return intakePose(t,feed?.index,feed?.size,plan).action
  if(station===2)return junctionPose(t-2).action
  if(station===3)return framePose(t-3).action
  const u=t-station+1e-9
  if(station===4||station===5){
    if(u>=.23&&u<.3)return plan==='Premium'?'Set cut depth from measured thickness':'Find the layer boundary by cutting resistance'
    if(u>=.3&&u<.72){
      if(plan==='Economic')return 'Remove the backsheet, EVA and cells in one pass on an intact panel'
      return station===4?'Mill only the backsheet':'Mill both EVA layers and the cell layer'
    }
    if(u>=.89&&(station===5||plan==='Economic'))return 'Transfer the glass to the rear platform'
  }
  if(station===6&&u<.19)return 'Clean the glass and feed it onto the raised pallet'
}

// Only the shared stock lift, S03 and machinery from Mill I onward
// come from the public 2.2 motion surfaces.
export function replacedSurface(id,plan){
  return id===2||id===4||id>=6&&id<=21||id===36||id>=40&&id<=74||
    plan!=='Premium'&&id>=22&&id<=39||plan==='Economic'&&id>=102&&id<=126
}
