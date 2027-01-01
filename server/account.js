import {remembered,remember,describe,forget,endSessions,expireSessions} from './quick-signin.js'
import {ticket as digest} from './portal-auth.js'
import {activation} from './equipment-access.js'
import {transaction} from './portal.js'
import {createHash,randomBytes} from 'node:crypto'
import {generateRegistrationOptions,generateAuthenticationOptions,verifyRegistrationResponse,verifyAuthenticationResponse} from '@simplewebauthn/server'
import {sheetKey} from './marketing.js'

const hash=key=>createHash('sha256').update(key).digest('hex')
function deny(){throw Object.assign(Error('account_unavailable'),{status:401})}
const ticket=()=>randomBytes(32).toString('base64url')
export async function account(db,body,ctx){
  const {origin,cookie='',setCookie}=ctx
  // This context is supplied only after the request handler verifies the origin.
  if(!origin||!setCookie)deny()
  const rpID=new URL(origin).hostname
  const secure=origin.startsWith('https:')
  if(!secure&&rpID!=='localhost')deny()
  const prefix=secure?'__Host-pvc-':'pvc-'
  const get=name=>hash(cookie.split(';').map(v=>v.trim()).find(v=>v.startsWith(prefix+name+'='))?.split('=')[1]||'')
  const make=(name,key,seconds)=>prefix+name+'='+key+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+seconds+(secure?'; Secure':'')
  const session=get('session')
  if(body.action==='account-activation'||body.register===true){
    if(origin!=='https://www.pvcirculator.com'||typeof body.equipment!=='string')deny()
    if(body.action==='account-activation'){
      const {first_owner}=await activation(db,body,false)
      return {firstOwner:first_owner}
    }
  }
  if(body.action==='account-options'){
    const approved=body.register===true?await activation(db,body,true):null
    const enrollment=approved?.id||null
    let expected,allowCredentials
    if(!enrollment&&body.quick===true){
      const hint=await remembered(ctx)
      if(hint?.kind!=='customer')deny()
      expected=hint.sub
      const {rows:[saved]}=await db.query('SELECT credential FROM public.pv_ces_customers WHERE id=$1',[expected])
      if(!saved)deny()
      allowCredentials=[{id:saved.credential}]
    }
    const options=enrollment?await generateRegistrationOptions({
      rpName:'PV Circulator',rpID,userID:Buffer.from(enrollment),userName:approved.email,
      authenticatorSelection:{residentKey:'required',userVerification:'required'},attestationType:'none'
    }):await generateAuthenticationOptions({rpID,userVerification:'required',allowCredentials})
    const key=ticket()
    const prepare=async conn=>{
      await conn.query('DELETE FROM public.pv_ces_sessions WHERE expires<=now()')
      await conn.query(`INSERT INTO public.pv_ces_sessions(digest,challenge,enrollment,expires)
        VALUES ($1,$2,$3,now()+interval '3 minutes')`,[hash(key),expected?options.challenge+':'+expected:options.challenge,enrollment])
      if(approved)await conn.query('INSERT INTO public.pv_setup_attempt(challenge_hash,issue,as_admin) VALUES ($1,$2,$3)',
        [hash(key),approved.issue,body.asAdmin])
    }
    if(approved)await transaction(db,prepare)
    else await prepare(db)
    setCookie([make('challenge',key,180)])
    return {options}
  }
  if(body.action==='account-verify'){
    const challenge=get('challenge')
    const {rows:[pending]}=await db.query(`SELECT challenge,enrollment FROM public.pv_ces_sessions
      WHERE digest=$1 AND challenge IS NOT NULL AND expires>now()`,[challenge])
    if(!pending)deny()
    if(!pending.enrollment){
      const {rows}=await db.query('DELETE FROM public.pv_ces_sessions WHERE digest=$1 AND expires>now() RETURNING digest',[challenge])
      if(!rows.length)deny()
    }
    const {response}=body
    const [expectedChallenge,expected]=pending.challenge.split(':')
    if(expected&&(await remembered(ctx))?.sub!==expected)deny()
    const params={response,expectedChallenge,expectedOrigin:origin,expectedRPID:rpID,requireUserVerification:true}
    let id=pending.enrollment,credential
    if(id){
      if(origin!=='https://www.pvcirculator.com')deny()
      const result=await verifyRegistrationResponse(params).catch(()=>null)
      if(!result?.verified){
        await db.query('DELETE FROM public.pv_ces_sessions WHERE digest=$1',[challenge])
        deny()
      }
      credential=result.registrationInfo.credential
    }else{
      if(typeof response?.id!=='string')deny()
      const {rows:[row]}=await db.query('SELECT * FROM public.pv_ces_customers WHERE credential=$1',[response.id])
      const handle=response.response?.userHandle
      // A credential picked from an allow-list can omit the user handle.
      if(!row||(expected&&row.id!==expected)||((!expected||handle!=null)&&handle!==Buffer.from(row.id).toString('base64url')))deny()
      const result=await verifyAuthenticationResponse({...params,credential:{
        id:row.credential,publicKey:new Uint8Array(row.public_key),counter:Number(row.counter)
      }}).catch(deny)
      if(!result.verified)deny()
      id=row.id
      const updated=await db.query('UPDATE public.pv_ces_customers SET counter=$1 WHERE id=$2 AND counter=$3 RETURNING id',
        [result.authenticationInfo.newCounter,id,row.counter])
      if(!updated.rows.length)deny()
    }
    const key=ticket()
    let preference=[]
    await transaction(db,async conn=>{
      if(credential){
        const {rows:[row]}=await conn.query('SELECT public.pv_finish_setup($1,$2,$3,$4) AS id',
          [challenge,credential.id,Buffer.from(credential.publicKey),credential.counter])
        if(row?.id!==id)deny()
      }
      if(!expected)preference=[body.remember===true?await remember(conn,ctx,'customer',id):forget()]
      await endSessions(conn,ctx,digest)
      await conn.query("INSERT INTO public.pv_ces_sessions(digest,customer,expires) VALUES ($1,$2,now()+interval '8 hours')",[hash(key),id])
    })
    setCookie([make('session',key,28800),...expireSessions(ctx,'session'),...preference])
    return {ok:true,activated:!!credential}
  }
  if(body.action==='account-logout'){
    await endSessions(db,ctx,digest)
    setCookie([...expireSessions(ctx),...(body.switchAccount===true?[forget()]:[])])
    return {ok:true}
  }
  if(body.action==='account-forget'){
    setCookie([forget()])
    return {ok:true}
  }
  const {rows:[user]}=await db.query(`SELECT c.id,c.saved FROM public.pv_ces_sessions s
    JOIN public.pv_ces_customers c ON s.customer=c.id WHERE s.digest=$1 AND s.expires>now()`,[session])
  if(body.action==='account-save'){
    if(!user||!sheetKey(body.config))deny()
    const {version,plan,plus}=body.config
    await db.query('UPDATE public.pv_ces_customers SET saved=$1 WHERE id=$2',[JSON.stringify({version,plan,plus}),user.id])
    return {ok:true}
  }
  // A cookie only prompts a fresh portal-orders check. It never grants staff access.
  const employee=cookie.split(';').some(x=>x.trim().startsWith(prefix+'employee='))
  const device=describe(await remembered(ctx))
  return {...(device?{device}:{}),...(employee?{checkStaff:true}:{}),customer:user?{name:'Customer '+user.id.slice(0,8),saved:user.saved}:null}
}
