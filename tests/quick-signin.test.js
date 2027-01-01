import test from 'node:test'
import assert from 'node:assert/strict'
import {fixtures,origin} from './portal-fixtures.js'
import {remembered,remember} from '../server/quick-signin.js'

test('Quick Sign-in remains a browser preference and expires after 30 days even when retained',async t=>{
  const f=await fixtures()
  t.after(()=>f.db.close())
  const ctx={origin,env:f.env}
  const value=await remember(f.db,ctx,'customer',f.buyer.customer)
  const cookie=value.split(';')[0]
  const hint=await remembered({...ctx,cookie})
  assert.equal(hint.exp-hint.iat,30*86400)
  assert.equal(hint.kind,'customer')
  assert(!cookie.includes(f.buyer.customer))
  const r=await f.http({action:'account'},cookie)
  assert.deepEqual(Object.keys(r.data.device).sort(),['kind','label','until'])
  assert.equal(r.data.customer,null)
  assert.equal(r.headers['Set-Cookie'],undefined)
  assert.equal((await f.http({action:'portal-customer'},cookie)).statusCode,401)
  assert.equal((await f.http({action:'portal-login',quick:true},cookie)).statusCode,401)
  assert.equal((await f.http({action:'portal-remember',kind:'customer'},cookie)).statusCode,401)
  const opt=await f.http({action:'account-options',quick:true},cookie)
  assert.equal(opt.data.options.allowCredentials.length,1)
  assert.equal(opt.data.options.userVerification,'required')
  t.mock.timers.enable({apis:['Date'],now:hint.exp*1000-1000})
  assert.equal((await remembered({...ctx,cookie})).kind,'customer')
  t.mock.timers.tick(1001)
  assert.equal(await remembered({...ctx,cookie}),null)
  assert.equal((await f.http({action:'account-options',quick:true},cookie)).statusCode,401)
})

test('Existing sessions can opt in. Switching clears both cookies, both server sessions and pending requests for this browser',async t=>{
  const f=await fixtures()
  t.after(()=>f.db.close())
  const both=f.buyer.cookie+'; '+f.pm.cookie
  const saved=await f.http({action:'portal-remember',kind:'staff'},both)
  assert.equal(saved.statusCode,200)
  const device=saved.headers['Set-Cookie'][0].split(';')[0]
  assert.equal((await f.http({action:'account'},device)).data.device.kind,'staff')
  assert.equal((await f.http({action:'account-options',quick:true},device)).statusCode,401)
  const forgotten=await f.http({action:'account-forget'},both+'; '+device)
  assert.match(forgotten.headers['Set-Cookie'][0],/device=; Max-Age=0/)
  const pending=await f.http({action:'account-options'},both)
  const cookie=both+'; '+pending.headers['Set-Cookie'][0].split(';')[0]+'; '+device
  const r=await f.http({action:'account-logout',switchAccount:true},cookie)
  assert.equal(r.statusCode,200)
  assert.equal(r.headers['Set-Cookie'].filter(x=>x.includes('Max-Age=0')).length,5)
  assert.equal((await f.http({action:'portal-orders'},f.pm.cookie)).statusCode,401)
  assert.equal((await f.http({action:'portal-customer'},f.buyer.cookie)).statusCode,401)
  assert.equal((await f.http({action:'portal-customer'},f.outsider.cookie)).statusCode,200)
  assert.equal((await f.db.query('SELECT 1 FROM pv_ces_sessions WHERE challenge IS NOT NULL')).rows.length,0)
})
