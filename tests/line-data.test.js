import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {packLine} from '../tools/pack-line.js'
import {lineData} from '../web/lineData.js'

test('Binary line retains every active triangle, colour, normal, material and motion key',()=>{
  const source=JSON.parse(gunzipSync(readFileSync('web/static/line.gz')))
  const packed=packLine(source)
  const restored=lineData(packed)
  for(const [i,row] of restored[4].entries()){
    if(row[0]===2){
      assert.equal(source[4][i][0],2)
      source[4][i]=[2]
    }else{
      row[2]=Array.from(row[2])
      row[3]=Array.from(row[3])
    }
  }
  for(const row of restored[5]){
    row[1]=Array.from(row[1])
    row[2]=Array.from(row[2])
  }
  assert.deepEqual(restored,source)
  assert.throws(()=>lineData(packed.subarray(0,-1)),/Incomplete/)
})

import * as T from 'three'
import {batchGeometry} from '../web/scene.js'

test('Fast centring matches reference transforms and bounds for all moving and stationary batches',()=>{
  const [grid,,colors,,batches]=JSON.parse(gunzipSync(readFileSync('web/static/line.gz')))
  const palette=colors.map(c=>new T.Color(c))
  for(const [kind,,coords,indices] of batches){
    if(kind===2)continue
    const {geo,pivot}=batchGeometry(grid,palette,coords,indices)
    const points=new Float32Array(coords.length)
    for(let j=0;j<coords.length;j++)points[j]=(j<3?0:points[j-3])+coords[j]
    const pos=new Float32Array(indices.length/4*9)
    let base=0,k=0
    for(let i=0;i<indices.length;i+=4){
      base+=indices[i+1]
      let v=base
      for(let j=1;j<=3;j++){
        if(j>1)v+=indices[i+j]
        for(let l=0;l<3;l++)pos[k++]=points[3*v+l]/grid
      }
    }
    const original=new T.BufferGeometry()
    original.setAttribute('position',new T.BufferAttribute(pos,3))
    original.computeBoundingBox()
    const center=original.boundingBox.getCenter(new T.Vector3())
    original.translate(-center.x,-center.y,-center.z)
    assert.deepEqual(pivot,center)
    assert.deepEqual(geo.boundingBox,original.boundingBox)
    assert.deepEqual(geo.attributes.position.array,original.attributes.position.array)
  }
})
