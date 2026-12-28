// Local, one-time, transactional install. Refuse to alter an existing snapshot.
import {readFileSync} from 'node:fs'
import {connect} from './r740.js'
import assert from 'node:assert/strict'
const [mode,file]=process.argv.slice(2)
assert.ok(['rehearse','install','verify'].includes(mode)&&file)
const data=JSON.parse(readFileSync(file,'utf8'))
assert.ok(Array.isArray(data)&&data.length>0)
const ids=new Set()
for(const row of data){
  assert.ok(/^ref-\d+$/.test(row.id)&&!ids.has(row.id))
  ids.add(row.id)
  assert.ok(row.manufacturer.trim()&&row.model.trim()&&row.length_mm>0&&row.width_mm>0)
  const mass=row.verified_weight_kg??row.estimated_weight_kg
  assert.ok(Number.isFinite(mass)&&mass>0&&mass<=1000)
}
const create=mode!=='verify'
let pool,db
try{
  pool=await connect(create?'web_dbadmin':'web_app')
  db=await pool.connect()
  await db.query(create?'BEGIN':'BEGIN READ ONLY')
  await db.query("SET LOCAL lock_timeout='3s'")
  if(create){
    await db.query(readFileSync(new URL('../server/panels.sql',import.meta.url),'utf8'))
    await db.query('REVOKE ALL ON public.pv_ces_panel_models FROM PUBLIC,web_app; GRANT SELECT ON public.pv_ces_panel_models TO web_app')
  }
  for(let i=0;i<data.length;i+=2500){
    const rows=data.slice(i,i+2500)
    const query=create?
      "INSERT INTO public.pv_ces_panel_models (id,spec) SELECT m->>'id',m FROM jsonb_array_elements($1) m":
      "SELECT id FROM public.pv_ces_panel_models c JOIN jsonb_array_elements($1) m ON c.id=m->>'id' AND c.spec=m"
    assert.equal((await db.query(query,[JSON.stringify(rows)])).rowCount,rows.length)
  }
  const {rows:[s]}=await db.query(`SELECT count(*)::int AS records,
    count(spec->>'verified_weight_kg')::int AS verified,
    count(spec->>'estimated_weight_kg')::int AS estimated,
    has_table_privilege('web_app','public.pv_ces_panel_models','SELECT') AND NOT
    has_table_privilege('web_app','public.pv_ces_panel_models','UPDATE,INSERT,DELETE,TRUNCATE,REFERENCES,TRIGGER') AS readonly
    FROM public.pv_ces_panel_models`)
  assert.ok(s.readonly&&s.records===data.length)
  await db.query(mode==='install'?'COMMIT':'ROLLBACK')
  console.log(mode,s)
}catch(e){
  await db?.query('ROLLBACK').catch(()=>{})
  console.error('Catalog operation failed',e.code||'configuration')
  process.exitCode=1
}finally{db?.release();await pool?.end()}
