import {test} from 'node:test'
import assert from 'node:assert/strict'
import {elapsedAt,positionAt,timing,timingLength} from '../web/timing.js'
import {emptyBins,emptyCart,levelFrames} from '../web/recovery.js'
import {dispatch,deliver} from '../web/transfers.js'
import {beginBatch,tickLine} from '../web/process.js'

test('The reference recipe uses measured simulation intervals for all seven stages',()=>{
  const profile=timing('Premium',1629)
  assert.deepEqual(profile.durations,[10668,1789,2824,1883,6729,6630,929])
  assert.equal(profile.total,31452)
  assert.equal(positionAt(profile,10035),.5)
  assert.equal(positionAt(profile,10668),1)
  assert.equal(positionAt(profile,30523),6)
  for(const plan of ['Premium','Basic','Economic']){
    const p=timing(plan)
    for(let t=0;t<=p.total;t+=17)assert.equal(elapsedAt(p,positionAt(p,t)),t)
  }
  assert.equal(timingLength(2200),1629)
})

test('First output and pipeline pitch match reference runs at different lengths and playback rates',()=>{
  for(const [lengthMm,first,gap] of [[1629,31452,7583],[1800,32162,7953],[2199,33843,8818]]){
    for(const delta of [.2,9.6]){
      const s={...emptyCart(),plan:'Premium',time:0,exchange:-1,loop:true,mass:19,lengthMm,bins:emptyBins(),recovered:emptyBins()}
      beginBatch(s,20)
      assert.equal(dispatch(s),'Infeed pallet')
      deliver(s,100)
      assert.ok(s.delivery&&!s.run)
      deliver(s,1)
      assert.equal(s.elapsed,10035)
      assert.ok(s.resumeRequired&&!s.run)
      Object.assign(s,{run:true,resumeRequired:false})
      for(let i=0;i<12000&&s.run;i++){
        tickLine(s,delta)
        if(s.frameHeld){assert.ok(levelFrames(s));s.run=true}
      }
      assert.equal(s.count,20)
      assert.equal(s.firstExit,first)
      assert.equal(s.interval,gap)
      assert.equal(s.lastExit,first+19*gap)
    }
  }
})

test('A second batch starts its own clock and retains the loaded glass pallet',()=>{
  const s={...emptyCart(),plan:'Premium',time:0,exchange:-1,loop:true,mass:19,bins:emptyBins(),recovered:emptyBins()}
  for(let batch=1;batch<=2;batch++){
    beginBatch(s,1)
    assert.equal(s.elapsed,0)
    assert.equal(s.firstExit,0)
    assert.equal(dispatch(s),'Infeed pallet')
    deliver(s,120)
    Object.assign(s,{run:true,resumeRequired:false})
    tickLine(s,330)
    assert.equal(s.firstExit,31452)
    assert.equal(s.glassSheets,batch)
    assert.equal(s.time,7)
  }
})
