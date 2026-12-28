import {test} from 'node:test'
import assert from 'node:assert/strict'
import {runTime,elapsedAt,positionAt,timing,timingLength,panelTiming} from '../web/timing.js'
import {emptyBins,emptyCart,levelFrames} from '../web/recovery.js'
import {dispatch,deliver} from '../web/transfers.js'
import {beginBatch,tickLine,waitingFor,panelTimes} from '../web/process.js'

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

test('With variation disabled, first output and pipeline pitch match reference runs at different lengths and playback rates',()=>{
  for(const [lengthMm,first,gap] of [[1629,31452,7583],[1800,32162,7953],[2199,33843,8818]]){
    for(const delta of [.2,9.6]){
      const s={...emptyCart(),plan:'Premium',time:0,exchange:-1,loop:true,mass:19,lengthMm,bins:emptyBins(),recovered:emptyBins()}
      beginBatch(s,20,0)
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
      assert.equal(s.serviceTicks,1000) // One simulated frame leveling stop
      assert.equal(s.lastExit,first+19*gap+s.serviceTicks)
    }
  }
})

test('A second batch starts its own clock and retains the loaded glass pallet',()=>{
  const s={...emptyCart(),plan:'Premium',time:0,exchange:-1,loop:true,mass:19,bins:emptyBins(),recovered:emptyBins()}
  for(let batch=1;batch<=2;batch++){
    beginBatch(s,1,0)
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

test('Station work varies around the reference, preserving transfers and positive segment times',()=>{
  for(const plan of ['Premium','Basic','Economic']){
    for(const length of [1525,1629,1810,1820,2199]){
      const standard=timing(plan,length)
      const samples=standard.durations.map(()=>new Set())
      for(let n=0;n<100;n++){
        const base=panelTiming(standard,0,n,n%20)
        const varied=panelTiming(standard,75,n,n%20)
        assert.equal(varied.durations[1]-varied.release,base.durations[1]-base.release)
        for(const [i,window] of varied.windows.entries()){
          const duration=varied.durations[i]
          if(!base.durations[i]){assert.equal(duration,0);continue}
          assert.equal(window.at(-1)[1],duration)
          for(let j=1;j<window.length;j++)assert.ok(window[j][1]>window[j-1][1])
          assert.ok(Math.abs(duration-base.durations[i])<=[18,63,98,62,370,370,48][i])
          samples[i].add(duration-base.durations[i])
        }
        if(n%20===0)assert.equal(varied.windows[0][1][1],n?11525:10035)
      }
      samples.forEach((set,i)=>{
        if(!standard.durations[i]||i===1&&plan!=='Premium')return
        assert.ok(Math.min(...set)<0&&Math.max(...set)>0)
      })
    }
  }
})

test('The same sheets keep their timing across speeds, pauses, downstream waits and shift of the queue',()=>{
  function run(seed,delta){
    const s={...emptyCart(),time:0,plan:'Premium',mass:19,loop:true,exchange:-1,bins:emptyBins(),recovered:emptyBins()}
    beginBatch(s,20,seed)
    dispatch(s)
    deliver(s,110)
    Object.assign(s,{run:true,resumeRequired:false})
    const exits=[],waits=new Set()
    for(let i=0;i<12000&&s.run;i++){
      const times=panelTimes(s)
      times.forEach((t,k)=>{
        const receiver=waitingFor(s,times,k)
        if(receiver>=0)waits.add(receiver)
      })
      if(i===42){
        s.run=false
        const before=structuredClone(s)
        tickLine(s,60)
        assert.deepEqual(s,before)
        s.run=true
      }
      if(tickLine(s,delta))exits.push(s.lastExit-s.serviceTicks)
      if(s.frameHeld){assert.ok(levelFrames(s));s.run=true}
    }
    assert.equal(exits.length,20)
    assert.ok(waits.has(4))
    const expected=panelTiming(timing('Premium',1629),seed,0,0)
    assert.equal(exits[0],expected.durations.reduce((v,t)=>v+t,0))
    const gaps=exits.slice(1).map((v,i)=>v-exits[i])
    assert.ok(new Set(gaps).size>15)
    assert.ok(gaps.every(t=>t>6800&&t<8500))
    return exits
  }
  const regular=run(3528971,.2)
  assert.deepEqual(run(3528971,9.6),regular)
  assert.notDeepEqual(run(3528972,9.6),regular)
})

test('Starting a batch from a station preview uses the same timing as a full first sheet',()=>{
  const s={...emptyCart(),time:4.3,plan:'Premium',mass:19,loop:true,exchange:-1,bins:emptyBins(),recovered:emptyBins()}
  beginBatch(s,1,140)
  s.run=true
  tickLine(s,250)
  const first=panelTiming(timing(s.plan),s.timingSeed,0,0)
  assert.equal(s.firstExit,first.durations.reduce((sum,t)=>sum+t,0))
})

test('run time carries minutes into hours and never wraps at midnight',()=>{
  for(const [seconds,label] of [
    [0,'00:00:00'],[59,'00:00:59'],[60,'00:01:00'],[3599,'00:59:59'],
    [3600,'01:00:00'],[134*60+11,'02:14:11'],[86400,'24:00:00'],[360005,'100:00:05']
  ])assert.equal(runTime(seconds),label)
})
