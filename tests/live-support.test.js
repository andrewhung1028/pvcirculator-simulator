import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {randomBytes,randomUUID} from 'node:crypto'
import {fixtures,hash} from './portal-fixtures.js'

const f=await fixtures()
await f.db.exec(readFileSync(new URL('../server/live-support.sql',import.meta.url),'utf8'))
const tenant=f.env.PVC_ENTRA_TENANT_ID,client=f.env.PVC_ENTRA_CLIENT_ID
const secret=()=>randomBytes(32).toString('base64url')
const closed={state:'ended',messages:[],online:false}
let serial=0
async function call(cookie,op,body={},status=200){
  const r=await f.http({action:'support-chat',op,...body},cookie,{'x-vercel-forwarded-for':'192.0.2.'+(++serial%230+1)})
  assert.equal(r.statusCode,status,op+' '+r.data?.error)
  assert.match(r.headers['Cache-Control'],/no-store/)
  assert.equal(r.headers['Set-Cookie'],undefined)
  return r.data
}
async function session(principal){
  const value=secret()
  await f.db.query("INSERT INTO pv_portal_sessions(digest,tenant,client_id,principal,expires) VALUES($1,$2,$3,$4,now()+interval '20 minutes')",
    [hash(value),tenant,client,principal])
  return '__Host-pvc-employee='+value
}
async function admin(){
  const principal=randomUUID()
  const grant={principal,tenant,client,role:'M01',email:principal+'@example.test',verified:true}
  const target=await f.act('grant-platform',grant)
  const cookie=await session(principal)
  return {principal,cookie,revoke:()=>f.act('revoke-platform',{...grant,target})}
}
const start=async(message='Where do I find the manuals?')=>{
  const {id,token,messages,state,online}=await call('','start',{message})
  assert.match(token,/^[a-zA-Z0-9_-]{43}$/)
  assert.deepEqual(messages,[{from:'user',text:message}])
  assert.equal(state,'waiting')
  assert.equal(online,true)
  return {id,token}
}
test.after(()=>f.db.close())
test.beforeEach(()=>f.db.exec('DELETE FROM pv_support_rooms; DELETE FROM pv_support_desks;'))

test('Offline support cannot open a queue. Neither staff order grants nor customer cookies grant desk access',async()=>{
  const scoped=await f.employee(f.A,['report'],['M01'])
  for(const cookie of ['',f.buyer.cookie,f.pm.cookie,scoped.cookie]){
    assert.deepEqual(await call(cookie,'status'),{online:false})
    await call(cookie,'desk',{available:true},401)
    for(const op of ['claim','agent-read','reply','finish'])await call(cookie,op,{id:randomUUID(),message:'test'},401)
  }
  assert.equal((await call('','start',{message:'Hello'},409)).error,'support_offline')
  await call('','transcript',{},400)
  const {cookie}=await admin()
  await call(cookie,'desk',{available:'true'},400)
  assert.deepEqual(await call(cookie,'desk',{available:true}),{rooms:[]})
  assert.deepEqual(await call(f.pm.cookie,'status'),{online:true})
  assert.deepEqual(await call(f.buyer.cookie,'status'),{online:true})
})

test('Anonymous capability, exclusive claim, simultaneous replies, away mode and immediate removal',async()=>{
  const a=await admin(),b=await admin()
  for(const c of [a.cookie,b.cookie])await call(c,'desk',{available:true})
  const first=await start('Hello'),other=await start('Different room')
  const {id}=first
  const {rows:[data]}=await f.db.query('SELECT * FROM pv_support_rooms WHERE id=$1',[id])
  assert.equal(data.visitor_key,hash(first.token))
  assert(!JSON.stringify(data).includes(first.token))
  assert.deepEqual(await call('','read',{id,token:other.token}),closed)
  assert.deepEqual(await call('','end',{id,token:other.token}),closed)
  await call('','read',{id},403)
  assert.deepEqual((await call(a.cookie,'desk',{available:true})).rooms[0],{id,state:'waiting',preview:'Hello'})
  await call(a.cookie,'agent-read',{id},403)
  const claims=await Promise.all([a,b].map(async user=>{
    const res=await f.http({action:'support-chat',op:'claim',id},user.cookie)
    return {user,status:res.statusCode,data:res.data}
  }))
  assert.deepEqual(claims.map(c=>c.status).sort(),[200,409])
  const owner=claims.find(c=>c.status===200).user
  const loser=claims.find(c=>c.status===409)
  assert.equal(loser.data.error,'already_claimed')
  for(const c of [loser.user.cookie,await session(owner.principal)]){
    assert.deepEqual((await call(c,'desk',{available:true})).rooms.map(r=>r.id),[other.id])
    for(const op of ['agent-read','reply','finish'])await call(c,op,{id,message:'no'},403)
    await call(c,'desk',{available:false})
  }
  assert.deepEqual((await call(owner.cookie,'desk',{available:false})).rooms,[{id,state:'active',preview:'Hello'}])
  assert.deepEqual(await call('','status'),{online:false})
  await call('','start',{message:'new'},409)
  await Promise.all([call(owner.cookie,'reply',{id,message:'Here to help'}),call('','send',{...first,message:'Thanks'})])
  const result=await call('','read',first)
  assert.equal(result.state,'active')
  assert.equal(result.online,true)
  assert.deepEqual(result.messages[0],{from:'user',text:'Hello'})
  assert.deepEqual(result.messages.slice(1).sort((a,b)=>a.from.localeCompare(b.from)),[{from:'staff',text:'Here to help'},{from:'user',text:'Thanks'}])
  assert.deepEqual((await call(owner.cookie,'agent-read',{id})).messages,result.messages)
  assert.deepEqual(await call(owner.cookie,'finish',{id}),closed)
  assert.deepEqual(await call('','read',first),closed)
  assert.deepEqual(await call('','end',other),closed)
  assert.deepEqual((await f.db.query('SELECT * FROM pv_support_rooms')).rows,[])
})

test('A revoked, expired or signed-out agent immediately loses its room and heartbeat',async()=>{
  for(const cause of ['logout','revoke','expire','heartbeat']){
    const a=await admin()
    await call(a.cookie,'desk',{available:true})
    const room=await start()
    await call(a.cookie,'claim',{id:room.id})
    if(cause==='revoke')await a.revoke()
    if(cause==='logout')assert.equal((await f.http({action:'portal-signout'},a.cookie)).statusCode,200)
    if(cause==='expire')await f.db.query("UPDATE pv_portal_sessions SET expires=now()-interval '1 second' WHERE principal=$1",[a.principal])
    if(cause==='heartbeat')await f.db.query("UPDATE pv_support_desks SET expires=now()-interval '1 second'")
    if(cause!=='heartbeat')await call(a.cookie,'agent-read',{id:room.id},401)
    assert.deepEqual(await call('','read',room),closed)
    assert.deepEqual(await call('','status'),{online:false})
    assert.deepEqual((await f.db.query('SELECT * FROM pv_support_rooms')).rows,[])
  }
})

test('Empty and oversized messages, burst protection, no polling-based lifetime extension or event archive',async()=>{
  const a=await admin()
  await call(a.cookie,'desk',{available:true})
  for(const message of [0,' ','a'.repeat(1001),'a\u0000b','\ud800'])await call('','start',{message},400)
  const room=await start('One')
  for(let n=2;n<=8;n++)await call('','send',{...room,message:String(n)})
  await call('','send',{...room,message:'Nine'},429)
  const expiry=async()=>(await f.db.query('SELECT expires::text FROM pv_support_rooms WHERE id=$1',[room.id])).rows[0].expires
  const before=await expiry()
  await call('','read',room)
  await call(a.cookie,'desk',{available:true})
  assert.equal(await expiry(),before)
  await f.db.query("UPDATE pv_support_rooms SET expires=now()-interval '1 minute'")
  assert.deepEqual(await call('','read',room),closed)
  assert.deepEqual((await f.db.query('SELECT * FROM pv_support_rooms')).rows,[])
  assert.deepEqual((await f.db.query('SELECT * FROM pv_portal_log')).rows,[])
})
