import {createHash,randomBytes,randomUUID} from 'node:crypto'
import {directory,requireThat as guard,ticket,uuid} from './portal-auth.js'
import {transaction} from './portal.js'

const digest=value=>createHash('sha256').update(value).digest('hex')
const closed=()=>({state:'ended',messages:[],online:false})
const agentOps=['desk','claim','agent-read','reply','finish']
const visitorOps=['status','start','read','send','end']
function message(value){
  guard(typeof value==='string' && value.trim() && value.length<=1000 &&
    !/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(value) && value.isWellFormed(),400,'invalid_message')
  return value.trim()
}

// The browser never supplies an agent ID or role. Presence alone cannot authenticate.
async function authorize(db,identity,key){
  guard(key,401,'login_required')
  const {rows}=await db.query('SELECT 1 FROM public.pv_support_m01 WHERE tenant=$1 AND client_id=$2 AND digest=$3',
    [...identity,key])
  guard(rows.length===1,401,'login_required')
}
async function online(db,identity,key=null){
  const {rows}=await db.query(
    'SELECT 1 FROM public.pv_support_desks d JOIN public.pv_support_m01 m ON m.digest=d.session_key '+
    'WHERE m.tenant=$1 AND m.client_id=$2 AND d.expires>clock_timestamp() '+
    'AND CASE WHEN $3::text IS NULL THEN d.available ELSE d.session_key=$3 END LIMIT 1',[...identity,key])
  return rows.length>0
}
async function desk(db,identity,key,available){
  guard(typeof available==='boolean',400,'invalid_availability')
  await db.query("INSERT INTO public.pv_support_desks(session_key,available,expires) VALUES($1,$2,clock_timestamp()+interval '30 seconds') "+
    'ON CONFLICT(session_key) DO UPDATE SET available=excluded.available,expires=excluded.expires',[key,available])
  // Going unavailable only stops intake. Already claimed rooms remain private to this session.
  const {rows}=await db.query("SELECT id,CASE WHEN agent_key IS NULL THEN 'waiting' ELSE 'active' END AS state,"+
    "left(messages->0->>'text',90) AS preview FROM public.pv_support_rooms "+
    'WHERE tenant=$1 AND client_id=$2 AND expires>clock_timestamp() '+
    'AND (agent_key=$3 OR ($4 AND agent_key IS NULL)) ORDER BY created,id',[...identity,key,available])
  return {rooms:rows}
}
async function start(db,identity,text){
  // Bound the queue across instances without collecting visitor or device identifiers.
  await db.query('SELECT pg_advisory_xact_lock(73284602)')
  guard(await online(db,identity),409,'support_offline')
  const {rows:[{count}]}=await db.query('SELECT count(*) FROM public.pv_support_rooms WHERE tenant=$1 AND client_id=$2',identity)
  guard(Number(count)<40,409,'queue_full')
  const id=randomUUID(),token=randomBytes(32).toString('base64url')
  const entry={from:'user',text}
  await db.query('INSERT INTO public.pv_support_rooms(tenant,client_id,id,visitor_key,messages) VALUES ($1,$2,$3,$4,$5::jsonb)',
    [...identity,id,digest(token),JSON.stringify([{...entry,at:Date.now()}])])
  return {id,token,state:'waiting',messages:[entry],online:true}
}

export async function liveSupport(db,body,ctx){
  const {op,id,token}=body
  const agent=agentOps.includes(op)
  guard(agent||visitorOps.includes(op),400,'invalid_operation')
  const {tenant,client}=directory(ctx),identity=[tenant,client]
  const key=agent?ticket(ctx,'employee'):null
  const text=['start','send','reply'].includes(op)?message(body.message):null
  if(!['status','start','desk'].includes(op)){
    guard(uuid(id),400,'invalid_room')
    if(!agent)guard(typeof token==='string'&&/^[A-Za-z0-9_-]{43}$/.test(token))
  }
  return transaction(db,async conn=>{
    if(agent){
      // Serialize against platform directory changes. Check again before releasing data.
      await conn.query('SELECT pg_advisory_xact_lock_shared(73284601)')
      await authorize(conn,identity,key)
    }
    await conn.query('SELECT public.pv_support_purge()')
    if(op==='status')return {online:await online(conn,identity)}
    if(op==='start')return start(conn,identity,text)
    if(op==='desk'){
      const result=await desk(conn,identity,key,body.available)
      await authorize(conn,identity,key)
      return result
    }
    // A room lock serializes claim, append and deletion, including simultaneous replies.
    const {rows:[room]}=await conn.query('SELECT agent_key,messages FROM public.pv_support_rooms '+
      'WHERE tenant=$1 AND client_id=$2 AND id=$3 AND expires>clock_timestamp() '+
      'AND ($4::text IS NULL OR visitor_key=$4) FOR UPDATE',[...identity,id,agent?null:digest(token)])
    if(!room)return closed()
    if(op==='claim'){
      guard(!room.agent_key||room.agent_key===key,409,'already_claimed')
      if(!room.agent_key){
        const {rows}=await conn.query('SELECT 1 FROM public.pv_support_desks WHERE session_key=$1 '+
          'AND available AND expires>clock_timestamp() FOR UPDATE',[key])
        guard(rows.length,409,'support_offline')
        await conn.query('UPDATE public.pv_support_rooms SET agent_key=$2 WHERE id=$1',[id,key])
        room.agent_key=key
      }
    }
    if(agent)guard(room.agent_key===key)
    const connected=await online(conn,identity,room.agent_key)
    if(op==='end'||op==='finish'||(room.agent_key&&!connected)){
      await conn.query('DELETE FROM public.pv_support_rooms WHERE id=$1',[id])
      return closed()
    }
    if(text){
      guard(connected,409,'support_offline')
      const from=agent?'staff':'user',at=Date.now()
      guard(room.messages.length<100,409,'message_limit')
      guard(room.messages.filter(m=>m.from===from&&m.at>at-10000).length<8,429,'rate_limited')
      room.messages.push({from,text,at})
      await conn.query("UPDATE public.pv_support_rooms SET messages=$2::jsonb, expires=clock_timestamp()+interval '15 minutes' WHERE id=$1",
        [id,JSON.stringify(room.messages)])
    }
    if(agent)await authorize(conn,identity,key)
    return {state:room.agent_key?'active':'waiting',messages:room.messages.map(({from,text})=>({from,text})),online:connected}
  })
}
