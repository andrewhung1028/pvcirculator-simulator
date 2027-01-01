import {requireThat as check,ticket,uuid} from './portal-auth.js'
import {permission,rank,operations,transitionMember} from './customer-policy.js'

export function cleanOrder({membership:m,...order}){
  if(m.status==='invited')return {...order,invitation:{reader:m.reader,revision:m.revision,roles:m.assignment.admin?['R01']:m.assignment[m.phase].roles},phase:m.phase}
  const access=permission(m)
  check(access)
  return {...order,phase:m.phase,access,management:rank(m)}
}

// A group operation only covers previously verified memberships in the same organization.
// Show the exact set before saving. Every target must still pass the individual policy.
async function linked(db,me){
  if(rank(me)<2)return []
  const {rows}=await db.query(`SELECT to_jsonb(a) AS actor,to_jsonb(t) AS target,o.site,o.equipment,s.audience
    FROM public.pv_role_current a JOIN public.pv_role_current t ON t.scope=a.scope
    JOIN public.pv_portal_scopes s ON s.id=a.scope JOIN public.pv_portal_orders o ON o.id=s.machine
    WHERE a.org=$1 AND a.customer=$2 AND a.phase<>'hold' AND a.status='active'
    AND t.status IN ('active','suspended','invited') ORDER BY a.scope,t.reader`,[me.org,me.customer])
  return rows.filter(pair=>rank(pair.actor)>=2)
}
function group(rows,m,action){
  return rows.filter(({target:t,actor:a})=>t.customer===m.customer&&
    (action==='admin'?t.status==='active'&&!!t.assignment?.admin===!!m.assignment?.admin&&operations(a,t).includes('admin'):
      !t.owner&&!t.assignment?.admin&&operations(a,t).includes(t.status==='invited'?'withdraw':'revoke')))
}
function preview(pairs){
  return pairs.map(({target:t,site,equipment,audience})=>({reader:t.reader,revision:t.revision,phase:t.phase,site,equipment,audience}))
}

// Call inside the same scope transaction as staff updates and offline approval changes.
export async function team(db,ctx,b){
  const digest=ticket(ctx,'session')
  check(digest,401,'login_required')
  const {rows:[me]}=await db.query(`SELECT m.* FROM public.pv_ces_sessions u JOIN public.pv_role_current m
    ON m.customer=u.customer WHERE u.digest=$1 AND u.expires>clock_timestamp() AND m.scope=$2`,[digest,b.scope])
  check(me&&me.phase!=='hold')
  const accept=b.operation==='accept'&&me.status==='invited'&&b.reader===me.reader
  check(accept||rank(me)>0)
  if(b.action==='portal-team'){
    check(rank(me)>0)
    const {rows}=await db.query('SELECT * FROM public.pv_role_current WHERE scope=$1 ORDER BY email,reader',[me.scope])
    const related=await linked(db,me)
    const members=rows.map(m=>{
      const a=m.assignment||{}
      const record={reader:m.reader,email:m.email,owner:m.owner,self:me.reader===m.reader,revision:m.revision,
        status:m.status,expires:m.expires,until:a.until,admin:!!a.admin,operations:operations(me,m)}
      for(const p of me.phase==='post'?['post']:['pre','post']){
        record[p]=a[p]
        if(me.owner&&a.special?.[p])record[p+'Special']=a.special[p]
      }
      if(record.operations.includes('admin'))record.adminSites=preview(group(related,m,'admin'))
      if(rank(me)>=2&&record.operations.includes('revoke')&&!a.admin){
        const scopes=preview(group(related,m,'deactivate'))
        if(scopes.length>1){record.deactivateSites=scopes;record.operations.push('deactivate')}
      }
      return record
    })
    const {rows:history}=await db.query(`SELECT e.recorded,e.operation,e.revision,e.reader
      FROM public.pv_role_event e JOIN public.pv_portal_readers r ON r.id=e.reader
      WHERE r.scope=$1 ORDER BY e.recorded DESC LIMIT 50`,[me.scope])
    return {members,history,phase:me.phase,management:rank(me)}
  }
  check(uuid(b.reader)&&me.phase===b.current,409,'stale_version')
  const {rows:[target]}=await db.query('SELECT * FROM public.pv_role_current WHERE reader=$1 AND scope=$2',[b.reader,b.scope])
  check(target)
  if(['admin','deactivate'].includes(b.operation)){
    const promote=b.operation==='admin'
    check(rank(me)>=(promote?3:2))
    const pairs=group(await linked(db,me),target,b.operation)
    check(pairs.some(x=>x.target.reader===target.reader)&&target.revision===b.revision)
    if(!promote)check(pairs.length>1)
    if(pairs.length>1||b.sites)check(JSON.stringify(preview(pairs))===JSON.stringify(b.sites),409,'stale_version')
    for(const pair of pairs){
      const op=promote?'admin':pair.target.status==='invited'?'withdraw':'revoke'
      await save(db,digest,pair.actor,pair.target,{...b,operation:op,revision:pair.target.revision})
    }
    return {ok:true,revision:target.revision+1}
  }
  return save(db,digest,me,target,b)
}
async function save(db,digest,me,target,b){
  const assignment=transitionMember(me,target,b)
  const {rows}=await db.query(`INSERT INTO public.pv_role_event(reader,revision,actor,operation,assignment)
    SELECT t.reader,t.revision+1,a.reader,$4,$5 FROM public.pv_role_current a
    JOIN public.pv_role_current t ON t.scope=a.scope
    JOIN public.pv_ces_sessions u ON u.customer=a.customer
    WHERE a.reader=$1 AND t.reader=$2 AND t.revision=$3 AND u.digest=$6 AND u.expires>clock_timestamp()
    AND a.status=$7 AND t.status=$8 AND a.phase=$9 AND a.revision=$10 RETURNING revision`,
    [me.reader,target.reader,target.revision,b.operation,JSON.stringify(assignment),digest,me.status,target.status,me.phase,me.revision])
  check(rows.length===1,409,'stale_version')
  return {ok:true,revision:rows[0].revision}
}
