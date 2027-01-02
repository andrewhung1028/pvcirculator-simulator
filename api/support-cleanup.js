import { timingSafeEqual } from 'node:crypto'
import { Pool } from 'pg'
import { databaseOptions } from './ces.js'

const hosts = new Set(['www.pvcirculator.com', 'pvcirculator-simulator.vercel.app'])

function connect(env) {
  const pool = new Pool({ ...databaseOptions(env), application_name: 'pv-circulator-support-cleanup', max: 1 })
  pool.on('error', () => console.warn('support_cleanup_database_idle_error'))
  return pool
}

function authorized(authorization, secret) {
  if (typeof secret !== 'string' || !/^[\x21-\x7E]{16,512}$/.test(secret) ||
      typeof authorization !== 'string') return false
  const provided = Buffer.from(authorization)
  const expected = Buffer.from('Bearer ' + secret)
  return provided.length === expected.length && timingSafeEqual(provided, expected)
}

// Cron has its own credential. No portal, sales or visitor identity can request a purge.
export function createHandler(env = process.env, createDatabase = connect) {
  let db
  return async function handler(req, res) {
    res.setHeader('Cache-Control', 'private, no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    const finish = status => {
      res.statusCode = status
      res.end()
    }
    if (req.method !== 'GET') {
      res.setHeader('Allow', 'GET')
      return finish(405)
    }
    if (env.VERCEL !== '1' || env.VERCEL_ENV !== 'production' || env.VERCEL_GIT_COMMIT_REF !== 'main')
      return finish(503)
    // Scheduled requests use the deployment's unique hostname, not its public alias.
    const host = req.headers.host
    const deploymentHost = typeof host === 'string' && host === env.VERCEL_URL &&
      /^[a-z0-9-]+\.vercel\.app$/.test(host)
    if (req.url !== '/api/support-cleanup' || !(hosts.has(host) || deploymentHost)) return finish(403)
    if (!authorized(req.headers.authorization, env.CRON_SECRET)) return finish(401)

    try {
      db ??= createDatabase(env)
      // The database clock determines expiry. Retries need no request payload or state.
      await db.query('SELECT public.pv_support_purge()')
    } catch {
      return finish(503)
    }
    return finish(204)
  }
}

export default createHandler()
