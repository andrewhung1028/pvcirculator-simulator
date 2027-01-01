import {test} from 'node:test'
import assert from 'node:assert/strict'
import {reviewRelease,releaseAt} from '../web/mobile/s04-release.js'
import {poseAt} from '../web/mobile/motion.js'
import {phase} from '../web/mobile/cycle.js'
const all=[true,true,true,true]
function sample(s){
  return {panel:7,passLatched:true,xStopped:true,intact:true,fixtureBack:true,
    hoodsDown:s<62,sidesHeld:s<63,rollersHeld:s<65,vacA:s<68,vacB:s<68,dust:s<68,oil:s<68,
    retracted:all,zero:all,yStopped:true,hoodsUp:s>=62,sidesOpen:s>=63,
    record:7,image:true,head:true,tail:true,weight:true,rollersOpen:all,
    innerOpen:true,outerOpen:true,support:true,vacReleased:s>=68,localServicesOff:s>=68,
    accepted:7,speedMatched:true,handoffStarted:7,clear:true,arrived:7}
}
test('One qualified transition per observation, then same-panel completion',()=>{
  let step=60
  for(let s=60;s<=71;s++){
    const result=reviewRelease(step,7,sample(s))
    assert.equal(result.blocked,false)
    assert.equal(result.done,s===71)
    step=result.step
    assert.equal(step,Math.min(71,s+1))
  }
})
test('Check all four channels, both vacuums and hold before hood release',()=>{
  for(const [step,key] of [[60,'retracted'],[61,'zero'],[65,'rollersOpen']]){
    for(let i=0;i<4;i++){
      const list=[...all];list[i]=false
      for(const s of [step,step+1,71])assert.ok(reviewRelease(s,7,{...sample(s),[key]:list}).blocked)
    }
  }
  for(const k of ['sidesHeld','vacA','vacB','dust','oil','hoodsDown','rollersHeld','xStopped','intact','fixtureBack','passLatched'])
    assert.ok(reviewRelease(60,7,{...sample(60),[k]:false}).blocked)
})
test('Pre-ask, unsupported sheet, failed inspection or stale ID cannot complete a transfer',()=>{
  for(const [step,keys] of [[62,['hoodsUp','yStopped']],[63,['sidesOpen']],[64,['record','image','head','tail','weight']],
      [66,['innerOpen']],[67,['outerOpen','support']],[68,['vacReleased','localServicesOff']],
      [69,['accepted','speedMatched']],[70,['handoffStarted']],[71,['panel','arrived','clear','support','handoffStarted']]]){
    for(const k of keys){
      const f=sample(step);f.preAsk=true;f[k]=typeof f[k]==='number'?6:false
      assert.ok(reviewRelease(step,7,f).blocked,k)
    }
  }
})
test('Mill I only: retract before spin-down and lift hoods before side release, even on rewind',()=>{
  for(const p of [3.91,3.79,3.75,3.765,3.815,3.83,3.89]){
    const m=poseAt(p).mills[0]
    assert.equal(phase(p),releaseAt(p))
    if(p>=3.76)assert.equal(m.depth,0)
    if(p<3.78)assert.equal(m.hood,1)
    if(p>=3.81)assert.equal(m.hood,0)
  }
  assert.ok(poseAt(4.765).mills[1].depth>0)
  assert.equal(releaseAt(4),null)
})
