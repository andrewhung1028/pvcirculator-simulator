import {remembered,remember,forget,endSessions,expireSessions} from './quick-signin.js'
import * as oidc from 'openid-client'
import { createHash, randomBytes } from 'node:crypto'

export const uuid = value => typeof value === 'string' && /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(value)
export function requireThat(ok, status=403, message='forbidden') {
  if (!ok) throw Object.assign(Error(message), {status})
}
const hash = token => createHash('sha256').update(token).digest('hex')
const secret = () => randomBytes(32).toString('base64url')
const host = 'https://www.pvcirculator.com'
const redirect = host+'/portal.html'
export function ticket({cookie='',origin}, name) {
  const prefix = (origin?.startsWith('https:')?'__Host-pvc-':'pvc-')+name+'='
  const raw = cookie.split(';').map(v=>v.trim()).find(v=>v.startsWith(prefix))?.slice(prefix.length)
  return /^[a-zA-Z0-9_-]{43}$/.test(raw||'') ? hash(raw) : null
}
const cookie = (name,key,life) => '__Host-pvc-'+name+'='+key+'; Path=/; HttpOnly; SameSite=Strict; Secure; Max-Age='+life
export function directory({origin,env={}}) {
  const tenant=env.PVC_ENTRA_TENANT_ID, client=env.PVC_ENTRA_CLIENT_ID
  requireThat(origin===host && uuid(tenant) && uuid(client) && env.PVC_ENTRA_CLIENT_SECRET?.trim(),503,'directory_unavailable')
  return {tenant:tenant.toLowerCase(),client:client.toLowerCase()}
}
export async function authenticate(db,body,ctx) {
  const {tenant,client}=directory(ctx)
  const {setCookie}=ctx
  const pending=ticket(ctx,'login')
  if(body.action==='portal-signout'){
    await endSessions(db,ctx,ticket)
    setCookie([...expireSessions(ctx),...(body.switchAccount===true?[forget()]:[])])
    return {ok:true}
  }
  const issuer = 'https://login.microsoftonline.com/'+tenant+'/v2.0'
  const config = async()=>oidc.discovery(new URL(issuer),client,ctx.env.PVC_ENTRA_CLIENT_SECRET,
    undefined,{execute:[oidc.enableNonRepudiationChecks],timeout:8})
  if(body.action==='portal-login'){
    const hint=body.quick===true?await remembered(ctx):null
    if(body.quick===true)requireThat(hint?.kind==='staff',401,'device_expired')
    const verifier=oidc.randomPKCECodeVerifier(),state=oidc.randomState(),nonce=oidc.randomNonce()
    const url = oidc.buildAuthorizationUrl(await config(),{redirect_uri:redirect, scope:'openid profile',
      response_mode:'fragment',code_challenge:await oidc.calculatePKCECodeChallenge(verifier),
      code_challenge_method:'S256',state,nonce,...(hint?{}:{prompt:'select_account'})})
    const key=secret()
    await db.query('DELETE FROM public.pv_portal_sessions WHERE expires<=now() OR digest=$1',[pending])
    await db.query(`INSERT INTO public.pv_portal_sessions(digest,tenant,client_id,challenge,expires)
      VALUES ($1,$2,$3,$4,now()+interval '5 minutes')`,[hash(key),tenant,client,JSON.stringify({state,nonce,verifier,expected:hint?.sub,remember:body.remember===true})])
    setCookie([cookie('login',key,300)])
    return {url:url.href}
  }
  requireThat(body.action==='portal-return' && pending && typeof body.code==='string' && typeof body.state==='string',401,'login_required')
  const {rows:[challenge]}=await db.query(`DELETE FROM public.pv_portal_sessions
    WHERE digest=$1 AND tenant=$2 AND client_id=$3 AND expires>now() AND challenge IS NOT NULL RETURNING challenge`,[pending,tenant,client])
  requireThat(challenge && challenge.challenge.state===body.state,401,'login_required')
  const {state,nonce,verifier}=challenge.challenge
  const url=new URL(redirect)
  url.search=new URLSearchParams({code:body.code,state}).toString()
  const token=await oidc.authorizationCodeGrant(await config(),url,{
    expectedNonce:nonce,expectedState:state,pkceCodeVerifier:verifier,idTokenExpected:true
  }).catch(()=>null)
  const claims=token?.claims()
  requireThat(claims?.iss===issuer && claims.tid===tenant && uuid(claims.oid) && claims.aud===client,401,'login_required')
  const expected=challenge.challenge.expected
  if(expected)requireThat((await remembered(ctx))?.sub===expected&&claims.oid===expected,401,'account_mismatch')
  const key=secret()
  const {rows}=await db.query(`INSERT INTO public.pv_portal_sessions(digest,tenant,client_id,principal,expires)
    SELECT $1,$2,$3,$4,least(now()+interval '30 minutes',to_timestamp($5)) WHERE EXISTS (
      SELECT FROM public.pv_staff_grants g JOIN public.pv_portal_scopes s ON s.id=g.scope
      WHERE g.tenant=$2 AND (g.client_id IS NULL OR g.client_id=$3) AND g.principal=$4 AND NOT s.disabled AND NOT g.revoked AND g.expires>now()
    ) OR EXISTS (
      SELECT FROM public.pv_staff_live p WHERE p.tenant=$2 AND p.client_id=$3 AND p.principal=$4
    ) RETURNING expires`,[hash(key),tenant,client,claims.oid,claims.exp])
  requireThat(rows.length,403,'staff_access_required')
  const preference=expected?[]:[challenge.challenge.remember?await remember(db,ctx,'staff',claims.oid):forget()]
  await endSessions(db,ctx,ticket)
  setCookie([cookie('employee',key,1800),...expireSessions(ctx,'employee'),...preference])
  return {ok:true}
}
