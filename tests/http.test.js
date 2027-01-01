import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { randomBytes } from 'node:crypto'
import { Readable } from 'node:stream'
import { PGlite } from '@electric-sql/pglite'
import { createHandler, databaseOptions } from '../api/ces.js'
import { handle } from '../server/http.js'

const db = new PGlite()
const key = randomBytes(32).toString('base64url')
const production = { VERCEL: '1', VERCEL_ENV: 'production', VERCEL_GIT_COMMIT_REF: 'main', CES_SALES_KEY: key }
const sales = { authorization: 'Bearer ' + key }
const staff = { staff: 'sales', sandbox: true }
const update = { action: 'update', step: 1, date: '2026-01-01', text: 'Demo update', media: '' }
const info = { action: 'info' }

before(async () => {
  const schema = await readFile(new URL('../server/schema.sql', import.meta.url), 'utf8')
  await db.exec(schema)
  await db.exec(await readFile(new URL('../server/panels.sql',import.meta.url),'utf8'))
})
after(() => db.close())

function make(env = production, connect = () => db) {
  const handler = createHandler(env, connect)
  return async (body, headers = {}, req = {}) => {
    const request = Object.assign(Readable.from(req.chunks || []), {
      url: '/api/ces', method: 'POST', body, ...req,
      headers: {
        host: 'www.pvcirculator.com', origin: 'https://www.pvcirculator.com',
        'content-type': 'application/json', 'sec-fetch-site': 'same-origin', ...headers
      }
    })
    const response = {
      headers: {},
      setHeader(k, v) { this.headers[k] = v },
      end(text) { this.data = JSON.parse(text) }
    }
    await handler(request, response)
    assert.equal(response.headers['Cache-Control'], 'private, no-store')
    return response
  }
}

test('production identity, same-origin host and JSON POST checks happen before db access', async () => {
  let attempts = 0
  const connect = () => { attempts++; return db }
  for (const settings of [{ VERCEL: '' }, { VERCEL_ENV: 'preview' }, { VERCEL_GIT_COMMIT_REF: 'feature' }]) {
    const result = await make({ ...production, ...settings }, connect)(info)
    assert.equal(result.statusCode, 503)
  }
  const request = make(production, connect)
  for (const headers of [
    { host: 'pvcirculator.pvcirconomy.com' }, { host: 'pvcirculator.com' },
    { origin: 'http://www.pvcirculator.com' }, { origin: undefined }, { 'sec-fetch-site': 'cross-site' }
  ]) assert.equal((await request(info, headers)).statusCode, 403)
  assert.equal((await request(info, {}, { method: 'GET' })).statusCode, 405)
  assert.equal((await request(info, {}, { url: '/api/ces?test' })).statusCode, 403)
  assert.equal((await request(info, { 'content-type': 'text/plain' })).statusCode, 415)
  assert.equal((await request(info, { 'content-length': '32769' })).statusCode, 413)
  assert.equal((await request('not_json')).statusCode, 400)
  assert.equal((await request('null')).statusCode, 400)
  assert.equal((await request({ ...info, text: '風'.repeat(12000) })).statusCode, 413)
  assert.equal((await request(undefined, {}, { chunks: ['x'.repeat(32768), 'y'] })).statusCode, 413)
  assert.equal(attempts, 0)
})

test('the stable Vercel alias permits only same-origin production calls',async()=>{
  const request=make()
  const host='pvcirculator-simulator.vercel.app'
  assert.equal((await request(info,{host})).statusCode,403)
  assert.equal((await request(info,{host,origin:'https://'+host})).statusCode,200)
})

test('db identity is constrained and configuration failures are sanitized', async () => {
  const settings = {
    PG_HOST: '192.0.2.1', PG_PORT: '5433', PG_USER: 'web_app', PG_DATABASE: 'website_db',
    PG_PASSWORD: key, PG_CLIENT_CERT: 'invalid_certificate', PG_CLIENT_KEY: key, PG_CA_CERT: 'invalid'
  }
  for (const overrides of [{}, { PG_HOST: '/tmp' }, { PG_PORT: '5432' }, { PG_USER: 'admin' }, { PG_DATABASE: 'other' }]) {
    assert.throws(() => databaseOptions({ ...settings, ...overrides }), { message: 'unavailable' })
  }
  const bad = await make(production, () => { throw Error('credentials ' + key) })(info)
  assert.equal(bad.statusCode, 503)
  assert.deepEqual(bad.data, { error: 'unavailable' })
})

test('only an explicitly configured, strong bearer authorizes sales', async () => {
  const request = make()
  assert.equal((await request(undefined, {}, { chunks: ['{"act', 'ion":"info"}'] })).data.staff, false)
  assert.equal((await request(JSON.stringify(info), sales)).data.staff, true)
  assert.equal((await request(Buffer.from(JSON.stringify(info)), sales)).data.sandbox, false)
  assert.equal((await request({ action: 'dashboard', staff: true, key })).statusCode, 403)
  assert.equal((await request({ action: 'dashboard' }, sales)).statusCode, 200)
  assert.equal((await request(update, { authorization: 'Bearer ' + randomBytes(32).toString('base64url') })).statusCode, 403)
  for (const weak of [undefined, '', 'short', 'a'.repeat(43)]) {
    const api = make({ ...production, CES_SALES_KEY: weak })
    assert.equal((await api(update, { authorization: 'Bearer ' + weak })).statusCode, 403)
  }
  const lead = await request({ action: 'lead', email: 'test@example.org', company: 'Sample' })
  assert.equal(lead.data.tier, 'lead')
  assert.equal((await request({ action: 'dashboard' }, sales)).data.leads.length, 1)
})

test('progress updates are validated, persisted and listed in reverse date order', async () => {
  await assert.rejects(handle(db, { ...update, staff: 'fake' }), { status: 403 })
  for (const field of [
    { step: 4 }, { step: true }, { date: '2026-02-29' }, { date: '2026-01-32' }, { date: '2028-01-01' },
    { text: ' ' }, { text: 'x'.repeat(501) }, { media: 'https://example.org/videos/test.mp4' },
    { media: 'https://www.pvcirconomy.com/images/../test.jpg' }, { media: 'javascript:test' }
  ]) await assert.rejects(handle(db, { ...update, ...field }, staff), { status: 400 })
  assert.deepEqual((await handle(db, info)).updates, [])
  const next = { ...update, step: 2, date: '2026-01-02', media: 'https://www.pvcirconomy.com/videos/test.mp4' }
  const request = make()
  assert.equal((await request(next, sales)).statusCode, 200)
  assert.equal((await handle(db, update, staff)).updates.length, 2)
  const expected = [next, update].map(({ step, text, date, media }) => ({ step, text, date, media }))
  assert.deepEqual((await request(info)).data, { ok: true, staff: false, sandbox: false, updates: expected })
  assert.deepEqual(await handle(db, info, staff), { ok: true, staff: true, sandbox: true, updates: expected })
})

test('catalog forwards only a search term and sends only public panel labels', async t => {
  const search = { action: 'catalog', q: ' AB&CD ', token: key }
  const network = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(String(url), 'https://www.pvcirconomy.com/api/panel-models/?q=AB%26CD')
    assert.equal(options.redirect, 'error')
    assert.deepEqual(options.headers, { Accept: 'application/json' })
    return Response.json({ models: [{ manufacturer: 'Example', model: 'A', rated_watts: 340, private: key }] })
  })
  await assert.rejects(handle(db, { ...search, q: 'A' }), { status: 400 })
  assert.equal(network.mock.callCount(), 0)
  assert.deepEqual(await handle(db, search), { ok: true, models: ['Example · A · 340 W'] })
  network.mock.mockImplementation(async () => new Response('', { status: 429 }))
  await assert.rejects(handle(db, search), { status: 429 })
  network.mock.mockImplementation(async () => Response.json({ models: [null] }))
  await assert.rejects(handle(db, search), { status: 502 })
  network.mock.mockImplementation(async () => { throw Error('secret ' + key) })
  await assert.rejects(handle(db, search), { status: 502, message: 'catalog_unavailable' })
})

test('rate limiting isolates requests by ingress address and separates tour traffic', async () => {
  const request = make()
  const headers = { 'x-vercel-forwarded-for': '192.0.2.1' }
  for (let i = 0; i < 120; i++) assert.equal((await request({ action: 'invalid' }, headers)).statusCode, 400)
  const response = await request(info, { ...headers, 'x-forwarded-for': '192.0.2.30' })
  assert.equal(response.statusCode, 429)
  assert.equal(response.headers['Retry-After'], '60')
  assert.equal((await request({ action: 'join', code: 'INVALID' }, headers)).statusCode, 404)
  assert.equal((await request({ action: 'invalid' }, { 'x-vercel-forwarded-for': '192.0.2.2' })).statusCode, 400)
})

test('panel recipe returns only display fields, with a verified weight before an estimate',async()=>{
  const row={manufacturer:'Example Co',model:'PV 101',rated_watts:300,length_mm:1500,width_mm:1000,
    verified_weight_kg:20.4,estimated_weight_kg:19.3,construction:'unknown',dimension_category:'CEC',internal:key}
  for(const [id,verified_weight_kg] of [['a',20.4],['b',null]]){
    await db.query('INSERT INTO pv_ces_panel_models (id,spec) VALUES ($1,$2)',[id,JSON.stringify({...row,id,verified_weight_kg})])
  }
  const {models}=await handle(db,{action:'panels',q:'example 101'})
  assert.deepEqual(models.map(m=>[m.id,m.kg,m.verified]),[['a',20.4,true],['b',19.3,false]])
  assert.ok(!JSON.stringify(models).includes(key))
  assert.deepEqual((await handle(db,{action:'panels',q:'%'})).models,[])
  await assert.rejects(handle(db,{action:'panels',q:{}}),{status:400})
})

test('customer sessions are origin bound and independent of sales and visitor grants',async()=>{
  const call=make()
  assert.equal((await call({action:'account-options',register:true})).statusCode,401)
  const start=await call({action:'account-options',register:false})
  assert.equal(start.statusCode,200)
  assert.equal(start.data.options.rpId,'www.pvcirculator.com')
  assert.equal(start.data.options.userVerification,'required')
  const [cookie]=start.headers['Set-Cookie']
  assert.match(cookie,/^__Host-pvc-challenge=.+; Path=\/; HttpOnly; SameSite=Strict; Max-Age=180; Secure$/)
  assert.equal((await call({action:'account-verify',response:{}},{cookie})).statusCode,401)
  assert.equal((await db.query('SELECT count(*)::int n FROM pv_ces_sessions')).rows[0].n,0)
  assert.equal((await call({action:'account-save',config:{plan:'Basic',version:'3.0',plus:false}},sales)).statusCode,401)
  assert.equal((await call({action:'account'},sales)).data.customer,null)
  assert.equal((await call({action:'dashboard'},{cookie})).statusCode,403)
})
test('no tracking for GPC or DNT and no report delivery from sandbox',async()=>{
  const call=make()
  const body={action:'event',event:'monitor',tracking:{session:crypto.randomUUID()},config:{plan:'Premium',version:'2.2',plus:false}}
  for(const headers of [{dnt:'1'},{'sec-gpc':'1'}])assert.equal((await call(body,headers)).statusCode,200)
  assert.equal((await db.query('SELECT count(*)::int n FROM pv_ces_events')).rows[0].n,0)
  await assert.rejects(handle(db,{action:'summary'},{sandbox:true}),{status:403})
})
test('calculator forwards only the official scenario fields',async t=>{
  const input={regionCode:'US-CA',processingFee:0.2,panelsPerMonth:2468,solutionCodes:['PVCIRCULATOR','CONVENTIONAL']}
  t.mock.method(global,'fetch',async(url,init)=>{
    assert.equal(url,'https://www.pvcirconomy.com/api/calculate/')
    assert.deepEqual(JSON.parse(init.body),input)
    return Response.json({result:{input}})
  })
  assert.deepEqual((await handle(db,{action:'calculate',values:{...input,token:'private',email:'test@example.org'}})).result.input,input)
  await assert.rejects(handle(db,{action:'calculate',values:{...input,processingFee:-1}}),{status:400})
})

test('market uses only the platform country, without a database or cookie', async () => {
  const request = make(production, () => assert.fail('Unexpected database connection'))
  for (const [header, country] of [['US','US'],['de','DE'],['TW','TW'],[undefined,null],['USA',null],['',null],[['GB'],null]]) {
    const response = await request({action:'market', country:'JP'},{
      'x-vercel-ip-country':header, 'x-vercel-forwarded-for':'192.0.2.1', dnt:'1'
    })
    assert.equal(response.statusCode, 200)
    assert.deepEqual(response.data, {country})
    assert.equal(response.headers['Set-Cookie'],undefined)
  }
})
