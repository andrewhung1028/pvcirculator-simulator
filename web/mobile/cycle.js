import {releaseAt} from './s04-release.js'
import {timing,referenceLength,stagePosition,stageTicks} from '../timing.js'
import {replayFeed} from './s04-feed.js'
import {stepAt,checkpoints} from './g4.js'
import {index,contactAt,lastSheet} from './infeed-position.js'

// The compressed handoff and pallet exchange are illustration times.
const premium=timing('Premium',referenceLength,'2.2')
const [,,,,first,second]=premium.windows
const feed=[[0,0],[.025,50],[.05,110],[.06,460],[.065,560],[.068,605],
  [.074,815],[.08,1025],[.11,1150],[.20,1280],[.22,1333],[.30,1414],[contactAt,1462],[.50,1536],[.84,1743],[.85,1761],[.91,1790],[.96,1823],[.99,1843],[1,1849]]
const measure=[[0,0],[.07,86],[.16,186],[.25,291],[.31,406],[.37,520],[.74,1345],[.82,1385],[1,1789]]
const frame=[[0,0],[.21,308],[.31,545],[.5625,975],[.75,1280],[1,1883]]
const out=[[0,0],[.2,313],[.47,640],[.61,930],[.91,1730],[1,2030]]
export const windows=[feed,measure,frame,first,second,[[0,0],[1,600]],out]
let ticks=0
export const starts=[0,...windows.map(window=>(ticks+=window.at(-1)[1])/100)]
export function progressAt(seconds){
  if(seconds>=starts[7])return 7
  if(seconds<=0)return 0
  const i=starts.findLastIndex(at=>at<=seconds)
  return Math.round((i+stagePosition(windows[i],(seconds-starts[i])*100))*1e12)/1e12
}
export function feedAt(p){
  const w=windows[3]
  if(p<3+w[4][0]||p>=3+w[5][0])return null
  return replayFeed((stageTicks(w,p-3)-w[4][1])/100)
}
// Both mills use the same roller train. The STEP positions are geometric
// references for playback, never calibrated field switching distances.
export function syncAt(p){
  if(!(p>=4.16&&p<6))return null
  const w=windows[4],u=p-4
  if(p<4.3)return {label:'Mill II · Check brush station readiness',active:false}
  if(p<4.72){
    const t=(stageTicks(w,u)-w[4][1])/100
    const {mm,speed}=replayFeed(t)
    const label=mm<174.5?'Approach brush sensor':mm<284.5?'Entry detected':
      mm<563?'Brush over backing roller':!speed?'Stop together · Lift brush':
      mm<1490?'Matched feed':'Outlet grip · Matched feed'
    return {label:'Mill II + Brush · '+label,mm,speed,active:mm>=174.5}
  }
  if(p<4.728)return {label:'Mill II + Brush · Stop together · Lift brush',active:true,speed:0}
  if(p<4.89)return {label:'Mill II + Brush · Sheet stopped · Brush clear',active:true,speed:0}
  // One continuous illustrative downstream stroke across the station seam.
  const fraction=p<5?(stageTicks(w,u)-w[8][1])/665:(65+600*(p-5))/665
  const x=1.535+.715*fraction*fraction*(3-2*fraction)
  const label=x<1.8695?'Resume through brush':x<2.148?'Tail clear of brush':'Tail clear of nip'
  return {label:'Brush · '+label,x,active:true}
}
// One common position for the sheet, optical transitions and PLC display.
export function dischargeX(p){
  const f=Math.max(0,Math.min(1,(p-6)/.19))
  return 2.25+.9175*f*f*(3-2*f)
}
export function cycleState(p,last=lastSheet){
  const sync=syncAt(p),feed=feedAt(p),release=releaseAt(p)
  const step=stepAt(p)
  const active=p>=7?[]:[Math.floor(p)]
  const parallel=[]
  function also(station,event){
    if(!active.includes(station))active.push(station)
    parallel.push(event)
  }
  if(p>=.20&&p<1)also(1,p<.22?'S02-01 · Confirm both stops extended':
    p<.28?'S02-01 · S02_Accept':p<.30?'S02-02 · Start measuring belt':
    p<.50?'S02-02 · Belt running':p<.84?'S02-02 · Check I323-IN and travel':'S02-02 · S02_Taken · Belt running')
  if(last&&p>=.96&&p<.99)step.check='Last-sheet height · stable I052 background · transfer and home confirmed'
  if(last&&p>=.99&&p<1){
    step.title='Lower the empty pallet'
    step.check='Keep the pusher home · wait for lower reed and encoder'
  }
  if(last&&p>=1&&p<1.2)also(0,'S01-09 · Lower empty pallet')
  if(last&&p>=1.2&&p<2.14)also(0,'S01-09 · Low position verified · Await AGV')
  if(!last&&p>=1&&p<1.10)also(0,'S01-09 · Short return')
  if(!last&&p>=1.10&&p<2)also(0,'S01-04 · Wait for new S02 acceptance')
  if(!last&&p>=2&&p<2.14)also(0,p<index.slowAt?'S01-05 · Fast lift · Previous frame thickness':
    p<index.stopAt?'S01-05 · Slow approach to I052':'S01-05 · Next frame detected · Lift stopped')
  if(p>=1.37&&p<1.74)parallel.push('S02-10 scan · S02-11 optical · '+(p<1.42?'S02-12 raise':p<1.65?'S02-13 size':'S02-14 return'))
  if(p>=1.81&&p<2)also(2,p<1.82?'S03-01 · Both stops ready':'S03-02 · D903 entry')
  if(p>=2.8&&p<3)also(3,'S04-01 · Matched takeover')
  if(p>=3&&p<3.16)also(6,'S07-01A · Capacity check / AGV request')
  if(p>=3.89&&p<4)also(4,'S05-01A · Rollers matched')
  if(p>=4&&p<4.30){
    also(5,'S06-01 · Guard, suction and cooling')
    also(6,p<4.23?'S07-01B · Level the pallet':'S07-01C · Position reserved')
  }
  if(feed){
    step.id='S04-05'+({inlet:'A',both:'B',outlet:'C',stop:'C'})[feed.zone]
    step.title={inlet:'Mill the backsheet · Inlet grip',both:'Mill the backsheet · Both rollers',
      outlet:'Outlet grip · Request Mill II',stop:'Stop feed at the vacuum table inlet'}[feed.zone]
  }
  if(release)step.title=release
  if(sync?.mm>=1490)step.id='S05-05B'
  if(sync&&p>=4.30&&p<4.72)step.title=sync.label
  if(p>=4.3&&p<6.2){
    const x=p>=6?dischargeX(p):sync.x??(sync.mm==null?1.535:sync.mm/1000-.032)
    const head=x+.8085,tail=x-.8085
    if(p<5)also(5,head<.951?'S06-03A · Pre-spin':head<1.061?'S06-02 · Entry seen':
      head<1.3395?'S06-03B · Brush contact':p>=4.72&&p<4.89?'S06-04 · Brush clear':'S06-04 · Matched feed')
    if(p>=5&&p<6&&tail>=1.061){
      const free=tail>=1.3395
      step.id=free?'S06-06A':'S06-05B'
      step.title=free?'Release the nip':'Raise brush and reset combs'
      step.check=free?'PE wheels supporting the glass':'Both sides up → four zones back → S08 home'
    }else if(p>=5&&p<6&&tail>=.951){
      step.id='S06-05A';step.title='Track the trailing edge'
    }
    if(head<1.453)also(6,'S07-01C · Pallet reserved')
    if(head>=1.453&&tail<1.453)also(6,p>=4.72&&p<4.89?'S07-04A · Q05 paused':'S07-04A · Q05 scanning')
    if(head>=1.6571645&&tail<1.9892465){
      also(6,'S07-02 · '+(tail>=1.6571645?'E255 clear':head>=1.9892465?'E255 + Q01':'E255'))
      if(p>=6){
        also(5,'S06-06B · Track tail')
        step.title='Transfer on PE wheels'
        step.check='Hold the platform until fully supported'
      }
    }
  }
  const v=feed??sync
  return {...step,active,parallel,speed:v?.speed,mm:v?.mm}
}
export const phase=p=>cycleState(p).title

// Seek to the next action boundary, rounded up to the slider's resolution.
// Include in-pass transitions too, e.g. contact, image start and exit grip.
if(lastSheet)checkpoints.push(1.20,2.14)
else checkpoints.push(1.10,index.slowAt,index.stopAt,2.14)
const edgeTimes=[.951,1.061,1.3395,1.453,1.6571645,1.9892465].map(x=>
  starts[4]+windows[4][4][1]/100+(x-.7765)*1000/replayFeed(0).speed)
for(const t of [...edgeTimes, ...[3,4].flatMap(i=>[77,1490].map(mm=>
    starts[i]+windows[i][4][1]/100+mm/replayFeed(0).speed))]){
  checkpoints.push(progressAt(Math.ceil(t*100)/100))
}
for(const x of [1.7595,1.8695,2.148,2.2615,2.4656645,2.7977465]){
  let lo=5,hi=6.19
  for(let n=0;n<20;n++){
    const p=(lo+hi)/2
    if((p<6?syncAt(p).x:dischargeX(p))<x)lo=p
    else hi=p
  }
  checkpoints.push(hi)
}
checkpoints.sort((a,b)=>a-b)
export function nextAction(seconds){
  const p=progressAt(seconds)
  const next=checkpoints.find(n=>n>p+1e-7)
  if(next==null)return 0
  const i=Math.floor(next)
  if(i===7)return starts[7]
  let t=starts[i]+stageTicks(windows[i],next-i)/100
  if(progressAt(t)<next-1e-8)t+=.01
  return Math.round(t*100)/100
}
