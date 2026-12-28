import test from 'node:test'
import assert from 'node:assert/strict'
import {blocked,level,emptyCart,emptyBins,advanceExchange,startExchange,frameCart,levelFrames,outlets,yieldKg} from '../web/recovery.js'
import {tickLine,beginBatch} from '../web/process.js'
import {actionAt,outfeedPose,glassPitch,sampleTime} from '../web/sequence.js'
import {dispatch,deliver,canPlay} from '../web/transfers.js'

function batch(size=45){
  const s={...emptyCart(),plan:'Premium',mass:19,run:false,loop:true,time:0,exchange:-1,glassSheets:0,
    bins:emptyBins(),pending:emptyBins(),recovered:emptyBins()}
  beginBatch(s,size)
  return s
}
function resume(s){
  assert.equal(s.run,false)
  assert.ok(canPlay(s))
  if(s.resumeRequired)assert.ok(!canPlay(s,true))
  s.resumeRequired=false
  s.run=true
}

test('Practice and production have the same inclusive notice, alarm and danger limits',()=>{
  for(const limit of [50,100,200,355,800]){
    assert.deepEqual([0,74.99,75,89.99,90,99.99,100].map(pct=>level(pct*limit/100,limit)),[0,0,1,1,2,2,3])
  }
})

test('AGV dispatch serializes automatic pickups, leaving bags to the operator',()=>{
  const s=batch()
  s.time=3.2
  for(const [i,o] of outlets.entries())s.bins[i]=o.limit
  for(const i of [1,6]){
    assert.ok(dispatch(s))
    assert.equal(s.exchange,i)
    assert.equal(dispatch(s),undefined)
    assert.ok(!canPlay(s))
    advanceExchange(s,i===6?75.37:8)
    assert.equal(s.bins[i],0)
    assert.ok(s.resumeRequired&&!s.run)
  }
  for(const i of [0,2,3,4,5]){
    assert.equal(dispatch(s),undefined)
    assert.ok(blocked(s))
    assert.equal(s.exchange,-1)
    assert.ok(startExchange(s,i))
    advanceExchange(s,10)
    assert.equal(s.time,3.2)
  }
  resume(s)
  assert.deepEqual(s.recovered,emptyBins())
})

test('Continuous output holds the top at transfer height between panels and across three infeed pallets',()=>{
  const s=batch(45),calls=[]
  let previous=0,position=0,checks=0
  for(let k=0;k<8000&&s.batch;k++){
    const job=dispatch(s)
    if(job){
      calls.push(job)
      if(s.delivery)deliver(s,120)
      else advanceExchange(s,8)
      assert.ok(s.resumeRequired)
      resume(s)
    }
    tickLine(s,.75)
    if(s.frameHeld){
      assert.ok(frameCart(s).canLevel)
      levelFrames(s)
      resume(s)
    }
    const {height,incoming}=outfeedPose(sampleTime(s.time)*48,s.glassSheets,0)
    if(s.glassSheets||incoming){
      assert.ok(Math.abs(height+(s.glassSheets+incoming)*glassPitch-.809)<1e-9)
      if(s.glassSheets>previous){
        if(previous)assert.ok(Math.abs(height-position+glassPitch)<1e-9)
        position=height
        previous=s.glassSheets
      }
      checks++
    }
  }
  assert.ok(checks>2000)
  assert.equal(s.glassSheets,45)
  assert.equal(s.count,45)
  assert.equal(calls.filter(c=>c==='Infeed pallet').length,3)
  assert.equal(calls.filter(c=>c==='Frame cart').length,1)
})

test('Outfeed exchanges before the next sheet would overload it and preserves the cumulative weight',()=>{
  const s=batch()
  s.time=4.5
  s.glassSheets=60
  s.bins[6]=s.recovered[6]=60*yieldKg(6,s.plan,s.mass)
  assert.equal(dispatch(s),'Glass pallet')
  assert.equal(outfeedPose(220,60,1,true).height,0)
  advanceExchange(s,40)
  assert.equal(s.exchange,6)
  assert.equal(s.progress,.9)
  advanceExchange(s,35.37)
  assert.ok(s.glassReady&&!s.glassSheets&&!s.bins[6])
  assert.ok(s.recovered[6]>790&&s.recovered[6]<800)
  assert.ok(s.resumeRequired&&!canPlay(s,true))
  assert.equal(outfeedPose(0,0,0,s.glassReady).height,.809)
})

test('Station explanations match the actual rail, milling and outfeed phases',()=>{
  assert.deepEqual([159,162,165,168].map(t=>actionAt(3,t/48,'Premium')),[
    'Release the inlet short rail','Release the outlet short rail','Separate the first long rail','Separate the second long rail'])
  assert.match(actionAt(4,4.4,'Premium'),/backsheet/)
  assert.match(actionAt(5,5.4,'Premium'),/cell layer/)
  assert.match(actionAt(6,6.3,'Premium'),/Lower the lift/)
  assert.doesNotMatch(actionAt(4,4.95,'Economic'),/second mill/)
})
