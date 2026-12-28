import test from 'node:test'
import assert from 'node:assert/strict'
import {Group} from 'three'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {resolution} from '../web/scene.js'
import {finish} from '../web/finish.js'
import {particlePath,separator} from '../web/separation.js'
import {projectX} from '../web/process.js'
import {sampleTime,separationTimes,railPose,outfeedPose,glassPitch} from '../web/sequence.js'

test('Process keeps moving detail and supersamples paused parts within WebGL limits',()=>{
  for(const [w,h,limit] of [[1440,735,8192],[1920,1080,4096],[390,630,4096],[8000,3000,4096]]){
    const ratios=[false,true].map(still=>resolution(w,h,1,still,limit,true))
    assert.ok(ratios[1]>=ratios[0])
    assert.ok(Math.max(w,h)*ratios[1]<=limit)
    assert.ok(w*h*ratios[0]**2<=8400001&&w*h*ratios[1]**2<=13200001)
    if(w===1440)assert.ok(ratios[0]*w>=3840&&ratios[1]*w>5000)
  }
})

test('Process uses detailed shared ducts, inclined plates and clear filter jackets without changing the exterior',()=>{
  const surfaces=JSON.parse(gunzipSync(readFileSync(new URL('../web/static/line.gz',import.meta.url))))[5]
  const outside=new Group(),inside=new Group()
  finish(outside,surfaces,[],inside)
  for(const [i,[style]] of surfaces.entries()){
    if(style[0]!==1)continue
    const mesh=outside.children[i+1],match=inside.children.find(m=>m.geometry.attributes.position===mesh.geometry.attributes.position)
    assert.ok(match)
    if(style[2]===0x8eb6c4){
      assert.equal(mesh.material.transparent,false)
      assert.ok(match.material.transparent&&match.material.opacity<.2)
    }
    if(style[2]===0x008b8a)assert.ok(match.geometry.index.count<mesh.geometry.index.count)
  }
})

test('Fragments turn below the baffle and only fine paths pass through open mesh cells',()=>{
  for(const kind of ['flake','chip','fine'])for(let lane=0;lane<6;lane++){
    const points=particlePath(kind,lane).getSpacedPoints(1000)
    assert.ok(points[0].x>.18&&points[0].y===.45)
    assert.ok(points.every(p=>Math.hypot(p.x,p.z)<.2))
    assert.ok(points.some(p=>p.y<.33))
    const high=Math.max(...points.map(p=>p.y))
    if(kind==='fine'){
      assert.ok(high>1.59)
      const cell=points.find(p=>p.y>=1.25)
      for(const x of [cell.x,cell.z])assert.ok(Math.abs(x/.028-Math.round(x/.028))>.43)
    }else{
      assert.ok(points.at(-1).y<0)
      assert.ok(kind==='chip'?high>1.21&&high<1.25:high<.46)
    }
  }
})

test('Each collector runs only on its own cutting interval or on explicit preview',()=>{
  const group=new Group(),update=separator(group)
  const [one,two]=group.children
  const cloud=body=>body.children.at(-1)
  update('Premium',separationTimes([4.56,5.03]),-1,0)
  assert.ok(cloud(one).visible&&!cloud(two).visible)
  update('Basic',{},5,1,5)
  assert.ok(!cloud(one).visible&&cloud(two).visible)
  assert.equal(two.position.x,projectX(5.015,'Basic'))
  const v=cloud(two).instanceMatrix.version
  update('Basic',{},5,1,5)
  assert.equal(cloud(two).instanceMatrix.version,v)
  update('Basic',{},5,1.3,5)
  assert.ok(cloud(two).instanceMatrix.version>v)
  update('Economic',{},-1,0)
  assert.ok(one.visible&&!two.visible)
})

test('Mills dwell before cutting and after retraction, without reversing the transfer',()=>{
  for(const i of [4,5]){
    let previous=i
    for(let k=0;k<=1000;k++){
      const next=sampleTime(i+k/1000)
      assert.ok(next>=previous&&next<=i+1)
      previous=next
    }
    assert.equal(sampleTime(i+.24),sampleTime(i+.29))
    assert.equal(sampleTime(i+.85),sampleTime(i+.88))
    assert.deepEqual(separationTimes([i+.24,i+.89]),{})
  }
})

test('Four clamped strips separate in order and turn into the cart after lowering',()=>{
  for(let i=0;i<4;i++){
    const t=159+i*3
    const start=railPose(i,t,0),end=railPose(i,t+3,0)
    assert.deepEqual(railPose(i,153,0),start)
    assert.ok(i<2?Math.abs(end.x)>Math.abs(start.x):Math.abs(end.z)>Math.abs(start.z))
    assert.equal(end.y,railPose(i,175,0).y)
    const delivered=railPose(i,192,.1)
    assert.ok(delivered.y<.3&&delivered.z>1.2)
    assert.equal(Math.abs(delivered.yaw),i<2?Math.PI/2:0)
  }
})

test('Outfeed pre-lifts, indexes one layer per panel, holds during gaps and lowers for pickup',()=>{
  const pose=(t,count,lower=0)=>outfeedPose(t,count,lower).height
  assert.equal(pose(192,0),0)
  assert.equal(pose(288,0),pose(300,0))
  assert.equal(pose(309,0),pose(0,1))
  assert.ok(Math.abs(pose(300,0)-pose(309,0)-glassPitch)<1e-9)
  assert.equal(pose(320,10,1),0)
  assert.equal(pose(309,10),pose(288,11))
  assert.equal(pose(309,10),pose(336,11))
  assert.equal(pose(336,11),pose(0,11))
  assert.equal(outfeedPose(0,0,0,true).height,pose(288,0))
  assert.equal(glassPitch,.003375)
})
