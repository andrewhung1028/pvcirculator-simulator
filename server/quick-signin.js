import {hkdfSync} from 'node:crypto'
import {EncryptJWT,jwtDecrypt} from 'jose'

// This cookie is a preference. A remembered subject must never serve as a session.
const lifetime=30*86400
const audience='pvc-device-v1'
function key({origin,env={}}){
  if(!env.PVC_ENTRA_CLIENT_SECRET||origin!=='https://www.pvcirculator.com')return
  const salt=[origin,env.PVC_ENTRA_TENANT_ID,env.PVC_ENTRA_CLIENT_ID].join('/')
  return new Uint8Array(hkdfSync('sha256',env.PVC_ENTRA_CLIENT_SECRET,salt,audience,32))
}
const device=(value,seconds)=>'__Host-pvc-device='+value+'; Max-Age='+seconds+'; Path=/; Secure; HttpOnly; SameSite=Strict'
export const forget=()=>device('',0)
export async function remembered(ctx){
  const raw=ctx.cookie?.split(';').map(v=>v.trim()).find(v=>v.startsWith('__Host-pvc-device='))?.slice('__Host-pvc-device='.length)
  if(!raw||raw.length>2048||!key(ctx))return null
  try{
    const {payload:p}=await jwtDecrypt(raw,key(ctx),{audience,keyManagementAlgorithms:['dir'],contentEncryptionAlgorithms:['A256GCM'],maxTokenAge:lifetime,requiredClaims:['exp','sub']})
    return ['customer','staff'].includes(p.kind)&&typeof p.label==='string'?p:null
  }catch{return null}
}
export const describe=p=>p?{kind:p.kind,label:p.label,until:p.exp*1000}:null
function mask(email,fallback){
  const [name,domain]=String(email||'').split('@')
  if(!name||!domain)return fallback
  return name.slice(0,1)+'•••@'+domain.slice(0,1)+'•••'+(domain.includes('.')?domain.slice(domain.lastIndexOf('.')):'')
}
export async function remember(db,ctx,kind,id){
  const secret=key(ctx)
  if(!secret)return forget()
  const staff=kind==='staff'
  const {rows:[row]}=staff?
    await db.query('SELECT email FROM public.pv_staff_live WHERE principal=$1 AND tenant=$2 AND client_id=$3 LIMIT 1',
      [id,ctx.env.PVC_ENTRA_TENANT_ID,ctx.env.PVC_ENTRA_CLIENT_ID]):
    await db.query('SELECT email FROM public.pv_role_current WHERE customer=$1 AND status IN (\'active\',\'invited\') ORDER BY reader LIMIT 1',[id])
  const label=mask(row?.email,staff?'Microsoft work account':'Personal passkey')
  const value=await new EncryptJWT({kind,label}).setProtectedHeader({alg:'dir',enc:'A256GCM'})
    .setSubject(id).setAudience(audience).setIssuedAt().setExpirationTime(Math.floor(Date.now()/1000)+lifetime).encrypt(secret)
  return device(value,lifetime)
}
// Delete both kinds of session and outstanding sign-in challenges for this browser only.
export async function endSessions(db,ctx,ticket){
  const keys=['session','challenge','employee','login'].map(name=>ticket(ctx,name))
  if(!keys.some(Boolean))return
  await db.query(`WITH removed AS (DELETE FROM public.pv_ces_sessions WHERE digest IN ($1,$2))
    DELETE FROM public.pv_portal_sessions WHERE digest IN ($3,$4)`,keys)
}
export function expireSessions(ctx,keep){
  const secure=ctx.origin.startsWith('https:')
  return ['session','challenge','employee','login'].filter(name=>name!==keep).map(name=>
    (secure?'__Host-pvc-':'pvc-')+name+'=; Max-Age=0; Path=/; HttpOnly; SameSite=Strict'+(secure?'; Secure':''))
}
