import test from 'node:test'
import assert from 'node:assert/strict'
import {fixtures} from './portal-fixtures.js'
import {general,names,permission,operations,rank,specialOptions,transitionMember} from '../server/customer-policy.js'
import matrix from '../server/customer-matrix.json' with {type:'json'}

const count={pre:[9,22,22,15,9,14,22,19,12,9,21,6,8],post:[9,22,25,13,9,9,26,19,14,6,18,8,8]}
const future=new Date(Date.now()+1500000).toISOString()
const deadline=new Date(Date.now()+1800000).toISOString()
const member=(role,phase='pre')=>({status:'active',email:'test@example.invalid',reader:role,owner:role==='OWN',revision:1,phase,
  scope:'one',expires:deadline,assignment:{admin:role==='R01',[phase]:{roles:['OWN','R01'].includes(role)?[]:[role]}}})
for(const phase of ['pre','post'])Object.keys(names).forEach((role,i)=>{
  test(phase+' '+role+' '+names[role]+' · 45 defaults, effective access, delegation and sensitive data',()=>{
    const m=member(role,phase),access=permission(m)
    assert.deepEqual(access.roles,[role])
    assert.equal(access.rights.length,count[phase][i])
    for(let n=0;n<45;n++)assert.equal(access.rights.includes(n),matrix[phase][role][1][n]==='1')
    assert.equal(rank(m),[3,2,1][i]||0)
    assert.equal(operations(m,member('R07',phase)).includes('assign'),i<=2)
    assert.equal(operations(m,member('R02',phase)).includes('assign'),i<2)
    assert.equal(operations(m,member('R01',phase)).includes('assign'),!i)
    assert.equal(operations(m,member('R07',phase)).includes('admin'),!i)
    assert.equal(operations(m,member('R07',phase)).includes('special'),!i)
    assert.equal(access.special.length,i===0?specialOptions(phase).filter(x=>x.endsWith('.0')).length:0)
    assert.ok(access.special.every(x=>x.endsWith('.0')))
    assert.equal(permission({...m,status:'suspended'}),null)
    assert.equal(permission({...m,phase:'hold'}),null)
    assert.equal(permission(m,phase==='pre'?'post':'pre'),null)
    assert.deepEqual(operations(m,{...member('R04',phase),scope:'two'}),[])
  })
})
test('Multiple assignments · explicit deny wins, role grants cannot include Business Case or formal signatures',()=>{
  const all=Object.keys(names).slice(1)
  assert.ok(!general(all,'post').includes(20))
  assert.ok(general(all,'post',[10]).every(x=>x<10||x>=15))
  assert.throws(()=>general(['Custom'],'pre'))
  assert.throws(()=>general(['R04','R04'],'pre'))
  const owner=member('OWN'),m=member('R04')
  const save=(items,phase='pre')=>transitionMember(owner,m,{revision:1,operation:'special',phase,items,reference:'Approved case',until:future})
  assert.throws(()=>save(['S03.1.0','S03.1.3']))
  assert.throws(()=>save(['S03.2.0','S03.2.3']))
  assert.throws(()=>save(['S02.2.1']))
  assert.throws(()=>save(['S01.2.0']))
  assert.throws(()=>save(['S03.4.0'],'post'))
  assert.throws(()=>save(['S03.5.0'],'post'))
  assert.throws(()=>save(['S03.3.0'],'post'))
  for(const phase of ['pre','post']){
    const items=specialOptions(phase)
    for(const role of Object.keys(names).slice(1)){
      assert.throws(()=>transitionMember(member(role),m,{revision:1,operation:'special',phase,items,reference:'case',until:future}))
    }
    const assignment=save(items,phase)
    const subject={...member('R04',phase),assignment:{...assignment,[phase]:{roles:['R04']}}}
    assert.deepEqual(permission(subject).special,items)
    assert.deepEqual(permission(subject,phase,Date.parse(future)).special,[])
  }
})
test('Verified reader + accepted invitation required · all roles, scope separation, expiry, withdrawal and immutable history',async t=>{
  const f=await fixtures()
  t.after(()=>f.db.close())
  const {buyer,A,B,C,D,db,app}=f
  let serial=0
  async function call(user,action,params={},code=200){
    const r=await f.http({action,...params},user?.cookie||'',{'x-vercel-forwarded-for':'198.51.100.'+(serial++%240+1)})
    assert.equal(r.statusCode,code,action+' '+params.operation+' '+r.data.error)
    return r.data
  }
  const customer=m=>call(m,'portal-customer')
  const team=(m,code,scope=A.scope)=>call(m,'portal-team',{scope},code)
  const op=(user,m,operation,b={},code=200)=>call(user,'portal-member',{scope:A.scope,current:'pre',reader:m.id,revision:m.rev,operation,...b},code)
  async function candidate(){
    const m=await f.reader()
    m.id=await A.grant(m.customer,false)
    m.rev=0
    return m
  }
  await team(null,401)
  await team(f.pm,401)
  await team(f.outsider,403)
  for(const scope of [B.scope,C.scope,D.scope])await team(buyer,403,scope)
  const first=await candidate()
  assert.deepEqual((await customer(first)).orders,[])
  await op(first,first,'accept',{},403)
  await op(buyer,first,'invite',{phase:'pre',roles:['OWN']},400)
  await op(buyer,first,'invite',{phase:'pre',roles:['R01']},400)
  await op(buyer,first,'invite',{phase:'pre',roles:['R11']},400)
  await op(buyer,first,'invite',{phase:'pre',roles:['R12']},400)
  await op(buyer,first,'invite',{phase:'pre',roles:['R03']})
  first.rev++
  await op(buyer,first,'withdraw');first.rev++
  await op(first,first,'accept',{},403)
  assert.deepEqual((await customer(first)).orders,[])
  const invitedLead=await candidate()
  await op(buyer,invitedLead,'invite',{admin:true,phase:'pre',roles:[]})
  invitedLead.rev++
  assert.deepEqual((await customer(invitedLead)).orders[0].invitation.roles,['R01'])
  await team(invitedLead,403)
  await op(invitedLead,invitedLead,'accept')
  assert.equal((await team(invitedLead)).management,2)
  const members={OWN:buyer}
  for(const role of Object.keys(names).slice(1)){
    const m=role==='R01'?first:await candidate()
    members[role]=m
    const roles=role==='R01'?['R03']:[role]
    await op(buyer,m,'invite',{roles,phase:'pre',until:['R11','R12'].includes(role)?deadline:null})
    m.rev++
    const pending=(await customer(m)).orders[0]
    assert.deepEqual(pending.updates,[])
    assert.deepEqual(pending.invitation.roles,roles)
    await team(m,403)
    await op(f.outsider,m,'accept',{},403)
    await op(m,m,'accept');m.rev++
    if(role==='R01'){await op(buyer,m,'admin',{enabled:true});m.rev++}
    const order=(await customer(m)).orders[0]
    assert.ok(order.access.roles.includes(role))
    assert.deepEqual(order.access.special,[])
    await team(m,['R01','R02'].includes(role)?200:403)
    await op(m,m,'assign',{roles:['R02'],phase:'pre'},403)
    await op(m,first,'special',{items:[]},403)
    await team(m,403,B.scope)
  }
  const {R01:admin,R02:equipment,R04:finance,R07:engineer}=members
  await op(admin,engineer,'admin',{enabled:true},403)
  await op(equipment,engineer,'assign',{roles:['R02'],phase:'post'},400)
  await op(equipment,admin,'revoke',{},403)
  await op(admin,engineer,'assign',{roles:['R02'],phase:'post'});engineer.rev++
  assert.equal((await customer(engineer)).orders[0].management,0)
  await op(equipment,engineer,'revoke',{},403)
  await op(buyer,finance,'special',{phase:'pre',items:['S01.1.0','S03.1.0','S03.1.3'],until:future,reference:'Q1 report'});finance.rev++
  assert.ok((await customer(finance)).orders[0].access.rights.includes(20))
  assert.doesNotMatch(JSON.stringify(await team(admin)),/Q1 report|S01\.1/)
  await op(admin,finance,'suspend',{revision:0},409)
  await op(admin,finance,'suspend');finance.rev++
  assert.deepEqual((await customer(finance)).orders,[])
  await op(admin,finance,'resume');finance.rev++
  assert.equal((await customer(finance)).orders[0].access.special.length,3)
  await B.grant(finance.customer)
  await op(admin,finance,'revoke');finance.rev++
  assert.deepEqual((await customer(finance)).orders.map(x=>x.id),[B.scope])
  await op(admin,finance,'invite',{phase:'pre',roles:['R04']});finance.rev++
  await op(finance,finance,'accept');finance.rev++
  assert.deepEqual((await customer(finance)).orders.find(o=>o.id===A.scope).access.special,[])
  await db.query("UPDATE pv_portal_readers SET expires=now()-interval '1 second' WHERE id=$1",[finance.id])
  assert.deepEqual((await customer(finance)).orders.map(x=>x.id),[B.scope])
  await A.revoke('readers',admin.id)
  await team(admin,403)
  await op(admin,engineer,'revoke',{},403)
  assert.ok((await team(buyer)).history.some(h=>h.operation==='revoke'))
  for(const query of ['DELETE FROM pv_role_event','UPDATE pv_role_event SET revision=99','DELETE FROM pv_role_scope','UPDATE pv_role_identity SET email=null','INSERT INTO pv_role_org DEFAULT VALUES'])await assert.rejects(app.query(query))
})
test('Group assignment targets verified sites only, detects stale membership and leaves the other enterprise active',async t=>{
  const f=await fixtures()
  t.after(()=>f.db.close())
  const {A,B,C,buyer,reader}=f
  const person=await reader(A)
  await B.grant(person.customer)
  const enroll=async user=>C.control('reader',{customer:user.customer,owner:buyer.customer,email:user.customer+'@test.example',org:A.org,
    verified:true,expires:new Date(Date.now()+3600000).toISOString()})
  await enroll(buyer)
  const id=await enroll(person)
  const change=async(user,scope,reader,operation,revision,params={},status=200)=>{
    const res=await f.http({action:'portal-member',current:'pre',scope,reader,operation,revision,...params},user.cookie)
    assert.equal(res.statusCode,status,operation+' '+res.data.error)
  }
  const row=async()=> (await f.http({action:'portal-team',scope:A.scope},buyer.cookie)).data.members.find(m=>m.reader===person.id)
  const access=async()=> (await f.http({action:'portal-customer'},person.cookie)).data.orders
  await change(buyer,C.scope,id,'invite',0,{roles:['R07'],phase:'pre'})
  await change(person,C.scope,id,'accept',1)
  const sites=(await row()).adminSites
  assert.equal(sites.length,2)
  await change(buyer,A.scope,person.id,'admin',1,{enabled:true,sites:sites.slice(1)},409)
  assert.ok((await access()).every(o=>!o.management))
  await change(buyer,A.scope,person.id,'admin',1,{enabled:true,sites})
  assert.deepEqual((await access()).filter(o=>o.management).map(o=>o.id).sort(),[A.scope,C.scope].sort())
  await change(buyer,A.scope,person.id,'admin',2,{enabled:false,sites:(await row()).adminSites})
  await change(buyer,A.scope,person.id,'deactivate',3,{sites:(await row()).deactivateSites})
  assert.deepEqual((await access()).map(o=>o.id),[B.scope])
})
test('no directory trust from a role field, a display name, or an unverified contact',async t=>{
  const f=await fixtures()
  t.after(()=>f.db.close())
  const candidate=await f.reader()
  const params={owner:f.buyer.customer,org:f.A.org,email:'test@contact.example',customer:candidate.customer,expires:future}
  await assert.rejects(f.A.control('reader',params))
  await assert.rejects(f.A.control('reader',{...params,verified:true,owner:candidate.customer}))
  await assert.rejects(f.A.control('reader',{...params,verified:true,email:f.buyer.customer+'@test.example'}))
  const reply=await f.http({action:'portal-customer',customer:f.buyer.customer,roles:['OWN'],admin:true},candidate.cookie)
  assert.deepEqual(reply.data.orders,[])
})
