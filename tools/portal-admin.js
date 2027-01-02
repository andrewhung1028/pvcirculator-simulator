import {nominate} from '../server/equipment-access.js'
// Workstation only. JSON on stdin, never a web route. Apply one approved change per invocation.
import {randomUUID} from 'node:crypto'
import {readFileSync,realpathSync} from 'node:fs'
import {userInfo} from 'node:os'
import {pathToFileURL} from 'node:url'
import {connect} from './r740.js'
import {lockScope,transaction} from '../server/portal.js'
import {uuid} from '../server/portal-auth.js'
import {reference,validDay,validateSource} from '../server/portal-policy.js'

function check(value){if(!value)throw Error('invalid_control_record')}
export async function administer(db,b,operator){
  check(reference(operator)&&reference(b.authority))
  let target=randomUUID(),result
  if(b.operation==='grant-platform'||b.operation==='revoke-platform'){
    // Offline only. The Microsoft object ID is the identity. Email is a display label.
    check(uuid(b.tenant)&&uuid(b.client)&&uuid(b.principal)&&b.role==='M01')
    check(b.scope===undefined&&b.rights===undefined&&b.roles===undefined)
    const identity=[b.tenant,b.client,b.principal]
    if(b.operation==='grant-platform'){
      check(b.verified===true&&typeof b.email==='string'&&b.email.length<=254&&/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(b.email))
      await db.query(`INSERT INTO public.pv_staff_platform(id,tenant,client_id,principal,email,role_code)
        VALUES ($1,$2,$3,$4,$5,'M01')`,[target,...identity,b.email.toLowerCase()])
    }else{
      check(uuid(b.target))
      target=b.target
      const {rows}=await db.query(`UPDATE public.pv_staff_platform SET revoked_at=clock_timestamp()
        WHERE tenant=$1 AND client_id=$2 AND principal=$3 AND id=$4 AND revoked_at IS NULL RETURNING id`,[...identity,target])
      check(rows.length===1)
    }
    // A role change must not elevate a browser session opened before approval.
    await db.query('DELETE FROM public.pv_portal_sessions WHERE tenant=$1 AND client_id=$2 AND principal=$3',identity)
  }else if(b.operation==='open'){
    check([b.organization,b.site,b.order,b.equipment].every(reference))
    check(!b.planned || validDay(b.planned))
    check(typeof b.committed==='boolean')
    await db.query(`INSERT INTO public.pv_portal_orders(id,organization,site,order_ref,equipment,planned,committed)
      VALUES ($1,$2,$3,$4,$5,$6,$7)`,[target,b.organization,b.site,b.order,b.equipment,b.planned||null,b.committed])
  }else if(b.operation==='audience'){
    check(uuid(b.machine)&&reference(b.audience))
    await db.query('INSERT INTO public.pv_portal_scopes(id,machine,audience) VALUES ($1,$2,$3)',[target,b.machine,b.audience])
  }else{
    check(uuid(b.scope))
    await lockScope(db,b.scope.toLowerCase())
    const {rows:[scope]}=await db.query(`SELECT o.order_ref,o.equipment,o.site,o.organization,s.audience FROM public.pv_portal_scopes s
      JOIN public.pv_portal_orders o ON o.id=s.machine WHERE s.id=$1 AND NOT s.disabled`,[b.scope])
    check(scope && b.order===scope.order_ref && ['organization','site','equipment','audience'].every(key=>b[key]===scope[key]))
    if(['staff','reader'].includes(b.operation)){
      check(typeof b.expires==='string'&&b.expires.endsWith('Z')&&Date.parse(b.expires)>Date.now())
    }
    switch(b.operation){
      case 'prepare-activation':
        result=await nominate(db,b,target)
        break
      case 'cancel-activation':{
        check(uuid(b.target))
        target=b.target
        const {rows}=await db.query('UPDATE public.pv_setup_contact SET revoked=true WHERE id=$1 AND scope=$2 AND completed IS NULL AND NOT revoked RETURNING id',[target,b.scope])
        check(rows.length===1)
        break
      }
      case 'staff':
        check(uuid(b.tenant)&&uuid(b.principal)&&Array.isArray(b.roles)&&Array.isArray(b.rights))
        check([...b.roles,...b.rights].every(reference))
        await db.query(`INSERT INTO public.pv_portal_staff(id,scope,tenant,principal,roles,rights,expires)
          VALUES ($1,$2,$3,$4,$5,$6,$7)`,[target,b.scope,b.tenant,b.principal,b.roles,b.rights,b.expires])
        break
      case 'reader': {
        // Offline identity proofing only. Never trust an email or an Owner flag posted by a browser.
        check(uuid(b.customer)&&uuid(b.org)&&uuid(b.owner)&&b.verified===true)
        check(typeof b.email==='string'&&b.email.length<=254&&/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(b.email))
        const email=b.email.toLowerCase()
        await db.query('INSERT INTO public.pv_role_org(id,label,owner_id) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING',[b.org,b.organization,b.owner])
        await db.query('INSERT INTO public.pv_role_scope(scope,org) VALUES ($1,$2) ON CONFLICT DO NOTHING',[b.scope,b.org])
        const {rows}=await db.query(`SELECT 1 FROM public.pv_role_scope s JOIN public.pv_role_org o ON s.org=o.id
          WHERE s.scope=$1 AND o.id=$2 AND o.label=$3 AND o.owner_id=$4 AND NOT EXISTS
            (SELECT FROM public.pv_role_current WHERE org=$2 AND ((email=$5)<>(customer=$6)))`,
          [b.scope,b.org,b.organization,b.owner,email,b.customer])
        check(rows.length===1)
        await db.query('INSERT INTO public.pv_portal_readers(id,scope,customer,expires) VALUES ($1,$2,$3,$4)',
          [target,b.scope,b.customer,b.expires])
        await db.query('INSERT INTO public.pv_role_identity(reader,email,authority) VALUES ($1,$2,$3)',[target,email,b.authority])
        break
      }
      case 'source':
        validateSource(b.kind,b.facts)
        if(b.kind==='MS07')check(typeof b.facts.committed==='boolean')
        check(reference(b.evidence))
        await db.query('INSERT INTO public.pv_portal_sources(id,scope,kind,evidence,facts) VALUES ($1,$2,$3,$4,$5)',
          [target,b.scope,b.kind,b.evidence,JSON.stringify(b.facts)])
        break
      case 'disable':
        target=b.scope
        await db.query('UPDATE public.pv_portal_scopes SET disabled=true WHERE id=$1',[target])
        break
      case 'revoke':{
        check(uuid(b.target)&&['staff','readers','sources'].includes(b.table))
        target=b.target
        const {rows}=await db.query(`UPDATE public.pv_portal_${b.table} SET revoked=true
          WHERE id=$1 AND scope=$2 AND NOT revoked RETURNING id`,[target,b.scope])
        check(rows.length===1)
        break
      }
      default:check(false)
    }
  }
  await db.query(`INSERT INTO public.pv_portal_control(id,operator_name,operation,target,authority)
    VALUES ($1,$2,$3,$4,$5)`,[randomUUID(),operator,b.operation,target,b.authority])
  return result||target
}
export async function verifyGrants(db){
  const {rows:[platform]}=await db.query(`SELECT
    NOT has_table_privilege('web_app','public.pv_staff_platform','SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
    AND has_table_privilege('web_app','public.pv_staff_current','SELECT')
    AND NOT has_table_privilege('web_app','public.pv_staff_current','INSERT,UPDATE,DELETE') AS limited`)
  check(platform.limited)
  const {rows:[access]}=await db.query(`SELECT has_table_privilege('web_app','public.pv_staff_live','SELECT')
    AND NOT has_table_privilege('web_app','public.pv_staff_directory','INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER')
    AND NOT has_table_privilege('web_app','public.pv_staff_audit','SELECT,INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER')
    AND has_function_privilege('web_app','public.pv_staff_apply(text,uuid,uuid,uuid,int,text,jsonb)','EXECUTE') AS ok`)
  check(access.ok)
  const {rows}=await db.query(`SELECT relname, array_agg(priv ORDER BY priv) AS grants FROM pg_class
    CROSS JOIN unnest(ARRAY['DELETE','INSERT','REFERENCES','SELECT','TRIGGER','TRUNCATE','UPDATE']) priv
    WHERE relnamespace='public'::regnamespace AND relkind='r' AND relname LIKE 'pv_portal_%'
    AND has_table_privilege('web_app',oid,priv) GROUP BY relname`)
  const expected={sessions:'DELETE,INSERT,SELECT',log:'INSERT,SELECT',public:'INSERT,SELECT',
    orders:'SELECT',staff:'SELECT',readers:'SELECT',scopes:'SELECT',sources:'SELECT'}
  check(rows.length===Object.keys(expected).length)
  for(const {relname,grants} of rows)check(expected[relname.slice('pv_portal_'.length)]===grants.join(','))
}
async function main(mode){
  check(!process.env.VERCEL && ['rehearse','install','check','apply'].includes(mode))
  const record=mode==='apply'?JSON.parse(readFileSync(0,'utf8')):null
  const pool=await connect('web_dbadmin')
  try{
    const result=await transaction(pool,async db=>{
      if(mode==='rehearse'||mode==='install'){
        await db.query("SET LOCAL lock_timeout='2s'")
        for(const file of ['portal','customer-roles','equipment-access','staff-access','staff-directory','live-support'])await db.query(readFileSync(new URL('../server/'+file+'.sql',import.meta.url),'utf8'))
      }
      await verifyGrants(db)
      if(mode==='rehearse')throw rollback
      if(mode==='apply')return administer(db,record,userInfo().username)
      return 'grants confirmed'
    })
    console.log(result)
  }finally{await pool.end()}
}
const rollback=new Error('rollback')
if(process.argv[1]&&import.meta.url===pathToFileURL(realpathSync(process.argv[1])).href){
  main(process.argv[2]).catch(err=>{
    if(err===rollback)return console.log('Schema checked and rolled back')
    console.error('No confirmed change. Check control reference, scope and database status.',err.code||'')
    process.exitCode=1
  })
}
