// Aggregate showroom times in centiseconds, sampled from the standard
// 2.2 Premium simulation. No equipment controls or axis parameters.
// Length, box removal, frame, mill I, mill II, outfeed, feed overlap.
const timings=[
  [1525,2860,1883,6503,6363,954,207],
  [1600,2834,1883,6665,6555,936,202],
  [1629,2824,1883,6729,6630,929,200],
  [1700,2800,1883,6882,6812,912,195],
  [1800,2766,1883,7099,7069,888,187],
  [1810,2762,1883,7120,7094,886,186],
  [1820,2758,1910,7142,7120,883,186],
  [1900,2730,1910,7316,7326,864,179],
  [2000,2696,1910,7532,7582,840,171],
  [2100,2662,1910,7749,7839,817,163],
  [2199,2626,1910,7964,8093,793,154]
]
export const referenceLength=1629
export const pickupTicks=1490,deliveryTicks=10035,refillTicks=pickupTicks+deliveryTicks
export const timingLength=n=>n>=1525&&Math.round(n)<2200?Math.round(n):referenceLength
const cache=new Map()
export function timing(plan,length,version){
  const modern=version==='3.0'
  const mm=timingLength(length),key=plan+mm+modern
  if(cache.has(key))return cache.get(key)
  const i=Math.max(1,timings.findIndex(v=>v[0]>=mm))
  const a=timings[i-1],b=timings[i]
  const [,box,frame,mill1,mill2,glass,overlap]=a.map((v,j)=>Math.round(v+(b[j]-v)*(mm-a[0])/(b[0]-a[0])))
  // Keep the existing illustrative interval for intake, checks and transfer.
  const durations=[10668,plan==='Premium'?1789:404,plan==='Premium'?box:0,frame,mill1,plan==='Economic'?0:mill2,glass]
  const millExit=Math.round(419-(mm-referenceLength)*.4)
  const gates=[456,404,615,854,millExit,65,0]
  const windows=[
    [[0,0],[.5,deliveryTicks],[.645,10071],[.72,10212],[.92,10631],[1,10668]],
    plan==='Premium'?[[0,0],[.16,186],[.25,291],[.43,642],[.74,1345],[.82,1385],[1,1789]]:[[0,0],[1,404]],
    [[0,0],[.2,245],[.42,1002],[.55,1133],[.74,box-615],[.87,box-32],[1,box]],
    [[0,0],[.21,308],[.31,405],[.5625,582],[.67,605],[.75,frame-1188],[1,frame]],
    [[0,0],[.09,38],[.16,172],[.23,683],[.30,1836],[.72,mill1-millExit-473],[.78,mill1-millExit-111],[.84,mill1-millExit-41],[.89,mill1-millExit],[1,mill1]],
    [[0,0],[.09,38],[.16,172],[.23,1061],[.3,2090],[.72,mill2-539],[.78,mill2-176],[.84,mill2-106],[.89,mill2-65],[1,mill2]],
    [[0,0],[.19,Math.round(glass*.337)],[.25,glass-302],[.4375,glass-212],[.78,glass-121],[1,glass]]
  ]
  const feed=(lift,drop)=>[[.5,0],[.645,lift],[.72,lift+141],[.92,lift+560],[1,lift+561+drop]]
  if(modern){
    // r2 specifies the order, not cycle times. Redistribute the existing
    // display intervals so each handoff and discharge has time to finish.
    windows[0]=[[0,0],[.5,deliveryTicks],[.645,10185],[.72,10280],[.92,10545],[1,10668]]
    if(plan!=='Premium')windows[1]=[[0,0],[.32,110],[.42,155],[1,404]]
    windows[2]=[[0,0],[.2,245],[.42,1002],[.55,1133],[.67,box-935],[.74,box-615],[.89,box-200],[1,box]]
    windows[3]=[[0,0],[.21,308],[.31,450],[.52,715],[.67,frame-1040],[.85,frame-400],[1,frame]]
    // Reserve the destination before its screws start to move. Never
    // release a held frame while Mill I still has the preceding sheet.
    gates[1]=plan==='Premium'?404:294
    // A blocked S03 must wait with the box in the tray, not on the head.
    gates[2]=935
    gates[3]=1040
  }
  const refill=windows[0].map(([x,y])=>[x,y?y+pickupTicks:0])
  const pickup=windows[0].slice(1).map(([x,y])=>[x,y-deliveryTicks])
  const result={durations,gates,windows,refill,second:modern?pickup:feed(116,105),repeat:modern?pickup:feed(183,105),
    release:modern?durations[1]:plan==='Premium'?1789-overlap:404,total:durations.reduce((a,b)=>a+b,0)}
  cache.set(key,result)
  return result
}

function interpolate(pairs,value,key){
  let i=1
  while(i<pairs.length-1&&value>pairs[i][key])i++
  const a=pairs[i-1],b=pairs[i],out=1-key
  return a[out]+(value-a[key])*(b[out]-a[out])/(b[key]-a[key])
}
export function stageTicks(window,t){
  return Math.round(interpolate(window,t,0))
}
export const stagePosition=(window,ticks)=>interpolate(window,ticks,1)
export function feedWindow(profile,index,base){
  return index>1?profile.repeat:index===1?profile.second:base?profile.refill:profile.windows[0]
}
export function elapsedAt(profile,t){
  const i=Math.floor(t)
  return profile.durations.slice(0,i).reduce((a,b)=>a+b,0)+(i<7?stageTicks(profile.windows[i],t-i):0)
}
export function positionAt(profile,ticks){
  for(let i=0;i<7;i++){
    if(ticks<profile.durations[i])return i+stagePosition(profile.windows[i],ticks)
    ticks-=profile.durations[i]
  }
  return 7
}
export function runTime(seconds){
  return [Math.floor(seconds/3600),Math.floor(seconds/60)%60,Math.floor(seconds)%60]
    .map(n=>String(n).padStart(2,'0')).join(':')
}
export const clockState=()=>({infeedTicks:-1,timingSeed:0,manualHold:false,serviceTicks:0,elapsed:0,lastExit:0,interval:0,firstExit:0})
export function recordExit(state){
  state.interval=state.lastExit?state.elapsed-state.lastExit:0
  if(!state.lastExit)state.firstExit=state.elapsed
  state.lastExit=state.elapsed
}

// Draw once per batch. A panel's process times depend only on its absolute
// sequence number, so pausing, changing speed or following a tour can't
// resample the sheet. Seed zero selects the unmodified reference schedule.
export const newTimingSeed=()=>1+Math.floor(Math.random()*0xffffffff)
function panelNoise(seed,number){
  let x=seed^Math.imul(number+1,0x9e3779b9)
  function uniform(){
    x=(x+0x6d2b79f5)|0
    let z=Math.imul(x^x>>>15,x|1)
    z^=z+Math.imul(z^z>>>7,z|61)
    return ((z^z>>>14)>>>0)/4294967296
  }
  return ()=>uniform()+uniform()-1
}

// Illustrative, bounded spreads in centiseconds, not measured tolerances.
// Vary only work segments. Fixed transfer, pallet delivery and interlock
// windows remain unchanged. Adding an offset moves all later boundaries.
export function panelTiming(standard,seed,number,index){
  const feed=feedWindow(standard,index,number-index)
  const windows=[feed,...standard.windows.slice(1)]
  const durations=[feed.at(-1)[1],...standard.durations.slice(1)]
  if(seed){
    const noise=panelNoise(seed,number)
    // A difficult alignment or an uneven surface can affect several stations.
    const alignment=noise(),surface=noise()
    function adjust(station,changes){
      if(!durations[station])return
      let offset=0
      windows[station]=windows[station].map(([pos,t])=>{
        offset+=Math.round(changes[pos]||0)
        return [pos,t+offset]
      })
      durations[station]+=offset
    }
    adjust(0,{.645:6*noise(),.72:12*noise()+6*alignment})
    if(durations[2]){
      adjust(1,{.16:16*alignment+10*noise(),.43:15*noise(),.74:22*noise()})
      adjust(2,{.2:18*alignment+14*noise(),.42:42*noise(),.55:24*noise()})
    }
    adjust(3,{.21:15*alignment+12*noise(),.31:10*noise(),.5625:25*noise()})
    for(const i of [4,5]){
      const cut=windows[i][5][1]-windows[i][4][1]
      adjust(i,{.16:10*alignment+8*noise(),.23:32*noise(),.30:40*noise(),
        .72:cut*(.018*surface+.032*noise()),.78:12*noise()})
    }
    adjust(6,{.19:9*noise(),.25:12*alignment+14*noise(),.4375:6*noise(),.78:7*noise()})
  }
  return {windows,durations,gates:standard.gates,release:standard.release+durations[1]-standard.durations[1]}
}
