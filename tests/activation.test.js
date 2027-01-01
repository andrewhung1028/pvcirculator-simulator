import test from 'node:test'
import assert from 'node:assert/strict'
import {fixtures} from './portal-fixtures.js'

test('Approved equipment setup · binding, cancellation, replacement, role limits and revocation',async t=>{
  const f=await fixtures()
  t.after(()=>f.db.close())
  const {A,pm,qa,db}=f
  const approval={firstOwner:false,verified:true,org:A.org,issuer:pm.id,email:'member@a.example',ms03:'verified setup',expires:new Date(Date.now()+3600000).toISOString()}
  const prepare=values=>A.control('prepare-activation',{...approval,...values})
  await assert.rejects(prepare({verified:false}))
  await assert.rejects(prepare({issuer:qa.id}))
  await assert.rejects(prepare({firstOwner:true}))
  await assert.rejects(prepare({org:f.B.org}))
  const call=async(body,status=200,who=pm)=>{
    const r=await f.http(body,who.cookie)
    assert.equal(r.statusCode,status,body.action+' '+(r.data.error||''))
    return r.data
  }
  const {id,verificationCode}=await prepare()
  const view={action:'portal-overview',scope:A.scope}
  assert.deepEqual((await call(view,200,qa)).activation,[])
  const issue={action:'portal-issue',scope:A.scope,contact:id}
  await call(issue,409,qa)
  await call({...issue,scope:f.B.scope},401)
  const initial=await call(issue)
  assert.equal(initial.account,'pvc-22-TW-001@pvcirculator.com')
  const preview={action:'account-activation',equipment:initial.account,password:initial.password}
  assert.deepEqual(await call(preview),{firstOwner:false})
  await call({...preview,equipment:'pvc-22-TW-002@pvcirculator.com'},401)
  const request={...preview,action:'account-options',register:true,code:verificationCode,asAdmin:false}
  await call({...request,code:'x'.repeat(24)},401)
  await call({...request,asAdmin:true},401)
  const {options}=await call({...request,email:'wrong@example.com',roles:['R01']})
  assert.equal(options.user.name,approval.email)
  const [info]=(await call(view)).activation
  for(const value of [initial.password,verificationCode])assert(!JSON.stringify(info).includes(value))
  await call(issue,409)
  const second=await call({...issue,previous:info.issue})
  await call(request,401)
  const stale=async()=>{
    const {rows}=await db.query('SELECT challenge_hash FROM pv_setup_attempt')
    assert.ok(rows.length)
    for(const row of rows){
      const {rows:[result]}=await f.app.query("SELECT pv_finish_setup($1,'stale',decode('00','hex'),0) AS id",[row.challenge_hash])
      assert.equal(result.id,null)
    }
  }
  await stale()
  await call({...request,password:second.password})
  await A.control('cancel-activation',{target:id})
  await call({...request,password:second.password},401)
  await stale()
  const next=await prepare()
  const last=await call({...issue,contact:next.id})
  await db.query("UPDATE pv_setup_issue SET issued=now()-interval '25 hours' WHERE contact=$1",[next.id])
  await call({...preview,password:last.password},401)
  await db.query('UPDATE pv_setup_issue SET issued=now() WHERE contact=$1',[next.id])
  await call({...preview,password:last.password})
  await A.revoke('staff',pm.id)
  await call({...preview,password:last.password},401)
  assert.equal((await db.query('SELECT count(*)::int AS n FROM pv_ces_customers')).rows[0].n,2)
})
