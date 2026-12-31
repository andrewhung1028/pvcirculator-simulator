import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,BoxGeometry,Group,InstancedMesh,Matrix4,Mesh,MeshBasicMaterial,Vector3} from 'three'
import {componentFocus,depthRange,playbackScale,resolution,detailBays} from '../web/scene.js'
import {inspectionPose} from '../web/inspection30.js'
import {framePose} from '../web/frame30.js'
import {intakePose} from '../web/intake30.js'

test('Inspection links frame each installed S02 and S04 at the same mechanical phase',()=>{
  for(const plan of ['Premium','Basic','Economic']){
    const lift=inspectionPose('lift',plan),frame=inspectionPose('frame',plan)
    assert.equal(lift.cam.dx,-6.57)
    assert.equal(intakePose(lift.time,0,20,plan).table,.135)
    assert.equal(inspectionPose('scan',plan).cam.view,plan==='Premium'?'scan':'measure')
    assert.ok(Math.abs(frame.cam.dx-(plan==='Premium'?-.91:-3.67))<1e-8)
    assert.ok(framePose(frame.time-3).clamped)
    const contact=framePose(inspectionPose('contact',plan).time-3)
    assert.ok(contact.halfOpen&&!contact.clamped)
    assert.ok(inspectionPose('frame',plan,true).cam.zoom<frame.cam.zoom)
  }
  assert.equal(inspectionPose('unknown','Basic'),null)
})

test('Panning and zooming across a seam refine both neighbours without loading omitted stations',()=>{
  assert.deepEqual([...detailBays('Basic',-3.67,.75)],['frame'])
  assert.deepEqual([...detailBays('Basic',-2.12,.08)],['frame','bed1'])
  assert.deepEqual([...detailBays('Basic',2.345,.79)],['bed2'])
  assert.deepEqual([...detailBays('Basic',4.21,.15)],['bed2','exit'])
  assert.deepEqual([...detailBays('Basic',-5.22,.02)],['intake','frame'])
  assert.deepEqual([...detailBays('Economic',1.045,.1)],['bed1','exit'])
  assert.deepEqual([...detailBays('Premium',-3.84,.6)],['box'])
})

test('Process detail boosts resolution during playback and pause within GPU and phone budgets',()=>{
  for(const [w,h,dpr,limit,mobile] of [
    [1440,735,1,8192,false],[1920,1080,2,8192,false],[2560,1440,2,4096,false],
    [390,700,3,4096,true],[844,390,3,4096,true],[7680,4320,1,4096,false]
  ]){
    const moving=resolution(w,h,dpr,false,limit,true,true)
    const paused=resolution(w,h,dpr,true,limit,true,true)
    assert.ok(paused>=moving)
    assert.ok(Math.max(w,h)*paused<=limit)
    assert.ok(w*h*moving**2<=(mobile?2800000:10500000)+1)
    assert.ok(w*h*paused**2<=(mobile?4200000:16000000)+1)
    if(w===1440||w===1920){
      assert.ok(moving>resolution(w,h,dpr,false,limit,true))
      assert.ok(paused>resolution(w,h,dpr,true,limit,true))
    }
    if(w===1440)assert.ok(moving*w>=4320&&paused*w>=5500)
    if(w===390)assert.ok(moving>=3&&paused>=3.8)
  }
})

test('short stalls do not reduce playback quality and pause restores the full budget immediately',()=>{
  const scale=playbackScale()
  for(let i=0;i<17;i++)assert.equal(scale(.05,true),1)
  assert.equal(scale(.05,true),.85)
  for(let i=0;i<18;i++)scale(.05,true)
  assert.equal(scale(.05,true),.7)
  assert.equal(scale(.05,false),1)
  for(let i=0;i<150;i++)scale(.016,true)
  assert.equal(scale(.016,true),.85)
  for(let i=0;i<150;i++)scale(.016,true)
  assert.equal(scale(.016,true),1)
})

test('one selected instance fits independently and follows motion until it disappears',()=>{
  const group=new Group(),parts=new InstancedMesh(new BoxGeometry(),new MeshBasicMaterial(),2)
  group.add(parts)
  group.position.set(-4,1,0)
  parts.position.set(0,.2,0)
  parts.setMatrixAt(0,new Matrix4().makeTranslation(8,0,0))
  const local=new Matrix4().makeScale(.03,.06,.02).setPosition(.1,.1,.1)
  parts.setMatrixAt(1,local)
  const hit={object:parts,instanceId:1,point:new Vector3(-3.9,1.33,.1)}
  const focus=componentFocus(hit)
  assert.ok(focus.zoom>6&&focus.zoom<7)
  assert.ok(focus.point.distanceTo(new Vector3(-3.9,1.3,.1))<1e-6)
  const target=new Vector3()
  group.position.x+=1
  parts.setMatrixAt(1,local.setPosition(.2,.3,.4))
  assert.ok(focus.follow(target))
  assert.ok(target.distanceTo(new Vector3(-2.8,1.5,.4))<1e-6)
  group.visible=false
  assert.equal(focus.follow(target),false)
  group.visible=true
  parts.count=1
  assert.equal(focus.follow(target),false)
})

test('merged surfaces and repeated clicks preserve the hit point and permit further inspection',()=>{
  const object=new Mesh(new BoxGeometry(4,.5,2))
  object.position.set(-6,1,0)
  const hit={object,point:new Vector3(-5,1,1)}
  const focus=componentFocus(hit)
  assert.deepEqual(focus.point,hit.point)
  const target=new Vector3()
  object.position.x+=.5
  assert.ok(focus.follow(target))
  assert.deepEqual(target,new Vector3(-4.5,1,1))
  object.layers.set(1)
  assert.equal(focus.follow(target),false)
  assert.ok(componentFocus(hit,12).zoom>12)
  assert.equal(componentFocus(hit,24).zoom,24)
  const tiny={object:new Mesh(new BoxGeometry(.01,.01,.01)),point:new Vector3(.005,0,0)}
  assert.deepEqual(componentFocus(tiny).point,new Vector3())
  assert.deepEqual(componentFocus(tiny,10).point,tiny.point)
})

test('merged geometry can select a different local part by triangle without fixed part identifiers',()=>{
  const object=new Mesh(new BoxGeometry(20,2,2))
  object.position.x=-4
  const box=new Box3()
  object.geometry.userData.partBounds=face=>{
    if(face>5)return null
    const center=new Vector3(face<3?-1:1,0,0)
    return box.setFromCenterAndSize(center,new Vector3(.04,.04,.04))
  }
  const hit={object,faceIndex:0,point:new Vector3(-5,.02,0)}
  const first=componentFocus(hit)
  assert.ok(first.zoom>6)
  assert.deepEqual(first.point,new Vector3(-5,0,0))
  const repeat=componentFocus({...hit,faceIndex:2},first.zoom,first.part)
  assert.ok(repeat.zoom>first.zoom)
  assert.deepEqual(repeat.point,hit.point)
  const next=componentFocus({...hit,faceIndex:3,point:new Vector3(-3,.02,0)},repeat.zoom,repeat.part)
  assert.deepEqual(next.point,new Vector3(-3,0,0))
  assert.equal(next.zoom,first.zoom)
  assert.deepEqual(first.part.getCenter(new Vector3()),new Vector3(-1,0,0))
  const ungrouped=componentFocus({...hit,faceIndex:7},next.zoom,next.part)
  assert.deepEqual(ungrouped.point,hit.point)
  assert.equal(ungrouped.zoom,1.5)
})

test('depth precision at the orbit target stays below 0.16 mm on a 24-bit depth buffer',()=>{
  for(const distance of [.08,2,20,60]){
    const {near,far}=depthRange(distance)
    assert.ok(near>0&&near<distance*.05&&far>distance+30)
    const step=distance**2*(1/near-1/far)/(2**24-1)
    assert.ok(step<.00016)
  }
})
