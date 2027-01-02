import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {timing} from '../web/timing.js'
import {millPose} from '../web/milling.js'
import {unpack} from '../web/mobile/dc04.js'
import {starts,progressAt,phase,windows} from '../web/mobile/cycle.js'
import {poseAt,bindMotion} from '../web/mobile/motion.js'

import {contactAt,infeedCenter,palletDecision,liftLimit,lastRise,returnAt,liftPosition} from '../web/mobile/infeed-position.js'

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' vs '+b)
test('DC10 uses the repeated 2.2 feed and omits box removal, then adds brush travel',()=>{
  assert.deepEqual(starts,[0,18.49,36.38,55.21,122.50,188.80,194.80,215.10])
  assert.deepEqual(starts.map(progressAt),[0,1,2,3,4,5,6,7])
  assert.equal(poseAt(.30).down,1)
  assert.equal(poseAt(.30).push,0)
  assert.equal(poseAt(.50).push,1)
  assert.equal(poseAt(.91).down,0)
  near(poseAt(.91).push,320/350)
  assert.equal(poseAt(1.5).lift,1)
  assert.equal(poseAt(2.35).grip,1)
  assert.equal(poseAt(2.35).lift,0)
  assert.ok(poseAt(5).brush>0&&poseAt(5).brush<1)
  assert.equal(poseAt(5.7).brush,1)
  let prev=-12
  for(let tick=0;tick<=Math.round(starts[7]*100);tick++){
    const p=progressAt(tick/100),{x}=poseAt(p)
    if(tick)assert.ok(x>=prev-1e-8&&x-prev<.03,'transfer at '+tick)
    prev=x
    assert.ok(phase(p)&&!/junction box/i.test(phase(p)))
  }
  near(prev,3.1675)
})
test('DC10 cutters track 2.2 lateral stroke and longitudinal cutting distance in both passes',()=>{
  const ref=timing('Premium',1629,'2.2')
  for(const j of [0,1]){
    const i=j+3
    assert.deepEqual(windows[i],ref.windows[i+1])
    const at=starts[i]+windows[i][4][1]/100
    for(const t of [0,.35,7.35,18,38.5,40.01]){
      const p=progressAt(at+t)
      const {mills,x}=poseAt(p)
      const expected=millPose(i+1,p-i,ref.windows[i+1],0,10)
      near(mills[j].shift,expected.shift)
      near(mills[j].cut,expected.cut)
      near(x+.7835-1.567*mills[j].cut,[-1.7105,.7515][j])
      near(mills[1-j].shift,0)
    }
  }
})
test('DC10 STEP motion groups remain independent, reversible and discharge toward the operator',()=>{
  const data=gunzipSync(readFileSync('web/static/mobile-dc10.gz'))
  const layers=unpack(Uint8Array.from(data).buffer),animate=bindMotion(layers)
  const part=(layer,id)=>layers[layer].children.find(m=>m.userData.ids?.includes(id))
  const run=p=>animate(p,poseAt(p))
  run(1.65)
  near(part('Intake',513).position.x,2.26)
  run(2.375)
  near(part('Intake',513).position.x,0)
  near(part('Deframe',559).position.y,.099)
  near(part('Deframe',558).position.y,0)
  near(part('Deframe',190).position.x,.225)
  near(part('Deframe',187).position.x,-.045)
  near(part('Deframe',25).position.x,.080)
  assert.ok(poseAt(3).rails.every(r=>r.z< -1.2))
  const meshes=Object.values(layers).flatMap(g=>g.children)
  const snapshot=()=>meshes.map(m=>[...m.position,...m.quaternion])
  for(const p of [1.63,2.28,2.42,3.56,4.68,5.24]){
    run(p)
    const saved=snapshot()
    run(7);run(0);run(p)
    assert.deepEqual(snapshot(),saved)
  }
  run(0)
  const home=snapshot()
  run(2.8);run(0);assert.deepEqual(snapshot(),home)
})

test('S01 contacts the frame after 118 mm and advances the panel only 232 mm',()=>{
  near(progressAt(14.62),contactAt)
  for(const p of [.2,.28,.30,.37,contactAt])near(poseAt(p).x,infeedCenter)
  near(poseAt(contactAt).push*350,118)
  near(poseAt(.50).x,infeedCenter+.232)
  near(poseAt(.85).push*350,320)
  near(poseAt(.96).push,0)
})
test('S01 needs an unambiguous height band and stable evidence at rest',()=>{
  const valid={beforeFrame:true,backgroundStable:true,taken:true,home:true,stationary:true}
  for(const k of Object.keys(valid))assert.equal(palletDecision({...valid,[k]:false,heightBand:'last'}),'hold')
  assert.equal(palletDecision(valid),'hold')
  assert.equal(palletDecision({...valid,heightBand:'multiple'}),'short return')
  assert.equal(palletDecision({...valid,heightBand:'last'}),'empty')
  assert.equal(returnAt(.98),'hold')
  assert.equal(returnAt(.99),'short return')
  near(liftPosition(1.1,undefined,'ambiguous'),liftPosition(.96))
  near((liftLimit-lastRise)*1000,146.909588944)
})
