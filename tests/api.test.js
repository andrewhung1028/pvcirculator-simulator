import { before, after, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'
import { dispatch } from '../server/service.js'

const db = new PGlite()
const sales = { staff: 'host@example.org' }
const other = { staff: 'other@example.org' }
const contact = { company: 'PV Demo', email: 'Buyer@example.org' }
const visit = {
  ...contact, name: 'Demo guest', day: '2027-02-28', time: '09:30',
  models: ['Panel A', 'Panel B'], note: 'Looking at 2 lines.\nPlease confirm.'
}
const request = (action, data = {}, ctx = {}) => dispatch(db, { ...data, action }, ctx)
const dashboard = () => request('dashboard', {}, sales)
const denied = (p, status, message) => assert.rejects(p, message ? { status, message } : { status })

before(async () => {
  const schema = await readFile(new URL('../server/schema.sql', import.meta.url), 'utf8')
  await db.exec(schema)
  await db.exec(schema)
})
after(() => db.close())

test('only an authenticated sales context enables management', async () => {
  for (const action of ['invite', 'dashboard', 'status', 'revoke', 'reply', 'host', 'push', 'end']) {
    await denied(request(action, { ...contact, ...sales, tier: 'mou', role: 'admin' }), 403)
  }
  await denied(request('reset'), 400)
  await denied(dispatch(db, null), 400)
  await denied(dispatch(db, []), 400)
  await denied(request('dashboard', { page: -1 }, sales), 400)
})

test('public lead access does not inherit MOU privileges or reveal contact details', async () => {
  const lead = await request('lead', { ...contact, kind: 'mou', tier: 'mou', token: 'provided' })
  assert.equal(lead.tier, 'lead')
  assert.notEqual(lead.token, 'provided')
  const session = await request('access', { token: lead.token })
  assert.deepEqual(session, {
    ok: true, tier: 'lead', company: contact.company, expiresAt: lead.expiresAt, questions: []
  })
  await denied(request('ask', { token: lead.token, question: 'Test', station: 2 }), 403)
  await denied(request('access', { token: lead.id }), 401)
  await db.query('UPDATE public.pv_ces_access SET expires_at = now() WHERE id=$1', [lead.id])
  await denied(request('access', { token: lead.token }), 401)
  await denied(request('revoke', { id: lead.id }, sales), 404)
})

test('store requested Pacific dates and model labels, then track sales follow-up', async () => {
  const result = await request('visit', visit)
  assert.equal(result.tier, 'lead')
  const entry = (await dashboard()).leads.find(r => r.id === result.id)
  assert.deepEqual(entry, {
    id: result.id, ...visit, kind: 'visit', email: 'buyer@example.org', status: 'new', created: entry.created
  })
  assert.equal(JSON.stringify(entry).includes(result.token), false)
  for (const status of ['contacted', 'closed']) {
    await request('status', { id: result.id, status }, sales)
    assert.equal((await dashboard()).leads.find(r => r.id === result.id).status, status)
  }
  await denied(request('status', { id: result.id, status: 'confirmed' }, sales), 400)
  const otherDate = await request('visit', { ...visit, day: '2027-02-22', models: [] })
  assert.notEqual(otherDate.id, result.id)
})

test('invalid or oversized form inputs are rejected before writing', async () => {
  const before = (await dashboard()).leads.length
  for (const field of [
    { company: '\n' }, { company: {} }, { email: 'bad@' }, { email: 'x@\ny.org' }, { name: '' },
    { note: 'x'.repeat(1201) }, { day: '2027-02-21' }, { day: '2027-02-29' }, { time: '24:30' },
    { time: '02:60' }, { models: [null] }, { models: Array(21).fill('x') }, { models: 'x' }
  ]) await denied(request('visit', { ...visit, ...field }), 400)
  assert.equal((await dashboard()).leads.length, before)
})

test('MOU questions and replies follow a single invitation and stop on revocation', async () => {
  const invite = await request('invite', contact, sales)
  const second = await request('invite', contact, sales)
  assert.equal(invite.tier, 'mou')
  assert.notEqual(invite.token, second.token)
  const { token } = invite
  const question = 'Is air extraction included?'
  for (const station of [0, '2', 8, 1.2]) await denied(request('ask', { token, station, question }), 400)
  const { id } = await request('ask', { token, station: 7, question })
  const board = await dashboard()
  assert.equal(board.questions.find(q => q.id === id).question, question)
  assert.equal(board.invites.find(i => i.id === invite.id).revoked, false)
  assert.ok(!JSON.stringify(board).includes(token))
  const answer = 'We will check your layout.'
  await request('reply', { id, answer }, sales)
  const visible = await request('access', { token })
  assert.equal(visible.questions[0].answer, answer)
  assert.equal(visible.questions[0].station, 7)
  assert.equal(visible.questions[0].email, undefined)
  assert.deepEqual((await request('access', { token: second.token })).questions, [])
  await request('revoke', { id: invite.id }, sales)
  await denied(request('access', { token }), 401)
  await denied(request('ask', { token, station: 1, question }), 403)
  assert.equal((await dashboard()).invites.find(i => i.id === invite.id).revoked, true)
  await denied(request('status', { id: invite.id, status: 'closed' }, sales), 404)
})

test('only the room host can send or end a session and guests see display state only', async () => {
  const { code, expiresAt } = await request('host', {}, sales)
  const lifetime = Date.parse(expiresAt) - Date.now()
  assert.ok(lifetime > 1190000 && lifetime <= 1201000)
  assert.deepEqual(await request('join', { code }), { ok: true, expiresAt, state: null })
  const state = {
    camera: { angle: 0.2, pan: [1.5, -1], view: 'line' }, focus: -1, time: 2.1, run: true, loop: true,
    autoResume: true, manualHold: false, leveling: false, serviceTicks: 2500, infeedTicks: 4700, timingSeed: 4294967295, speed: 32, recipeSize: 45, count: 24, frameSets: 14, frameLeveled: 0, frameHeld: true, baseCount: 20, pallet: 20, tail: [1, 0.5], bins: Array(7).fill(0), recovered: Array(7).fill(1.25), exchange: -1, progress: 0, mass: 19, batch: 45, draining: false, stepping: true, plus: true, shell: false, version: '3.0', plan: 'Premium', strokes: [[[0, 0], [0.5, 1]]]
  }
  await denied(request('push', { code, state }, other), 404)
  await denied(request('end', { code }, other), 404)
  await request('push', { code, state }, sales)
  assert.deepEqual(await request('join', { code: code.toLowerCase() }), { ok: true, expiresAt, state })
  await request('end', { code }, sales)
  await denied(request('join', { code }), 404)
  await denied(request('push', { code, state }, sales), 404)
})

test('reject extraneous and malformed display state, expire rooms on the database clock', async () => {
  const { code } = await request('host', {}, sales)
  for (const state of [
    null, [], { infeedTicks: -2 }, { infeedTicks: 11526 }, { timingSeed: -1 }, { timingSeed: 1.2 }, { timingSeed: 4294967296 }, { email: 'buyer@example.org' }, { time: Infinity }, { focus: 7 }, { plan: 'Unknown' }, { version: '4.0' },
    { camera: { constructor: 'b' } }, { strokes: [[[2, 3]]] }, { speed: -0.1 }, { run: 'on' }, { stepping: 1 }, { count: -1 }, { count: 1.5 }, { recipeSize: 0 }, { recipeSize: 0.5 }, { pallet: 21 }, { tail: [8] }, { tail: Array(7).fill(1) }, { bins: [-1] }, { recovered: Array(7).fill(-1) }, { exchange: 7 }, { progress: 1.5 }, { batch: -1 }, { frameSets: -1 }, { frameLeveled: 0.25 }, { frameHeld: 1 }, { autoResume: 1 }, { serviceTicks: -1 }, { manualHold: 0 }, { leveling: 2 }, { baseCount: 21 }, { speed: 64 }, { batch: 1.5 }, { mass: -1 }, { draining: 1 }
  ]) await denied(request('push', { code, state }, sales), 400, 'invalid_state')
  await denied(request('push', { code, state: { strokes: [Array(5000).fill([1, 0])] } }, sales), 413)
  await db.exec('UPDATE public.pv_ces_rooms SET expires_at=now()')
  await denied(request('join', { code }), 404)
  await denied(request('push', { code, state: { focus: 0 } }, sales), 404)
  await request('host', {}, sales)
  assert.equal((await db.query('SELECT * FROM public.pv_ces_rooms')).rows.length, 1)
})

test('CES company invitations cover the California follow-up window', async () => {
  const mou=await request('invite',contact,sales)
  assert.ok(Date.parse(mou.expiresAt)>=Date.parse('2027-03-01T08:00:00Z'))
})

test('campaign reporting, verified conversions and gated configuration sheets', async()=>{
  const config={plan:'Basic',version:'3.0',plus:true}
  const tracking={session:crypto.randomUUID(),source:'LinkedIn',medium:'qr',campaign:'demo',content:'buyer@example.org',email:contact.email,token:'private'}
  const payload={config,tracking}
  for(const event of ['visit','lead','pdf','unknown'])await denied(request('event',{...payload,event}),400)
  await denied(request('event',{...payload,event:'station',station:8}),400)
  await denied(request('configuration',payload),401)
  await request('event',{...payload,event:'station',station:3})
  await request('event',{...payload,event:'monitor'})
  const {token,id}=await request('lead',{...payload,...contact})
  await denied(request('configuration',{...payload,token,config:{...config,plan:'../'}}),400)
  const {pdf}=await request('configuration',{...payload,token})
  assert.match(Buffer.from(pdf,'base64').toString('latin1'),/^%PDF-/)
  await request('visit',{...visit,...payload})
  const {leads,marketing}=await dashboard()
  const row=leads.find(x=>x.id===id)
  assert.equal(row.attribution.configuration,'3.0 Standard + PLUS')
  assert.equal(row.attribution.event,'pdf')
  const [channel]=marketing.channels
  assert.equal(channel.source,'linkedin')
  for(const k of ['sessions','monitors','leads','visits','converted','pdfs'])assert.equal(channel[k],1)
  assert.deepEqual(marketing.stations,[{station:3,clicks:1}])
  assert.equal(channel.content,'')
  assert.doesNotMatch(JSON.stringify((await db.query('SELECT * FROM public.pv_ces_events')).rows),/private|@|example/i)
  const invite=await request('invite',contact,sales)
  await request('revoke',{id:invite.id},sales)
  await denied(request('configuration',{...payload,token:invite.token}),401)
})
