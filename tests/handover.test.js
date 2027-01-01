import test from 'node:test'
import assert from 'node:assert/strict'
import {fixtures} from './portal-fixtures.js'
import {library,download,matches} from '../server/handover.js'

test('Standard manuals cover the 60 V1 items once and preserve source gaps and assumptions',async()=>{
  const {files}=library()
  const all=files.flatMap(f=>f.chapters||[]).flatMap(c=>c.topics)
  const topics=all.filter(t=>/^\d+\.\d+$/.test(t.id))
  assert.equal(all.length,236)
  assert.equal(topics.length,60)
  assert.equal(new Set(topics.map(t=>t.id)).size,60)
  assert.deepEqual(topics.filter(t=>t.status!=='Answered').map(t=>t.id).sort(),['2.6','3.2','3.3','6.1','6.5','6.6','7.5','7.6'])
  assert(topics.every(t=>t.body&&t.assumption))
  assert(!matches({order_ref:'SO-2027-001',equipment:'PVC-30-US-002'}))
  assert(!matches({order_ref:'SO-OTHER',equipment:'PVC-30-US-001'}))
  for(const f of files){
    const file=await download(f.id)
    const bytes=Buffer.from(file.content,'base64')
    if(f.chapters)assert.equal(bytes.subarray(0,5).toString(),'%PDF-')
    else assert.equal(bytes.toString().trim().split('\r\n').length,({register:61,bom:50,records:81,log:1})[f.id])
  }
})
test('Library rechecks identity, rights, exact scope, audience and file on each request',async t=>{
  const f=await fixtures(null,{equipment:'PVC-30-US-001'})
  t.after(()=>f.db.close())
  const request=async(user,args,status)=>{
    const r=await f.http({action:'portal-handover',mode:'customer',scope:f.A.scope,...args},user?.cookie||'')
    assert.equal(r.statusCode,status)
    assert.equal(r.headers['Cache-Control'],'private, no-store')
    if(status!==200)assert(!r.data.content&&!r.data.library)
    return r.data
  }
  await request(null,{},401)
  await request(f.outsider,{},403)
  await request(f.buyer,{scope:f.D.scope},403)
  await request(f.buyer,{mode:'catalogue',scope:undefined},401)
  await request(f.pm,{mode:'staff'},403)
  assert.equal((await request(f.buyer,{},200)).canDownload,false)
  await request(f.buyer,{file:'orientation'},403)
  const member=await f.reader(f.A)
  await request(member,{file:'log'},200)
  await request(member,{file:'unknown'},403)
  await f.A.revoke('readers',member.id)
  await request(member,{file:'log'},403)
  assert.equal((await request(f.outsider,{scope:f.B.scope},200)).library,null)
})
