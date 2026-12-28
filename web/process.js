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

// A checked HMI batch has a finite quantity. Preview playback has no batch.
// A stop request drains the current panel even if playback was paused.
export function tickLine(state,delta){
  const {time,plan,loop,stepping,batch,count,draining}=state
  const repeat=loop&&!draining&&(!batch||count+1<batch)
  const next=advance(time,delta,plan,repeat,stepping)
  state.time=next.time
  state.run=next.run
  if(!next.run)state.stepping=false
  if(next.completed){
    state.count++
    if(draining||state.count===batch){
      if(draining)state.time=0
      state.batch=0
      state.draining=false
      state.loop=false
    }else if(batch&&!next.run)state.time=0
  }
  return next.completed
}
