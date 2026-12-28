import test from 'node:test'
import assert from 'node:assert/strict'
import {blocked,level,emptyCart,emptyBins,advanceExchange,startExchange,frameCart,levelFrames,outlets,yieldKg} from '../web/recovery.js'
import {infeedLevel,infeedStatus,inletJob} from '../web/infeed.js'
import {tickLine,beginBatch} from '../web/process.js'
import {actionAt,outfeedPose,glassPitch,sampleTime} from '../web/sequence.js'
import {hourlyRate,serviceImpact} from '../web/indicators.js'
import {dispatch,deliver,canPlay,resumeService} from '../web/transfers.js'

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
    if(s.resumeRequired){
      assert.equal(s.count,s.baseCount)
      assert.equal(s.time,.5)
      assert.equal(dispatch(s),undefined)
      resume(s)
    }
    const prior=inletJob(s)
    tickLine(s,.75)
    const current=inletJob(s)
    if(!prior&&current)calls.push(current.size?'Infeed swap':'Empty return')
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
  assert.equal(calls.filter(c=>c==='Infeed pallet').length,1)
  assert.equal(calls.filter(c=>c==='Infeed swap').length,2)
  assert.equal(calls.filter(c=>c==='Empty return').length,1)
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

test('Infeed counts down at inclusive thresholds on full and partial pallets',()=>{
  assert.deepEqual([20,6,5,4,3,2,1,0].map(n=>infeedLevel(n,20)),[0,0,1,1,1,2,2,3])
  assert.deepEqual([5,2,1,0].map(n=>infeedLevel(n,5)),[0,0,1,3])
  assert.deepEqual([3,2,1,0].map(n=>infeedLevel(n,10)),[0,1,2,3])
  assert.equal(infeedLevel(1,11),2)
})

test('At zero one AGV exchanges the pallet before downstream completion and waits for Resume',()=>{
  for(const plan of ['Premium','Basic','Economic']){
    const s=batch(25)
    Object.assign(s,{plan,count:19,run:true,time:.87,mass:10})
    assert.equal(infeedStatus(s).remaining,1)
    assert.equal(inletJob(s),null)
    const stages=new Set()
    for(let i=0;i<2000&&s.run;i++){
      tickLine(s,.25)
      const {level,remaining,job}=infeedStatus(s)
      if(!job)continue
      stages.add(job.stage)
      assert.equal(s.count,19)
      assert.equal(job.size,5)
      assert.equal(level,job.landed?0:3)
      assert.equal(remaining,job.landed?5:0)
      if(job.stage==='pickup')assert.ok(s.time>=1.75)
      if(job.stage==='called')assert.ok(s.time<1.75)
      assert.equal(dispatch(s),undefined)
    }
    assert.deepEqual([...stages].slice(0,3),['called','pickup','loading'])
    if(plan==='Premium')assert.ok(stages.has('ready'))
    if(s.delivery)deliver(s,120)
    assert.equal(s.count,20)
    assert.equal(s.glassSheets,1)
    assert.ok(s.resumeRequired&&!s.run&&!canPlay(s,true))
    assert.equal(s.time,.5)
    assert.equal(dispatch(s),undefined)
    assert.equal(infeedStatus(s).remaining,5)
    resume(s)
    tickLine(s,10)
    assert.equal(infeedStatus(s).remaining,4)
  }
})

test('Last plate calls only an empty pallet pickup, without blocking the final output',()=>{
  const s=batch(1)
  Object.assign(s,{time:.87,run:true})
  tickLine(s,2)
  assert.equal(infeedStatus(s).level,3)
  assert.equal(inletJob(s).size,0)
  assert.equal(blocked(s),false)
  tickLine(s,350)
  assert.equal(inletJob(s).stage,'returned')
  assert.equal(s.count,1)
  assert.equal(s.glassSheets,1)
  assert.ok(!s.batch&&!s.delivery&&!s.resumeRequired)
  assert.equal(dispatch(s),undefined)
  beginBatch(s,2)
  assert.equal(inletJob(s),null)
  assert.equal(infeedStatus(s).level,0)
})

test('Auto Resume handles a held frame pile, the AGV and every full bag in sequence',()=>{
  const s=batch()
  Object.assign(s,{time:3.9,frameHeld:true,frameSets:14})
  s.bins[1]=45
  assert.equal(dispatch(s),undefined)
  s.autoResume=true
  assert.equal(dispatch(s),'Level frames')
  advanceExchange(s,4.17)
  assert.equal(s.serviceTicks,417)
  assert.equal(s.frameLeveled,0)
  assert.ok(!resumeService(s))
  assert.ok(advanceExchange(s,6).leveled)
  assert.equal(s.frameLeveled,14)
  assert.equal(s.bins[1],45)
  assert.equal(s.serviceTicks,1000)
  assert.ok(resumeService(s))
  for(const [i,o] of outlets.entries())s.bins[i]=o.limit
  s.pending[0]=.08
  for(const i of [1,6,0,2,3,4,5]){
    assert.equal(dispatch(s),outlets[i].name)
    assert.ok(!s.run&&!resumeService(s))
    assert.equal(dispatch(s),undefined)
    advanceExchange(s,110)
    if(i!==5)assert.ok(!resumeService(s))
  }
  assert.equal(s.elapsed,1000+800+7537+5000)
  assert.equal(s.serviceTicks,s.elapsed)
  assert.equal(s.bins[0],.08)
  assert.deepEqual(s.pending,emptyBins())
  assert.deepEqual(s.recovered,emptyBins())
  assert.ok(resumeService(s)&&s.run)
})

test('Auto Resume respects explicit holds, manual feed, disabling during a change and batch boundaries',()=>{
  const s=batch()
  s.autoResume=true
  assert.equal(dispatch(s),'Infeed pallet')
  deliver(s,101)
  assert.equal(s.serviceTicks,0)
  for(const key of ['manualHold','draining','stepping']){
    s[key]=true
    assert.ok(!resumeService(s))
    s[key]=false
  }
  s.loop=false
  assert.ok(!resumeService(s))
  s.loop=true
  assert.ok(resumeService(s))
  s.run=false
  assert.ok(!resumeService(s))
  s.bins[0]=100
  assert.equal(dispatch(s),'Junction box bag')
  s.autoResume=false
  advanceExchange(s,10)
  assert.ok(s.resumeRequired&&!resumeService(s))
  s.autoResume=true
  assert.ok(resumeService(s))
  Object.assign(s,{run:false,time:7,batch:0,resumeRequired:true})
  assert.ok(!resumeService(s))
  beginBatch(s,2)
  assert.equal(s.serviceTicks,0)
})

test('Auto Resume runs across pallets and charges only non-overlapping service time at any speed',()=>{
  const run=dt=>{
    const s=batch(65)
    Object.assign(s,{timingSeed:3528971,autoResume:true})
    for(let k=0;s.batch&&k<16000;k++){
      dispatch(s)
      if(s.delivery)deliver(s,dt)
      else if(s.exchange>=0)advanceExchange(s,dt)
      else {
        resumeService(s)
        assert.ok(s.run)
        tickLine(s,dt)
      }
    }
    assert.equal(s.count,65)
    assert.equal(s.batch,0)
    assert.equal(s.serviceTicks,4*1000+2*800+7537)
    assert.equal(s.elapsed,s.lastExit)
    s.recovered.forEach((n,i)=>assert.ok(Math.abs(n-65*yieldKg(i,s.plan,s.mass))<1e-7))
    const {rate,percent}=serviceImpact(s)
    assert.ok(hourlyRate(s)<rate)
    assert.ok(Math.abs(hourlyRate(s)-rate*(1-percent/100))<1e-8)
    return s.elapsed
  }
  assert.equal(run(.51),run(9.6))
})
