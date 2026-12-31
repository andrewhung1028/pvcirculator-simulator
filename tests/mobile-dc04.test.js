import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {loadAssembly} from '../web/mobile/dc04.js'
import {installPusher} from '../web/mobile/infeed.js'
import {platform} from '../web/mobile/platform.js'
import {processColor} from '../web/processStyle.js'

const mm=value=>Math.round(value*1000)
const limits=o=>new T.Box3().setFromObject(o,true)

test('DC04 assembly, original mill pitch, collectors and presentation layers',async t=>{
  const fetch=globalThis.fetch
  t.after(()=>{globalThis.fetch=fetch})
  globalThis.fetch=async path=>new Response(readFileSync('web/static'+path))
  const model=await loadAssembly(new T.Texture())
  const {layers,bridge,shell,style}=model
  const count=g=>g.children.reduce((a,m)=>a+(m.userData.parts||0),0)
  assert.deepEqual([count(layers.Intake),count(layers.Deframe),count(layers.Transport),count(layers.Milling),count(layers.Exit)],[540,951,654,853,284])
  assert.equal(count(layers.dust),208)
  assert.equal(count(layers.pusher)+count(layers.drop)+count(layers.stroke),46)
  assert.equal(mm(layers.second.position.x),2462)
  assert.ok(Math.abs(limits(layers.shortShell).min.x+3.9335)<.00015)
  const barrel=layers.dust.getObjectByName('barrel')
  const p=barrel.geometry.attributes.position
  const boxes=[new T.Box3(),new T.Box3()],v=new T.Vector3()
  for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i)
    boxes[v.x< -1?0:1].expandByPoint(v)
  }
  for(const b of boxes){
    assert.deepEqual(b.getSize(v).toArray().map(mm),[400,1597,400])
    assert.equal(mm(b.min.y)-173,600)
  }
  const cyclone=layers.dust.getObjectByName('enamel').geometry.attributes.position
  for(const x of [-1.0565,1.3335]){
    for(const [height,radius] of [[1030,100],[1530,225],[2230,225]]){
      let near=0
      for(let i=0;i<cyclone.count;i++){
        v.fromBufferAttribute(cyclone,i)
        if(mm(v.y)===height+173&&mm(Math.hypot(v.x-x,v.z+5.319))===radius)near++
      }
      assert.ok(near>=8,'Cyclone profile at '+height+' mm')
    }
  }
  const extrusion=layers.Deframe.getObjectByName('extrusion')
  style('process')
  assert.ok(!shell.visible&&!layers.panels.visible&&bridge.visible&&model.support.visible)
  assert.equal(extrusion.material.opacity,.25)
  assert.equal(extrusion.material.stencilWrite,true)
  assert.equal(barrel.material.opacity,.145)
  assert.equal(layers.Deframe.getObjectByName('hydraulic').material.color.getHex(),processColor.hydraulic)
  style('rendered')
  assert.ok(shell.visible&&layers.panels.visible&&bridge.visible&&model.support.visible)
  assert.equal(extrusion.material.opacity,1)
  assert.equal(barrel.material.metalness,.93)
  assert.equal(layers.panels.getObjectByName('smoke').material.opacity,.43)
  style('deploy')
  assert.ok(!shell.visible&&!bridge.visible&&!model.support.visible&&layers.panels.visible)
  const arms=installPusher(new T.Group(),layers)
  arms.place(1)
  const installed=limits(layers.pusher)
  assert.equal(mm(installed.max.x-installed.min.x),763)
  arms.place(.883)
  assert.equal(mm(layers.stroke.position.x),350)
  assert.equal(mm(layers.drop.position.y),-135)
  arms.place(.02);arms.place(1)
  assert.ok(installed.equals(limits(layers.pusher)))
  for(const [deck,x,feed] of [[layers.lift0,-11.1105,true],[layers.lift1,3.1675,false]]){
    const move=platform(deck,x,feed)
    assert.equal(mm(move(feed?.26:6)),1289)
    move(0);assert.equal(deck.getObjectByName('motor').visible,true)
  }
})
