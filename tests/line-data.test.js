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
