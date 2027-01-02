import test from 'node:test'
import assert from 'node:assert/strict'
import {randomBytes,randomUUID} from 'node:crypto'
import {fixtures,hash} from './portal-fixtures.js'
import {normalize} from '../server/staff-directory.js'
import matrix from '../server/staff-matrix.json' with {type:'json'}

const f=await fixtures()
const tenant=f.env.PVC_ENTRA_TENANT_ID,client=f.env.PVC_ENTRA_CLIENT_ID
const list={action:'portal-staff-list'},home={action:'portal-orders'}
const date=n=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei'}).format(new Date(Date.now()+86400000*n))
const make=(i,opts={})=>({r:String(i),name:'Test staff',mail:randomUUID()+'@example.test',dept:'3',phase:'0',type:'0',
  start:date(0),end:date(20),level:'',delegate:false,why:'Role validation',deny:[],extra:[],...opts})
async function session(principal,root=false){
  if(root)await f.act('grant-platform',{tenant,client,principal,role:'M01',email:principal+'@example.test',verified:true})
  const value=randomBytes(32).toString('base64url')
  await f.db.query("INSERT INTO pv_portal_sessions(digest,tenant,client_id,principal,expires) VALUES ($1,$2,$3,$4,now()+interval '10 minutes')",[hash(value),tenant,client,principal])
  return '__Host-pvc-employee='+value
}
const actor=randomUUID(),root=await session(actor,true),reviewer=await session(randomUUID(),true)
let req=0
async function call(cookie,body,status=200){
  const res=await f.http(body,cookie,{'x-vercel-forwarded-for':'192.0.2.'+(++req%240)})
  assert.equal(res.statusCode,status,body.action+' '+body.op+' '+JSON.stringify(res.data).slice(0,145))
  return res.data
}
const change=(principal,data,revision=0,op='assign')=>({action:'portal-staff-change',principal,revision,op,data})
test.after(async()=>f.db.close())
test('Staff: tenant, identity, self, membership, management boundaries',async()=>{
  for(const cookie of ['',f.buyer.cookie,f.pm.cookie]){
    await call(cookie,list,401)
    await call(cookie,change(randomUUID(),make(2)),401)
  }
  await call(root,change(actor,make(0)),403)
  await call(root,change(f.pm.principal,make(3)),403)
  await call(root,change(randomUUID(),make(2,{extra:[7]})),400)
  await call(root,change(randomUUID(),make(2,{level:'3',scope:randomUUID()})),409)
  await call(root,change(randomUUID(),make(2,{deny:[74]})),400)
  await call(root,change(randomUUID(),make(1,{end:date(-1)})),400)
  assert.equal((await call(root,list)).items.length,0)
})
for(let i=0;i<12;i++)test('Staff M'+String(i+1).padStart(2,'0')+' · pre/post defaults, effective access and revoke',async()=>{
  const oid=randomUUID(),data=make(i)
  for(const phase of ['0','1']){
    const defaults=matrix[10+(+phase)][i]+matrix[12][i]
    const x=normalize({...data,phase},[])
    assert.equal(defaults.length,75)
    for(let j=0;j<75;j++)assert.equal(x.actions.includes(j),defaults[j]==='1')
    assert.equal(normalize({...data,phase,deny:x.actions},[]).actions.length,0)
  }
  await call(root,change(oid,data))
  if(i===0){
    await call(await session(oid),home,401)
    await call(root,change(oid,null,1,'approve'),403)
    await call(reviewer,change(oid,null,1,'approve'))
  }
  const cookie=await session(oid)
  const {orders,platform}=await call(cookie,home)
  assert.equal(platform.role,'M'+String(i+1).padStart(2,'0'))
  assert.equal(orders.length,0)
  await call(cookie,list,i===0?200:403)
  await call(cookie,{action:'portal-overview',scope:f.A.scope},401)
  await call(root,change(oid,data,0),409)
  await call(root,change(oid,null,i===0?2:1,'revoke'))
  await call(cookie,home,401)
  await call(await session(oid),home,401)
})
test('Staff: limited delegation, no onward delegation, cross-team or self changes',async()=>{
  const oid=randomUUID()
  await call(root,change(oid,make(2,{delegate:true,team:'4'})))
  const d=await session(oid)
  assert.equal((await call(d,list)).scopes.length,0)
  await call(d,change(oid,make(4)),403)
  await call(d,change(randomUUID(),make(4)),403)
  await call(d,change(randomUUID(),make(4,{dept:'4',delegate:true,team:'4'})),403)
  await call(d,change(randomUUID(),make(0,{dept:'4'})),403)
  const target=randomUUID()
  await call(d,change(target,make(4,{dept:'4'})))
  assert.deepEqual((await call(d,list)).items.map(x=>x.principal),[target])
  await call(root,change(oid,null,1,'suspend'))
  await call(d,list,401)
})
test('Staff: one order, separate MS04, removed actions, scheduling and audit',async()=>{
  const oid=randomUUID()
  const data=make(3,{level:'3',scope:f.A.scope,extra:[3],rights:['MS04','approve'],actions:[74]})
  await call(root,change(oid,data))
  let cookie=await session(oid)
  const {orders}=await call(cookie,home)
  assert.deepEqual(orders.map(x=>x.id),[f.A.scope])
  assert.deepEqual(orders[0].rights,['report'])
  await call(cookie,{action:'portal-overview',scope:f.B.scope},401)
  const detail=await call(cookie,{action:'portal-overview',scope:f.A.scope})
  assert(detail.cards[0].options.includes('record'))
  assert(!detail.cards.some(x=>x.kind==='CS06'))
  await call(root,change(oid,{...data,deny:[55]},1))
  await call(cookie,home,401)
  cookie=await session(oid)
  const reduced=await call(cookie,{action:'portal-overview',scope:f.A.scope})
  assert.equal(reduced.cards.length,0)
  for(const order of [reduced.order,(await call(cookie,home)).orders[0]]){
    assert.equal(order.id,f.A.scope)
    assert(!('planned' in order||'committed' in order))
  }
  await call(cookie,{action:'portal-change',scope:f.A.scope,kind:'CS01',operation:'record',revision:0},403)
  await call(root,change(oid,{...data,start:date(2)},2))
  await call(await session(oid),home,401)
  await call(root,change(oid,null,3,'revoke'))
  assert.equal((await f.db.query('SELECT * FROM pv_staff_audit WHERE principal=$1',[oid])).rows.length,4)
})
test('Staff: withdraw first M01 request, restore, edit, require independent M01 approval',async()=>{
  const oid=randomUUID(),data=make(0)
  await call(root,change(oid,data))
  await call(root,change(oid,null,1,'withdraw'))
  const get=async()=> (await call(root,list)).items.find(x=>x.principal===oid)
  const withdrawn=await get()
  assert.equal(withdrawn.status,'Revoked')
  assert.equal(withdrawn.mail,data.mail)
  await call(await session(oid),home,401)
  await call(root,change(oid,{...data,r:'3'},2))
  const session1=await session(oid)
  await call(session1,list,403)
  await call(root,change(oid,data,3))
  assert.equal((await get()).role,'M04')
  await call(root,change(oid,null,4,'approve'),403)
  await call(reviewer,change(oid,null,4,'approve'))
  await call(session1,list,401)
  await call(await session(oid),list)
  await call(root,change(oid,null,5,'revoke'))
})
