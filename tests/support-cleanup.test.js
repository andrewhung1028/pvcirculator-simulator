import test from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createHandler } from '../api/support-cleanup.js'
import { fixtures, hash, host } from './portal-fixtures.js'

const secret = () => randomBytes(32).toString('base64url')
const env = { VERCEL: '1', VERCEL_ENV: 'production', VERCEL_GIT_COMMIT_REF: 'main',
  CRON_SECRET: secret(), CES_SALES_KEY: secret() }
const bearer = 'Bearer ' + env.CRON_SECRET

async function request(handler, status, headers = {}, overrides = {}) {
  const req = { method: 'GET', url: '/api/support-cleanup', headers: { host, authorization: bearer, ...headers }, ...overrides }
  const res = {
    headers: {},
    setHeader(key, value) { this.headers[key] = value },
    end(body) { this.ended = true; this.body = body }
  }
  await handler(req, res)
  assert.equal(res.statusCode, status)
  assert.equal(res.ended, true)
  assert.equal(res.body, undefined)
  assert.match(res.headers['Cache-Control'], /no-store/)
  assert.equal(res.headers['Set-Cookie'], undefined)
  if (status === 405) assert.equal(res.headers.Allow, 'GET')
}

test('Only a production GET with the exact cron path, host and credential can reach the database', async () => {
  let connections = 0
  const connect = () => { connections++; throw Error('unexpected connection') }
  const handler = createHandler(env, connect)
  for (const method of ['POST', 'HEAD', 'OPTIONS', 'DELETE']) await request(handler, 405, {}, { method })
  for (const url of ['/api/ces', '/api/support-cleanup/', '/api/support-cleanup?op=read'])
    await request(handler, 403, {}, { url })
  for (const wrongHost of [undefined, 'localhost', 'pvcirculator.com', host + '.example.test'])
    await request(handler, 403, { host: wrongHost, 'x-forwarded-host': host })
  for (const authorization of [undefined, '', 'Bearer undefined', env.CRON_SECRET, [bearer], bearer + ' ',
    'Bearer ' + secret(), 'Bearer ' + env.CES_SALES_KEY, 'Basic ' + env.CRON_SECRET])
    await request(handler, 401, { authorization, cookie: '__Host-pvc-employee=' + secret(), 'user-agent': 'vercel-cron/1.0' })
  for (const CRON_SECRET of [undefined, '', 'short', ' '.repeat(32), secret() + '\n'])
    await request(createHandler({ ...env, CRON_SECRET }, connect), 401, { authorization: 'Bearer ' + CRON_SECRET })
  for (const change of [{ VERCEL: undefined }, { VERCEL_ENV: 'preview' }, { VERCEL_GIT_COMMIT_REF: 'test' }])
    await request(createHandler({ ...env, ...change }, connect), 503)
  assert.equal(connections, 0)
})

test('Scheduled requests accept only the current deployment host with production auth', async () => {
  const url = 'pvcirculator-simulator-example-pv-circulator.vercel.app'
  let calls = 0
  const connect = () => ({ query: async () => { calls++ } })
  const production = { ...env, VERCEL_URL: url }
  const handler = createHandler(production, connect)
  await request(handler, 204, { host: url })
  await request(handler, 401, { host: url, authorization: undefined })
  await request(handler, 403, { host: 'other.vercel.app', 'x-forwarded-host': url })
  await request(handler, 403, { host: url + '.example.test' })
  await request(createHandler(env, connect), 403, { host: url })
  await request(createHandler({ ...production, VERCEL_ENV: 'preview' }, connect), 503, { host: url })
  assert.equal(calls, 1)
})

test('The cron can issue only the fixed database call and never returns query results or errors', async () => {
  let connections = 0
  const calls = []
  const handler = createHandler(env, () => {
    connections++
    return { async query(...args) {
      calls.push(args)
      if (calls.length === 1) throw Error('private database error')
      return { rows: [{ private: true }] }
    } }
  })
  await request(handler, 503)
  await request(handler, 204, { host: 'pvcirculator-simulator.vercel.app' }, { body: { action: 'portal-orders' } })
  assert.equal(connections, 1)
  assert.deepEqual(calls, [['SELECT public.pv_support_purge()'], ['SELECT public.pv_support_purge()']])
  // No database credentials are supplied. Configuration must fail before opening a socket.
  await request(createHandler(env), 503)
})

test('Scheduled cleanup as web_app removes idle rooms and stale desks without disturbing active chats or portal sessions', async t => {
  const f = await fixtures()
  t.after(() => f.db.close())
  await f.db.exec(readFileSync(new URL('../server/live-support.sql', import.meta.url), 'utf8'))
  const tenant = f.env.PVC_ENTRA_TENANT_ID, client = f.env.PVC_ENTRA_CLIENT_ID, principal = randomUUID()
  await f.act('grant-platform', { tenant, client, principal, role: 'M01', email: 'agent@example.test', verified: true })
  const fresh = hash(secret()), stale = hash(secret())
  for (const key of [fresh, stale]) {
    await f.db.query("INSERT INTO pv_portal_sessions(digest,tenant,client_id,principal,expires) VALUES($1,$2,$3,$4,now()+interval '1 hour')",
      [key, tenant, client, principal])
    await f.db.query('INSERT INTO pv_support_desks(session_key,available,expires) VALUES($1,true,now()+$2::interval)',
      [key, key === fresh ? '5 minutes' : '-1 second'])
  }
  const active = randomUUID(), waiting = randomUUID()
  for (const [room, agent, expiry] of [[active, fresh, '5 minutes'], [waiting, null, '5 minutes'],
    [randomUUID(), stale, '5 minutes'], [randomUUID(), fresh, '-1 second'], [randomUUID(), null, '-1 second']]) {
    await f.db.query('INSERT INTO pv_support_rooms(id,tenant,client_id,visitor_key,agent_key,expires,messages) ' +
      'VALUES($1,$2,$3,$4,$5,now()+$6::interval,$7::jsonb)',
      [room, tenant, client, hash(secret()), agent, expiry, JSON.stringify([{ from: 'user', text: 'Example' }])])
  }
  const handler = createHandler(env, () => f.app)
  await request(handler, 204)
  await request(handler, 204)
  assert.deepEqual((await f.db.query('SELECT session_key FROM pv_support_desks')).rows, [{ session_key: fresh }])
  assert.deepEqual((await f.db.query('SELECT id FROM pv_support_rooms ORDER BY id')).rows.map(row => row.id), [active, waiting].sort())
  assert.equal((await f.db.query('SELECT 1 FROM pv_portal_sessions WHERE principal=$1', [principal])).rows.length, 2)
})
