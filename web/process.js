// Public tour stops are visitor topics, not internal station IDs or PLC states.
export const stops = [
  ['Infeed','Infeed & alignment','A lift presents one retired panel at a time. The conveyor aligns it and checks its dimensions before dismantling.','Aligned solar module',0,0,'lift'],
  ['Junction box','Junction box removal','The Premium line separates the junction box from the back of the panel. External cables are cut before loading.','Junction box & cables',2,12,'box'],
  ['Frame','Aluminum frame removal','The line supports the glass while separating the aluminum rails and routing them to a dedicated outlet.','Aluminum frame',3,25,'frame'],
  ['Delamination','Room-temperature separation','Mechanical passes remove the backsheet and encapsulated cells, layer by layer, without heating or shredding the entire panel.','Backsheet, EVA, silver-bearing silicon & copper',4,45,'layers'],
  ['Glass','Glass recovery','The remaining glass transfers to the discharge end. The glass cleaner removes residue for a reported glass purity above 99%.','Recovered glass',6,62,'glass'],
  ['Collection','Material collection','Separate outlets keep recovered materials apart. Basic and Premium recover at least 99.3% of the input by weight across the line.','Separated material streams',6.8,2,'bins'],
  ['PLUS','PLUS option','A separate processing unit handles damaged and dual-glass panels. Its placement here illustrates the space it would require.','Recovered material fractions',0,null,'plus']
].map(([short,title,description,output,at,clip,icon])=>({short,title,description,output,at,clip,icon}))

export const available=(i,plan)=>!(i===1 && plan!=='Premium')
export const cuts=plan=>plan==='Premium'?[]:plan==='Basic'?[[-4.58,-1.82]]:[[-4.58,-1.82],[3.79,6.955]]
export function projectX(x,plan){
  return x-cuts(plan).reduce((s,[a,b])=>s+Math.max(0,Math.min(x,b)-a),0)
}
export const phase=t=>t<2?0:t<3?1:t<4?2:t<6?3:t<6.62?4:5
export function advance(t, delta, plan, loop){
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
