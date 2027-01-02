import {remember} from './quick-signin.js'
import {matches,library,download} from './handover.js'
import {manageStaff} from './staff-directory.js'
import {authorizedContacts,issuePassword} from './equipment-access.js'
import {cleanOrder,team} from './customer-team.js'
import {authenticate, directory, requireThat as guard, ticket, uuid} from './portal-auth.js'
import {outcomes, choices, compare, transition} from './portal-policy.js'

export async function transaction(db,fn){
  if(typeof db.transaction==='function')return db.transaction(fn)
  const client=await db.connect()
  try{
    await client.query('BEGIN')
    const result=await fn(client)
    await client.query('COMMIT')
    return result
  }catch(error){
    await client.query('ROLLBACK')
    throw error
  }finally{client.release()}
}
// All changes to a scoped ACL, evidence or publication use the same lock.
export const lockScope=(db,id)=>db.query('SELECT pg_advisory_xact_lock(hashtext($1))',[id])
const labels='s.id, o.organization, o.site, o.order_ref, o.equipment, s.audience'
const visible=`SELECT v.kind,v.edition AS revision,v.display,v.published FROM (
  SELECT DISTINCT ON (kind) kind,revision,edition,display,published,source,scope
  FROM public.pv_portal_public WHERE scope=s.id ORDER BY kind,revision DESC
) v LEFT JOIN public.pv_portal_sources e ON e.id=v.source AND e.scope=v.scope
WHERE v.display IS NOT NULL AND (v.source IS NULL OR e.revoked=false)`

async function customer(db,ctx){
  const session=ticket(ctx,'session')
  guard(session,401,'login_required')
  // Resolve the passkey, membership and latest visible versions in a single statement.
  const {rows:[data]}=await db.query(`SELECT u.customer AS account,coalesce((
    SELECT jsonb_agg(entry) FROM (
      SELECT ${labels},to_jsonb(g) AS membership,
        CASE WHEN g.status='active' THEN coalesce((SELECT jsonb_agg(item) FROM (${visible}) item),'[]'::jsonb)
        ELSE '[]'::jsonb END AS updates
      FROM public.pv_role_current g JOIN public.pv_portal_scopes s ON s.id=g.scope
      JOIN public.pv_portal_orders o ON s.machine=o.id
      WHERE g.customer=u.customer AND g.phase<>'hold' AND
        ((g.status='active' AND (g.owner OR g.assignment->>'admin'='true' OR jsonb_array_length(g.assignment->g.phase->'roles')>0))
         OR (g.status='invited' AND g.assignment->g.phase IS NOT NULL))
      ORDER BY o.order_ref,o.equipment,s.audience
    ) entry),'[]'::jsonb) AS orders
    FROM public.pv_ces_sessions u WHERE u.digest=$1 AND u.customer IS NOT NULL AND u.expires>clock_timestamp()`,[session])
  guard(data,401,'login_required')
  return {account:data.account,orders:data.orders.map(cleanOrder).map(o=>
    matches(o)&&o.access?.rights.includes(30)?{...o,manualPack:true}:o)}
}
async function assignments(db,ctx,id){
  const {tenant,client}=directory(ctx),key=ticket(ctx,'employee')
  guard(key,401,'login_required')
  const {rows}=await db.query(`SELECT ${labels},o.planned::text,o.committed,g.id AS grant_id,g.principal,g.roles,g.rights,g.assignment->'actions' AS permissions
    FROM public.pv_portal_sessions u JOIN public.pv_staff_grants g ON u.tenant=g.tenant AND u.principal=g.principal AND (g.client_id IS NULL OR g.client_id=u.client_id)
    JOIN public.pv_portal_scopes s ON s.id=g.scope JOIN public.pv_portal_orders o ON o.id=s.machine
    WHERE u.digest=$1 AND u.tenant=$2 AND u.client_id=$3 AND u.expires>clock_timestamp()
    AND NOT s.disabled AND NOT g.revoked AND g.expires>clock_timestamp() AND ($4::uuid IS NULL OR s.id=$4)
    ORDER BY o.order_ref,o.equipment,s.audience`,[key,tenant,client,id||null])
  // The platform role never supplies a scoped assignment, even for a known order ID.
  if(id)guard(rows.length,401,'login_required')
  return rows.map(({permissions,...o})=>{
    if(!permissions)return o
    // Retain assignment labels for the scope picker, not delivery terms.
    if(!permissions.includes(55)){delete o.planned;delete o.committed}
    return {...o,permissions,...(matches(o)&&permissions.includes(30)?{manualPack:true}:{})}
  })
}
async function staffHome(db,ctx){
  const orders=await assignments(db,ctx)
  const {tenant,client}=directory(ctx)
  const {rows:[platform]}=await db.query(`SELECT p.role_code AS role,p.email,p.assignment
    FROM public.pv_portal_sessions u JOIN public.pv_staff_live p
    ON (p.tenant,p.client_id,p.principal)=(u.tenant,u.client_id,u.principal)
    WHERE u.digest=$1 AND u.tenant=$2 AND u.client_id=$3 AND u.expires>clock_timestamp()`,
    [ticket(ctx,'employee'),tenant,client])
  guard(orders.length||platform,401,'login_required')
  if(!platform)return {orders}
  const {assignment,...identity}=platform
  if(assignment){
    identity.delegate=assignment.delegate
    identity.actions=assignment.actions
    identity.until=assignment.end
  }
  return {orders,platform:identity}
}
async function snapshot(db,ctx,scope){
  const [order]=await assignments(db,ctx,scope)
  const {tenant}=directory(ctx)
  const actor={id:order.grant_id,principal:order.principal,rights:order.rights}
  const {rows:active}=await db.query(`SELECT id FROM public.pv_staff_grants
    WHERE scope=$1 AND tenant=$2 AND NOT revoked AND expires>clock_timestamp()`,[scope,tenant])
  const {rows:sources}=await db.query('SELECT id,kind,evidence,facts FROM public.pv_portal_sources WHERE scope=$1 AND NOT revoked',[scope])
  const {rows:heads}=await db.query(`SELECT DISTINCT ON (kind) kind,revision,state FROM public.pv_portal_log
    WHERE scope=$1 ORDER BY kind,revision DESC`,[scope])
  const {rows:[clock]}=await db.query(`SELECT clock_timestamp() AS instant, EXISTS (SELECT FROM public.pv_role_active WHERE scope=$1) AS readers`,[scope])
  const now=new Date(clock.instant).toISOString()
  return {actor,order,active,sources,heads,now,readers:clock.readers}
}
async function overview(db,ctx,id){
  const {actor,order,sources,heads,now,readers,active}=await snapshot(db,ctx,id)
  const can=i=>!order.permissions||order.permissions.includes(i)
  if(!can(55))return {order,cards:[],readers:false,history:[],activation:[],sources:[]}
  const cards=outcomes.filter(k=>k!=='CS06'||can(70)).map(kind=>{
    const {state={},revision=0}=heads.find(h=>h.kind===kind)||{}
    const revoked=x=>!!x?.source && !sources.some(src=>src.id===x.source)
    const blocked=x=>revoked(x)||x?.grants.some(g=>!active.some(a=>a.id===g))
    const options=choices(kind,state,actor,now).filter(op=>{
      if(op==='submit')return !blocked(state.draft)
      if(['verify','approve','publish'].includes(op))return !blocked(state.pending)&&(op!=='publish'||readers)
      return true
    })
    return {kind,revision,...state,...compare(kind,state,now),options,hidden:revoked(state.visible),
      blocked:!!(blocked(state.pending)||blocked(state.draft))}
  })
  const {rows:history}=await db.query(`SELECT l.kind,l.revision,l.created,l.operation,l.evidence,l.actor,p.edition,
    CASE WHEN l.operation='record' THEN l.state->'draft'->>'display' ELSE p.display END AS display
    FROM public.pv_portal_log l LEFT JOIN public.pv_portal_public p USING(scope,kind,revision)
    WHERE l.scope=$1 ORDER BY l.created DESC,l.revision DESC LIMIT 100`,[id])
  const visibleHistory=can(40)?history.filter(h=>h.kind!=='CS06'||can(70)):[]
  const availableSources=order.permissions?sources.filter(x=>x.kind==='CS03'||x.kind==='CS05'):sources
  return {order,cards,readers,history:visibleHistory,activation:can(50)?await authorizedContacts(db,order):[],sources:availableSources.map(({id,kind,evidence})=>({id,kind,evidence}))}
}
async function write(db,ctx,b){
  const {scope,kind}=b
  guard(outcomes.includes(kind)&&Number.isSafeInteger(b.revision),400,'invalid_report')
  await lockScope(db,scope)
  const {actor,active,sources,order,heads,now,readers}=await snapshot(db,ctx,scope)
  if(order.permissions)guard(order.permissions.includes(55)&&order.permissions.includes(57)&&kind!=='CS06'&&!b.committed)
  const prior=heads.find(h=>h.kind===kind)
  guard((prior?.revision||0)===b.revision,409,'stale_version')
  const revision=b.revision+1
  const state=transition(kind,prior?.state||{},b,actor,active,sources,order,now)
  const publishing=b.operation==='publish'
  if(publishing)guard(readers,403,'audience_required')
  await db.query(`INSERT INTO public.pv_portal_log(scope,kind,revision,actor,operation,evidence,state,created)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,[scope,kind,revision,actor.id,b.operation,b.evidence,JSON.stringify(state),now])
  if(publishing||b.operation==='withdraw'){
    const display=state.visible?.display||null
    const {rows:[receipt]}=await db.query(`INSERT INTO public.pv_portal_public(scope,kind,revision,published,display,source,edition)
      SELECT $1,$2,$3,$4,$5,$6,coalesce(max(edition),0)+1 FROM public.pv_portal_public WHERE scope=$1 AND kind=$2
      RETURNING edition`,[scope,kind,revision,now,display,state.visible?.source||null])
    const {rows}=await db.query(`SELECT p.* FROM public.pv_portal_scopes s CROSS JOIN LATERAL (${visible}) p
      WHERE s.id=$1 AND NOT s.disabled AND p.kind=$2`,[scope,kind])
    guard(publishing?rows.length===1 && rows[0].revision===receipt.edition && rows[0].display===display:!rows.length,503,'readback_failed')
  }
  return {ok:true,revision}
}
export async function portal(db,body,ctx){
  guard(ctx.origin==='https://www.pvcirculator.com'||(ctx.sandbox&&new URL(ctx.origin).hostname==='localhost'))
  switch(body.action){
    case 'portal-staff-list':case 'portal-staff-change':return transaction(db,conn=>manageStaff(conn,body,ctx))
    case 'portal-login':case 'portal-signout':case 'portal-return':return authenticate(db,body,ctx)
    case 'portal-remember':{
      let id
      if(body.kind==='staff'){
        await staffHome(db,ctx)
        const {rows:[user]}=await db.query('SELECT principal FROM public.pv_portal_sessions WHERE digest=$1 AND expires>now()',[ticket(ctx,'employee')])
        id=user?.principal
      }else if(body.kind==='customer')id=(await customer(db,ctx)).account
      guard(id,401,'login_required')
      ctx.setCookie([await remember(db,ctx,body.kind,id)])
      return {ok:true}
    }
    case 'portal-customer':return customer(db,ctx)
    case 'portal-orders':return staffHome(db,ctx)
    case 'portal-handover':{
      // Platform administrators can preview the generic model pack only.
      if(body.mode==='catalogue'){
        const {platform}=await staffHome(db,ctx)
        guard(platform?.role==='M01'&&(!platform.actions||platform.actions.includes(34))&&!body.scope&&!body.file)
        return {library:library(),preview:true}
      }
      guard(uuid(body.scope)&&['staff','customer'].includes(body.mode),400,'invalid_scope')
      const staff=body.mode==='staff'
      const orders=staff?await assignments(db,ctx,body.scope):(await customer(db,ctx)).orders
      const order=orders.find(o=>o.id===body.scope)
      const rights=staff?order?.permissions:order?.access?.rights
      guard(rights?.includes(30))
      if(body.file!==undefined){
        guard(matches(order)&&rights.includes(31))
        return download(body.file)
      }
      return {library:matches(order)?library():null,canDownload:rights.includes(31)}
    }
    case 'portal-issue':case 'portal-team':case 'portal-member':case 'portal-overview':case 'portal-change':
      guard(uuid(body.scope),400,'invalid_scope')
      body={...body,scope:body.scope.toLowerCase()}
      return transaction(db,async conn=>{
        if(body.action==='portal-change')return write(conn,ctx,body)
        if(body.action==='portal-member'&&['admin','deactivate'].includes(body.operation)){
          // Stable lock order for multi-site decisions. The actor and every revision are checked afterwards.
          const {rows}=await conn.query(`SELECT s.scope FROM public.pv_role_scope s
            JOIN public.pv_role_scope t ON t.org=s.org JOIN public.pv_role_active a ON a.scope=t.scope
            JOIN public.pv_ces_sessions u ON u.customer=a.customer
            WHERE t.scope=$1 AND u.digest=$2 AND u.expires>clock_timestamp() AND
            (a.owner OR a.assignment->>'admin'='true') ORDER BY s.scope`,[body.scope,ticket(ctx,'session')])
          guard(rows.length)
          for(const row of rows)await lockScope(conn,row.scope)
        }else await lockScope(conn,body.scope)
        if(body.action==='portal-issue'){
          const [order]=await assignments(conn,ctx,body.scope)
          if(order.permissions)guard(order.permissions.includes(50)&&order.permissions.includes(55))
          return issuePassword(conn,order,body)
        }
        return body.action==='portal-overview'?overview(conn,ctx,body.scope):team(conn,ctx,body)
      })
    default:guard(false,400,'invalid_action')
  }
}
