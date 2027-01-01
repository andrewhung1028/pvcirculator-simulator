import {test} from 'node:test'
import assert from 'node:assert/strict'
import {s04,feedProfile,reference as p,atTravel,replayFeed,assess} from '../web/mobile/s04-feed.js'
import {starts,windows,progressAt,phase,feedAt} from '../web/mobile/cycle.js'
import {poseAt} from '../web/mobile/motion.js'
const all=[true,true,true,true]
const ok={mm:0,validTravel:true,vacA:true,vacB:true,held:true,dust:true,oil:true,contained:true,intact:true,
  depth:all,engaged:all,atSpeed:all,tailValid:true,tail:false}
test('S04 17:16:14, constant drive speed and three grip stages',()=>{
  assert.equal(s04.inlet,16)
  assert.equal(p.inlet.toFixed(2),'38.94')
  assert.equal(p.outlet.toFixed(2),'44.51')
  assert.equal(p.stop,1567)
  assert.deepEqual([0,76.9,77,1489.99,1490,1567].map(v=>atTravel(p,v).zone),['inlet','inlet','both','both','outlet','stop'])
  for(const L of [1500,1617,2250]){
    const profile=feedProfile(L,600)
    assert.equal(profile.stop,L-50)
    assert.equal(profile.release,L-127)
  }
  assert.throws(()=>feedProfile(0,600))
  assert.throws(()=>feedProfile(1617,0))
})
test('Independent vacuum channels, four spindle inputs and invalid feedback',()=>{
  assert.equal(assess(p,ok).advance,true)
  for(const field of Object.keys(ok))assert.equal(assess(p,{...ok,[field]:undefined}).advance,false,field)
  for(const key of ['depth','engaged','atSpeed'])for(let i=0;i<4;i++){
    const v=all.slice(); v[i]=false
    assert.equal(assess(p,{...ok,[key]:v}).advance,false)
  }
})
test('Pre-request is not transfer. Travel alone cannot complete the pass',()=>{
  assert.equal(assess(p,{...ok,mm:p.release-1}).askMill2,false)
  assert.equal(assess(p,{...ok,mm:p.release}).askMill2,true)
  const stop={...ok,mm:p.stop,tail:true,stopWindowOK:true,xStopped:true}
  assert.equal(assess(p,stop).complete,true)
  for(const key of ['tail','xStopped','stopWindowOK','vacA','vacB']){
    const state=assess(p,{...stop,[key]:false})
    assert.equal(state.complete,false);assert.equal(state.advance,false)
  }
  assert.equal(assess(p,{...stop,mm:100}).complete,false)
})
test('Monitor and rendered sheet agree when seeking back and forth through S04',()=>{
  for(const sec of [39.8,0,1,2,35,38,38.27,40,5]){
    const stage=progressAt(starts[3]+windows[3][4][1]/100+sec)
    const state=feedAt(stage)
    assert.equal(state.zone,replayFeed(sec).zone)
    assert.ok(Math.abs(poseAt(stage).mills[0].cut-state.mm/p.stop)<1e-8)
    assert.ok(phase(stage))
  }
  assert.equal(feedAt(4.5),null)
})
