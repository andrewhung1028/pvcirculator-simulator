import {readFile} from 'node:fs/promises'
import {recordEvent,marketing,sheetKey} from './marketing.js'
import { createHash, randomBytes, randomUUID } from 'node:crypto'

const digest = value => createHash('sha256').update(value).digest('hex')
const iso = date => new Date(date).toISOString()
const record = value => value !== null && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype
const ok = data => ({ ok: true, ...data })

function reject(status = 400, message = 'invalid_input') {
  throw Object.assign(new Error(message), { status })
}

function text(value, max, required = true, multiline = false) {
  if (value == null && !required) return ''
  const invalid = multiline ? /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/ : /[\x00-\x1f\x7f]/
  if (typeof value !== 'string' || value.length > max || invalid.test(value)) reject()
  const clean = value.trim()
  if (required && !clean) reject()
  return clean
}

function email(value) {
  const address = text(value, 254).toLowerCase()
  if (!/^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(address)) reject()
  return address
}

function uuid(value) {
  if (typeof value !== 'string' || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value)) reject()
  return value
}

function grantHash(token) {
  if (typeof token !== 'string' || !/^[\w-]{43}$/.test(token)) reject(401, 'expired')
  return digest(token)
}

async function issue(db, body, issuer = null) {
  const kind = issuer ? 'mou' : body.action
  const company = text(body.company, 160)
  const name = text(body.name, 120, kind === 'visit')
  let day = '', time = '', models = [], note = ''
  if (kind === 'visit') {
    day = text(body.day, 10)
    time = text(body.time, 5)
    if (!/^2027-02-2[2-8]$/.test(day) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) reject()
    if (!Array.isArray(body.models) || body.models.length > 20) reject()
    models = [...new Set(body.models.map(value => text(value, 200)))]
    note = text(body.note, 1200, false, true)
  }
  const id = randomUUID()
  const token = randomBytes(32).toString('base64url')
  const { rows: [row] } = await db.query(
    'INSERT INTO public.pv_ces_access (id, kind, token_hash, company, email, name, day, time_pref, models, note, issued_by, expires_at) ' +
    `VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,$11,
      greatest(now() + interval '30 days', timestamptz '2027-03-01 08:00:00+00')) RETURNING expires_at`,
    [id, kind, digest(token), company, email(body.email), name, day, time, JSON.stringify(models), note, issuer]
  )
  if(!issuer)await recordEvent(db,body,kind,id).catch(()=>console.warn('attribution_unavailable'))
  return ok({ id, token, company, tier: issuer ? 'mou' : 'lead', expiresAt: iso(row.expires_at) })
}

async function activeGrant(db, body) {
  const { rows: [row] } = await db.query(
    'SELECT id, kind, company, expires_at FROM public.pv_ces_access ' +
    'WHERE token_hash=$1 AND expires_at>now() AND revoked_by IS NULL',
    [grantHash(body.token)]
  )
  if (!row) reject(401, 'expired')
  return row
}

async function configuration(db,body){
  const key=sheetKey(body.config)
  if(!key)reject()
  const row=await activeGrant(db,body)
  const pdf=await readFile(new URL('./sheets/'+key+'.pdf',import.meta.url),'base64')
  await recordEvent(db,body,'pdf',row.id).catch(()=>console.warn('attribution_unavailable'))
  return ok({pdf})
}

async function access(db,body){
  const row=await activeGrant(db,body)
  const mou = row.kind === 'mou'
  const questions = mou ? (await db.query(
    'SELECT id, station, question, answer, created FROM public.pv_ces_questions ' +
    'WHERE access_id=$1 ORDER BY created DESC, id LIMIT 100', [row.id]
  )).rows : []
  return ok({
    company: row.company, tier: mou ? 'mou' : 'lead', expiresAt: iso(row.expires_at), questions
  })
}

async function ask(db, body) {
  if (!Number.isInteger(body.station) || body.station < 1 || body.station > 7) reject()
  const { rows: [row] } = await db.query(
    'INSERT INTO public.pv_ces_questions (id, access_id, station, question) ' +
    "SELECT $1, id, $2, $3 FROM public.pv_ces_access WHERE kind='mou' AND " +
    'token_hash=$4 AND expires_at>now() AND revoked_by IS NULL RETURNING id',
    [randomUUID(), body.station, text(body.question, 1200, true, true), grantHash(body.token)]
  )
  if (!row) reject(403, 'forbidden')
  return ok({ id: row.id })
}

// An invitation is a bearer link. Neither dashboard nor guest access can recover it.
async function dashboard(db, page = 0) {
  if (!Number.isSafeInteger(page) || page < 0 || page > 10000) reject()
  const offset = [page * 100]
  const leads = await db.query(
    'SELECT id,kind,company,email,name,day,time_pref AS time,models,note,status,created ' +
    "FROM public.pv_ces_access WHERE kind<>'mou' ORDER BY created DESC,id LIMIT 100 OFFSET $1", offset
  )
  const invites = await db.query(
    'SELECT id,email,company,created,expires_at AS "expiresAt",revoked_by IS NOT NULL AS revoked ' +
    "FROM public.pv_ces_access WHERE kind='mou' ORDER BY created DESC,id LIMIT 100 OFFSET $1", offset
  )
  const questions = await db.query(
    'SELECT q.id,q.station,q.question,q.answer,q.created,a.company,a.email FROM public.pv_ces_questions q ' +
    'JOIN public.pv_ces_access a ON q.access_id=a.id ORDER BY q.created DESC,q.id LIMIT 100 OFFSET $1', offset
  )
  const {rows:details}=await db.query(`SELECT DISTINCT ON (access_id) access_id,event,source,medium,campaign,content,configuration
    FROM public.pv_ces_events WHERE access_id=ANY($1::uuid[]) ORDER BY access_id,created DESC`,[leads.rows.map(r=>r.id)])
  for(const {access_id,...detail} of details)leads.rows.find(r=>r.id===access_id).attribution=detail
  return ok({ leads: leads.rows, invites: invites.rows, questions: questions.rows, marketing:await marketing(db) })
}

async function modify(db, body, staff) {
  const id = uuid(body.id)
  let result
  if (body.action === 'revoke') {
    result = await db.query(
      "UPDATE public.pv_ces_access SET revoked_by=$1 WHERE kind='mou' AND id=$2 RETURNING id", [staff, id]
    )
  } else if (body.action === 'status') {
    if (!['new', 'contacted', 'closed'].includes(body.status)) reject()
    result = await db.query(
      "UPDATE public.pv_ces_access SET status=$1,updated_by=$2 WHERE id=$3 AND kind<>'mou' RETURNING id",
      [body.status, staff, id]
    )
  } else {
    result = await db.query(
      'UPDATE public.pv_ces_questions SET answer=$1, answered_by=$2 WHERE id=$3 RETURNING id',
      [text(body.answer, 2000, true, true), staff, id]
    )
  }
  if (!result.rows.length) reject(404, 'not_found')
  return ok()
}

const roomAlphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const validCode = value => typeof value === 'string' && /^[A-HJ-NP-Z2-9]{8}$/i.test(value)
const range = (n, a, b) => Number.isFinite(n) && n >= a && n <= b
const point = value => Array.isArray(value) && value.length === 2 && value.every(n => range(n, 0, 1))

// Room state carries display controls only. Never echo arbitrary form data to guests.
function cameraValue(v, depth = 0) {
  if (depth > 3) return false
  if (Array.isArray(v)) return v.length <= 16 && v.every(x => cameraValue(x, depth + 1))
  if (record(v)) return Object.entries(v).every(([k, x]) =>
    /^[a-z][a-z0-9_]{0,31}$/i.test(k) && !Object.hasOwn(Object.prototype, k) && cameraValue(x, depth + 1)
  )
  return typeof v === 'boolean' || range(v, -1e6, 1e6) || (typeof v === 'string' && /^[a-z0-9_-]{1,40}$/i.test(v))
}
const boolean = value => typeof value === 'boolean'
const weights = value => Array.isArray(value) && value.length === 7 && value.every(kg => range(kg, 0, 1e9))
const simTicks=value=>Number.isSafeInteger(value)&&value>=0
const fields = {
  infeedTicks:value=>Number.isInteger(value)&&range(value,-1,11525),
  timingSeed:value=>Number.isInteger(value)&&range(value,0,0xffffffff),
  autoResume:boolean, manualHold:boolean, leveling:boolean, serviceTicks:simTicks,
  elapsed:simTicks, firstExit:simTicks, lastExit:simTicks, interval:simTicks,
  lengthMm:value=>Number.isInteger(value)&&range(value,1525,2199),
  frameSets: value => Number.isSafeInteger(value) && range(value, 0, 1000),
  frameLeveled: value => Number.isSafeInteger(value) && range(value, 0, 1000),
  frameHeld: boolean, delivery: boolean, resumeRequired: boolean,
  glassSheets: value => Number.isInteger(value) && range(value, 0, 239), glassReady: boolean,
  bins: weights, recovered: weights, pending: weights,
  exchange: value => Number.isInteger(value) && range(value, -1, 6),
  progress: value => range(value, 0, 1),
  camera: value => record(value) && cameraValue(value),
  focus: value => Number.isInteger(value) && range(value, -1, 6),
  time: value => range(value, 0, 7),
  run: boolean, loop: boolean, shell: boolean, plus: boolean, stepping: boolean,
  recipeSize: value => Number.isSafeInteger(value) && value > 0,
  pallet: value => Number.isInteger(value) && range(value, 0, 20),
  tail: value => Array.isArray(value) && value.length <= 6 && value.every(t => range(t, 0, 7)),
  baseCount: value => Number.isSafeInteger(value) && value >= 0 && value % 20 === 0,
  batch: value => Number.isSafeInteger(value) && value >= 0,
  draining: boolean,
  mass: value => range(value, 0.1, 1000),
  count: value => Number.isSafeInteger(value) && value >= 0,
  speed: value => [1,2,4,8,16,32].includes(value),
  version: value => ['2.2', '3.0'].includes(value),
  plan: value => ['Premium', 'Basic', 'Economic'].includes(value),
  strokes: value => Array.isArray(value) && value.every(s => Array.isArray(s) && s.every(point))
}

function encodeState(state) {
  if (!record(state)) reject(400, 'invalid_state')
  for (const [key, value] of Object.entries(state)) {
    if (!Object.hasOwn(fields, key) || !fields[key](value)) reject(400, 'invalid_state')
  }
  const encoded = JSON.stringify(state)
  if (Buffer.byteLength(encoded) > 24576) reject(413, 'too_large')
  return encoded
}

async function host(db, staff) {
  await db.query('DELETE FROM public.pv_ces_rooms WHERE expires_at<=now()', [])
  for (let attempt = 0; attempt < 3; ++attempt) {
    const code = Array.from(randomBytes(8), byte => roomAlphabet[byte & 31]).join('')
    const { rows: [row] } = await db.query(
      'INSERT INTO public.pv_ces_rooms (code_hash,host) VALUES ($1,$2) ON CONFLICT DO NOTHING RETURNING expires_at',
      [digest(code), staff]
    )
    if (row) return ok({ code, expiresAt: iso(row.expires_at) })
  }
  reject(503, 'unavailable')
}

async function room(db, body, staff) {
  if (!validCode(body.code)) reject(404, 'room_closed')
  const hash = digest(body.code.toUpperCase())
  let result
  if (body.action === 'join') {
    result = await db.query(
      'SELECT expires_at,state FROM public.pv_ces_rooms WHERE code_hash=$1 AND expires_at>now()', [hash]
    )
  } else if (body.action === 'push') {
    result = await db.query(
      'UPDATE public.pv_ces_rooms SET state=$3::jsonb WHERE code_hash=$1 AND host=$2 AND expires_at>now() RETURNING expires_at',
      [hash, staff, encodeState(body.state)]
    )
  } else {
    result = await db.query(
      'DELETE FROM public.pv_ces_rooms WHERE code_hash=$1 AND host=$2 RETURNING expires_at', [hash, staff]
    )
  }
  const [row] = result.rows
  if (!row) reject(404, 'room_closed')
  return body.action === 'join' ? ok({ state: row.state, expiresAt: iso(row.expires_at) }) : ok()
}

// staff must come from the application's authenticated sales context, never JSON.
export async function dispatch(db, body, { staff = null } = {}) {
  if (!record(body) || typeof body.action !== 'string') reject()
  switch (body.action) {
    case 'event':
      if(!await recordEvent(db,body,body.event))reject()
      return ok({})
    case 'configuration': return configuration(db,body)
    case 'lead':
    case 'visit': return issue(db, body)
    case 'access': return access(db, body)
    case 'ask': return ask(db, body)
    case 'join': return room(db, body, null)
    case 'invite':
    case 'dashboard':
    case 'revoke':
    case 'status':
    case 'reply':
    case 'host':
    case 'push':
    case 'end':
      if (typeof staff !== 'string' || !staff.trim()) reject(403, 'forbidden')
      break
    default: reject()
  }
  switch (body.action) {
    case 'invite': return issue(db, body, staff)
    case 'dashboard': return dashboard(db, body.page)
    case 'host': return host(db, staff)
    case 'push':
    case 'end': return room(db, body, staff)
    default: return modify(db, body, staff)
  }
}
