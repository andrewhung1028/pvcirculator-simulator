import { createPrivateKey, timingSafeEqual, X509Certificate } from 'node:crypto'
import { isIP } from 'node:net'
import { checkServerIdentity } from 'node:tls'
import { Pool } from 'pg'
import { handle } from '../server/http.js'

const hosts = new Set(['www.pvcirculator.com', 'pvcirculator-simulator.vercel.app'])
const maxBytes = 32768
const unavailable = () => Error('unavailable')

function fail(status, message) {
  throw Object.assign(Error(message), { status })
}

async function verifySession(client) {
  const result = await client.query(
    "SELECT current_user='web_app' AND current_database()='website_db' AND inet_server_port()=5433 " +
    "AND current_setting('server_version_num')::int / 10000 = 18 " +
    "AND ssl AND version IN ('TLSv1.2','TLSv1.3') AND client_dn ~ '(^|/)CN=web_app(/|$)' AS ok " +
    'FROM pg_stat_ssl WHERE pid=pg_backend_pid()'
  )
  if (result.rows.length !== 1 || result.rows[0].ok !== true) throw unavailable()
}

export function databaseOptions(env) {
  const host = env.PG_HOST
  if (!isIP(host) || env.PG_PORT !== '5433' || env.PG_DATABASE !== 'website_db' ||
      env.PG_USER !== 'web_app' || !env.PG_PASSWORD?.trim()) throw unavailable()
  try {
    const pem = value => value.replace(/\\r\\n|\\n/g, '\n').trim()
    const ca = pem(env.PG_CA_CERT)
    const cert = pem(env.PG_CLIENT_CERT)
    const key = pem(env.PG_CLIENT_KEY)
    const client = new X509Certificate(cert)
    if (!new X509Certificate(ca).ca || client.toLegacyObject().subject.CN !== 'web_app' ||
        !client.checkPrivateKey(createPrivateKey(key))) throw unavailable()
    return {
      host, port: 5433, database: 'website_db', user: 'web_app', password: env.PG_PASSWORD,
      application_name: 'pv-circulator-ces', max: 2, idleTimeoutMillis: 5000, connectionTimeoutMillis: 5000,
      statement_timeout: 8000, query_timeout: 10000, onConnect: verifySession,
      ssl: {
        ca, cert, key, minVersion: 'TLSv1.2', rejectUnauthorized: true,
        checkServerIdentity: (_, certificate) => checkServerIdentity(host, certificate)
      }
    }
  } catch {
    throw unavailable()
  }
}

function createDatabase(env) {
  const db = new Pool(databaseOptions(env))
  db.on('error', () => console.warn('ces_database_idle_error'))
  return db
}

function salesIdentity(authorization, key) {
  if (typeof key !== 'string' || !/^[a-zA-Z0-9_-]{43,128}$/.test(key) || new Set(key).size < 12 ||
      typeof authorization !== 'string' || !authorization.startsWith('Bearer ')) return null
  const token = Buffer.from(authorization.slice(7))
  return token.length === key.length && timingSafeEqual(token, Buffer.from(key)) ? 'ces-sales' : null
}

async function readBody(req) {
  if (Number(req.headers['content-length']) > maxBytes) fail(413, 'too_large')
  // Native Vercel requests may already have a parsed body. Keep the same byte
  // limit when supplied a raw Node stream or a test request.
  let data
  try { data = req.body } catch { fail(400, 'invalid_json') }
  if (data === undefined) {
    const chunks = []
    let length = 0
    for await (const chunk of req) {
      const bytes = Buffer.from(chunk)
      length += bytes.length
      if (length > maxBytes) fail(413, 'too_large')
      chunks.push(bytes)
    }
    data = Buffer.concat(chunks)
  }
  if (Buffer.isBuffer(data)) data = data.toString()
  if (typeof data === 'string') {
    if (Buffer.byteLength(data) > maxBytes) fail(413, 'too_large')
    try { data = JSON.parse(data) } catch { fail(400, 'invalid_json') }
  }
  if (!data || Object.getPrototypeOf(data) !== Object.prototype || typeof data.action !== 'string') {
    fail(400, 'invalid_input')
  }
  if (Buffer.byteLength(JSON.stringify(data)) > maxBytes) fail(413, 'too_large')
  return data
}

// Per warm instance, using the platform-supplied address only. Polling and
// ordinary posts have separate budgets, including on a shared booth network.
function createLimit() {
  const usage = new Map()
  return (address, action, op) => {
    const group = action==='support-chat'
      ? op==='start'?'new-chat':['send','reply'].includes(op)?'chat-post':'chat-poll'
      : action === 'join' || action === 'push' ? 'sync' : action==='event' ? 'analytics' : action==='summary' ? 'summary' : action==='market' ? 'market' : 'form'
    const key = group + (isIP(address) ? address : 'unknown')
    const now = Date.now()
    let entry = usage.get(key)
    if (!entry || entry.expires <= now) {
      usage.delete(key)
      if (usage.size >= 4096) usage.delete(usage.keys().next().value)
      entry = { count: 0, expires: now + 60000 }
      usage.set(key, entry)
    }
    if (++entry.count > (group==='new-chat'?12:group==='chat-poll'?900:group === 'sync' ? 2400 : group==='analytics' ? 600 : group==='summary' ? 3 : 120)) fail(429, 'rate_limited')
  }
}

export function createHandler(env = process.env, connect = createDatabase) {
  const limit = createLimit()
  let db
  return async function handler(req, res) {
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.setHeader('Cache-Control', 'private, no-store')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    const send = (status, data) => {
      res.statusCode = status
      res.end(JSON.stringify(data))
    }
    try {
      if (env.VERCEL !== '1' || env.VERCEL_ENV !== 'production' || env.VERCEL_GIT_COMMIT_REF !== 'main') {
        throw unavailable()
      }
      if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST')
        fail(405, 'method_not_allowed')
      }
      const h = req.headers
      if (req.url !== '/api/ces' || !hosts.has(h.host) || h.origin !== 'https://' + h.host ||
          (h['sec-fetch-site'] && h['sec-fetch-site'] !== 'same-origin')) fail(403, 'forbidden')
      if (!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(h['content-type'] || '')) fail(415, 'json_required')
      const body = await readBody(req)
      if (h.dnt==='1'||h['sec-gpc']==='1') {
        if(body.action==='event')return send(200,{ok:true})
        delete body.tracking
      }
      limit(h['x-vercel-forwarded-for'], body.action, body.op)
      if (body.action === 'market') {
        const country = h['x-vercel-ip-country']
        return send(200, {country: typeof country === 'string' && /^[a-z]{2}$/i.test(country) ? country.toUpperCase() : null})
      }
      const staff = salesIdentity(h.authorization, env.CES_SALES_KEY)
      db ??= connect(env)
      const result = await handle(db, body, { staff, env, sandbox:false, origin:h.origin, cookie:h.cookie, setCookie:value=>res.setHeader('Set-Cookie',value) })
      send(200, result)
    } catch (error) {
      // Return application errors only. Never include DB errors, credentials,
      // request bodies or stack traces in responses or logs.
      if ([400, 401, 403, 404, 405, 409, 413, 415, 429, 502].includes(error?.status) &&
          /^[a-z_]{1,32}$/.test(error.message)) {
        if (error.status === 429) res.setHeader('Retry-After', '60')
        return send(error.status, { error: error.message })
      }
      send(503, { error: 'unavailable' })
    }
  }
}

export default createHandler()
