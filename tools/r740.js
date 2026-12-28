// Workstation only. The app never requests administrator access.
import { homedir } from 'node:os'
import { join } from 'node:path'
import { Pool } from 'pg'
import { lstatSync, readFileSync, existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { checkServerIdentity } from 'node:tls'
import { isIP } from 'node:net'
import { createPrivateKey, X509Certificate } from 'node:crypto'

export async function connect(role = 'web_app') {
  if (process.env.VERCEL || !['web_app', 'web_dbadmin'].includes(role)) throw Error('local_only')
  if (existsSync('.env.local')) process.loadEnvFile('.env.local')
  const host = process.env.PG_HOST
  if (!isIP(host)) throw Error('missing_R740_host')
  const dir = join(homedir(), '.postgresql', 'pv-circonomy', role)
  const file = name => readFileSync(join(dir,name))
  const stat = lstatSync(join(dir,'client.key'))
  if (!stat.isFile() || stat.uid!==process.getuid() || (stat.mode&0o077)!==0) throw Error('key_permissions')
  const cert=file('client.crt'), ca=file('server-ca.crt'), key=file('client.key')
  const client = new X509Certificate(cert)
  if (!new X509Certificate(ca).ca || client.toLegacyObject().subject.CN!==role ||
     !client.checkPrivateKey(createPrivateKey(key))) throw Error('certificate_mismatch')
  const password = execFileSync('/usr/bin/security',
    ['find-generic-password','-a',role,'-s','PV Circulator R740 website_db '+role,'-w'],
    {encoding:'utf8',stdio:['ignore','pipe','pipe']}).replace(/\r?\n$/,'')
  const pool = new Pool({
    host, port:5433, database:'website_db', user:role, password,
    max:3, application_name:'pv-circulator-ces', connectionTimeoutMillis:6000,
    statement_timeout:8000, query_timeout:10000, idleTimeoutMillis:10000,
    ssl:{ca,cert,key,minVersion:'TLSv1.2',rejectUnauthorized:true,
      checkServerIdentity:(_,server)=>checkServerIdentity(host,server)},
    async onConnect(c){
      const {rows:[row]} = await c.query(`
        SELECT current_user=$1 AND current_database()='website_db' AND inet_server_port()=5433
          AND current_setting('server_version_num')::int/10000=18
          AND ssl AND version IN ('TLSv1.2','TLSv1.3')
          AND client_dn ~ ('(^|/)CN=' || $1 || '(/|$)') AS ok
        FROM pg_stat_ssl WHERE pid=pg_backend_pid()`,[role])
      if (!row?.ok) throw Error('unexpected_session')
    }
  })
  pool.on('error', () => console.warn('R740 connection closed'))
  try {
    const {rows:[{version}]}=await pool.query('SELECT version FROM pg_stat_ssl WHERE pid=pg_backend_pid()')
    console.log('R740 website_db ·',role,version)
    return pool
  } catch {
    await pool.end()
    throw Error('r740_connection_failed')
  }
}

export const grants = {
  pv_ces_access:['status','revoked_by','updated_by'],
  pv_ces_questions:['answer','answered_by'],
  pv_ces_rooms:['state'],
  pv_ces_updates:[],
  pv_ces_events:[],
  pv_ces_customers:['counter','saved'],
  pv_ces_sessions:[]
}

export async function check(db) {
  for (const [table, columns] of Object.entries(grants)) {
    const {rows} = await db.query(`
      SELECT attname, has_column_privilege('web_app',attrelid,attname,'UPDATE') AS editable,
        has_table_privilege('web_app',attrelid,'SELECT') AND
        has_table_privilege('web_app',attrelid,'INSERT') AND
        NOT has_table_privilege('web_app',attrelid,'TRUNCATE,TRIGGER,REFERENCES') AS ok,
        has_table_privilege('web_app',attrelid,'DELETE') AS removable
      FROM pg_attribute WHERE attrelid=$1::regclass AND attnum>0 AND NOT attisdropped`, ['public.' + table])
    if(!rows.length || !columns.every(c=>rows.some(r=>r.attname===c)) ||
       rows.some(r=>!r.ok || r.editable!==columns.includes(r.attname) || r.removable!==(['pv_ces_rooms','pv_ces_sessions'].includes(table)))) {
      throw Error('unexpected_grants')
    }
  }
}
