import matrix from './staff-matrix.json' with {type:'json'}
import {ticket,directory,uuid,requireThat as guard} from './portal-auth.js'
import {validDay,reference} from './portal-policy.js'

const eligible=[[0,1,2],[3,6],[],[0,2,3],[],[4,5],[],[4],[],[4,5],[6],[8]]
const valid=v=>guard(v,400,'invalid_assignment')
const index=(i,n=12)=>typeof i==='string'&&/^([0-9]|1[01])$/.test(i)&&Number(i)<n
const day=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei'}).format(new Date())
const list=(v,max)=>Array.isArray(v)&&new Set(v).size===v.length&&v.every(i=>Number.isInteger(i)&&i>=0&&i<max)
export function normalize(x,scopes){
  valid(x&&typeof x==='object'&&index(x.r)&&index(x.dept)&&index(x.type,3)&&index(x.phase,2))
  valid(reference(x.name)&&reference(x.why)&&reference(x.mail)&&/^[^@\s]+@[^@\s.]+(?:\.[^@\s.]+)+$/.test(x.mail))
  valid(validDay(x.start)&&validDay(x.end)&&x.end>=x.start&&x.end>=day())
  const r=Number(x.r),role='M'+String(r+1).padStart(2,'0')
  valid(list(x.deny,75)&&list(x.extra,10)&&x.extra.every(i=>eligible[r].includes(i)))
  valid(typeof x.delegate==='boolean'&&(!x.delegate||r!==0&&index(x.team)))
  const pattern=matrix[10+Number(x.phase)][r]+matrix[12][r]
  valid(x.deny.every(i=>pattern[i]==='1'))
  const actions=[]
  for(let i=0;i<pattern.length;i++){
    if(pattern[i]!=='1'||x.deny.includes(i))continue
    if(i%5>0&&i%5<4&&pattern[i-i%5]==='1'&&!actions.includes(i-i%5))continue
    actions.push(i)
  }
  const result={name:x.name.trim(),mail:x.mail.toLowerCase(),r:x.r,role,dept:x.dept,type:x.type,
    level:x.level,scope:'',phase:x.phase,start:x.start,end:x.end,why:x.why.trim(),deny:x.deny,actions,
    extra:x.extra,delegate:x.delegate,team:x.delegate?x.team:''}
  if(x.level!==''){
    valid(index(x.level,6)&&matrix.scope[r][x.level]!=='0')
    if(x.level!=='0'){
      const s=scopes.find(s=>s.id===x.scope&&s.phase===x.phase)
      guard(s,409,'scope_changed')
      Object.assign(result,{scope:s.id,company:s.organization,site:s.site,order:s.order_ref,equipment:s.equipment,audience:s.audience})
      if(x.level==='5'){valid(reference(x.task));result.task=x.task.trim()}
    }
  }
  return result
}
const limited=(x,team)=>x&&x.dept===team&&!x.delegate&&x.r!=='0'&&x.level===''&&!x.extra.length
function item(row,actor){
  const x=row.state==='waiting'?row.pending:row.assignment
  const status=row.state==='waiting'?'Pending review':row.state==='revoked'?'Revoked':row.state==='suspended'?'Suspended':
    x.end<day()?'Expired':x.start>day()?'Scheduled':'Active'
  return {...x,status,principal:row.principal,revision:row.revision,pending:row.pending,
    canApprove:!!row.pending&&actor.principal!==row.requester&&actor.principal!==row.principal}
}
export async function manageStaff(db,b,ctx){
  const {tenant,client}=directory(ctx),key=ticket(ctx,'employee')
  guard(key,401,'login_required')
  const write=b.action==='portal-staff-change'
  if(write)await db.query('SELECT pg_advisory_xact_lock(73284601)')
  const {rows:[actor]}=await db.query(`SELECT a.* FROM public.pv_staff_live a JOIN public.pv_portal_sessions u
    USING(tenant,client_id,principal) WHERE u.digest=$1 AND tenant=$2 AND client_id=$3
    AND u.expires>clock_timestamp()`,[key,tenant,client])
  guard(actor,401,'login_required')
  const root=actor.role_code==='M01',team=root?null:actor.assignment?.team
  guard(root||actor.assignment?.delegate&&index(team))
  const {rows}=await db.query('SELECT * FROM public.pv_staff_directory WHERE tenant=$1 AND client_id=$2 ORDER BY email',[tenant,client])
  const visible=rows.filter(x=>x.principal!==actor.principal&&(root||!x.pending&&limited(x.assignment,team)))
  const scopes=root?(await db.query("SELECT * FROM public.pv_staff_scopes WHERE phase<>'hold' ORDER BY organization,site,order_ref,equipment,audience")).rows:[]
  if(!write)return {team,scopes,items:visible.map(x=>item(x,actor)),actor:actor.principal,email:actor.email}
  const {op,revision}=b
  valid(['assign','suspend','revoke','withdraw','approve'].includes(op)&&uuid(b.principal)&&Number.isSafeInteger(revision)&&revision>=0)
  const target=b.principal.toLowerCase()
  guard(actor.principal!==target,403,'self_assignment')
  const before=rows.find(x=>x.principal===target)
  guard(!before||visible.includes(before))
  guard(revision===(before?.revision||0),409,'stale_version')
  const {rows:[protectedRole]}=await db.query(`SELECT 1 FROM public.pv_staff_current WHERE tenant=$1 AND client_id=$2 AND
    (principal=$3 OR lower(email)=lower($4))
    UNION ALL SELECT 1 FROM public.pv_portal_staff WHERE tenant=$1 AND principal=$3 AND NOT revoked AND expires>clock_timestamp()
    AND id IS DISTINCT FROM $5::uuid LIMIT 1`,[tenant,client,target,typeof b.data?.mail==='string'?b.data.mail:'',before?.grant_id||null])
  guard(!protectedRole,403,'protected_identity')
  let data=null
  if(op==='assign'){
    guard(!before?.pending,409,'in_review')
    data=normalize(b.data,scopes)
    guard(root||limited(data,team)&&data.end<=actor.assignment.end)
    guard(!rows.some(x=>x.principal!==target&&x.email===data.mail),409,'duplicate_identity')
    guard(!before||before.email===data.mail,409,'identity_changed')
    guard(before||data.start>=day(),400,'invalid_dates')
  }else{
    guard(before,409,'stale_version')
    if(op==='approve'||op==='withdraw'){
      guard(root&&before.pending)
      if(op==='approve'){
        guard(before.requester!==actor.principal,403,'independent_review')
        const check=normalize(before.pending,scopes)
        guard(['scope','company','site','equipment','order','audience'].every(k=>check[k]===before.pending[k]),409,'scope_changed')
      }
    }else guard(before.state==='active'||op==='revoke'&&before.state==='suspended',409,'invalid_transition')
  }
  const affected=[before?.assignment.scope,data?.scope,before?.pending?.scope].filter(Boolean)
  for(const scope of [...new Set(affected)].sort())await db.query('SELECT pg_advisory_xact_lock(hashtext($1))',[scope])
  const {rows:[result]}=await db.query('SELECT public.pv_staff_apply($1,$2,$3,$4,$5,$6,$7) AS revision',
    [key,tenant,client,target,revision,op,data?JSON.stringify(data):null])
  return {ok:true,revision:result.revision}
}
