import * as T from 'three'
import assert from 'node:assert/strict'
import {enclosure} from '../web/mobile/enclosure.js'
import test from 'node:test'
import {measureLayout} from '../web/layout.js'
import {toScene,toSeconds,runTime} from '../web/mobile/timing.js'

test('Mobile V5 has two smoked service doors on the frame removal station',t=>{
  const previous=globalThis.document
  t.after(()=>{if(previous===undefined)delete globalThis.document;else globalThis.document=previous})
  // Skip drawing the operator HMI texture when inspecting shell geometry in Node.
  globalThis.document={createElement(name){
   assert.equal(name,'canvas')
   return {getContext(){return {fillRect(){},fillText(){}}}}
  }}
  const cover=enclosure(new T.Texture())
  cover.updateMatrixWorld(true)
  const pc=cover.getObjectByName('S04 service PC')
  assert.ok(pc)
  const bay=pc.parent
  const profile=pc.geometry.attributes.position
  assert.equal(profile.count,12)
  const Xs=[...new Set(Array.from({length:12},(_,i)=>Math.round(profile.getX(i)*1000)))].sort((a,b)=>a-b)
  assert.deepEqual(Xs,[-2001,-997,-823,182])
  const m=pc.material
  assert.equal(m.color.getHex(),0x485059)
  assert.equal(m.opacity,.38)
  assert.ok(m.transparent&&!m.depthWrite)
  for(const id of [2,4,5,6,7])assert.equal(cover.getObjectByName('S0'+id+' service PC').material,m)
  for(const x of [-1.88,-1.45,-1.08,-.74,-.37,.07]){
   const v=bay.localToWorld(new T.Vector3(x,1.12,-1.03))
   const hits=new T.Raycaster(v,new T.Vector3(0,0,-1),0,.2).intersectObjects(bay.children.filter(mesh=>mesh.isMesh))
   assert.deepEqual(hits.map(h=>h.object.name),['S04 service PC'])
  }
  const hardware=hex=>bay.children.filter(o=>o.isMesh&&o.material.color.getHex()===hex&&o.position.y<1.3)
  const handles=hardware(0x38454e),hinges=hardware(0x969fa5)
  assert.equal(handles.length,2)
  assert.equal(hinges.length,4)
  for(const sign of [-1,1]){
   assert.equal(hinges.filter(o=>Math.abs(o.position.x+.91-sign*1.167)<1e-6).length,2)
   assert.equal(handles.filter(o=>Math.abs(o.position.x+.91-sign*.045)<1e-6).length,1)
  }
})

test('Deploy timeline is reversible through the eight-second pusher installation',()=>{
  assert.equal(runTime,74)
  assert.equal(toSeconds(37.16),38.2)
  assert.equal(toSeconds(37.20),46.2)
  for(let ms=0;ms<=runTime*1000;ms+=50){
    const t=ms/1000
    assert.ok(Math.abs(toSeconds(toScene(t))-t)<1e-8)
  }
})

test('Mobile uses the deployed footprint and keeps the fixed-line plan separate',()=>{
  const room={lines:1,length:30.48,roomWidth:30.48,aisle:3.5}
  const m=measureLayout({...room,mobile:true})
  assert.equal(m.machine,17.8)
  assert.equal(m.width,13.1)
  assert.equal(m.fits,true)
  assert.notEqual(measureLayout(room).width,m.width)
})
