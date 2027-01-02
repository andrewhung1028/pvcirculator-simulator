import {channels,componentSteps,componentSurfaces} from '../web/components30.js'
import {prepareBuffers,prepareShared} from '../web/componentBuffers.js'
import {Color} from 'three'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {splitSurfaces} from '../tools/split-surfaces.js'
import {surfaceLayers} from '../web/surfaceData.js'

test('Rendered and Process preserve every indexed position and normal in triangle order',()=>{
  const source=readFileSync('web/static/components.gz')
  const [first,rest,box,boxFine,movement]=splitSurfaces(source)
  const motion=gunzipSync(movement)
  assert.ok(first.length+movement.length<source.length/2)
  const base=[gunzipSync(first),gunzipSync(box)]
  const original=surfaceLayers(gunzipSync(source))
  const overview=surfaceLayers(base,null,false,motion)
  const extra=[gunzipSync(rest),gunzipSync(boxFine)]
  const full=surfaceLayers(base,extra,false,motion)
  const direct=componentSurfaces(base,extra,null,motion)
  // Exercise the same transfer as the desktop worker, including shared
  // references from pending motion patches back into the low index arrays.
  const {data,transfer}=prepareBuffers(prepareShared(base),extra,null,channels)
  const payload=structuredClone(data,{transfer})
  assert.ok(transfer.every(buffer=>buffer.byteLength===0))
  const steps=componentSteps(base,extra,null,null,payload)
  let next
  do{next=steps.next()}while(!next.done)
  const desktop=next.value
  desktop.setDetail(null,false)
  for(const bay of Object.values(overview.sets))for(const list of Object.values(bay)){
    for(const [,hue] of list){
      const expected=new Color(hue).toArray().map(v=>Math.round(v*255))
      assert.deepEqual([channels[hue>>16&255],channels[hue>>8&255],channels[hue&255]],expected)
    }
  }
  const early=componentSurfaces(base,extra)
  early.setDetail(null,false)
  direct.setDetail(null,true)
  for(const [bay,meshes] of Object.entries(direct.geometries)){
    for(const [name,mesh] of Object.entries(meshes)){
      for(const scene of [early,desktop]){
        const temp=scene.geometries[bay][name]
        assert.deepEqual(temp.index.array,mesh.index.array,name+' full detail while motion is pending')
        for(const field of ['position','normal','color'])assert.deepEqual(temp.attributes[field].array,mesh.attributes[field].array)
      }
    }
  }
  desktop.attachMotion(motion)
  early.attachMotion(motion)
  const upgraded=componentSurfaces(base,extra,componentSurfaces(base,null,null,motion),motion)
  const standard=componentSurfaces(base[0],extra[0],componentSurfaces(base[0],null,null,motion),motion)
  assert.equal(standard.groups.box,null)
  assert.ok(upgraded.groups.box)
  for(const fine of [false,true]){
    standard.setDetail(null,fine)
    direct.setDetail(null,fine)
    early.setDetail(null,fine)
    desktop.setDetail(null,fine)
    upgraded.setDetail(null,fine)
    for(const [bay,meshes] of Object.entries(direct.geometries)){
      for(const [name,mesh] of Object.entries(meshes)){
        const live=upgraded.geometries[bay][name]
        assert.deepEqual(desktop.geometries[bay][name].index.array,mesh.index.array,name+' after worker transfer')
        assert.deepEqual(early.geometries[bay][name].index.array,mesh.index.array,name+' after motion download')
        if(bay!=='box'){
          const shared=standard.geometries[bay][name]
          assert.deepEqual(shared.index.array,mesh.index.array)
          if(!fine)for(const key of ['position','normal','color']){
            assert.deepEqual(shared.attributes[key].array,mesh.attributes[key].array)
          }
        }
        assert.deepEqual(live.index.array,mesh.index.array,bay+' '+name+' indices')
        if(!fine)for(const key of ['position','normal','color']){
          assert.deepEqual(live.attributes[key].array,mesh.attributes[key].array,bay+' '+name+' '+key)
        }
      }
    }
  }
  assert.deepEqual(overview.sets,original.sets)
  const rollers=new Set()
  for(const [bay,groups] of Object.entries(original.sets))for(const [name,rows] of Object.entries(groups)){
    assert.ok(overview.bounds[bay+' '+name])
    if(name.startsWith('roller'))for(const [i] of rows)rollers.add(i)
  }
  function compare(a,b,start,end,offset){
    for(let j=start;j<end;j++){
      const u=a.indices[j]*3,v=b.indices[j-start+offset]*3
      for(let d=0;d<3;d++){
        if(a.p[u+d]!==b.p[v+d]||a.normal[u+d]!==b.normal[v+d])assert.fail('Vertex mismatch at index '+j)
      }
    }
  }
  for(let i=0;i<original.shapes.length;i++){
    const a=original.unpack(i),b=overview.unpack(i),c=full.unpack(i)
    assert.equal(c.near,a.near)
    assert.equal(c.far,a.far)
    assert.equal(b.far,a.far)
    assert.equal(b.near,rollers.has(i)?a.near:0)
    compare(a,b,a.near,a.near+a.far,b.near)
    if(rollers.has(i))compare(a,b,0,a.near,0)
    compare(a,c,0,a.near+a.far,0)
  }
})

test('CSP allows the exact model-aware preload, without enabling arbitrary inline scripts',()=>{
  const html=readFileSync('web/index.html','utf8')
  const code=html.match(/<script data-line="\/line.gz">([\s\S]*?)<\/script>/)[1]
  const hash=createHash('sha256').update(code).digest('base64')
  for(const path of ['vercel.json','tools/serve.js']){
    const policy=readFileSync(path,'utf8')
    assert.ok(policy.includes("script-src 'self' 'sha256-"+hash+"';"))
  }
})
