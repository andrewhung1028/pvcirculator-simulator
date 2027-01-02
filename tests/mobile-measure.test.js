import test from 'node:test'
import assert from 'node:assert/strict'
import {progressAt,cycleState} from '../web/mobile/cycle.js'
import {poseAt,measuringBeltTravel} from '../web/mobile/motion.js'

const at=t=>poseAt(progressAt(t))
const belt=t=>measuringBeltTravel(progressAt(t))
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' vs '+b)
test('Mobile S02 accepts with both stops up and transfers without extending I045',()=>{
  const parallel=t=>cycleState(progressAt(t)).parallel.join(' ')
  assert.match(parallel(12.8),/Confirm both stops/)
  assert.match(parallel(13.33),/S02_Accept/)
  assert.match(parallel(17.43),/S02_Taken/)
  near(at(14.14).push,0)
  near(at(15.36).push,1)
  near(at(15.36).x+.815,-9.7485)
  assert.ok(at(17.61).x>at(17.43).x)
  assert.ok(at(17.61).push<at(17.43).push)
})
test('Mobile S02 seats both frame corners, runs the belt for 1 s, then confirms standstill before lifting',()=>{
  assert.ok(at(19.34).x+.815< -7.433)
  for(let t=1935;t<=2035;t++){
    const s=at(t/100)
    near(s.rails[1].x+.012,-7.433)
    near(s.x+.815,-7.433)
    near(s.lift,0)
    if(t>1935)assert.ok(belt(t/100)>belt((t-1)/100))
  }
  assert.match(cycleState(progressAt(20.35)).check,/standstill/)
  near(belt(20.35),belt(32.34))
  near(at(20.45).lift,0)
  assert.ok(at(20.55).lift>0)
  near(at(21.4).lift,1)
  assert.ok(belt(32.60)>belt(32.34))
})

test('S02 supports take up free travel first, then center and release before weighing',()=>{
  const s=at(20.60)
  assert.ok(s.lift>0&&s.lift<.00385/.015)
  near(s.panelRise,0)
  near(at(21.4).panelRise,.01115)
  near(at(21.4).align,0)
  near(at(22.55).align,1)
  near(at(22.55).releaseStops,0)
  near(at(23.69).align,0)
  near(at(23.69).releaseStops,1)
  near(at(23.69).panelRise,.01115)
  for(let i=2047;i<=2369;i++){
    const x=at(i/100)
    if(x.align>0)near(x.lift,1)
    if(x.releaseStops>0)near(x.releaseStops+x.align,1)
    near(x.x,-8.248)
  }
  near(poseAt(1.81).panelRise,0)
  near(poseAt(2).releaseStops,0)
})
