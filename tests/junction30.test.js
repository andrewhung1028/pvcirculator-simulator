import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Group,Mesh,BoxGeometry,Vector3} from 'three'
import {junctionPose,createJunction30} from '../web/junction30.js'
import {timing,stageTicks} from '../web/timing.js'

const close=(a,b,tolerance=1e-8)=>assert.ok(Math.abs(a-b)<tolerance,a+' vs '+b)
test('S03 keeps the separated box with the 2.2 removal head until it reaches the 3.0 tray',()=>{
  const [grid,frames,,,batches]=JSON.parse(gunzipSync(readFileSync(new URL('../web/static/line.gz',import.meta.url))))
  const keys=batches[22][1]
  const start=junctionPose(0)
  close(start.frame,frames*2)
  close(start.x,-3.84)
  close(start.box.x,start.x+.5)
  close(start.box.y,start.y+.046)
  close(start.box.z,-.11)
  for(let i=420;i<=650;i++){
    const {frame,box,headDX}=junctionPose(i/1000)
    const j=keys.findIndex(([t])=>t>frame)
    const [a,ax]=keys[j-1],[b,bx]=keys[j]
    close(box.x,-4.19+headDX+(ax+(bx-ax)*(frame-a)/(b-a))/grid)
  }
  close(junctionPose(.55).box.y,1.22)
  close(junctionPose(.65).box.z,.04)
  close(junctionPose(.67).box.y-.057/2,1.0895)
  close(junctionPose(1).frame,frames*3)
})

test('S03 holds the box during panel transfer, strips it after exit, then returns empty',()=>{
  const w=timing('Premium',1629,'3.0').windows[2]
  assert.equal(stageTicks(w,1)-stageTicks(w,.89),200)
  const stored=junctionPose(.7).box
  for(const u of [.74,.8,.86,.89]){
    const p=junctionPose(u)
    assert.deepEqual(p.box,stored)
    assert.equal(p.travel,0)
  }
  close(junctionPose(.74).x,-3.84)
  close(junctionPose(.89).x,-.91)
  const arrested=junctionPose(.91)
  assert.ok(arrested.travel>stored.z-arrested.box.z)
  close(arrested.box.z,-.069)
  close(arrested.box.y,stored.y)
  const dropping=junctionPose(.93)
  close(dropping.travel,.4)
  assert.ok(dropping.box.y<stored.y)
  assert.ok(dropping.box.z-.135/2>.24-dropping.travel)
  assert.equal(junctionPose(.955).box,null)
  assert.equal(junctionPose(.98).box,null)
  close(junctionPose(1).travel,0)
  assert.deepEqual(junctionPose(.7).box,stored)
})

test('The receiver rides on a 400 mm stroke while the wipers, cylinder and guide stay fixed',()=>{
  const line=new Group(),shape=new BoxGeometry()
  const part=(parent,color,x,y,z,w,h,d)=>{
    const obj=new Mesh(shape)
    obj.position.set(x,y,z)
    obj.scale.set(w,h,d)
    parent.add(obj)
    return obj
  }
  const update=createJunction30(line,part)
  const station=line.children[0]
  const position=name=>line.getObjectByName(name).getWorldPosition(new Vector3())
  const fixed=['Fixed discharge wiper','Linear guide','Rodless cylinder']
  const moving=['Receiver floor','Guide bearing','Cylinder carriage']
  update(true,null)
  const locations=[...fixed,...moving].map(position)
  update(true,junctionPose(.93))
  assert.ok(station.visible)
  fixed.forEach((name,i)=>assert.deepEqual(position(name),locations[i]))
  moving.forEach((name,i)=>close(locations[i+fixed.length].z-position(name).z,.4))
  close(position('Receiver floor').x,-4.49)
  close(position('Receiver floor').z,-.36)
  update(false,null)
  assert.ok(!station.visible)
  update(true,junctionPose(1))
  close(position('Receiver floor').z,.04)
})
