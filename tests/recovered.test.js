import test from 'node:test'
import assert from 'node:assert/strict'
import {access} from 'node:fs/promises'
import {materialFor,materialList} from '../web/recovered.js'
import {outlets} from '../web/recovery.js'

test('seven collection points map to six public materials in PLC outlet order',async()=>{
  const expected={
    'Junction box bag':'junction','Frame cart':'frames',
    'Mill I · Cyclone':'backsheet','Mill I · Filter':'backsheet',
    'Mill II · Cyclone':'powder','Mill II · Filter':'eva','Glass pallet':'glass'
  }
  assert.equal(outlets.length,7)
  for(const [index,{station,name}] of outlets.entries()){
    const item=materialFor(index,'Premium')
    assert.equal(item.key,expected[name],name)
    assert.equal(item.station,station)
    assert.equal(item.photo,'/sample-'+item.key+'.webp')
    await access(new URL('../web/static'+item.photo,import.meta.url))
    assert.equal(item.results,undefined)
  }
  assert.equal(materialList('Premium').length,6)
})

test('material navigation skips absent outlets and accounts for the Economic process',()=>{
  assert.equal(materialFor(0,'Basic'),undefined)
  assert.deepEqual(materialList('Basic').map(m=>m.key),['frames','backsheet','powder','eva','glass'])
  assert.deepEqual(materialList('Economic').map(m=>m.key),['frames','mixed','glass'])
  assert.equal(materialFor(5,'Economic'),undefined)
  assert.match(materialFor(2,'Economic').description,/EVA together/)
  assert.match(materialFor(6,'Economic').description,/removes the cells/)
  assert.doesNotMatch(materialFor(2,'Premium').description,/EVA together/)
})

test('Mobile uses its own station numbers with four bags, a cart and a glass platform',()=>{
  assert.equal(materialFor(0,'Mobile'),undefined)
  assert.deepEqual(outlets.slice(1).map((_,i)=>{
    const item=materialFor(i+1,'Mobile')
    assert.equal(item.photo,'/sample-'+item.key+'.webp')
    assert.ok(item.description.includes('Station 0'+(item.station+1)))
    return [item.station+1,item.key]
  }),[[3,'frames'],[4,'backsheet'],[4,'backsheet'],[5,'powder'],[5,'eva'],[7,'glass']])
  assert.equal(materialList('Mobile').length,5)
})

test('Economic has no verified mixed photo and keeps its component references separate',()=>{
  for(const i of [2,3]){
    const item=materialFor(i,'Economic')
    assert.equal(item.key,'mixed')
    assert.equal(item.photo,null)
    assert.deepEqual(item.examples.map(m=>m.name),['Backsheet chips','EVA','Cell powder'])
    assert.equal(item.results,undefined)
    assert.equal(materialFor(i,'Premium').photo,'/sample-backsheet.webp')
  }
  assert.equal(materialFor(6,'Economic').title,'Glass from intact panels')
})
