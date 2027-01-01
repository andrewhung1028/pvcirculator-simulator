import {createHash,randomBytes,randomUUID} from 'node:crypto'
import {requireThat as guard,uuid} from './portal-auth.js'
import {reference} from './portal-policy.js'

const digest=value=>createHash('sha256').update(value).digest('hex')
const proof=()=>randomBytes(18).toString('base64url')
const valid=value=>typeof value==='string'&&/^[a-zA-Z0-9_-]{24}$/.test(value)
const unavailable=ok=>guard(ok,401,'account_unavailable')

// Workstation only. The approver sends this separate code to the verified buyer email.
// The staff page has no ability to select or alter that email or recover this code.
export async function nominate(db,b,id){
  const check=ok=>guard(ok,400,'invalid_approval')
  check(uuid(b.issuer)&&uuid(b.org)&&b.verified===true&&typeof b.firstOwner==='boolean')
  check(reference(b.ms03)&&(!b.firstOwner||reference(b.ms02)))
  check(/^pvc-\d{2}-[a-z]{2}-(?!000)\d{3}$/i.test(b.equipment))
  check(typeof b.email==='string'&&b.email.length<=254&&/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(b.email))
  check(typeof b.expires==='string'&&b.expires.endsWith('Z')&&Date.parse(b.expires)>Date.now())
  const code=proof()
  await db.query(`INSERT INTO public.pv_setup_contact(id,scope,issuer,org,email,first_owner,authority,equipment,organization,order_ref,site,audience,
    code_hash,valid_until,access_until) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,
    least(clock_timestamp()+interval '7 days',$14::timestamptz),$14)`,
    [id,b.scope,b.issuer,b.org,b.email.toLowerCase(),b.firstOwner,[b.authority,b.ms03,b.firstOwner?b.ms02:''].filter(Boolean).join(' / '),
      b.equipment,b.organization,b.order,b.site,b.audience,digest(code),b.expires])
  const {rows}=await db.query(`SELECT id FROM public.pv_setup_pending a WHERE a.id=$1
    AND NOT EXISTS(SELECT FROM public.pv_role_current r WHERE r.org=a.org AND r.email=a.email)`,[id])
  check(rows.length===1)
  return {id,verificationCode:code}
}
export async function authorizedContacts(db,order){
  const {rows}=await db.query(`SELECT id,email,first_owner,valid_until,issue,
    CASE WHEN issue IS NOT NULL THEN deadline END AS expires FROM public.pv_setup_pending
    WHERE scope=$1 AND issuer=$2 ORDER BY email`,[order.id,order.grant_id])
  return rows
}
export async function issuePassword(db,order,b){
  guard(uuid(b.contact)&&(!b.previous||uuid(b.previous)),400,'invalid_contact')
  const password=proof()
  const result=await db.query(`INSERT INTO public.pv_setup_issue(id,contact,digest)
    SELECT $1,id,$2 FROM public.pv_setup_pending WHERE scope=$3 AND issuer=$4 AND id=$5
    AND issue IS NOT DISTINCT FROM $6::uuid`,[randomUUID(),digest(password),order.id,order.grant_id,b.contact,b.previous||null])
  guard((result.rowCount??result.affectedRows)===1,409,'stale_version')
  const {rows:[issued]}=await db.query('SELECT deadline FROM public.pv_setup_pending WHERE id=$1 AND digest=$2',[b.contact,digest(password)])
  guard(issued,409,'stale_version')
  return {account:order.equipment.toLowerCase().replace(/-([a-z]{2})-/,(_,country)=>'-'+country.toUpperCase()+'-')+'@pvcirculator.com',password,expires:issued.deadline}
}
export async function activation(db,b,verify){
  unavailable(typeof b.equipment==='string'&&b.equipment.length<80&&valid(b.password))
  const {rows:[record]}=await db.query(`SELECT id,email,issue,first_owner FROM public.pv_setup_pending
    WHERE account=$1 AND digest=$2 AND deadline>clock_timestamp() AND ($3::text IS NULL OR code_hash=$3)`,
    [b.equipment.trim().toLowerCase(),digest(b.password),verify?digest(valid(b.code)?b.code:''):null])
  unavailable(record)
  if(verify)unavailable(typeof b.asAdmin==='boolean'&&(!b.asAdmin||record.first_owner))
  return record
}
