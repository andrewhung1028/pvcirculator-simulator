import {before,after,test} from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID,generateKeyPairSync,sign} from 'node:crypto'
import {fixtures,origin,hash} from './portal-fixtures.js'
import {trigger,percent,renderValue} from '../server/portal-policy.js'
import {handle} from '../server/http.js'

let f,A,B,C,D,pm,qa,manager,buyer,outsider
before(async()=>{
  f=await fixtures()
  ;({A,B,C,D,pm,qa,manager,buyer,outsider}=f)
})
after(()=>f.db.close())
async function call(who,body,status=200){
  const r=await f.http(body,who?.cookie||'',{'x-vercel-forwarded-for':'192.0.2.'+(f.count=(f.count||0)+1)})
  assert.equal(r.headers['Cache-Control'],'private, no-store')
  assert.equal(r.statusCode,status,body.action+' '+(body.operation||'')+' '+JSON.stringify(r.data.error))
  return r.data
}
const view=(who=pm,scope=A.scope,status)=>call(who,{action:'portal-overview',scope},status)
const publicView=async(who=buyer)=>(await call(who,{action:'portal-customer'})).orders
const latest=async kind=>(await publicView())[0].updates.find(u=>u.kind===kind)?.display
const revs={}
async function action(who,kind,operation,fields={},status=200){
  const r=await call(who,{action:'portal-change',scope:A.scope,kind,operation,revision:revs[kind]||0,
    evidence:'Private internal record',...fields},status)
  if(status===200)revs[kind]=r.revision
  return r
}
const record=(kind,value)=>action(pm,kind,'record',{value})
const submit=(kind,fields,status)=>action(pm,kind,'submit',fields,status)
const verify=kind=>action(qa,kind,'verify')
const publish=kind=>action(pm,kind,'publish')
const pub2=async k=>{await submit(k);await verify(k);await publish(k)}

test('Worksheet 63 · all 24 hybrid triggers, exact percentage points and weekly clock',()=>{
  const base='2027-04-08T00:00:00Z'
  const check=(k,prev,next,days,reason,extra={})=>{
    const x={n:percent(next),...extra}
    assert.equal(trigger(k,x,prev?{n:percent(prev),at:days===null?null:base}:null,new Date(Date.parse(base)+days*86400000)),reason)
  }
  check('CS01','32.04','33.51',3,'accumulating')
  check('CS01','32.04','34.04',3,'threshold reached')
  check('CS02','34.40','38.60',3,'accumulating')
  check('CS02','34.40','39.40',2,'threshold reached')
  check('CS02','34.40','38.60',7,'weekly review')
  check('CS01','32.04','32.04',7,'unchanged')
  check('CS01','32.04','34.25',7,'threshold reached')
  check('CS02','99.70','100',1,'100% complete')
  check('CS01','100','100',10,'unchanged')
  check('CS01','33.51','32.51',1,'progress decrease')
  check('CS02','34','40',2,'progress decrease',{rollback:true})
  assert.equal(trigger('CS03',{event:'ST05.02'},{event:'ST03.01'}),'milestone effective')
  const date=(late,binding=false,major=false,committed=false)=>trigger('CS04',{date:'2027-07-07',late,binding,major,committed},{date:late?'2027-06-30':'2027-07-07',committed:false})
  assert.equal(date(6),'delivery revision')
  assert.equal(date(7),'major delay')
  assert.equal(date(1,true),'major delay')
  assert.equal(date(1,false,true),'major delay')
  assert.equal(date(0,false,false,true),'delivery revision')
  check('CS05','75','87.50',1,'new readiness gate')
  check('CS05','87.50','100',1,'100% complete')
  assert.equal(trigger('CS06',null),'awaiting source')
  assert.equal(trigger('CS06',{source:'confirmed'}),'delivery confirmed')
  check('CS01',null,'8',1,'initial review')
  check('CS02','34','35',null,'missing readback')
  assert.equal(date(-2),'delivery revision')
  assert.equal(renderValue('CS02',{n:percent('99.999999')}),'99.99%')
  for(const bad of ['100.000001','1e2','NaN','-10',100])assert.throws(()=>percent(bad))
})
test('No shared sales key, spoofed account, employee role or foreign scope grants access',async()=>{
  const body={action:'portal-overview',scope:A.scope,role:'M04',principal:pm.principal,rights:['approve']}
  const r=await f.http(body,'',{authorization:'Bearer '+f.env.CES_SALES_KEY})
  assert.equal(r.statusCode,401)
  await call(buyer,body,401)
  await call(pm,{action:'portal-customer',customer:buyer.customer},401)
  await call(null,{action:'portal-customer',customer:buyer.customer},401)
  for(const s of [B,C,D]){
    await view(pm,s.scope,401)
    await action(pm,'CS01','record',{scope:s.scope,value:'50'},401)
  }
  assert.deepEqual(await publicView(await f.reader()),[])
  await assert.rejects(f.app.query('UPDATE pv_portal_staff SET revoked=false'))
  await assert.rejects(f.app.query('DELETE FROM pv_portal_log'))
  await assert.rejects(f.app.query('INSERT INTO pv_portal_readers DEFAULT VALUES'))
  await assert.rejects(A.control('reader',{organization:B.organization,customer:buyer.customer,expires:'2099-02-01T00:00:00Z'}))
  await assert.rejects(handle(f.app,body,{origin,cookie:pm.cookie,env:{...f.env,PVC_ENTRA_TENANT_ID:randomUUID()}}),{status:401})
})
test('SO-2027-001 · separate review, latest-only merge, weekly lock, subsequent draft and customer allowlist',async()=>{
  const k='CS02'
  await record(k,'34.40')
  await submit(k)
  await action(pm,k,'verify',{},403)
  await action(pm,k,'publish',{},403)
  await verify(k)
  assert.equal(await latest(k),undefined)
  await publish(k)
  for(const x of ['35.45','36.50','38.60'])await record(k,x)
  const card=(await view()).cards[1]
  assert.equal(card.draft.count,3)
  assert.equal(card.draft.display,'38.60%')
  assert.equal(card.delta,4.2)
  assert.equal(card.reason,'accumulating')
  await submit(k,{},403)
  assert.equal(await latest(k),'34.40%')
  // Move the isolated test clock back by one week.
  await f.db.query(`UPDATE pv_portal_log SET state=jsonb_set(state,'{visible,at}',to_jsonb(now()-interval '7 days'))
    WHERE kind='CS02' AND scope=$1 AND revision=$2`,[A.scope,revs[k]])
  assert.equal((await view()).cards[1].reason,'weekly review')
  await submit(k)
  await record(k,'39.40')
  const frozen=(await view()).cards[1]
  assert.equal(frozen.pending.display,'38.60%')
  assert.equal(frozen.draft.display,'39.40%')
  await verify(k);await publish(k)
  assert.equal(await latest(k),'38.60%')
  assert.equal((await view()).cards[1].reason,'accumulating')
  const [order]=await publicView()
  assert.deepEqual(Object.keys(order.updates[0]).sort(),['display','kind','published','revision'])
  assert.doesNotMatch(JSON.stringify(order),/Private|authors|draft|actor|grants|verifier|MS07/)
  assert.deepEqual((await publicView(outsider))[0].updates,[])
  for(const scope of [C,D]){
    const user=await f.reader(scope)
    const data=await call(user,{action:'portal-customer',scope:A.scope,account:buyer.customer})
    assert.equal(data.orders.length,1)
    assert.equal(data.orders[0].id,scope.scope)
    assert.deepEqual(data.orders[0].updates,[])
  }
})
test('Early threshold, stale versions, rollback recovery and completion do not skip review',async()=>{
  const k='CS02'
  await record(k,'43.60')
  assert.equal((await view()).cards[1].reason,'threshold reached')
  await submit(k)
  await action(pm,k,'submit',{revision:revs[k]-1},409)
  await verify(k);await publish(k)
  await record(k,'42');await record(k,'45')
  assert.equal((await view()).cards[1].reason,'progress decrease')
  await submit(k,{},400)
  await submit(k,{cause:'Rework',actionPlan:'Repeat inspection'})
  await verify(k);await publish(k)
  await record(k,'100');await submit(k)
  assert.equal(await latest(k),'45.00%')
  await verify(k);await publish(k)
  assert.equal(await latest(k),'100.00%')
  await action(pm,k,'record',{value:'100'},400)
})
test('Seven days late and one-day binding delay · PUB3, MS07, distinct staff identities and scope checks',async()=>{
  const k='CS04'
  const date=(date,committed=false,source,status)=>action(pm,k,'record',{date,committed,source,major:false},status)
  await date('2027-07-07')
  assert.equal((await view()).cards[3].reason,'major delay')
  await submit(k,{},400)
  await submit(k,{cause:'Supply',actionPlan:'Expedite'})
  await verify(k)
  await action(qa,k,'approve',{},403);await action(pm,k,'approve',{},403)
  await action(manager,k,'approve');await publish(k)
  assert.equal(await latest(k),'Estimated · 2027-07-07')
  const fact={date:'2027-07-07',committed:true,authorized:true}
  await date(fact.date,true,await B.source('MS07',fact),403)
  await date(fact.date,true,await A.source('MS07',fact))
  await submit(k);await verify(k)
  await action(await f.employee(A,['approve'],['M02']),k,'approve',{},403)
  await action(manager,k,'approve');await publish(k)
  const revised={...fact,date:'2027-07-08'}
  await date(revised.date,true,await A.source('MS07',revised))
  assert.equal((await view()).cards[3].reason,'major delay')
  assert.equal(await latest(k),'Committed · 2027-07-07')
})
test('Source-only milestones, readiness gates, signed delivery and evidence revocation',async()=>{
  await action(pm,'CS03','record',{event:'ST01.06'},403)
  const milestone=await A.source('CS03',{event:'ST03.01',effective:true})
  await action(pm,'CS03','record',{source:milestone});await submit('CS03');await publish('CS03')
  assert.equal(await latest('CS03'),'Manufacturing scheduled')
  await A.revoke('sources',milestone)
  assert.equal(await latest('CS03'),undefined)
  const gate=await A.source('CS05',{gates:['G01']})
  await action(pm,'CS05','record',{source:gate});await pub2('CS05')
  assert.equal(await latest('CS05'),'12.50%')
  await assert.rejects(A.source('CS05',{gates:['G01','G08']}))
  await assert.rejects(A.source('CS06',{switched:true}))
  const delivery=await A.source('CS06',{sat:'SAT',ms04:'MS04',s035:'S03.5',p21:'P21',g08:'G08',switched:true})
  await action(pm,'CS06','record',{source:delivery});await submit('CS06');await verify('CS06')
  await action(manager,'CS06','approve');await publish('CS06')
  assert.equal(await latest('CS06'),'Delivery accepted')
  assert.equal(await latest('CS05'),'12.50%')
})
test('Server rejects simultaneous edits, denied publish, failed readback and stale retry without exposing a partial version',async()=>{
  const scope=C.scope, kind='CS01',internal=await f.employee(C,['report','publish'],['M04']),inspector=await f.employee(C,['verify'],['M07'])
  const change=(who,op,revision,extra={})=>f.http({action:'portal-change',scope,kind,operation:op,revision,evidence:'Verified source',...extra},who.cookie)
  const requests=await Promise.all(['10','20'].map(value=>change(internal,'record',0,{value})))
  assert.deepEqual(requests.map(r=>r.statusCode).sort(),[200,409])
  const display=(await view(internal,scope)).cards[0].draft.display
  assert.equal((await change(internal,'submit',1)).statusCode,200)
  assert.equal((await change(inspector,'verify',2)).statusCode,200)
  const members=(await f.db.query('SELECT id FROM pv_portal_readers WHERE scope=$1',[scope])).rows
  for(const {id} of members)await C.revoke('readers',id)
  assert.equal((await change(internal,'publish',3)).statusCode,403)
  const member=await f.reader(C)
  await f.db.exec(`CREATE FUNCTION simulate_failure() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN NEW.display='readback mismatch'; RETURN NEW; END $$;
    CREATE TRIGGER simulate_failure BEFORE INSERT ON pv_portal_public FOR EACH ROW EXECUTE FUNCTION simulate_failure()`)
  try{
    assert.equal((await change(internal,'publish',3)).statusCode,503)
    assert.deepEqual((await publicView(member))[0].updates,[])
    assert.equal((await view(internal,scope)).cards[0].revision,3)
  }finally{await f.db.exec('DROP TRIGGER simulate_failure ON pv_portal_public; DROP FUNCTION simulate_failure()')}
  assert.equal((await change(internal,'publish',3)).statusCode,200)
  assert.equal((await change(internal,'publish',3)).statusCode,409)
  assert.equal((await publicView(member))[0].updates[0].display,display)
  assert.equal((await publicView(member))[0].updates[0].revision,1)
  await f.db.query("UPDATE pv_portal_readers SET expires=now()-interval '1 second' WHERE id=$1",[member.id])
  assert.deepEqual(await publicView(member),[])
  await f.db.query("UPDATE pv_portal_staff SET expires=now()-interval '1 second' WHERE id=$1",[internal.id])
  await view(internal,scope,401)
})
test('Revoke reviewer before release, withdraw without fallback, existing sessions lose access immediately',async()=>{
  const k='CS01'
  await record(k,'32.04');await pub2(k)
  await record(k,'34.25');await submit(k);await verify(k)
  await A.revoke('staff',qa.id)
  await view(qa,A.scope,401)
  await action(pm,k,'publish',{},403)
  assert.equal(await latest(k),'32.04%')
  await action(pm,k,'withdraw')
  assert.equal(await latest(k),undefined)
  await action(pm,'CS02','withdraw')
  assert.equal(await latest('CS02'),undefined)
  await A.revoke('readers',buyer.id)
  assert.deepEqual(await publicView(),[])
  const another=await f.reader(A)
  await A.control('disable',{})
  assert.deepEqual(await publicView(another),[])
  await view(pm,A.scope,401)
})
test('OIDC signed flow · authorization code with PKCE, callback replay, wrong tenant, invalid signature and logout',async t=>{
  const {publicKey,privateKey}=generateKeyPairSync('rsa',{modulusLength:2048})
  const tenant=f.env.PVC_ENTRA_TENANT_ID,client=f.env.PVC_ENTRA_CLIENT_ID
  const issuer='https://login.microsoftonline.com/'+tenant+'/v2.0'
  const staff=await f.employee(B,['verify'],['M07'])
  const now=Math.floor(Date.now()/1000)
  const encode=x=>Buffer.from(JSON.stringify(x)).toString('base64url')
  let claims,invalid=false,challenge
  t.mock.method(globalThis,'fetch',async(url,init)=>{
    if(String(url).endsWith('openid-configuration'))return Response.json({issuer,authorization_endpoint:issuer+'/authorize',
      token_endpoint:issuer+'/token',jwks_uri:issuer+'/keys',id_token_signing_alg_values_supported:['RS256']})
    if(String(url).endsWith('/keys'))return Response.json({keys:[{...publicKey.export({format:'jwk'}),kid:'isolated',alg:'RS256',use:'sig'}]})
    assert.equal(String(url),issuer+'/token')
    const body=new URLSearchParams(init.body)
    assert.equal(body.get('redirect_uri'),origin+'/portal.html')
    assert.equal(Buffer.from(hash(body.get('code_verifier')),'hex').toString('base64url'),challenge)
    const payload=encode({alg:'RS256',kid:'isolated'})+'.'+encode(claims)
    const signature=sign('sha256',Buffer.from(payload+(invalid?'bad':'')),privateKey).toString('base64url')
    return Response.json({id_token:payload+'.'+signature,token_type:'Bearer',access_token:'test-only',expires_in:1800})
  })
  async function login(overrides={},bad=false){
    const start=await f.http({action:'portal-login'})
    assert.equal(start.statusCode,200)
    const url=new URL(start.data.url)
    const nonce=url.searchParams.get('nonce'), state=url.searchParams.get('state')
    challenge=url.searchParams.get('code_challenge')
    assert.equal(url.searchParams.get('response_type'),'code')
    assert.equal(url.searchParams.get('code_challenge_method'),'S256')
    claims={iss:issuer,sub:'staff',aud:client,oid:staff.principal,tid:tenant,nonce,iat:now,exp:now+3600,...overrides}
    invalid=bad
    const cookie=start.headers['Set-Cookie'][0].split(';')[0]
    const body={action:'portal-return',state,code:'test-only'}
    const result=await f.http(body,cookie)
    assert.equal((await f.http(body,cookie)).statusCode,401)
    return result
  }
  for(const claim of [{tid:randomUUID()},{nonce:'wrong'},{aud:randomUUID()},{exp:now-500}]){
    assert.equal((await login(claim)).statusCode,401)
  }
  assert.equal((await login({},true)).statusCode,401)
  const oid=randomUUID(),email='platform@example.test'
  const platform={tenant,client,principal:oid,role:'M01',email,verified:true}
  const noAccess=await login({oid})
  assert.equal(noAccess.statusCode,403)
  assert.equal(noAccess.data.error,'staff_access_required')
  for(const change of [{role:'MS08'},{rights:['MS03']},{scope:B.scope},{verified:false}]){
    await assert.rejects(f.act('grant-platform',{...platform,...change}))
  }
  for(const change of [{tenant:randomUUID()},{client:randomUUID()}]){
    await f.act('grant-platform',{...platform,...change})
    assert.equal((await login({oid})).statusCode,403)
  }
  const target=await f.act('grant-platform',platform)
  await assert.rejects(f.act('grant-platform',platform))
  assert.equal((await login({oid:randomUUID(),preferred_username:email})).statusCode,403)
  const accepted=await login({oid})
  assert.equal(accepted.statusCode,200)
  const admin={cookie:accepted.headers['Set-Cookie'][0].split(';')[0]}
  const home={action:'portal-orders'}
  assert.deepEqual(await call(admin,home),{orders:[],platform:{role:'M01',email}})
  await call(admin,{action:'portal-grant-platform',...platform},400)
  await view(admin,B.scope,401)
  await call(admin,{action:'portal-change',scope:B.scope,kind:'CS01',revision:0,operation:'record'},401)
  await call(admin,{action:'portal-issue',scope:B.scope,contact:randomUUID()},401)
  await call(admin,{action:'portal-team',scope:B.scope},401)
  await call(admin,{action:'portal-customer'},401)
  await call(buyer,home,401)
  await f.act('revoke-platform',{...platform,target})
  await call(admin,home,401)
  assert.equal((await login({oid})).statusCode,403)
  await f.act('grant-platform',platform)
  await call(admin,home,401)
  const result=await login()
  assert.equal(result.statusCode,200)
  const who={cookie:result.headers['Set-Cookie'][0].split(';')[0]}
  assert.equal((await view(who,B.scope)).order.organization,B.organization)
  await call(who,{action:'portal-signout'})
  await view(who,B.scope,401)
})
