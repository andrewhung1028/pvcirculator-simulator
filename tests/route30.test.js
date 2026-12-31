import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {beginBatch,panelTimes,palletView,projectX,tickLine,waitingFor,available} from '../web/process.js'
import {emptyBins,emptyCart} from '../web/recovery.js'
import {route30,frameApproach,replacedSurface,stockShift} from '../web/route30.js'
import {millingPoses} from '../web/milling.js'
import {actionAt} from '../web/sequence.js'
import {timing,panelTiming,stageTicks} from '../web/timing.js'

const [grid,frames,,track]=JSON.parse(gunzipSync(readFileSync(new URL('../web/static/line.gz',import.meta.url))))
const plans=['Premium','Basic','Economic']
const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-7,x+' vs '+y)
function batch(plan,version='3.0'){
  const state={plan,version,time:0,lengthMm:1629,loop:true,run:true,exchange:-1,mass:19,
    bins:emptyBins(),recovered:emptyBins(),glassSheets:0,...emptyCart()}
  beginBatch(state,5,242)
  return state
}

test('3.0 hands each sheet to the next installed station at the same conveyor position',()=>{
  for(const plan of plans){
    const state=batch(plan)
    const route=t=>route30(state,[t],{...palletView(state),time:t})
    const offset=projectX(0,plan)
    const mill=t=>millingPoses(state,[t],track,frames,grid)[Math.floor(t)]
    const pickup=route(.5).intake
    close(pickup.x,track[frames/2][0]/grid+stockShift)
    close(pickup.y,track[frames/2][1]/grid-(20-state.pallet)*.04)
    const intake=route(2-1e-9).intake,frame=route(3).removal
    close(intake.y,1)
    close(frame.y,1)
    if(plan==='Premium'){
      const junction=route(2).junction,exit=route(3-1e-9).junction
      close(intake.x,junction.x)
      close(junction.y,intake.y)
      close(exit.x,frame.x)
      close(exit.y,frame.y)
      assert.equal(exit.box,null)
    }else{
      close(intake.x,frame.x+offset)
      assert.equal(route(3).junction,null)
    }
    const held=route(3.85).removal
    close(held.x+offset,mill(4).x+offset)
    close(held.y,track[4*frames][1]/grid)
    assert.ok(held.rails.every(rail=>rail.y>held.y))
    const last=plan==='Economic'?4:5
    if(last===5)close(mill(5-1e-9).x,mill(5).x)
    else assert.equal(mill(5),undefined)
    close(mill(last+1-1e-9).x+offset,projectX(track[6*frames][0]/grid,plan))
    assert.equal(replacedSurface(22,plan),plan!=='Premium')
    assert.equal(replacedSurface(113,plan),plan==='Economic')
    for(const id of [2,4,6,21,36,40,74])assert.ok(replacedSurface(id,plan))
  }
})

test('3.0 reserves S04 before adjusting the paired screws and keeps that reservation through entry',()=>{
  for(const plan of plans){
    const state={...batch(plan),lengthMm:2000}
    const [start,send,end]=plan==='Premium'?[2.67,2.74,2.89]:[1.32,1.42,2]
    const pose=t=>route30(state,[t],{...palletView(state),time:t}).removal
    close(frameApproach(start,plan),-1)
    close(frameApproach(send,plan),-.45)
    close(frameApproach(end,plan),0)
    close(pose(start).seat,0)
    close(pose(send).seat,.185)
    close(pose(send).feed,0)
    close(pose(end).feed,1)
    close(pose(end).seat,pose(3).seat)
    // In a full queue the S04 sheet owns the mechanism even if the
    // upstream station is already waiting at the adjustment boundary.
    const active=route30(state,[3.58,start],{...palletView(state),time:start})
    assert.deepEqual(active.removal,pose(3.58))
  }
})

test('Five automatic 3.0 sheets share one intake and wait before each busy transfer',()=>{
  for(const plan of plans){
    const state=batch(plan)
    const gates=plan==='Premium'?[[1.82,2],[2.67,3],[3.67,4]]:[[1.32,3],[3.67,4]]
    const blocked=new Set(),visited=new Set()
    let admitted=0,concurrent=0
    for(let tick=0;state.run&&tick<100000;tick++){
      const times=panelTimes(state)
      concurrent=Math.max(concurrent,times.length)
      if(state.count+times.length>admitted){
        admitted++
        if(admitted>1)close(times.at(-1),.5)
      }
      for(let i=0;i<times.length;i++){
        const time=times[i],station=Math.floor(time)
        assert.ok(available(station,plan))
        visited.add(station)
        if(!i)continue
        // S01 and S02 cannot be occupied by separate sheets at any tick.
        assert.ok(Math.floor(times[i-1])>Math.max(1,station))
        const receiver=waitingFor(state,times,i)
        if(receiver<0||station>3)continue
        const gate=gates.find(([t])=>Math.floor(t)===station)
        assert.ok(gate)
        close(time,gate[0])
        assert.equal(receiver,gate[1])
        if(station===2&&!blocked.has(station)){
          const {junction}=route30(state,times,palletView(state))
          assert.match(junction.action,/in the tray/)
          assert.equal(junction.travel,0)
          close(junction.box.x,-4.49)
        }
        blocked.add(station)
      }
      tickLine(state,.01)
    }
    assert.equal(admitted,5)
    assert.equal(state.count,5)
    assert.equal(state.frameSets,5)
    assert.equal(state.glassSheets,5)
    assert.equal(state.batch,0)
    assert.ok(concurrent>=3)
    assert.deepEqual([...visited],[0,1,2,3,4,5,6].filter(i=>available(i,plan)))
    assert.deepEqual(blocked,new Set(gates.map(([t])=>Math.floor(t))))
  }
})

test('3.0 clock windows and station cues stay separate from 2.2 Premium',()=>{
  const modern=timing('Premium',1629,'3.0'),legacy=timing('Premium',1629,'2.2')
  assert.equal(legacy,timing('Premium',1629))
  assert.notEqual(modern,legacy)
  assert.equal(legacy.total,31452)
  assert.equal(legacy.release,1589)
  assert.equal(modern.release,1789)
  for(const [profile,gates] of [[legacy,[615,854]],[modern,[935,1040]]]){
    assert.deepEqual(profile.gates.slice(2,4),gates)
    for(const i of [0,1,2,4]){
      const sheet=panelTiming(profile,242,i,i)
      const t=profile===modern?.67:.74
      assert.equal(stageTicks(sheet.windows[2],t),sheet.durations[2]-sheet.gates[2])
      assert.equal(sheet.durations[1]-sheet.release,profile===modern?0:200)
    }
  }
  assert.match(actionAt(0,.8,'Premium','2.2'),/pusher/i)
  assert.match(actionAt(0,.8,'Premium','3.0'),/700 mm/)
  assert.match(actionAt(3,3.73,'Premium','2.2'),/release/i)
  assert.match(actionAt(3,3.73,'Premium','3.0'),/holding/i)
  assert.match(actionAt(4,4.5,'Economic','3.0'),/one pass/i)
})
