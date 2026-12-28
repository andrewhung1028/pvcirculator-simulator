import {readFileSync} from 'node:fs'
import {connect, grants, check} from './r740.js'
import {handle} from '../server/http.js'
import assert from 'node:assert/strict'

const mode = process.argv[2]
if (!['install','rehearse','verify','smoke','updates','check-updates','events','check-events'].includes(mode) || process.argv.length!==3) throw Error('expected_install_rehearse_verify_or_smoke')
const extra = ['updates','check-updates','events','check-events'].includes(mode)
const create = extra || ['install','rehearse'].includes(mode)
const apply = ['install','updates','events'].includes(mode)
let pool, db
try {
  pool = await connect(create ? 'web_dbadmin' : 'web_app')
  db = await pool.connect()
  await db.query(mode==='verify'?'BEGIN READ ONLY':'BEGIN')
  await db.query("SET LOCAL lock_timeout='3s'")
  if(create) {
    // Refuse existing objects, including indexes, instead of altering prior grants.
    const objects = await db.query("SELECT 1 FROM pg_class WHERE relnamespace='public'::regnamespace AND left(relname,7)='pv_ces_' LIMIT 1")
    if(!extra && objects.rows.length) throw Error('existing_objects')
    const schema=readFileSync(new URL('../server/schema.sql',import.meta.url),'utf8').replaceAll(' IF NOT EXISTS','')
    const events = mode.endsWith('events')
    const boundary = schema.indexOf('-- Marketing events are append-only.')
    if(boundary<0) throw Error('missing_events_schema')
    await db.query(!extra ? schema : events ? schema.slice(boundary) :
      schema.slice(schema.indexOf('-- Updates are append-only.'),boundary))
    for (const [table, columns] of Object.entries(grants)) {
      if(extra && !(events?['pv_ces_events','pv_ces_customers','pv_ces_sessions']:['pv_ces_updates']).includes(table)) continue
      await db.query(`REVOKE ALL ON public.${table} FROM PUBLIC, web_app;
        GRANT SELECT, INSERT${columns.length?', UPDATE ('+columns.join(',')+')':''}${['pv_ces_rooms','pv_ces_sessions'].includes(table)?', DELETE':''} ON public.${table} TO web_app`)
    }
  }
  await check(db)
  if(mode==='smoke') {
    const staff = 'showroom-test@example.invalid'
    const call = (action,b={})=>handle(db,{action,...b},{staff})
    const contact={company:'Rollback test',email:staff}
    const campaign={tracking:{session:crypto.randomUUID(),source:'test'},config:{plan:'Premium',version:'2.2',plus:false}}
    await call('event',{...campaign,event:'monitor'})
    const {id,token}=await call('visit',{...contact,...campaign,name:'Rollback',day:'2027-02-25',time:'11:30',models:['Sample']})
    assert.ok((await call('configuration',{...campaign,token})).pdf.startsWith('JVBER'))
    assert.equal((await call('dashboard')).leads.find(r=>r.id===id).attribution.source,'test')
    await call('status',{id,status:'contacted'})
    const mou=await call('invite',contact)
    const q=await call('ask',{token:mou.token,station:3,question:'Test'})
    await call('reply',{id:q.id,answer:'Test reply'})
    assert.equal((await call('access',{token:mou.token})).questions[0].answer,'Test reply')
    await call('revoke',{id:mou.id})
    await assert.rejects(call('access',{token:mou.token}),{status:401})
    const {code}=await call('host')
    await call('push',{code,state:{focus:2}})
    assert.equal((await call('join',{code})).state.focus,2)
    await call('end',{code})
    await call('update',{step:0,date:'2026-01-01',text:'Rollback test',media:''})
    assert.ok((await call('info')).updates.some(u=>u.text==='Rollback test'))
  }
  await db.query(apply?'COMMIT':'ROLLBACK')
  console.log('Verified showroom tables:',mode,apply?'committed':'rolled back')
} catch(e) {
  await db?.query('ROLLBACK').catch(()=>{})
  console.error('R740 operation failed', /^[A-Za-z0-9_]{1,40}$/.test(e.code||e.message) ? e.code||e.message:'configuration')
  process.exitCode=1
} finally {db?.release();await pool?.end()}
