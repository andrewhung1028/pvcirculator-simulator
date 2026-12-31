import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Vector3,Euler} from 'three'
import {timing,stagePosition,panelTiming} from '../web/timing.js'
import {millPose,millingPoses,bindMills} from '../web/milling.js'

const [grid,frames,,track,batches]=JSON.parse(gunzipSync(readFileSync(new URL('../web/static/line.gz',import.meta.url))))
const close=(a,b,tol=1e-7)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b)
const at=(i,window,tick)=>millPose(i,stagePosition(window,tick),window,track[i*frames][0]/grid,track[(i+1)*frames][0]/grid)

test('Both 2.2 mills hold the sheet for setup and retraction and use the two feed speeds',()=>{
  for(const i of [4,5]){
    const window=timing('Premium',1629).windows[i]
    const tick=window[4][1],end=window[5][1],x=i===4?2.8065:5.9715
    const pose=t=>at(i,window,t)
    close(pose(0).x,track[i*frames][0]/grid)
    close(pose(172).x,pose(0).x)
    close(pose(window[3][1]).x,x)
    close(pose(tick).x,x)
    close(pose(tick+100).x-x,.03894266)
    close(pose(tick+2000).x-x,.7788532)
    close(pose(tick+3990).x-pose(tick+3890).x,.0445059)
    close(pose(end).x,x+1.567)
    close(pose(window[8][1]).x,pose(end).x)
    close(pose(window.at(-1)[1]).x,track[(i+1)*frames][0]/grid)
    for(const dt of [0,100,2000,3900,4001])close(pose(tick+dt).cut,(pose(tick+dt).x-x)/1.567)
  }
})

test('The transverse sweep completes 28 full cycles without aliasing and returns smoothly to park',()=>{
  for(const i of [4,5]){
    const window=timing('Premium',1629).windows[i]
    const start=window[4][1],end=window[5][1]
    let previous=at(i,window,0),cycles=0
    for(let t=1;t<=window.at(-1)[1];t++){
      const p=at(i,window,t)
      if(t>start&&t<=end&&previous.shift>0&&p.shift<=0)cycles++
      assert.ok(Math.abs(p.shift-previous.shift)<.00532)
      assert.ok(p.x>=previous.x-1e-10)
      close(Math.hypot(p.shift,p.rise-.12),.12)
      previous=p
    }
    assert.equal(cycles,28)
    close(at(i,window,start).shift,0)
    close(at(i,window,start+35).shift,-.12,.0001)
    close(at(i,window,start+106).shift,.12,.0001)
    close(previous.shift,0)
    close(previous.rise,0)
  }
})

test('The two carriages use their own sheet clocks, independent of playback speed, seeking and queue shifts',()=>{
  const state={version:'2.2',plan:'Premium',lengthMm:1810,batch:40,baseCount:20,count:22,pallet:20,timingSeed:42}
  const times=[5.47,4.38]
  const read=()=>millingPoses(state,times,track,frames,grid)
  const poses=read()
  times.forEach((time,j)=>{
    const i=Math.floor(time)
    const w=panelTiming(timing('Premium',1810),42,22+j,2+j).windows[i]
    assert.deepEqual(poses[i],millPose(i,time-i,w,track[i*frames][0]/grid,track[(i+1)*frames][0]/grid))
  })
  assert.notEqual(poses[4].shift,poses[5].shift)
  Object.assign(state,{speed:32,run:false})
  assert.deepEqual(read(),poses)
  times.shift()
  state.count++
  assert.deepEqual(read()[4],poses[4])
  state.version='3.0'
  for(const plan of ['Premium','Basic','Economic']){
    state.plan=plan
    const pose=read()[4]
    assert.ok(pose.cut>0&&pose.cut<1)
    const profile=panelTiming(timing(plan,state.lengthMm,state.version),42,23,3)
    const expected=at(4,profile.windows[4],profile.windows[4][4][1])
    close(expected.shift,0)
    const exit=plan==='Economic'?track[6*frames][0]/grid-3.165:track[5*frames][0]/grid
    assert.deepEqual(pose,millPose(4,times[0]-4,profile.windows[4],track[4*frames][0]/grid,exit))
    const out=millingPoses(state,[5.4],track,frames,grid)
    assert.equal(!!out[5],plan!=='Economic')
  }
})

test('The fused 2.2 heads, hoods, followers and cranks remain aligned in the same render',()=>{
  const geometry=batches.map(([,keys])=>({
    pivot:new Vector3(2,1,.3),obj:{position:new Vector3(0,.88,0),rotation:new Euler()},keys
  }))
  const update=bindMills(geometry)
  const times=[5.44,4.49]
  const poses=millingPoses({version:'2.2',plan:'Premium',batch:2,pallet:2,count:0,baseCount:0},times,track,frames,grid)
  update(poses,times,0)
  for(const [i,slide,pin,crank] of [[4,[85,86,91,95,96,97,98],79,92],[5,[113,114,119,120,121,122,123],116,118]]){
    for(const id of [...slide,pin,crank])assert.ok(geometry[id].keys.length>20)
    const {shift,rise}=poses[i]
    for(const id of slide)assert.deepEqual(geometry[id].obj.position,new Vector3(2,.88,.3+shift))
    close(geometry[pin].obj.position.y,1+rise)
    close(geometry[pin].obj.position.z,.3+shift)
    close(geometry[crank].obj.position.z,.3+shift)
    close(geometry[crank].obj.rotation.x,poses[i].angle)
  }
})
